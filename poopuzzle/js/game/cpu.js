// The computer. It tries every place for the pair (and for the next one after it) on a copy of its well, a few trials a step so no step is
// slow, then walks the pair there with the same six presses as a person, no faster than a hand. What it remembers is plain data (it is
// copied with the match), and how long it thinks is counted in trials, never on a clock, so a match replays exactly.
import { ANIMALS } from '../core/catalog.js';
import { TUNE, CPU } from './tune.js';
import { seeded, rand, randInt } from './rng.js';
import { COLS, ROWS, UNIT, SPAWN, SIZE, FULL, DX, inside, surface, resolve, put, level as settleLiquid, trim, heavy, R } from './well.js';

const SPOTS = [];
for (let rot = 0; rot < 4; rot++) for (let col = 0; col < COLS; col++) if (inside(col, rot)) SPOTS.push([col, rot]);
const N = SPOTS.length;                            // 22; the first 11 are enough for a pair of one colour

export const newMind = (level, seed, serial, p) => ({
  level, rng: seeded(seed, serial, 31 + p), id: 0, stage: 'idle', i: 0, j: 0, t: 0, tries: 0, holding: false, col: 0, rot: 0,
  cells: new Uint8Array(SIZE * N), h: new Uint8Array(COLS * N), wet: new Uint16Array(COLS * N),      // the well after each first place
  first: new Float64Array(N), best: new Float64Array(N), then: new Int8Array(N),
});

/* ------------------------------------------------------------------ trials */
const T = { cells: new Uint8Array(SIZE), h: new Uint8Array(COLS), wet: new Uint16Array(COLS) };
const load = (b) => { T.cells.set(b.cells); T.h.set(b.h); T.wet.set(b.wet); };
const loadFirst = (m, i) => {
  for (let k = 0, o = i * SIZE; k < SIZE; k++) T.cells[k] = m.cells[o + k];
  for (let c = 0, o = i * COLS; c < COLS; c++) { T.h[c] = m.h[o + c]; T.wet[c] = m.wet[o + c]; }
};
const saveFirst = (m, i) => { m.cells.set(T.cells, i * SIZE); m.h.set(T.h, i * COLS); m.wet.set(T.wet, i * COLS); };
// Puts a pair in T and digests. false: it cannot go there.
function place(col, rot, a, z) {
  const c2 = col + DX[rot], { h } = T;
  if (c2 === col ? h[col] > ROWS : h[col] > ROWS || h[c2] > ROWS) return false;
  for (let c = SPAWN, d = Math.sign(col - SPAWN); c !== col; c += d) if (h[c + d] > ROWS) return false;      // walled off
  if (rot === 2) { put(T, col, z); put(T, col, a); } else { put(T, col, a); put(T, c2, z); }
  resolve(T);
  let any = 0;
  for (let c = 0; c < COLS; c++) any |= T.wet[c];
  if (any) { trim(T); settleLiquid(T); }
  return true;
}
// What a clear is worth: what it sends, what it saves.
function worth(M, p, K, tank) {
  if (!R.steps) return 0;
  const attack = ANIMALS[M.players[p].friend].attack, units = R.units * attack.mult * heavy(M.state.time);
  let v = units * K.unit + R.flushed * K.flush + R.hits * 0.6 + Math.min(units, tank) * K.guard;
  if (R.steps === 1) v += K.small;
  if (K.aim && attack.spread === 'aim') {
    const o = M.boards[1 - p], c = COLS - 1 - R.col;
    v += units * K.aim * (surface(o, c) / FULL + (c === SPAWN ? 0.4 : 0));
  }
  return v;
}
function shape(K) {
  const { cells, h, wet } = T;
  let v = 0;
  for (let c = 0; c < COLS; c++) {
    const top = h[c];
    v -= top * top * K.height + wet[c] * 0.3;
    if (Math.abs(c - SPAWN) <= 1 && top > 8) v -= (top - 8) * (c === SPAWN ? 6 : 2);
    for (let r = 0; r < top; r++) {
      const i = r * COLS + c, x = cells[i];
      if (x > 5) { v -= x === 9 ? 1.6 : 0.9; continue; }
      if (r + 1 < top && cells[i + COLS] === x) v += 1;
      if (c + 1 < COLS && r < h[c + 1] && cells[i + 1] === x) v += 1.15;
    }
  }
  if (h[SPAWN] > ROWS) v -= 1000; else if (h[SPAWN] > ROWS - 2) v -= 60;
  return v;
}
// What the well in T is loaded with: the best a bite or two more of one colour would set off. A trial for each likely place.
const base = { cells: new Uint8Array(SIZE), h: new Uint8Array(COLS), wet: new Uint16Array(COLS) };
function loaded(colours) {
  base.cells.set(T.cells); base.h.set(T.h); base.wet.set(T.wet);
  let best = 0;
  for (let c = 0; c < COLS; c++) {
    const r = base.h[c];
    if (r > ROWS - 2) continue;
    for (let f = 1; f <= colours; f++) {
      const i = r * COLS + c;
      if (!((r && base.cells[i - COLS] === f) || (c && base.cells[i - 1] === f) || (c < COLS - 1 && base.cells[i + 1] === f))) continue;
      load(base);
      put(T, c, f);
      resolve(T);
      let u = R.units;
      if (!R.steps) { load(base); put(T, c, f); put(T, c, f); resolve(T); u = R.units * 0.8; }
      if (u > best) best = u;
    }
  }
  load(base);
  return best;
}

