// The rules, tested:  node poopuzzle/dev/game-test.mjs [word]      only the tests whose name has the word in it
import { createMatch } from '../js/game/index.js';
import { TUNE, CPU } from '../js/game/tune.js';
import { heavy } from '../js/game/well.js';
import { ANIMALS, ANIMAL_IDS, BOARD, CELL } from '../js/core/catalog.js';

const { cols, rows, hidden, unit, spawnCol } = BOARD, only = (process.argv[2] || '').toLowerCase();
let ran = 0, bad = 0;
const test = (name, f) => {
  if (only && !name.toLowerCase().includes(only)) return;
  ran++;
  const t = performance.now();
  try { const note = f(); console.log('ok   ' + name + (note ? '  (' + note + ')' : '') + (performance.now() - t > 1000 ? `  ${((performance.now() - t) / 1000).toFixed(1)} s` : '')); } catch (e) { bad++; console.log('FAIL ' + name + '\n     ' + (e.stack || e).split('\n').slice(0, 3).join('\n     ')); }
};
const ok = (v, what) => { if (!v) throw new Error(what || 'not so'); };
const is = (a, b, what = '') => { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) throw new Error(`${what}: got ${x}, wanted ${y}`); };
const near = (a, b, d, what) => ok(Math.abs(a - b) <= d, `${what}: got ${a}, wanted about ${b}`);

const make = (a = 'hippo', b = 'hippo', more = {}) => createMatch({ players: [{ friend: a }, { friend: b }], seed: 5, ...more });
const play = (...x) => { const m = make(...x); while (m.state.phase !== 'play') m.step(); return m; };
const inAir = (m, p = 0) => { for (let n = 0; n < 900 && !m.boards[p].pair; n++) m.step(); ok(m.boards[p].pair, 'no pair came'); return m.boards[p].pair; };
const until = (m, type, p = 0, seconds = 20) => { for (let n = 0; n < seconds * 60; n++) { m.step(); const e = m.events.find((x) => x.type === type && (x.p === p || x.p === -1)); if (e) return e; } throw new Error('no ' + type + ' in ' + seconds + ' s'); };
const tap = (m, key, p = 0) => { m.press(p, key, true); m.press(p, key, false); m.step(); };
const bottom = (m, p = 0, n = 1) => m.debug.text(p).split('\n').slice(-n);
const sum = (a) => a.reduce((x, y) => x + y, 0);
const of = (list, type, p) => list.filter((e) => e.type === type && (p === undefined || e.p === p));
const placed = (m, col, rot, p = 0) => { const all = []; ok(m.debug.place(p, col, rot), 'could not place'); all.push(...m.events); for (let n = 0; n < 1200 && m.state.phase === 'play' && !m.boards[p].pair; n++) { m.step(); all.push(...m.events); } return all; };

function sound(m) {                                // what must be true of a board at every step
  for (const [p, b] of m.boards.entries()) {
    const seen = new Set();
    for (let c = 0; c < cols; c++) {
      ok(b.h[c] <= rows + hidden, 'too high');
      for (let r = 0; r < rows + hidden; r++) {
        const i = r * cols + c, v = b.cells[i];
        ok((v !== 0) === (r < b.h[c]), `hole or stray: board ${p} column ${c} row ${r}`);
        ok((v !== 0) === (b.ids[i] !== 0), 'a cell without an id, or an id without a cell');
        ok(v === 0 || (v >= 1 && v <= 5) || (v >= 8 && v <= 10), 'an unknown thing in a cell: ' + v);
        if (v) { ok(!seen.has(b.ids[i]), 'an id twice'); seen.add(b.ids[i]); }
      }
      ok(b.wet[c] === 0 || b.h[c] * unit + b.wet[c] <= rows * unit, 'liquid over the top');
      ok(b.dry[c] >= 0 && b.dry[c] <= 1, 'dry out of range');
    }
    ok(Number.isInteger(b.tank) && b.tank >= 0, 'tank ' + b.tank);
    ok(b.danger >= 0 && b.danger <= 1 && b.submerged >= 0 && b.submerged <= 1, 'danger or submerged out of range');
    ok(b.next.length === 2 && b.next.every((x) => x.length === 2 && x[0] >= 1 && x[1] >= 1), 'next');
    ok((b.phase === 'drop') === (b.pair !== null), 'a pair in the air means drop, and drop a pair');
    if (b.pair) {
      const q = b.pair, c2 = q.col + [0, 1, 0, -1][q.rot], r2 = q.row + [1, 0, -1, 0][q.rot];
      ok(q.row >= b.h[q.col] - 1e-6 && c2 >= 0 && c2 < cols && r2 >= b.h[c2] - 1e-6, 'the pair is inside something');
      ok(Math.max(q.row, r2) <= rows + hidden - 1 + 1e-6, 'the pair is over the top');
      ok(!seen.has(q.ida) && !seen.has(q.idb), 'the pair is on the board already');
    }
  }
}
const picture = (m) => JSON.stringify([m.state, m.boards.map((b) => [...b.cells, ...b.ids, ...b.h, ...b.wet, ...new Uint32Array(b.dry.slice().buffer), b.tank, b.aim, b.pair, b.next, b.phase, b.score, b.danger])]);

