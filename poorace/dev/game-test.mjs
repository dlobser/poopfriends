// The rules, tested:  node poorace/dev/game-test.mjs [word]      only the tests whose name has the word in it
import { createRace, buildChart, defaultTrack } from '../js/game/index.js';
import { solve, covers } from '../js/game/chart.js';
import { TUNE as T, CHART } from '../js/game/tune.js';
import { RACE, SONGS, SONG_IDS, THINGS, LOOKS, SPRITES, spriteOf } from '../js/core/catalog.js';
import { seeded, rand } from '../js/game/rng.js';
import { PEOPLE } from './game-tune.mjs';
let real = {}; try { real = (await import('../js/audio/tracks.js')).TRACKS || {}; } catch { /* not there yet */ }

const only = (process.argv[2] || '').toLowerCase(); let ran = 0, bad = 0;
const test = (name, f) => { if (only && !name.toLowerCase().includes(only)) return; ran++; const t = performance.now(); try { const n = f(), s = (performance.now() - t) / 1000; console.log(`ok   ${name}${n ? `  (${n})` : ''}${s > 1 ? `  ${s.toFixed(1)} s` : ''}`); } catch (e) { bad++; console.log(`FAIL ${name}\n     ${(e.stack || e).split('\n').slice(0, 4).join('\n     ')}`); } };
const ok = (v, what) => { if (!v) throw new Error(what || 'not so'); }, is = (a, b, what = '') => ok(JSON.stringify(a) === JSON.stringify(b), `${what}: got ${JSON.stringify(a)}, wanted ${JSON.stringify(b)}`), near = (a, b, d, what) => ok(Math.abs(a - b) <= d, `${what}: got ${a}, wanted ${b}`);
const TRACKS = [...SONG_IDS.map((id) => ['stand-in ' + id, defaultTrack(id)]), ...SONG_IDS.filter((id) => real[id]).map((id) => ['real ' + id, real[id]])];
const P2 = [{ friend: 'rabbit' }, { friend: 'cow' }], of = (l, type, p) => l.filter((e) => e.type === type && (p === undefined || e.p === p));
const uneven = (rng) => (rand(rng) < 0.03 ? 0.1 * rand(rng) : 0.001 + rand(rng) * 0.03);
/** A race on a bare floor with only these things on it (for both), at a beat. */
function bare(list, { at = 0.02, song = 'dash' } = {}) {
  const r = createRace({ track: defaultTrack(song), players: P2, seed: 3 }); r.things.forEach((L, p) => { L.length = 0; list.forEach((t, i) => { if (t.p === undefined || t.p === p) L.push({ id: i + 1, lane: 1, state: 'there', by: -1, ...t }); }); });
  r.spb = 60 / r.track.bpm; r.all = []; r.to = (b) => { while (r.beat < b - 1e-9) { r.step(Math.min(1 / 60, (b - r.beat) * r.spb)); r.all.push(...r.events); } return r; }; r.hit = (p, key, b = r.beat) => { r.press(p, key, b * r.spb); }; return r.to(at);
}