/* ------------------------------------------------------------------ thinking, then doing */
export function think(M, p, dt) {
  const b = M.boards[p], m = M.side[p].mind, K = CPU[m.level], q = b.pair;
  if (b.phase !== 'drop' || !q) {
    if (m.holding) { m.holding = false; M.side[p].inbox.push(['down', false]); }
    m.stage = 'idle';
    return;
  }
  if (m.stage === 'idle' || m.id !== q.ida) { m.id = q.ida; m.stage = 'first'; m.i = m.j = m.tries = 0; m.t = K.look * (0.8 + rand(m.rng) * 0.5); }
  m.t -= dt;
  if (m.stage !== 'act') ponder(M, p, m, K, b, q);
  if (m.stage === 'act' && m.t <= 0) act(M, p, m, K, q);
}
function ponder(M, p, m, K, b, q) {
  let work = K.work;
  const n1 = q.a === q.b ? N / 2 : N, [a2, z2] = b.next[0], n2 = a2 === z2 ? N / 2 : N;
  while (work > 0) {
    if (m.stage === 'first') {
      const i = m.i++;
      work--;
      load(b);
      if (!place(SPOTS[i][0], SPOTS[i][1], q.a, q.b)) m.first[i] = m.best[i] = -1e6;
      else {
        m.first[i] = worth(M, p, K, b.tank);
        const s = shape(K);
        m.best[i] = K.see > 1 ? -1e5 + s : m.first[i] + s;
        m.then[i] = -1;
        saveFirst(m, i);
      }
      if (m.i >= n1) { m.i = m.j = 0; m.stage = K.see > 1 ? 'second' : 'choose'; }
    } else if (m.stage === 'second') {
      if (m.first[m.i] > -1e6) {
        work--;
        loadFirst(m, m.i);
        if (T.h[SPAWN] <= ROWS && place(SPOTS[m.j][0], SPOTS[m.j][1], a2, z2)) {
          const v = m.first[m.i] + worth(M, p, K, 0) * 0.9 + shape(K);
          if (v > m.best[m.i]) { m.best[m.i] = v; m.then[m.i] = m.j; }
        }
      } else m.j = n2;
      if (++m.j >= n2) { m.j = 0; if (++m.i >= n1) { m.i = 0; m.stage = K.pot ? 'third' : 'choose'; } }
    } else if (m.stage === 'third') {
      work -= 14;
      const i = m.i++;
      if (m.first[i] > -1e6 && m.then[i] >= 0) {
        loadFirst(m, i);
        place(SPOTS[m.then[i]][0], SPOTS[m.then[i]][1], a2, z2);
        m.best[i] += loaded(M.colours) * K.pot * (1 - b.danger);
      }
      if (m.i >= n1) m.stage = 'choose';
    } else {
      let pick = 0, top = -Infinity;
      for (let i = 0; i < n1; i++) { const v = m.best[i] + (rand(m.rng) - 0.5) * 2 * K.noise; if (v > top) { top = v; pick = i; } }
      if (rand(m.rng) < K.slip) pick = randInt(m.rng, n1);
      m.col = SPOTS[pick][0]; m.rot = SPOTS[pick][1]; m.stage = 'act';
      return;
    }
  }
}
function act(M, p, m, K, q) {
  const { inbox } = M.side[p], tap = (key) => { inbox.push([key, true], [key, false]); m.t = K.hop * (0.75 + rand(m.rng) * 0.5); };
  if (m.holding) return;
  if (++m.tries < 14) {
    if (q.rot !== m.rot) return tap((m.rot - q.rot + 4) % 4 === 3 ? 'ccw' : 'cw');
    if (q.col !== m.col) return tap(q.col < m.col ? 'right' : 'left');
  }
  if (rand(m.rng) < K.hard) return tap('drop');
  m.holding = true;
  inbox.push(['down', true]);
}