/* ------------------------------------------------------------------ shape */
test('shape: state, board and api are as the contract says', () => {
  const m = createMatch({ players: [{ friend: 'rabbit', name: 'A', cpu: 0 }, { friend: 'cow', name: 'B', cpu: 1 }], seed: 3 });
  is(Object.keys(m.state).sort(), ['phase', 'round', 'wins', 'winner', 'champion', 'time', 'pairs', 'level'].sort());
  is(Object.keys(m.boards[0]).sort(), ['cols', 'rows', 'hidden', 'cells', 'ids', 'h', 'wet', 'dry', 'tank', 'aim', 'pair', 'next', 'phase', 'chain', 'score', 'sent', 'cleared', 'best', 'danger', 'submerged'].sort());
  const b = m.boards[0];
  ok(b.cells instanceof Uint8Array && b.ids instanceof Int32Array && b.h instanceof Uint8Array && b.wet instanceof Uint16Array && b.dry instanceof Float32Array);
  is([b.cells.length, b.ids.length, b.h.length, b.wet.length, b.dry.length], [84, 84, 6, 6, 6]);
  for (const k of ['step', 'press', 'next']) ok(typeof m[k] === 'function', k);
  for (const k of ['set', 'give', 'queue', 'place', 'run', 'auto', 'clone', 'text']) ok(typeof m.debug[k] === 'function', k);
  is([m.players[0].friend, m.players[1].name, m.seed], ['rabbit', 'B', 3]);
  const q = inAir(m);
  is(Object.keys(q).sort(), ['col', 'row', 'rot', 'a', 'b', 'ida', 'idb', 'land', 'lockT'].sort());
  const { events, boards, state } = m; m.debug.run(1);
  ok(m.events === events && m.boards === boards && m.state === state, 'the same objects for the whole match');
});
test('shape: survives poor options', () => { createMatch(); createMatch({ players: [{ friend: 'nobody' }, null] }).debug.run(5); });