test('the shape of the api', () => {
  const r = createRace({ track: defaultTrack('trot'), players: [{ friend: 'goose', name: 'Honk', cpu: 1 }, { friend: 'cow' }], seed: 4 });
  near(r.beat, -4, 1e-9, 'beat'); is(r.state, { phase: 'count', leader: -1, gap: 0, winner: null, count: 4 }, 'state'); is(r.length, 104, 'length'); is(r.runners[0].friend, 'goose');
  for (const k of ['friend', 'lane', 'from', 'to', 'laneT', 'y', 'air', 'state', 'stateT', 'pos', 'speed', 'safe', 'gut', 'streak', 'best', 'clean', 'near', 'off', 'score', 'trips', 'snacks', 'finished', 'finishBeat']) ok(k in r.runners[0], k);
  const all = []; while (r.beat < 5) { r.step(1 / 60); all.push(...r.events); } is(of(all, 'count').map((e) => e.n), [4, 3, 2, 1], 'count'); is(of(all, 'go').length, 1); is(of(all, 'beat').map((e) => e.n), [0, 1, 2, 3, 4, 5].slice(0, of(all, 'beat').length), 'beats'); ok(of(all, 'beat')[4].bar);
  ok(r.debug.text().split('\n').length === 8);
  for (const junk of [undefined, {}, { track: { id: 'dash' } }, { track: null, players: [] }]) createRace(junk).step(0.5);
});
test('charts: legal, on the grid, taught one thing at a time, the same for the same seed', () => {
  let n = 0;
  for (const [name, tr] of TRACKS) for (let seed = 1; seed <= 200; seed++) {
    const c = buildChart(tr, { seed }), level = SONGS[tr.id].level; n++; let last = 0; const at = new Map();
    for (const t of c) {
      ok(Number.isInteger(t.beat * 2) && t.beat >= RACE.lead && t.beat <= tr.beats - RACE.finishTail - 1 && t.beat >= last, `${name} ${seed}: beat ${t.beat}`); last = t.beat; ok(t.kind in THINGS && t.kind !== 'poo' && (t.kind === 'wall' ? t.lane === -1 : [0, 1, 2].includes(t.lane)), 'kind or lane'); ok((t.kind === 'snack') === !!t.snack, 'snack');
      for (const l of t.lane < 0 ? [0, 1, 2] : [t.lane]) { const k = t.beat + ':' + l; ok(!at.has(k), `${name} ${seed}: two things at ${k}`); at.set(k, t.kind); }
      if (level === 1 && t.kind !== 'snack') ok(Number.isInteger(t.beat), 'level 1 on a half-beat');
    }
    for (let b = 8; b < last; b += 0.5) {
      const k = (q) => [0, 1, 2].map((l) => at.get(q + ':' + l)); ok(!k(b).every((x) => x === 'block'), 'three blocks');
      if (k(b)[0] === 'wall') for (const q of [b - 0.5, b - 1]) { const w = k(q); ok(!(w.includes('low') && w.every((x) => x === 'low' || x === 'block')), `${name} ${seed}: a wall right after a low in every free lane at ${b}`); }
    }
    is(c.filter((t) => t.kind !== 'snack').slice(0, 4).map((t) => t.kind).filter((k, i, a) => k !== a[i - 1]).slice(0, 3), ['block', 'low', 'wall'], 'lessons');
    if (seed < 4) is(c, buildChart(tr, { seed }), 'same seed'); ok(c.filter((t) => t.kind === 'snack').length > 5 && c.length > 30, 'thin: ' + c.length);
  }
  return n + ' charts';
});
test('charts: the busy parts of the song are the busy parts of the track', () => {
  const out = []; for (const [name, tr] of TRACKS) { const d = { q: [0, 0], l: [0, 0] }; for (let seed = 1; seed <= 60; seed++) { const c = buildChart(tr, { seed }); for (const s of tr.sections) { if (s.from < 32 || s.to > tr.beats - 11) continue; if (s.energy >= 0.45 && s.energy < 0.75) continue; const k = s.energy < 0.45 ? 'q' : 'l'; d[k][0] += new Set(c.filter((t) => t.kind !== 'snack' && t.beat >= s.from && t.beat < s.to).map((t) => t.beat)).size; d[k][1] += s.to - s.from; } } const q = d.q[0] / d.q[1], l = d.l[0] / d.l[1]; if (d.q[1]) ok(l > q * 1.15, `${name} quiet ${q} loud ${l}`); out.push(`${name} ${q.toFixed(2)} < ${l.toFixed(2)}`); } return 'things to do a beat: ' + out.join(', ');
});
test('charts: the solver gets through every one, and from any lane at any moment', () => {
  let n = 0, kept = 0; for (const [name, tr] of TRACKS) for (let seed = 1; seed <= 200; seed++) { const L = SONGS[tr.id].level, rest = CHART[L].rest * 2, c = buildChart(tr, { seed, extra: T.extra }); n++; ok(solve(c, { rest }).ok, `${name} ${seed}`); kept += c.length; if (seed <= 40) for (let q = 8; q < tr.beats + 20; q++) for (let lane = 0; lane < 3; lane++) ok(solve(c, { from: q, to: q + 8, lane, rest, grace: rest * 2 + 1 }).ok, `${name} ${seed}: stuck at ${q} in lane ${lane}`); } return `${n} charts, ${Math.round(kept / n)} things each`;
});
test('charts: the solver\'s presses, played in the real game with uneven dt, never trip', () => {
  let n = 0, clean = 0, presses = 0;
  for (const [name, tr] of TRACKS) for (let seed = 1; seed <= 200; seed++) {
    const r = createRace({ track: tr, players: P2, seed }), c = r.chart, rest = CHART[SONGS[tr.id].level].rest * 2, plan = solve(c, { rest }).presses, spb = 60 / tr.bpm, rng = seeded(seed, 5); let i = 0; n++;
    while (r.state.phase === 'count' || r.state.phase === 'run') { const dt = uneven(rng); while (i < plan.length && plan[i].beat * spb < r.time + dt) { r.press(0, plan[i].key, plan[i].beat * spb); i++; } r.step(dt); const q = r.runners[0]; ok(q.trips === 0, `${name} ${seed}: tripped at ${q.pos}`); if (r.state.phase === 'run') near(q.pos - r.beat, 0, 1e-9, 'pos'); }
    const q = r.runners[0]; is([q.near, q.off], [0, 0], 'every press clean'); clean += q.clean; presses += i;
  }
  return `${n} races, ${Math.round(presses / n)} presses each, ${Math.round(100 * clean / presses)}% of them for something`;
});
test('the grid holds: after trips, slips, boosts and being carried, pos - beat is whole again; pos never jumps', () => {
  let races = 0, checks = 0, worst = 0;
  for (const [, tr] of TRACKS) for (let seed = 1; seed <= 12; seed++) {
    const r = createRace({ track: tr, players: P2, seed }), rng = seeded(seed, 9), spb = 60 / tr.bpm; r.debug.auto(0, seed % 3 + 1); r.debug.auto(1, seed % 2 ? PEOPLE.novice : PEOPLE.expert); races++; const was = [0, 0]; let b0 = r.beat;
    while (r.state.phase !== 'over') {
      const dt = uneven(rng); r.step(dt); if (rand(rng) < 0.002) r.debug[['trip', 'slip', 'boost'][Math.floor(rand(rng) * 3)]](rand(rng) < 0.5 ? 0 : 1);
      r.runners.forEach((q, p) => { ok(Number.isFinite(q.pos) && q.gut >= 0 && q.gut <= 1 && q.y >= 0 && q.y <= 1.0001 && q.laneT >= 0 && q.laneT <= 1 && [0, 1, 2].includes(q.lane), 'range'); if (!q.finished) { ok(q.pos - was[p] <= 2 * (r.beat - b0) + 1e-6 && q.pos - was[p] >= (q.state === 'splat' ? -3.1 : -0.13), `a jump of ${q.pos - was[p]} in ${r.beat - b0}`); if (q.speed === 1 && r.beat > 0) { const d = q.pos - r.beat, e = Math.abs(d - Math.round(d)); worst = Math.max(worst, e); ok(e < 1e-9, 'off the grid by ' + e); checks++; } } was[p] = q.pos; }); b0 = r.beat;
    }
  }
  return `${races} races, ${checks} looks, worst ${worst.toExponential(1)}`;
});
test('a trip: one beat, back at the thing, then safe; a slip: two', () => {
  const r = bare([{ beat: 4, kind: 'block', p: 0 }, { beat: 4.5, kind: 'block', p: 0 }, { beat: 4, kind: 'poo', p: 1 }]).to(4.3); is([r.runners[0].state, r.runners[1].state], ['trip', 'slip']); is([of(r.all, 'trip').length, of(r.all, 'slip').length], [1, 1]); is(r.things[0][0].state, 'hit');
  r.to(4.6); near(r.runners[0].pos, 4, 1e-9, 'knocked back to it'); is(r.runners[0].speed, 0); r.to(5.2); near(r.runners[0].pos, 4.2, 1e-9, 'running'); r.to(5.99); near(r.runners[1].pos, 4, 1e-9, 'still down'); r.to(7); near(r.runners[0].pos, 6, 1e-9); near(r.runners[1].pos, 5, 1e-9); is(r.runners[0].trips, 1, 'the next one, half a beat on, is waved through'); is([r.state.leader, r.state.gap], [0, 1]);
});
test('a boost: double speed for whole beats, two if clean and one if not, nothing hurts, a safe landing', () => {
  for (const [out, n] of [[0, 2], [0.1, 2], [0.2, 1], [0.25, 1]]) {
    const r = bare([4.5, 5, 5.5, 6, 6.5].map((beat) => ({ beat, kind: 'block' }))).to(4 + out); r.debug.set(0, { gut: 1 }); r.press(0, 'boost'); is([r.runners[0].state, r.events.at(-1).beats || of(r.events, 'boost')[0].beats], ['boost', n], 'boost');
    r.to(4 + out + n / 2); near(r.runners[0].pos, 4 + out + n, 1e-9, 'half-way'); is(r.runners[0].speed, 2); r.to(8); near(r.runners[0].pos, 8 + n, 1e-9, 'after'); is(r.runners[0].trips, 0); ok(r.runners[0].gut < 0.2);
  }
  const r = bare([]); r.debug.set(0, { gut: 0.9 }); r.hit(0, 'boost'); is(r.runners[0].state, 'run', 'not without a full gut');
});
test('jumps: a press anywhere from "near" early to "near" late clears the thing, in every song', () => {
  for (const song of SONG_IDS) for (const kind of ['low', 'wall', 'poo']) for (const d of [-0.14, -0.075, 0, 0.075, 0.14]) { const r = bare([{ beat: 4, lane: kind === 'wall' ? -1 : 1, kind }], { song }), b = 3.5 + d / r.spb; r.to(b); r.press(0, 'jump'); r.to(5); is([r.runners[0].trips + r.runners[0].slips, of(r.all, 'clear', 0).length, of(r.all, 'land', 0).length], [0, 1, 1], `${song} ${kind} ${d}`); is(r.runners[1].trips + r.runners[1].slips, 1); }
  const r = bare([{ beat: 4, kind: 'block' }]).to(3.5); r.press(0, 'jump'); r.to(4.3); is(r.runners[0].state, 'trip', 'a block cannot be jumped');
});
test('lane changes: a clean press never trips, whichever way it is out', () => {
  for (const song of SONG_IDS) for (const d of [-0.075, -0.04, 0, 0.04, 0.075]) { const r = bare([{ beat: 3, lane: 0, kind: 'block' }, { beat: 3.5, lane: 1, kind: 'block' }], { song }), b = 3 + d / r.spb; r.to(b); r.press(0, 'up'); r.to(5); is([r.runners[0].trips, r.runners[0].lane, r.runners[0].clean], [0, 0, 1], `${song} ${d}`); }
  const r = bare([{ beat: 4, kind: 'block' }]).to(3.98); r.press(0, 'down'); r.to(4.5); is(r.runners[0].trips, 0, 'begun in time');
  const e = bare([]).to(1); e.press(0, 'up'); e.press(0, 'up'); e.to(2); is([e.runners[0].lane, of(e.all, 'bump').length], [0, 0], 'the second waits its turn and has nowhere to go'); e.press(0, 'up'); is(e.events.at(-1).type, 'bump');
  const two = bare([]).to(1); two.debug.set(0, { lane: 2 }); two.press(0, 'up'); two.press(0, 'up'); two.to(1.6); is([two.runners[0].lane, two.runners[0].from, two.runners[0].laneT], [0, 0, 1], 'two quick ones');
});
test('rattling up and down is not a way through', () => { const run = (every) => { let trips = 0; for (let s = 1; s <= 12; s++) { const r = createRace({ track: defaultTrack('dash'), players: P2, seed: s }); const rng = seeded(s, 8); let n = 0, at = 0; while (r.state.phase !== 'over') { if (every && r.time >= at) { r.press(0, n++ % 2 ? 'up' : 'down'); at = n * every / 60 + (rand(rng) + rand(rng) - 1) * 0.06; } r.step(1 / 60); } trips += r.runners[0].trips / 12; } return trips; }, still = run(0), out = [2, 4, 6, 8, 12, 15].map((k) => [k, run(k)]); for (const [k, t] of out) ok(t > still * 0.55, `every ${k} frames: ${t}, standing still ${still}`); return `trips a race: standing still ${still.toFixed(0)}, ${out.map(([k, t]) => `every ${k} frames ${t.toFixed(0)}`).join(', ')}`; });
test('a press is judged by its own time', () => {
  const S = 60 / 120; for (const [out, judge] of [[0, 'clean'], [0.07, 'clean'], [-0.07, 'clean'], [0.1, 'near'], [-0.13, 'near'], [0.125, 'near']]) { const r = bare([]).to(3.2); r.press(0, 'up', 3 * S + out); r.step(0.05); is(of([...r.events], 'move')[0].judge, judge, String(out)); }
  const o = bare([], { song: 'trot' }).to(3.3); o.press(0, 'up', 3 * 0.6 + 0.15); is(of(o.events, 'move')[0].judge, 'off'); is(o.runners[0].off, 1);
  // a late frame: pressed in time, told after the thing was met
  for (const [key, kind, t] of [['jump', 'low', 3.8], ['jump', 'wall', 3.6], ['up', 'block', 3.95]]) { const r = bare([{ beat: 4, lane: kind === 'wall' ? -1 : 1, kind }]).to(4.08); is(r.runners[0].state, 'run', 'no verdict yet'); r.press(0, key, t * S); r.to(5); is([r.runners[0].trips, r.runners[1].trips], [0, 1], key + ' late frame'); }
  const l = bare([{ beat: 4, kind: 'block' }]).to(4.08); l.press(0, 'up', 4.05 * S); l.to(5); is(l.runners[0].trips, 1, 'pressed too late is too late');
  // a press between two frames waits for its moment in the next step, and is still news after it
  const f = bare([]).to(3); f.press(0, 'up', 3.1 * S); is(f.runners[0].laneT, 1); f.step(0.1); is(of(f.events, 'move').length, 1); f.step(0.1); f.press(0, 'down', f.time); f.step(0.016); is(of(f.events, 'move').length, 1, 'events of a press reach the step after it'); f.step(0.016); is(of(f.events, 'move').length, 0);
});
test('the gut, the streak, snacks: each thing pays once, pressing at nothing hardly', () => {
  const r = bare([{ beat: 4, kind: 'block', p: 0 }, { beat: 6, lane: 0, kind: 'snack', snack: 'beans', p: 0 }]).to(3.5); r.press(0, 'up'); near(r.runners[0].gut, T.gutClean, 1e-9, 'a dodge'); r.to(4.5); r.press(0, 'down'); near(r.runners[0].gut, T.gutClean + T.gutIdle, 1e-9, 'at nothing'); is(r.runners[0].streak, 1); r.to(5.5); r.press(0, 'up'); near(r.runners[0].gut, 2 * T.gutClean + T.gutIdle, 1e-9, 'to a snack'); r.to(6.2); near(r.runners[0].gut, 2 * T.gutClean + T.gutIdle + T.gutSnack, 1e-9, 'the snack'); is(r.runners[0].snacks, 1); is(r.runners[0].clean, 2);
  const b = bare([]).to(2); b.debug.set(0, { lead: -3 }); b.to(3); b.press(0, 'up'); near(b.runners[0].gut, T.gutIdle * T.gutBehind, 1e-9, 'behind gains more');
  const s = bare(Array.from({ length: 16 }, (_, i) => ({ beat: 4 + i, lane: i % 2 ? 0 : 1, kind: 'block', p: 0 }))); for (let i = 0; i < 16; i++) { s.to(3.5 + i); s.press(0, i % 2 ? 'down' : 'up'); } s.to(20); is([s.runners[0].streak, s.runners[0].score, s.runners[0].best, s.runners[0].trips], [16, 24, 16, 0], 'streak'); is(of(s.all, 'streak').length + of(s.events, 'streak').length, 2); is(of(s.all, 'gut').length, 1, 'full once');
});
test('drops: where they land, moved on when the lane is taken, always fair', () => {
  const r = bare([{ beat: 6, lane: 1, kind: 'block', p: 1 }]).to(3.6); r.debug.set(0, { gut: 0.6 }); r.press(0, 'drop'); const d = of(r.events, 'drop')[0]; is([d.to, d.beat, d.lane], [1, 7, 1], 'moved on a beat'); near(r.runners[0].gut, 0.1 + (d.judge === 'clean' ? T.gutClean : 0), 1e-9); is(r.things[1].find((t) => t.id === d.id).by, 0);
  const a = bare([]).to(5.5); a.debug.set(0, { gut: 0.5, lead: 9, lane: 2 }); a.press(0, 'drop'); is([of(a.events, 'drop')[0].beat, of(a.events, 'drop')[0].lane], [8, 1], 'in their lane, two beats ahead of them, wherever the thrower is'); const n = bare([]); n.debug.set(0, { gut: 0.4 }); n.press(0, 'drop'); is(of(n.events, 'drop').length, 0);
  let k = 0, races = 0; for (const [name, tr] of TRACKS) for (let seed = 1; seed <= 25; seed++) { const q = createRace({ track: tr, players: P2, seed }); q.debug.auto(0, 2); q.debug.auto(1, 3); races++; while (q.state.phase !== 'over') { q.step(1 / 60); for (const e of of(q.events, 'drop')) { k++; const L = q.things[e.to], they = q.runners[e.to]; ok(e.beat >= they.pos + T.dropAhead - 0.1 && Number.isInteger(e.beat), 'too near'); ok(L.filter((t) => t.beat === e.beat && (t.lane === e.lane || t.lane < 0)).length === 1, 'on top of something'); ok(L.every((t, i) => !i || t.beat >= L[i - 1].beat), 'order'); for (let lane = 0; lane < 3; lane++) ok(solve(L, { from: Math.max(Math.ceil(they.pos), e.beat - 3), to: e.beat + 4, lane, grace: 2 }).ok, `${name} ${seed}: a poo at ${e.beat} shuts the way`); } } } return `${k} drops in ${races} races`;
});
test('the finish: the first over wins, the other comes in within the tail; level: score, then who led longest', () => {
  const r = bare([]).to(10); r.debug.set(0, { lead: 3 }); r.to(150); is([r.state.phase, r.state.winner, r.state.gap], ['over', 0, 3]); is(of(r.all, 'finish').map((e) => [e.p, e.place]), [[0, 1], [1, 2]]); near(r.runners[1].finishBeat - r.runners[0].finishBeat, 3, 1e-6, 'apart'); near(r.runners[0].finishBeat, 136, 1e-6, 'when the song says'); is(r.length, 139, 'the line'); is(of(r.all, 'over').map((e) => e.winner), [0]);
  const far = bare([]).to(10); far.debug.set(1, { lead: 16 }); far.to(170); ok(far.runners[0].finishBeat - far.runners[1].finishBeat <= T.finishTail + 1e-6, 'too late'); is(far.state.winner, 1);
  const lv = (f) => { const q = bare([]).to(10); f(q); q.to(160); return [q.state.winner, q.state.gap]; };
  is(lv((q) => { q.debug.set(1, { score: 9 }); q.debug.set(0, { score: 8 }); }), [1, 0], 'score'); is(lv((q) => { q.debug.set(1, { lead: 2 }); q.to(14); q.debug.set(1, { lead: 0 }); }), [1, 0], 'who led');
  const late = bare([]).to(10); for (let i = 0; i < 12; i++) { late.debug.trip(0); late.debug.trip(1); late.to(12 + i * 3); } late.to(170); ok(Math.max(...late.runners.map((q) => q.finishBeat)) <= 137, 'two slow ones finish after the song'); const e = late.events.length; late.step(0.1); ok(e >= 0 && late.state.phase === 'over');
});
test('the lead is capped: whoever is too far behind is carried', () => { const r = bare([]).to(10); r.debug.set(0, { lead: 16 }); r.debug.trip(1); r.to(12.5); ok(r.runners[1].carried || r.runners[0].pos - r.runners[1].pos <= 16 + 1e-9); r.to(16); near(r.runners[0].pos - r.runners[1].pos, 16, 1e-9, 'gap'); is(r.runners[1].state, 'run'); });
test('the same race twice, and the same race whatever the frames', () => {
  const run = (seed, dt) => { const r = createRace({ track: TRACKS.at(-1)[1], players: [{ friend: 'cow', cpu: 2 }, { friend: 'goose', cpu: 3 }], seed }), rng = seeded(3), out = []; while (r.state.phase !== 'over') { r.step(dt || uneven(rng)); for (const e of r.events) out.push(JSON.stringify(e)); } return out.join('\n'); };
  for (let s = 1; s <= 6; s++) { const a = run(s, 1 / 60); ok(a === run(s, 1 / 60), 'twice'); ok(a === run(s, 1 / 144), '144 a second'); ok(a === run(s), 'uneven'); } ok(run(1, 1 / 60) !== run(2, 1 / 60), 'seeds differ');
});
test('the computer at level 3 gets through every song with few trips', () => {
  const out = []; for (const [name, tr] of TRACKS) { let trips = 0, most = 0; for (let seed = 1; seed <= 40; seed++) { const r = createRace({ track: tr, players: [{ cpu: 3 }, { cpu: 3 }], seed }); while (r.state.phase !== 'over') r.step(1 / 60); for (const q of r.runners) { trips += q.trips / 80; most = Math.max(most, q.trips); } } ok(trips < 5 && most <= 12, `${name}: ${trips}, at most ${most}`); out.push(`${name} ${trips.toFixed(1)} (at most ${most})`); } return out.join(', ');
});
test('speed: a step is far under 0.05 ms', () => { let n = 0, worst = 0; const r0 = performance.now(); for (let s = 1; s <= 10; s++) { const r = createRace({ track: TRACKS.at(-1)[1], players: [{ cpu: 3 }, { cpu: 3 }], seed: s }); while (r.state.phase !== 'over') { const t = performance.now(); r.step(1 / 60); worst = Math.max(worst, performance.now() - t); n++; } } const avg = (performance.now() - r0) / n; ok(avg < 0.05, avg); const t = performance.now(); for (let s = 1; s <= 50; s++) buildChart(TRACKS.at(-1)[1], { seed: s, extra: T.extra }); return `${(avg * 1000).toFixed(1)} us, worst ${worst.toFixed(2)} ms; a chart ${((performance.now() - t) / 50).toFixed(1)} ms`; });
/** A fun run to its end, and nothing in it may know of a second runner. hands(r): called before every step. */
function fun(tr, seed, level, hands, dt) {
  const r = createRace({ track: tr, players: [{ friend: 'goose', name: 'Honk' }], seed, solo: true }), all = []; if (level) r.debug.auto(0, level); let n = 0, was = 0, b0 = r.beat;
  while (r.state.phase !== 'over') {
    ok(n++ < 60 * 200, `${tr.id} ${seed}: it never ends`); if (hands) hands(r); r.step(dt ? dt() : 1 / 60); all.push(...r.events); const q = r.runners[0];
    ok(r.runners.length === 1 && r.things.length === 1, 'somebody else'); ok(r.state.leader === -1 && r.state.gap === 0 && r.state.winner !== 1, 'a rival in the state'); ok(r.things[0].every((t) => t.kind !== 'poo' && t.by === -1), 'a poo from nowhere');
    for (const e of r.events) { ok(e.p === 0 || e.p === -1, `${e.type} of ${e.p}`); ok(!('to' in e) || e.type === 'move', `${e.type} to somebody`); ok(!['drop', 'lead', 'gap', 'slip'].includes(e.type), e.type); }
    if (!q.finished) { ok(Number.isFinite(q.pos) && q.pos - was <= 2 * (r.beat - b0) + 1e-6 && q.pos - was >= (q.state === 'splat' ? -3.1 : -0.14), `a jump of ${q.pos - was} in ${r.beat - b0} at ${r.beat}, ${q.state}`); if (q.speed === 1 && r.beat > 0) near(q.pos - r.beat, Math.round(q.pos - r.beat), 1e-9, 'off the grid'); } was = q.pos; b0 = r.beat;
  }
  is([r.state.phase, r.state.winner, r.runners[0].finished, r.runners[0].place], ['over', 0, true, 1], 'the end'); is([of(all, 'finish'), of(all, 'over')], [[{ type: 'finish', p: 0, place: 1 }], [{ type: 'over', p: -1, winner: 0 }]], 'the last events'); return { r, all, left: tr.beats - r.runners[0].finishBeat };
}
test('a fun run: one runner, always home before the song ends, whoever runs', () => {
  const out = []; for (const [name, tr] of TRACKS) { const by = {}; for (let seed = 1; seed <= 25; seed++) for (const who of [1, 2, 3, PEOPLE.novice, PEOPLE.expert]) { const f = fun(tr, seed, who, null, seed % 2 ? null : ((rng) => () => uneven(rng))(seeded(seed, 6))), k = typeof who === 'object' ? 'people' : who; ok(f.left >= T.home - 1.05 && f.left <= 45, `${name} ${seed}: ${f.left} beats left`); const v = by[k] ||= [99, 0]; v[0] = Math.min(v[0], f.left); v[1] = Math.max(v[1], f.left); } out.push(`${name} ${Math.min(...Object.values(by).map((v) => v[0])).toFixed(1)}..${Math.max(...Object.values(by).map((v) => v[1])).toFixed(1)}`); } return 'beats left: ' + out.join(', ');
});
test('a fun run: standing still, or knocked over all the time, still gets there', () => {
  let least = 99, most = 0, trips = 0, carried = 0; for (const [, tr] of TRACKS) for (let seed = 1; seed <= 25; seed++) for (const every of [0, 40]) { let n = 0; const f = fun(tr, seed, 0, (r) => { if (every && ++n % every === 0 && r.runners[0].safe < 2) r.debug.trip(0); if (r.runners[0].carried) carried++; }); least = Math.min(least, f.left); most = Math.max(most, f.left); trips = Math.max(trips, f.r.runners[0].trips); } ok(least >= T.home - 1.05, `${least} beats left`); ok(most <= 9, `${most} beats left`); return `${least.toFixed(1)}..${most.toFixed(1)} beats left, at most ${trips} trips, hurried home in ${carried} frames`;
});
test('a fun run: presses, the gut and the drop', () => {
  const r = createRace({ track: defaultTrack('dash'), players: [{ friend: 'rabbit' }], seed: 3, solo: true }), go = (b) => { while (r.beat < b - 1e-9) r.step(Math.min(1 / 60, (b - r.beat) / 2)); }; r.things[0].length = 0; is([r.solo, r.length], [true, 136]); go(3); r.debug.set(0, { gut: 0.6 });
  r.press(0, 'drop'); r.press(1, 'up'); r.press(1, 'drop'); is(r.runners[0].gut, 0.6, 'half a gut stays where it is'); is([r.events.filter((e) => e.type !== 'beat'), r.debug.dropSpot(0)], [[], null], 'nothing happened'); r.press(0, 'up'); is([r.runners[0].to, r.runners[0].gut > 0.6], [0, true]); go(4); r.debug.set(0, { gut: 1 }); r.press(0, 'boost'); is(r.runners[0].state, 'boost'); go(8); near(r.runners[0].pos, 10, 1e-9, 'a clean boost'); ok(r.debug.text().split('\n').length === 4); r.debug.set(0, { lead: 5 }); near(r.runners[0].pos, 13, 1e-9, 'lead');
  const f = fun(defaultTrack('sprint'), 8, 3), g = f.r.runners[0]; ok(g.clean > 30 && g.score >= g.clean && g.best > 0 && g.snacks > 0, 'numbers'); ok(of(f.all, 'boost').length > 0, 'boosts'); const two = createRace({ track: defaultTrack('dash'), players: [{}] }); is([two.runners.length, two.solo], [2, false], 'only when asked');
});
/* ------------------------------------------------------------------ ROUND 2 (CONTRACT.md 9) */
const LEVEL = (tr) => SONGS[tr.id].level, MOVES = ['flyer', 'roller', 'jet'], hurting = (c) => c.filter((t) => t.kind !== 'snack'), beatsOf = (c) => [...new Set(hurting(c).map((t) => t.beat))].sort((a, b) => a - b);
test('round 2 charts: roomy: at most 6 things in any 8 beats, 3 in any 2; a half-beat only as the second of a pair that is one idea', () => {
  const out = []; for (const [name, tr] of TRACKS) { const L = LEVEL(tr); let sum = 0, n = 0; for (let seed = 1; seed <= 200; seed++) {
    const c = buildChart(tr, { seed, extra: T.extra }), h = beatsOf(c); h.forEach((q, i) => { ok(!(h[i + CHART[L].cap] - q < 8), `${name} ${seed}: crowded from ${q}`); ok(!(h[i + 3] - q <= 2), `${name} ${seed}: four things in two beats at ${q}`); });
    for (const q of h) if (q % 1) { ok(h.includes(q - 0.5) && !h.includes(q + 0.5), `${name} ${seed}: a half-beat alone at ${q}`); const a = c.filter((t) => t.beat === q - 0.5 && t.kind !== 'snack'), b = c.filter((t) => t.beat === q && t.kind !== 'snack'); ok(a.length === 1 && b.length === 1 && Math.abs(a[0].lane - b[0].lane) <= 1 && ['block', 'low'].includes(a[0].kind) && ['block', 'low'].includes(b[0].kind), `${name} ${seed}: not one idea at ${q}`); }
    for (const s of tr.sections) if (s.energy >= 0.85) for (let b = s.from; b + 8 <= Math.min(s.to, tr.beats - 11); b++) { sum += h.filter((q) => q >= b && q < b + 8).length; n++; } } out.push(`${name} ${(sum / n).toFixed(1)}`); ok(sum / n <= 5.6, `${name}: ${sum / n} in 8 beats`); } return 'in 8 loud beats: ' + out.join(', ');
});
test('round 2 charts: what moves: where, how often, the first of each alone', () => {
  const out = []; for (const [name, tr] of TRACKS) { const L = LEVEL(tr), sum = { flyer: 0, roller: 0, jet: 0 }; let all = 0, most = 0, none = 0; for (let seed = 1; seed <= 200; seed++) {
    const c = buildChart(tr, { seed }), h = beatsOf(c), had = {}; all += h.length; let jets = 0; for (const t of c) {
      if (t.kind === 'jet') { jets++; ok(t.len >= THINGS.jet.len[0] && t.len <= THINGS.jet.len[1] && Number.isInteger(t.len * 2), 'len ' + t.len); for (let q = t.beat; q <= t.beat + t.len; q += 0.5) { const l = [0, 1, 2].filter((x) => x !== t.lane); ok(l.some((x) => !c.some((o) => o !== t && o.kind !== 'snack' && covers(o, q, x))), `${name} ${seed}: beside a jet no lane is free at ${q}`); ok(!c.some((o) => o !== t && covers(o, q, t.lane)), `${name} ${seed}: something inside a jet at ${q}`); } } else ok(t.len === undefined, 'a len on ' + t.kind);
      if (!MOVES.includes(t.kind)) continue; sum[t.kind]++; if (L === 1) ok(t.beat >= (tr.beats - 8) / 2 && t.kind !== 'flyer', `${name} ${seed}: ${t.kind} at ${t.beat}`);
      const others = h.filter((q) => q !== t.beat), before = Math.min(...others.map((q) => (q < t.beat ? t.beat - q : 99))), after = Math.min(...others.map((q) => (q > t.beat ? q - t.beat : 99)));
      if (!had[t.kind]) { had[t.kind] = 1; ok(before > 2 && after > 1, `${name} ${seed}: the first ${t.kind} is not alone at ${t.beat}: ${before} ${after}`); ok(hurting(c).filter((o) => o.beat === t.beat).length === 1, 'the first has company'); }
      if (t.kind === 'flyer') { ok(before > 1 && after > 1, `${name} ${seed}: something within a beat of the flyer at ${t.beat}`); ok([-1, 1].some((d) => t.lane + d >= 0 && t.lane + d <= 2 && !c.some((o) => o.kind !== 'snack' && covers(o, t.beat, t.lane + d))), `${name} ${seed}: no way round the flyer at ${t.beat}`); }
      if (t.kind === 'roller') { ok(h[0] < t.beat, 'a roller first'); ok(!c.some((o) => o.kind === 'wall' && t.beat - o.beat >= 0 && t.beat - o.beat <= 2), `${name} ${seed}: a roller right after a wall at ${t.beat}`); }
    } if (L === 1) ok(jets <= 1, 'one jet'); if (Object.keys(had).length < (L === 1 ? 2 : 3)) none++; } const share = (sum.flyer + sum.roller + sum.jet) / all; ok(none <= 6, `${name}: ${none} charts without one of them`); if (L === 3) near(share, 0.25, 0.05, name + ' share'); out.push(`${name} ${MOVES.map((k) => (sum[k] / 200).toFixed(1)).join('/')} (${Math.round(100 * share)}%)`); } return 'flyers/rollers/jets a song: ' + out.join(', ');
});
test('round 2 charts: looks: never twice running, none over a third of its kind, at least three of them', () => {
  const lean = { garden: 'cactus', bathroom: 'mop', sewer: 'barrel' }, out = []; for (const [name, tr] of TRACKS) { let mine = 0, all = 0; for (let seed = 1; seed <= 200; seed++) { const c = buildChart(tr, { seed }), by = {}; for (const t of c) { ok(Number.isInteger(t.look) && t.look >= 0 && t.look < LOOKS[t.kind].length, `${t.kind} look ${t.look}`); ok(SPRITES.includes(spriteOf(t.kind, t.look)) || t.kind === 'snack', spriteOf(t.kind, t.look)); (by[t.kind] ||= []).push(t.look); }
    for (const k in by) { const l = by[k], n = LOOKS[k].length; if (n < 2) continue; ok(l.every((v, i) => !i || v !== l[i - 1]), `${name} ${seed}: ${k} twice running`); const most = Math.max(...LOOKS[k].map((_, i) => l.filter((v) => v === i).length)); ok(most <= Math.ceil(l.length / Math.min(3, n)), `${name} ${seed}: ${most} of ${l.length} ${k}s alike`); ok(new Set(l).size >= Math.min(3, n, l.length), `${name} ${seed}: ${k} only ${new Set(l).size} looks`); }
    mine += by.block.filter((v) => LOOKS.block[v] === lean[SONGS[tr.id].theme]).length; all += by.block.length; } out.push(`${name} ${Math.round(100 * mine / all)}% ${lean[SONGS[tr.id].theme]}`); } return out.join(', ');
});
test('round 2: things carry what the stage needs', () => { const r = createRace({ track: TRACKS.at(-1)[1], players: P2, seed: 2 }); for (const L of r.things) { is(L.length, r.chart.length); L.forEach((t, i) => { is([t.look, t.len, t.rate], [r.chart[i].look, r.chart[i].len, THINGS[t.kind].rate], t.kind); }); } ok(r.things[0].some((t) => t.rate < 0) && r.things[0].some((t) => t.rate > 1) && r.things[0].some((t) => t.len)); });
test('round 2: a flyer and a roller are met at their beat, wherever they come from; the grid holds', () => {
  for (const song of SONG_IDS) {
    const r = bare([{ beat: 6, kind: 'flyer' }, { beat: 10, kind: 'roller' }], { song }).to(5.98); is(r.runners[0].trips, 0, 'early'); r.to(6.4); is([r.runners[0].state, r.runners[0].trips], ['trip', 1]); r.to(20); is([r.runners[0].trips, r.runners[0].pos], [2, 18], 'two beats behind');
    for (const [kind, key, trips] of [['flyer', 'jump', 1], ['flyer', 'up', 0], ['flyer', 'down', 0], ['roller', 'jump', 0], ['roller', 'up', 0]]) for (const d of [-0.075, 0, 0.075]) { const q = bare([{ beat: 6, kind }], { song }), b = 5.5 + d / q.spb; q.to(b); q.press(0, key); q.to(8); is(q.runners[0].trips, trips, `${song} ${kind} ${key} ${d}`); near(q.runners[0].pos, 8 - trips, 1e-9); }
  }
  const w = bare([{ beat: 9, lane: 2, kind: 'roller', p: 0 }]).to(12), e = of(w.all, 'warn'); is(e.map((x) => [x.p, x.lane, x.kind]), [[0, 2, 'roller']], 'one warning'); const v = bare([{ beat: 9, lane: 2, kind: 'roller', p: 0 }]).to(6.95); is(of(v.all, 'warn').length, 0); v.to(7.05); is(of(v.all, 'warn').length, 1, 'two beats before');
  const d = bare([{ beat: 6, kind: 'block', p: 0 }, { beat: 6.5, kind: 'flyer', p: 0 }]).to(9); is(d.runners[0].trips, 1, 'safe after a fall'); is(d.things[0][1].state, 'passed');
});
test('round 2: jets: caught at the start or half-way in, washed back, once, then safe; never on the way past', () => {
  const at = (len = 3) => bare([{ beat: 6, lane: 1, kind: 'jet', len, p: 0 }]);
  let r = at().to(6.3); is([r.runners[0].state, r.runners[0].splats, r.runners[0].trips], ['splat', 1, 0]); near(r.runners[0].smear, T.smear, 1e-9); is(of(r.all, 'splat').map((e) => [e.p, e.by, e.lob, e.kind]), [[0, -1, false, 'jet']]); r.to(14); is([r.runners[0].splats, r.runners[0].pos], [1, 13], 'once, a beat lost, and through the rest of it unhurt');
  r = at().to(5.5); r.press(0, 'jump'); r.to(7); is(r.runners[0].splats, 1, 'jumping does not help');
  for (const song of SONG_IDS) for (const d of [-0.075, 0, 0.075]) { const q = bare([{ beat: 6, lane: 1, kind: 'jet', len: 2, p: 0 }], { song }), b = (x) => x + d / q.spb; q.to(b(5.5)); q.press(0, 'up'); q.to(b(8)); q.press(0, 'down'); q.to(11); is([q.runners[0].splats, q.runners[0].lane], [0, 1], `${song} ${d}: round it and back in at its end`); }
  for (const into of [6.4, 6.9, 7.5, 8.2]) { const q = at(); q.to(5); q.press(0, 'up'); q.to(into); q.press(0, 'down'); let least = 99; while (q.beat < 14) { q.to(q.beat + 0.02); if (of(q.all, 'splat').length) least = Math.min(least, q.runners[0].pos); } near(least, 6, 0.01, 'washed back, walked in at ' + into); q.to(14); const lost = 14 - q.runners[0].pos; near(lost, Math.round(lost), 1e-9, 'whole beats'); ok(lost >= 1 && lost <= 4, 'lost ' + lost); is(q.runners[0].splats, 1); const down = of(q.all, 'splat')[0].beats; ok(down >= 0.45 && down <= 1.55, 'down for ' + down); }
  const b = at().to(5.5); b.debug.set(0, { gut: 1 }); b.press(0, 'boost'); b.to(8); is(b.runners[0].splats, 0, 'a boost goes through');
  const s = bare([{ beat: 5, lane: 1, kind: 'block', p: 0 }, { beat: 5.5, lane: 1, kind: 'jet', len: 3, p: 0 }]).to(12); is([s.runners[0].trips, s.runners[0].splats], [1, 1], 'still in it when the safe moment is over');
  const x = bare([{ beat: 6, lane: 1, kind: 'jet', len: 3, p: 0 }]); x.debug.set(0, { lane: 0 }); x.to(7); x.press(0, 'down'); x.press(0, 'down'); x.to(9); is([x.runners[0].lane, x.runners[0].splats], [2, 0], 'two quick ones hop across it');
});
test('round 2: a throw: in their lane, two beats on; a direct hit, a miss, a poo that stays', () => {
  const go = (dodge) => { const r = bare([]).to(4); r.debug.set(0, { gut: 0.5 }); r.press(0, 'drop'); const d = of(r.events, 'drop')[0]; is([d.p, d.to, d.beat, d.lane], [0, 1, 6, 1]); const t = r.things[1].find((q) => q.id === d.id); is([t.kind, t.state, t.by, t.beat, t.lane, t.from], ['lob', 'there', 0, 6, 1, 4], 'in the air'); near(r.runners[0].gut, T.gutClean, 1e-9); if (dodge) { r.to(5.5); r.press(1, dodge); } r.to(12); return [r, t]; };
  let [r, t] = go(); is(of(r.all, 'splat').map((e) => [e.p, e.by, e.lob, e.beats, e.id]), [[1, 0, true, T.lobHit, t.id]]); near(r.runners[1].pos, 10, 1e-9, 'two beats'); is([t.state, r.runners[1].splats, r.runners[0].hits, r.runners[0].thrown, r.state.gap], ['hit', 1, 1, 1, 2]); near(r.runners[1].smear, T.smear, 1e-9); is(of(r.all, 'miss').length, 0);
  [r, t] = go('up'); is([t.kind, t.state, r.runners[1].splats, r.runners[1].slips], ['poo', 'there', 0, 0]); is(of(r.all, 'miss').map((e) => [e.p, e.by, e.id]), [[1, 0, t.id]]); near(r.runners[1].pos, 12, 1e-9); [r] = go('jump'); is(r.runners[1].splats, 1, 'in the air is no help');
  const b = bare([]).to(4); b.debug.drop(0); b.debug.set(1, { gut: 1 }); b.press(1, 'boost'); b.to(9); is([b.runners[1].splats, of(b.all, 'miss').length], [0, 1], 'a boost runs out from under it');
  for (const [thing, beat] of [[{ beat: 6, kind: 'wall', lane: -1 }, 8], [{ beat: 7, kind: 'flyer', lane: 0 }, 9], [{ beat: 5, kind: 'roller', lane: 2 }, 7], [{ beat: 5, kind: 'jet', lane: 1, len: 2 }, 8]]) { const q = bare([{ p: 1, ...thing }]).to(4); q.debug.drop(0); is(of(q.events, 'drop').map((e) => e.beat), [beat], 'moved on past a ' + thing.kind); }
  const n = bare([{ beat: 6, kind: 'block', lane: 0, p: 1 }, { beat: 6, kind: 'block', lane: 2, p: 1 }]).to(4); n.debug.drop(0); is(of(n.events, 'drop').map((e) => e.beat), [7], 'both ways out shut: moved on');
  let k = 0, hits = 0, races = 0; for (const [name, tr] of TRACKS) for (let seed = 1; seed <= 25; seed++) { const q = createRace({ track: tr, players: P2, seed }); q.debug.auto(0, 3); q.debug.auto(1, PEOPLE.child); races++; while (q.state.phase !== 'over') { q.step(1 / 60); for (const e of of(q.events, 'splat')) if (e.lob) hits++; q.runners.forEach((w, p) => ok(w.finished || w.down && w.speed === 0 || q.things[p].every((t) => t.kind !== 'lob' || t.state === 'hit' || t.beat > w.pos - 0.3), 'one still in the air behind them')); for (const e of of(q.events, 'drop')) { k++; const L = q.things[e.to].filter((t) => t.state === 'there' && t.kind !== 'snack' && t.id !== e.id); ok([-1, 1].some((d) => e.lane + d >= 0 && e.lane + d <= 2 && !L.some((t) => covers(t, e.beat, e.lane + d))), `${name} ${seed}: no lane free beside it at ${e.beat}`); ok(!L.some((t) => ['wall', 'flyer', 'roller'].includes(t.kind) && Math.abs(t.beat - e.beat) <= 1), `${name} ${seed}: too much at once at ${e.beat}`); } } }
  return `${k} throws in ${races} races, ${Math.round(100 * hits / k)}% hit`;
});
test('round 2: a fun run has the new things, and nobody throws', () => { let n = 0; for (const [, tr] of TRACKS) for (let seed = 1; seed <= 10; seed++) { const f = fun(tr, seed, PEOPLE.novice); n += of(f.all, 'splat').length; ok(of(f.all, 'miss').length === 0 && of(f.all, 'splat').every((e) => e.lob === false && e.by === -1), 'a throw'); is([f.r.runners[0].thrown, f.r.runners[0].hits], [0, 0]); } ok(n > 5, 'no jets at all'); return n + ' splats'; });
console.log(`${ran - bad} of ${ran} passed`); process.exitCode = bad ? 1 : 0;