/* ------------------------------------------------------------------ the count-in, the pair */
test('count-in: 3, 2, 1, go, about 2.4 s', () => {
  const m = make(), got = []; let n = 0;
  while (m.state.phase === 'ready') { m.step(); n++; got.push(...m.events.map((e) => e.type + (e.n || ''))); }
  is(got.slice(0, 4), ['count3', 'count2', 'count1', 'go']); near(n / 60, 2.4, 0.05, 'seconds');
});
test('pair: enters at the spawn column on the first hidden row, partner above', () => {
  const m = make(), first = JSON.stringify(m.boards[0].next[0]); until(m, 'spawn'); const q = m.boards[0].pair;
  is([q.col, q.row, q.rot, q.lockT], [spawnCol, rows, 0, 0]); is(m.boards[0].next.length, 2); is([q.a, q.b], JSON.parse(first)); is(q.land, [[2, 0], [2, 1]]);
});
test('pair: both players are dealt the same pairs in the same order', () => {
  const m = play(), got = [[], []];
  for (let n = 0; n < 60 * 90 && got[0].length < 12; n++) { m.step(); for (const p of [0, 1]) if (of(m.events, 'spawn', p).length) { const q = m.boards[p].pair; got[p].push([q.a, q.b]); m.boards[p].pair && m.press(p, p ? 'left' : 'right', n & 1); } }
  const k = Math.min(got[0].length, got[1].length); ok(k >= 6, 'too few'); is(got[0].slice(0, k), got[1].slice(0, k));
});
test('pair: colours option', () => { for (const colours of [3, 5]) { const m = play('cow', 'cow', { colours }), s = new Set(); for (let k = 0; k < 60; k++) { m.debug.set(0, []); s.add(inAir(m).a); tap(m, 'drop'); } is([...s].sort(), [1, 2, 3, 4, 5].slice(0, colours)); } });
test('move: left and right, stops at the walls and at a stack', () => {
  const m = play(); inAir(m); tap(m, 'left'); is(of(m.events, 'move', 0), [{ type: 'move', p: 0, dir: -1 }]); is(m.boards[0].pair.col, 1);
  tap(m, 'left'); tap(m, 'left'); is(m.boards[0].pair.col, 0); is(of(m.events, 'move').length, 0);
  for (let k = 0; k < 7; k++) tap(m, 'right'); is(m.boards[0].pair.col, 5);
  m.debug.set(0, ['RY....', ...Array(12).fill('RYGBRY')].map((r, i) => (i === 0 ? 'RY....' : r))); // columns 0 and 1 reach the hidden row
  const q = m.boards[0].pair; for (let k = 0; k < 6; k++) tap(m, 'left'); is(q.col, 2);
});
test('move: held keys repeat, release stops, the other key takes over', () => {
  const m = play(); inAir(m); m.press(0, 'right', true); m.step(); is(m.boards[0].pair.col, 3);
  m.debug.run(TUNE.repeatDelay - 0.05); is(m.boards[0].pair.col, 3); m.debug.run(0.05 + TUNE.repeatEvery * 2); is(m.boards[0].pair.col, 5);
  m.press(0, 'left', true); m.step(); is(m.boards[0].pair.col, 4); m.press(0, 'left', false); m.debug.run(0.3); is(m.boards[0].pair.col, 5);
  m.press(0, 'right', false); tap(m, 'left'); m.debug.run(0.5); is(m.boards[0].pair.col, 4);
});
test('move: a key still held is ready for the next pair', () => {
  const m = play(); inAir(m); m.press(0, 'right', true); m.press(0, 'drop', true); m.step(); inAir(m); m.debug.run(0.3); is(m.boards[0].pair.col, 5);
});
test('turn: four turns each way come back', () => {
  for (const [key, want] of [['cw', [1, 2, 3, 0]], ['ccw', [3, 2, 1, 0]]]) { const m = play(); inAir(m); m.debug.run(0.5); const got = []; for (let k = 0; k < 4; k++) { tap(m, key); is(of(m.events, 'turn')[0].kicked, false); got.push(m.boards[0].pair.rot); } is(got, want); is(m.boards[0].pair.col, 2); }
});
test('turn: kicks one cell off a wall and off a stack', () => {
  const m = play(); inAir(m); for (let k = 0; k < 3; k++) tap(m, 'right'); tap(m, 'cw');
  is(of(m.events, 'turn')[0].kicked, true); is([m.boards[0].pair.col, m.boards[0].pair.rot], [4, 1]);
  const n = play(); inAir(n); n.debug.set(0, Array(13).fill('...R..').map((r, i) => (i % 2 ? r : '...Y..'))); tap(n, 'cw');
  is(of(n.events, 'turn')[0].kicked, true); is([n.boards[0].pair.col, n.boards[0].pair.rot], [1, 1]);
});
test('turn: kicks up off the floor of the well', () => {
  const m = play(); const q = inAir(m); tap(m, 'cw'); while (q.lockT === 0) m.step(); is(q.row, 0); tap(m, 'cw'); is([q.rot, q.row], [2, 1]); is(of(m.events, 'turn')[0].kicked, true);
});
test('turn: in a one-cell-wide slot the two change places', () => {
  const m = play(); const q = inAir(m); m.debug.set(0, Array(13).fill(0).map((_, i) => (i % 2 ? '.R.R..' : '.Y.Y..')));
  m.debug.run(0.6); const row = q.row; tap(m, 'cw'); is([q.col, q.rot], [2, 2]); near(q.row, row + 1, 0.1, 'row'); tap(m, 'cw'); is([q.col, q.rot], [2, 0]); near(q.row, row, 0.15, 'row back'); sound(m);
});
test('drop: soft is faster, hard is at once', () => {
  const m = play(), q = inAir(m); m.debug.run(0.5); const slow = rows - q.row; near(slow, TUNE.fallStart * 0.5, 0.05, 'fall'); m.press(0, 'down', true); const r = q.row, ev = m.debug.run(0.3);
  near(r - q.row, TUNE.softSpeed * 0.3, 0.1, 'soft'); ok(of(ev, 'soft', 0).length >= 4, 'soft events'); m.press(0, 'down', false);
  const id = q.ida; tap(m, 'drop'); ok(of(m.events, 'drop', 0)[0].rows > 0); is(of(m.events, 'lock', 0)[0].cells, [{ id, col: 2, row: 0 }, { id: q.idb, col: 2, row: 1 }]); is(m.boards[0].ids[2], id);
});
test('drop: down must be pressed again for the next pair', () => {
  const m = play(); inAir(m); m.press(0, 'down', true); m.step(); m.press(0, 'drop', true); m.step(); const q = inAir(m); m.debug.run(0.5); ok(q.row > rows - 1, 'it is still falling fast');
});
test('lock: after the delay, moves start it again but not for ever', () => {
  const m = play(), q = inAir(m); m.press(0, 'down', true); while (q.row > 0) m.step(); m.press(0, 'down', false); m.step();
  let n = 0; while (m.boards[0].pair === q) { m.step(); n++; } near(n / 60, TUNE.lockDelay, 0.05, 'delay');
  const w = inAir(m); m.press(0, 'down', true); while (w.lockT === 0) m.step(); m.press(0, 'down', false); n = 0;
  while (m.boards[0].pair === w && n < 1200) { if (n % 6 === 0) tap(m, n % 12 ? 'left' : 'right'); else m.step(); n++; } ok(n > 60 && n < 60 * 6, 'held up ' + n / 60 + ' s');
});
test('lock: no way of pressing holds a pair up for ever', () => {
  let worst = 0; const keys = ['left', 'right', 'cw', 'ccw'];
  for (let s = 0; s < 40; s++) {
    const m = play('cow', 'cow', { seed: s, speed: 3 }); m.debug.set(0, ['.R....', '.Y.G..', '.R.Y..', 'YG.R.G', 'RY.G.B']); const q = inAir(m); let n = 0, x = s * 7919 + 1;
    while (m.boards[0].pair === q && n < 6000) { x = (x * 48271) % 2147483647; m.press(0, s < 8 ? keys[s % 4] : keys[x % 4], true); m.press(0, s < 8 ? keys[(s >> 1) % 4] : keys[(x >> 5) % 4], true); m.step(); n++; }
    worst = Math.max(worst, n); ok(n < 60 * 20, 'seed ' + s + ' held it up');
  }
  return `the longest ${(worst / 60).toFixed(1)} s`;
});
test('lock: the unsupported bite falls on its own', () => {
  const m = play(); inAir(m); m.debug.set(0, ['...Y..', '...B..', '...Y..']); const q = m.boards[0].pair, idb = q.idb; ok(m.debug.place(0, 3, 3)); const ev = m.events;
  is(of(ev, 'lock')[0].cells.map((c) => [c.col, c.row]), [[3, 3], [2, 3]]); const f = of(ev, 'fall')[0]; is(f.moves, [{ id: idb, col: 2, from: 3, to: 0 }]); ok(f.time > 0.1 && f.time < 0.5); is(m.boards[0].phase, 'settle'); sound(m);
});
test('land: says where both would come to rest, whatever way they are turned', () => {
  const m = play(); inAir(m); m.debug.set(0, ['...Y..', '...B..']);
  for (const [n, want] of [[0, [[2, 0], [2, 1]]], [1, [[2, 0], [3, 2]]], [2, [[2, 1], [2, 0]]], [3, [[2, 0], [1, 0]]]]) { is(m.boards[0].pair.rot, n); is(m.boards[0].pair.land, want, 'rot ' + n); tap(m, 'cw'); }
});

/* ------------------------------------------------------------------ digestion */
test('digest: four go, three do not, corners do not count', () => {
  const m = play(); inAir(m); m.debug.queue(0, [['R', 'Y'], ['R', 'Y']]); m.debug.set(0, ['RR....']); let ev = placed(m, 5, 0); is(of(ev, 'digest').length, 0);
  m.debug.set(0, ['.R....', 'RYR...']); ev = placed(m, 5, 0); is(of(ev, 'digest').length, 0);
  m.debug.set(0, ['RRR...']); m.debug.queue(0, [['R', 'Y']]); const q = m.boards[0].pair; q.a = 1; q.b = 2; ev = placed(m, 3, 0);
  const d = of(ev, 'digest', 0); is(d.length, 1); is([d[0].step, d[0].groups.length, d[0].groups[0].food, d[0].groups[0].cells.length, d[0].units, d[0].col, d[0].row], [1, 1, 1, 4, 2, 1.5, 0]);
  is(bottom(m, 0, 2), ['......', '...Y..']); is(m.boards[0].cleared, 4); ok(m.boards[0].score >= 40); is(of(ev, 'chainend', 0).map((e) => [e.steps, e.units]), [[1, 2]]);
});
test('digest: two groups go at the same moment', () => {
  const m = play(); inAir(m); m.debug.set(0, ['RRR.GG', '....GY']); Object.assign(m.boards[0].pair, { a: 1, b: 3 }); m.debug.set(0, ['...GGG', 'RRR.YY']);
  Object.assign(m.boards[0].pair, { a: 1, b: 3 }); m.debug.set(0, ['....GG', 'RRR.GY']); const ev = placed(m, 3, 0), d = of(ev, 'digest', 0); is(d.length, 1); is(d[0].groups.length, 2); is(d[0].units, 6);
});
test('chain: steps, multipliers and what falls', () => {
  const m = play(); inAir(m); m.debug.set(0, ['Y.....', 'RYYY..', 'RRB...'].map((x) => x)); // R falls out from under Y
  m.debug.set(0, ['Y.....', 'R.....', 'R.....', 'RYYY..']); Object.assign(m.boards[0].pair, { a: 1, b: 2 });
  m.debug.set(0, ['Y.....', 'R.....', 'R.....', 'R.YYY.']); const ev = placed(m, 1, 0), d = of(ev, 'digest', 0);
  is(d.map((e) => e.step), [1, 2]); is(d[1].groups[0].cells.length, 5); is(d.map((e) => e.units), [2, 3 * TUNE.chainMult[1]]); is(of(ev, 'chainend', 0)[0].steps, 2); is(m.boards[0].best, 2);
  ok(of(ev, 'fall', 0).length >= 1); is(m.boards[0].chain, 0); is(bottom(m)[0], '......');
});
test('hit: crust goes in one, a cube cracks and then goes', () => {
  const m = play(); inAir(m); m.debug.set(0, ['#O....', 'RRR.#.']); Object.assign(m.boards[0].pair, { a: 1, b: 2 }); let ev = placed(m, 3, 0);
  is(of(ev, 'hit', 0).map((e) => [e.col, e.row, e.kind, e.gone]).sort(), [[0, 1, 'crust', true], [1, 1, 'cube', false], [4, 0, 'crust', true]]); is(bottom(m)[0], '.o.Y..');
  m.debug.set(0, ['.o....', 'RRR...']); Object.assign(m.boards[0].pair, { a: 1, b: 2 }); ev = placed(m, 3, 0); is(of(ev, 'hit', 0).map((e) => [e.kind, e.gone]), [['cube', true]]); is(bottom(m)[0], '...Y..');
});

/* ------------------------------------------------------------------ what is sent */
const four = (m, p = 0) => { inAir(m, p); m.debug.set(p, ['RRR...']); Object.assign(m.boards[p].pair, { a: 1, b: 2 }); return placed(m, 3, 0, p); };
test('send: times the friend\'s mult, and odd parts are carried to the next', () => {
  for (const id of ANIMAL_IDS) { const m = play(id, 'cow'); let got = 0; for (let k = 0; k < 5; k++) got += sum(of(four(m), 'digest', 0).map((e) => e.units)); near(got, 10 * ANIMALS[id].attack.mult, 1, id); ok(m.state.time < TUNE.heavyFrom, 'too late in the round to compare'); }
});
test('send: cancels the own tank first, unit for unit', () => {
  const m = play(); m.debug.give(0, 1); let ev = four(m); is(of(ev, 'offset', 0)[0].units, 1); is(of(ev, 'send', 0)[0].units, 1); is(m.boards[0].tank, 0);
  m.debug.give(0, 9); const was = m.boards[1].sent; ev = four(m); is(of(ev, 'offset', 0)[0].units, 2); is(of(ev, 'send', 0).length, 0); is(m.boards[0].tank, 7); is(m.boards[1].sent, was);
});
test('send: an attack is aimed at the column opposite', () => {
  const m = play('elephant', 'cow'); inAir(m); inAir(m, 1); m.debug.set(0, ['...RRR', '......']); m.debug.set(0, ['R.....', 'R.....', 'R.....']); Object.assign(m.boards[0].pair, { a: 1, b: 2 }); ok(m.debug.place(0, 0, 0)); const e = until(m, 'send'); is([e.to, e.col], [1, 5]); is(m.boards[1].aim, 5);
  const n = play('goose', 'cow'); const ev = four(n); is(of(ev, 'send', 0)[0].col, -1); is(n.boards[1].aim, -1);
});
test('send: more as the round goes on', () => { is(heavy(0), 1); is(heavy(TUNE.heavyFrom), 1); ok(heavy(90) > 2 && heavy(120) > heavy(90)); });

/* ------------------------------------------------------------------ the pour */
const pourOn = (from, units, col, set = [], more = {}) => { const m = play('cow', 'cow', more); inAir(m); m.debug.set(0, set); m.debug.give(0, units, from, col); is(m.boards[0].tank, units); Object.assign(m.boards[0].pair, { a: 1, b: 2 }); ok(m.debug.place(0, 5, 0)); const e = until(m, 'pour'); return { m, e }; };
test('pour: after a turn that digested nothing, before the next pair', () => {
  const m = play(); m.debug.give(0, 8); const ev = four(m); is(of(ev, 'pour', 0).length, 0); is(m.boards[0].tank, 6);
  const e2 = placed(m, 0, 0), kinds = e2.filter((e) => e.p === 0 && ['lock', 'pour', 'spawn'].includes(e.type)).map((e) => e.type); is(kinds, ['lock', 'pour', 'spawn']); is(of(e2, 'pour', 0)[0].units, 6); is(m.boards[0].tank, 0);
});
test('pour: at most pourMax a turn, the rest waits', () => { const { m, e } = pourOn('hippo', TUNE.pourMax + 10, 2); is(e.units, TUNE.pourMax); is(sum(e.cols), e.units); inAir(m); is(m.boards[0].tank, 10); });
test('pour: aim lands on its column, a big one on the neighbours too', () => {
  is(pourOn('penguin', 6, 1).e.cols, [0, 6, 0, 0, 0, 0]); const { e } = pourOn('penguin', 24, 1); ok(e.cols[1] > e.cols[0] && e.cols[0] > 0 && e.cols[2] > 0 && e.cols[4] === 0 && e.cols[5] === 0, e.cols + ''); is([e.kind, e.from], ['wet', 'penguin']);
});
test('pour: even is even, scatter is by chance but the same for a seed', () => {
  is(pourOn('hippo', 24, 1).e.cols, [4, 4, 4, 4, 4, 4]); const a = pourOn('goose', 12, 1).e.cols, b = pourOn('goose', 12, 1).e.cols; is(a, b); const s = new Set(); for (let k = 0; k < 8; k++) s.add(pourOn('goose', 12, 1, [], { seed: k }).e.cols + ''); ok(s.size > 4, 'always the same');
});
test('pour: the tank empties as the liquid comes down', () => { const { m, e } = pourOn('hippo', 24, 2); m.debug.run(e.time / 2); near(m.boards[0].tank, 12, 7, 'half way'); near(sum(m.boards[0].wet) + m.boards[0].tank, 24, 0, 'nothing lost'); });
test('pour: pellets are crusts, one for every 4 units, the rest stays', () => {
  const { m, e } = pourOn('bird', TUNE.pelletUnits * 2 + 3, 1); is(e.units, TUNE.pelletUnits * 2); is(m.boards[0].tank, 3); const l = [until(m, 'land'), until(m, 'land')]; is(l.map((x) => [x.col, x.row, x.kind]), [[1, 0, 'crust'], [1, 1, 'crust']]); is(m.boards[0].ids[1], l[0].id); is(m.boards[0].cells[1], CELL.crust); sound(m);
});
test('pour: pellets by chance fall in different columns', () => { const { e } = pourOn('rabbit', TUNE.pelletUnits * 6, 1); is(e.cols, Array(6).fill(TUNE.pelletUnits)); });
test('pour: cubes, and too little for one stays in the tank', () => {
  const { m, e } = pourOn('wombat', TUNE.cubeUnits + 1, 4); is([e.kind, e.units, e.cols[4]], ['cubes', TUNE.cubeUnits, TUNE.cubeUnits]); is(m.boards[0].cells[4], CELL.cube);
  const n = play('cow', 'cow'); inAir(n); n.debug.give(0, TUNE.cubeUnits - 1, 'wombat'); is(of(placed(n, 0, 0), 'pour', 0).length, 0); is(n.boards[0].tank, TUNE.cubeUnits - 1);
});
test('pour: what will not fit stays in the tank', () => {
  const full = Array(11).fill(0).map((_, i) => (i % 2 ? 'RYGBRY' : 'GBRYGB')); const m = play(); inAir(m); m.debug.set(0, full.map((r) => r.slice(0, 5) + '.')); m.debug.give(0, 40, 'hippo'); Object.assign(m.boards[0].pair, { a: 5, b: 5 });
  ok(m.debug.place(0, 5, 0)); until(m, 'pour'); inAir(m); sound(m); near(sum(m.boards[0].wet), 40 - m.boards[0].tank, 0, 'kept'); ok(m.boards[0].tank === 0 || sum(m.boards[0].wet) > 0);
  const n = play(); inAir(n); n.debug.set(0, ['RYGBRY', ...full]); n.debug.give(0, 9, 'hippo'); ok(n.debug.place(0, 5, 0)); n.debug.run(0.5); is(n.boards[0].tank, 9);
});

/* ------------------------------------------------------------------ liquid */
const still = (m, s = 2) => m.debug.run(s);
test('liquid: runs into the valley and finds its level', () => {
  const { m } = pourOn('elephant', 20, 1, ['.R....', 'RY..GB', 'GR..YR']); still(m, 1.6); const b = m.boards[0], top = [2, 3].map((c) => b.h[c] * unit + b.wet[c]); ok(b.wet[2] > 0 && b.wet[3] > 0, 'dry valley'); near(top[0], top[1], 1, 'level'); is(b.wet[1], 0);
});
test('liquid: spills over into the next valley when the first is full', () => {
  const { m } = pourOn('elephant', 24, 0, ['.R....', '.Y....']); still(m, 1.6); const b = m.boards[0]; ok(b.wet[0] >= 8 && sum([b.wet[2], b.wet[3], b.wet[4]]) > 4, [...b.wet] + ''); ok(b.wet[0] + 0 <= 10, 'heaped');
});
test('liquid: a bite falls through it, slower, and lifts it', () => {
  const m = play(); const q = inAir(m); m.debug.set(0, Array(8).fill('444444')); m.debug.run(0); const before = sum(m.boards[0].wet); is(before, 192); q.row = 7; m.step(); ok(m.boards[0].submerged > 0.4); const r = q.row; m.debug.run(0.5); near(r - q.row, TUNE.fallStart * TUNE.wetDrag * 0.5, 0.05, 'drag');
  tap(m, 'drop'); is([m.boards[0].cells[2], m.boards[0].cells[8]].every((v) => v > 0), true); is(sum(m.boards[0].wet), before); m.debug.run(0.5); near(m.boards[0].h[2] * unit + m.boards[0].wet[2], m.boards[0].wet[0], 1, 'level again');
});
test('liquid: splash when a bite goes in, once each', () => {
  const m = play(); inAir(m); m.debug.set(0, ['4444..']); const q = m.boards[0].pair; tap(m, 'cw'); m.press(0, 'down', true); const ev = m.debug.run(2); is(of(ev, 'splash', 0).map((e) => [e.col, e.row]).slice(0, 2), [[2, 0], [3, 0]]); is(of(ev, 'splash', 0).length, 2); ok(q);
  const n = play(); inAir(n); n.debug.set(0, ['444444', '444444']); tap(n, 'drop'); is(of(n.events, 'splash', 0).length, 2, 'a dropped pair: both go in');
});
test('liquid: never stops a pair from entering', () => { const m = play(); inAir(m); m.debug.set(0, Array(12).fill('444444')); ok(m.debug.place(0, 0, 0)); m.debug.run(1.2); ok(m.boards[0].pair, 'no pair'); is(m.state.phase, 'play'); sound(m); });
test('liquid: over the brim goes back up the pipe', () => { const m = play(); inAir(m); m.debug.set(0, Array(12).fill('444444')); ok(m.debug.place(0, 0, 0)); is(m.boards[0].tank, 8); is(sum(m.boards[0].wet), 280); });
test('dry: a cell of liquid becomes a crust after dryTime, sooner for a cow, later for a penguin', () => {
  const time = (id) => { const m = play('cow', 'cow', { speed: 0.01 }); inAir(m); m.debug.give(0, 0, id); m.debug.set(0, ['444444']); let half = 0; const t = m.state.time; for (let n = 0; n < 3000; n++) { m.step(); if (n === 60) half = m.boards[0].dry[0]; const e = of(m.events, 'skin', 0)[0]; if (e) { is([e.row, m.boards[0].cells[e.col], m.boards[0].ids[e.col] === e.id], [0, CELL.crust, true]); ok(half > 0 && half < 1); return m.state.time - t; } } throw new Error('never'); };
  for (const id of ['goose', 'cow', 'penguin']) near(time(id), TUNE.dryTime * ANIMALS[id].attack.dry, 0.1, id);
});
test('dry: deep liquid sets faster at the bottom', () => { const time = (n) => { const m = play('cow', 'cow', { speed: 0.01 }); inAir(m); m.debug.give(0, 0, 'goose'); m.debug.set(0, Array(n).fill('444444')); const t = m.state.time; until(m, 'skin'); return m.state.time - t; }; near(time(4), TUNE.dryTime / (1 + 3 * TUNE.dryDeep), 0.1, 'four deep'); });
test('dry: waits for a bite that is in the way', () => { const m = play('cow', 'cow', { speed: 0.01 }); const q = inAir(m); m.debug.set(0, ['444444', '444444']); q.row = 0.4; m.debug.run(TUNE.dryTime * 1.2); sound(m); is(m.boards[0].h[2], 0); ok(m.boards[0].h[0] > 0); is(m.boards[0].dry[2], 1); });
test('dry: a film wears away and leaves nothing', () => { const m = play('cow', 'cow', { speed: 0.01 }); inAir(m); m.debug.set(0, ['222222']); const ev = m.debug.run(TUNE.filmTime + 0.2); is(sum(m.boards[0].wet), 6); m.debug.run(TUNE.filmTime); is(sum(m.boards[0].wet), 0); is(of(ev, 'skin').length, 0); is(sum(m.boards[0].h), 0); });
const flushTest = (set, col) => { const m = play('cow', 'cow', { speed: 0.01 }); inAir(m); m.debug.set(0, set); Object.assign(m.boards[0].pair, { a: 1, b: 2 }); const was = sum(m.boards[0].wet), ev = placed(m, col, 0); return { m, was, f: of(ev, 'flush', 0) }; };
test('flush: a four in a puddle drains it, three units a touching bite', () => {
  const { m, was, f } = flushTest(['.444..', '.444..', '.444..', '.444..', '.444..', '4RRR44'.replace(/4/g, '.')], 0); is(f.length, 1); const took = f[0].units; near(took, 3 * TUNE.flushPerBite, 0, 'three bites under it, one bone dry'); is(sum(m.boards[0].wet), was - took); is(f[0].cols, [f[0].cols[0], f[0].cols[1]]); sound(m);
});
test('flush: beside it counts, another pool does not', () => {
  const m = play('cow', 'cow', { speed: 0.01 }); inAir(m); const four = () => Object.assign(m.boards[0].pair, { a: 1, b: 2 });
  m.debug.set(0, ['....G.', '....G4', 'RRR.G4']); four(); is(of(placed(m, 3, 0), 'flush', 0).length, 0);
  m.debug.set(0, ['...R..', '...R.B', '...R4Y', '...GGB']); four(); const f = of(placed(m, 3, 0), 'flush', 0); is(f.map((e) => [e.units, e.cols]), [[TUNE.flushPerBite, [4, 4]]]);
});
test('flush: times the chain step', () => {
  const m = play('cow', 'cow', { speed: 0.01 }); inAir(m); m.debug.set(0, ['Y.....', 'R.....', 'R.....', 'R.YYY.']); m.boards[0].wet[5] = 40; Object.assign(m.boards[0].pair, { a: 1, b: 2 }); const ev = placed(m, 1, 0), f = of(ev, 'flush', 0); ok(f.length >= 1 && f.at(-1).units >= 2 * TUNE.flushPerBite && f.at(-1).units % (2 * TUNE.flushPerBite) === 0, JSON.stringify(f));
});

/* ------------------------------------------------------------------ losing, the match */
const kill = (m, p) => { inAir(m, p); m.debug.set(p, Array(12).fill(0).map((_, i) => (i % 2 ? '..R...' : '..Y...'))); ok(m.debug.place(p, spawnCol, 0)); };
test('lose: when the next pair cannot get in', () => {
  const m = play(); kill(m, 0); const e = until(m, 'roundover'); is(e.winner, 1); is(of(m.events, 'dead').map((x) => x.p), [0]); is([m.state.phase, m.state.winner, m.state.wins, m.boards[0].phase, m.boards[0].danger], ['roundover', 1, [0, 1], 'dead', 1]);
  const n = play(); inAir(n); n.debug.set(0, Array(11).fill(0).map((_, i) => (i % 2 ? '..R...' : '..Y...'))); Object.assign(n.boards[0].pair, { a: 3, b: 4 }); ok(n.debug.place(0, 0, 0)); n.debug.run(1); is(n.state.phase, 'play', 'eleven high is not lost');
});
test('lose: both at once is a draw, played again', () => { const m = play(); inAir(m); inAir(m, 1); const c = [0, 1]; for (const p of c) { m.debug.set(p, Array(12).fill(0).map((_, i) => (i % 2 ? '..R...' : '..Y...'))); m.press(p, 'drop', true); } is(until(m, 'roundover').winner, -1); is(m.state.wins, [0, 0]); m.next(); is([m.state.phase, m.state.round, m.state.winner], ['ready', 1, null]); });
test('danger: goes up with the stack, on and off', () => {
  const m = play(); inAir(m); m.step(); is(m.boards[0].danger, 0); m.debug.set(0, Array(10).fill(0).map((_, i) => (i % 2 ? 'RYGBRY' : 'GBRYGB'))); m.step(); is(of(m.events, 'dangeron', 0).length, 1); ok(m.boards[0].danger > 0.6); m.debug.set(0, []); m.step(); is(of(m.events, 'dangeroff', 0).length, 1);
});
test('match: rounds, next(), champion, over', () => {
  const m = play(); m.next(); is(m.state.phase, 'play', 'next does nothing in play'); kill(m, 0); until(m, 'roundover'); const h = picture(m); m.debug.run(1); is(picture(m), h, 'nothing moves after the round'); m.next();
  is([m.state.phase, m.state.round, m.state.wins], ['ready', 2, [0, 1]]); is(sum(m.boards[0].h) + m.boards[0].tank, 0); while (m.state.phase === 'ready') m.step(); kill(m, 0); until(m, 'roundover'); is(m.state.champion, 1); m.next(); is(m.state.phase, 'over'); m.step(); is(m.events, [{ type: 'over', p: 1, champion: 1 }]); m.next(); m.step(); is([m.state.phase, m.events.length], ['over', 0]);
});
test('match: the wins option', () => { const m = play('cow', 'cow', { wins: 1 }); kill(m, 1); until(m, 'roundover'); m.next(); is([m.state.phase, m.state.champion], ['over', 0]); });
test('speed: pairs fall faster by pairs locked, the same for both', () => {
  const m = play(); let e; const fall = (p) => { const q = inAir(m, p); const r = q.row; m.debug.run(0.2); return r - q.row; };
  const slow = fall(0); for (let k = 0; k < TUNE.pairsPerLevel * 3; k++) { m.debug.set(0, []); inAir(m); tap(m, 'drop'); e = of(m.events, 'speed')[0] || e; } is([m.state.level, e.level, m.state.pairs], [3, 3, TUNE.pairsPerLevel * 3]); m.debug.set(0, []); inAir(m); m.debug.set(1, []); const f = fall(0); near(f / slow, TUNE.fallGrow ** 3, 0.2, 'faster');
});
test('press: ignored outside play, for the computer, and when it is nonsense', () => {
  const m = createMatch({ players: [{ friend: 'cow' }, { friend: 'cow', cpu: 1 }] }); m.press(0, 'left', true); m.press(0, 'left', false); m.press(3, 'left', true); m.press(0, 'fly', true); inAir(m); inAir(m, 1); m.step(); is(m.boards[0].pair.col, 2); m.press(1, 'drop', true); m.step(); ok(m.boards[1].pair);
});

/* ------------------------------------------------------------------ debug, determinism */
test('debug: set and text agree, clone goes its own way', () => {
  const m = play(); inAir(m); const lines = ['2.....', '4#...4', 'RYGBPO', 'oRYGBP']; m.debug.set(0, lines); is(bottom(m, 0, 4), lines); m.debug.auto(0, 3); m.debug.auto(1, 2); m.debug.run(20); const c = m.debug.clone(); is(picture(c), picture(m)); m.debug.run(20); ok(picture(c) !== picture(m)); c.debug.run(20); is(picture(c), picture(m)); sound(m);
});
test('debug: queue', () => { const m = play(); inAir(m); m.debug.queue(0, [['R', 'R'], [2, 3], ['B', 'P']]); is(m.boards[0].next, [[1, 1], [2, 3]]); tap(m, 'drop'); inAir(m); is(m.boards[0].next, [[2, 3], [4, 5]]); });
test('determinism: same seed and presses, the same boards to the last bit', () => {
  const run = () => { const m = make('goose', 'rabbit', { seed: 77 }), keys = ['left', 'right', 'down', 'cw', 'ccw', 'drop'], out = []; let x = 12345; for (let n = 0; n < 60 * 120; n++) { x = (x * 48271) % 2147483647; if (x % 5 === 0) m.press(x & 1, keys[(x >> 4) % 6], !!((x >> 9) & 1)); m.step(1 / 60); if (n % 60 === 0) { sound(m); out.push(picture(m)); } if (m.state.phase === 'roundover') m.next(); } return out.join(); }; is(run() === run(), true);
  const cpu = (seed) => { const m = createMatch({ players: [{ friend: 'cow', cpu: 3 }, { friend: 'goose', cpu: 2 }], seed }); m.debug.run(90); return picture(m); }; is(cpu(4) === cpu(4), true); ok(cpu(4) !== cpu(5), 'the seed does nothing');
});
test('determinism: neither side has the advantage', () => {
  const m = make('goose', 'goose', { seed: 9 }), at = [0, 0, 1, 3, 5]; let both = 0, poured = 0;      // both press the same: each colour goes to its own column
  for (let n = 0; n < 60 * 90 && m.state.phase !== 'roundover'; n++) {
    m.step(); both += of(m.events, 'send', 0).length; poured += of(m.events, 'pour', 0).length;
    is([...m.boards[0].cells, ...m.boards[0].wet, m.boards[0].tank], [...m.boards[1].cells, ...m.boards[1].wet, m.boards[1].tank], 'step ' + n);
    if (n % 6) continue;
    for (const p of [0, 1]) { const q = m.boards[p].pair; if (!q) continue; const key = q.col < at[q.a] ? 'right' : q.col > at[q.a] ? 'left' : 'drop'; m.press(p, key, true); m.press(p, key, false); }
  }
  if (m.state.phase === 'roundover') is(m.state.winner, -1);
  ok(both > 3 && poured > 0, 'nothing was sent: ' + both); return `${both} attacks and ${poured} pours each way, ${m.state.time.toFixed(0)} s`;
});

/* ------------------------------------------------------------------ the computer */
test('computer: a human pace, only the six presses', () => {
  for (const level of [1, 2, 3]) {
    const m = createMatch({ players: [{ friend: 'cow', cpu: level }, { friend: 'cow' }], seed: 8 }); let last = -9, close = 9, first = 9, born = 0;
    for (let n = 0; n < 60 * 40 && m.state.phase !== 'roundover'; n++) { m.step(); for (const e of m.events) { if (e.p !== 0) continue; if (e.type === 'spawn') { born = n; last = -99; } if (['move', 'turn', 'drop'].includes(e.type)) { if (last < 0) first = Math.min(first, (n - born) / 60); else close = Math.min(close, (n - last) / 60); last = n; } } }
    ok(close >= CPU[level].hop * 0.7, `level ${level}: ${close} s between presses`); ok(first >= CPU[level].look * 0.75, `level ${level}: ${first} s to look`);
  }
});
test('time: two computers, under 1 ms a step', () => {
  let ms = 0, n = 0; const all = [];
  for (let k = 0; k < 4; k++) { const m = createMatch({ players: [{ friend: ANIMAL_IDS[k], cpu: 3 }, { friend: ANIMAL_IDS[7 - k], cpu: 3 }], seed: 50 + k }); for (let i = 0; i < 60 * 100 && m.state.phase !== 'over'; i++) { const t = performance.now(); m.step(1 / 60); const d = performance.now() - t; ms += d; n++; all.push(d); if (m.state.phase === 'roundover') m.next(); } }
  all.sort((a, b) => a - b); const p999 = all[Math.floor(all.length * 0.999)]; ok(ms / n < 0.2, 'average ' + ms / n); ok(p999 < 1, '99.9% ' + p999); return `average ${(ms / n * 1000).toFixed(0)} us, 99.9% under ${p999.toFixed(2)} ms, worst ${all.at(-1).toFixed(2)} ms`;
});
test('matches: 200 computer matches, checked every step', () => {
  let rounds = 0, time = 0; const long = [], had = new Set();
  for (let k = 0; k < 200; k++) {
    const m = createMatch({ players: [{ friend: ANIMAL_IDS[k % 8], cpu: 1 + (k % 3) }, { friend: ANIMAL_IDS[(k * 5 + (k >> 3)) % 8], cpu: 1 + ((k >> 2) % 3) }], seed: 4000 + k, colours: k % 10 === 9 ? 5 : 4 }); let quiet = 0;
    for (let n = 0; m.state.phase !== 'over'; n++) {
      ok(n < 60 * 1500, `match ${k} does not end`); m.step(1 / 60); sound(m); quiet = m.events.length ? 0 : quiet + 1; ok(quiet < 60 * 15, `match ${k} is stuck`); for (const e of m.events) had.add(e.type);
      if (m.state.phase === 'roundover') { rounds++; time += m.state.time; long.push(m.state.time); m.next(); }
    }
    m.step(); is(m.events.map((e) => e.type), ['over']); had.add('over');
    for (const s of m.stats) ok(s.flushed + s.dried + s.evaporated <= s.poured + 1e-9, 'liquid from nowhere');
  }
  is(['count', 'go', 'spawn', 'move', 'turn', 'soft', 'drop', 'lock', 'fall', 'digest', 'hit', 'offset', 'send', 'chainend', 'pour', 'land', 'level', 'splash', 'skin', 'flush', 'dangeron', 'dangeroff', 'dead', 'roundover', 'over', 'speed'].filter((t) => !had.has(t)), [], 'events never seen');
  long.sort((a, b) => a - b); return `${rounds} rounds, average ${(time / rounds).toFixed(0)} s, from ${long[0].toFixed(0)} to ${long.at(-1).toFixed(0)} s`;
});

console.log(`${ran - bad} of ${ran} passed`);
process.exitCode = bad ? 1 : 0;
