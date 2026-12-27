// What a well does by itself: groups, hits, falling, liquid. Plain functions over the arrays of a board (cells, ids, h, wet), used by the
// match and by the computer's trials alike. A well never has holes: column c is solid up to h[c], and its liquid lies on top of that.
import { BOARD, CELL } from '../core/catalog.js';
import { TUNE } from './tune.js';
import { randInt, shuffled } from './rng.js';

export const COLS = BOARD.cols, ROWS = BOARD.rows, ALL = BOARD.rows + BOARD.hidden, UNIT = BOARD.unit, SPAWN = BOARD.spawnCol;
export const SIZE = COLS * ALL, FULL = ROWS * UNIT;
export const isFood = (v) => v >= 1 && v <= 5;
export const surface = (b, c) => b.h[c] * UNIT + b.wet[c];      // units above the floor

/* ------------------------------------------------------------------ the pair: where it fits */
export const DX = [0, 1, 0, -1], DY = [1, 0, -1, 0];              // the partner, by rot
export const inside = (col, rot) => col >= 0 && col < COLS && col + DX[rot] >= 0 && col + DX[rot] < COLS;
export const topRow = (rot) => (rot === 0 ? ALL - 2 : ALL - 1);   // the highest the pivot may be
export const restRow = (h, col, rot) => (rot === 0 ? h[col] : rot === 2 ? h[col] + 1 : Math.max(h[col], h[col + DX[rot]]));

/* ------------------------------------------------------------------ groups. The result is scratch, good until the next call */
export const G = { n: 0, count: 0, pos: new Int16Array(SIZE), start: new Int16Array(SIZE + 1), mark: new Uint8Array(SIZE) };
const seen = new Uint8Array(SIZE), stack = new Int16Array(SIZE);
export function findGroups(b, need = TUNE.need) {
  const { cells, h } = b;
  seen.fill(0);
  G.n = 0; G.count = 0;
  for (let c = 0; c < COLS; c++) for (let r = 0; r < h[c]; r++) {
    const first = r * COLS + c, v = cells[first];
    if (v < 1 || v > 5 || seen[first]) continue;
    const from = G.count;
    let sp = 0;
    stack[sp++] = first; seen[first] = 1;
    while (sp) {
      const i = stack[--sp], x = i % COLS;
      G.pos[G.count++] = i;
      if (x > 0 && cells[i - 1] === v && !seen[i - 1]) { seen[i - 1] = 1; stack[sp++] = i - 1; }
      if (x < COLS - 1 && cells[i + 1] === v && !seen[i + 1]) { seen[i + 1] = 1; stack[sp++] = i + 1; }
      if (i >= COLS && cells[i - COLS] === v && !seen[i - COLS]) { seen[i - COLS] = 1; stack[sp++] = i - COLS; }
      if (i + COLS < SIZE && cells[i + COLS] === v && !seen[i + COLS]) { seen[i + COLS] = 1; stack[sp++] = i + COLS; }
    }
    if (G.count - from >= need) { G.start[G.n++] = from; G.start[G.n] = G.count; } else G.count = from;
  }
  return G.n;
}

// The middle of the biggest group (the last of them, if two are as big): what an attack is aimed by.
const mid = { col: 0, row: 0 };
export function middle() {
  let g = 0;
  for (let k = 1; k < G.n; k++) if (G.start[k + 1] - G.start[k] >= G.start[g + 1] - G.start[g]) g = k;
  mid.col = mid.row = 0;
  const n = G.start[g + 1] - G.start[g];
  for (let k = G.start[g]; k < G.start[g + 1]; k++) { const c = G.pos[k] % COLS; mid.col += c / n; mid.row += (G.pos[k] - c) / COLS / n; }
  return mid;
}
export const heavy = (time) => { const x = Math.max(0, time - TUNE.heavyFrom) / TUNE.heavyEach; return 1 + x + x * x * TUNE.heavyMore; };
export const rawUnits = (bites, step) => (bites - TUNE.sizeLess) * TUNE.chainMult[Math.min(step, TUNE.chainMult.length) - 1];

/* ------------------------------------------------------------------ a step of digestion, after findGroups */
// Drains the pools the groups touch. tell(units, from, to, col, row) for each.
const take = new Int32Array(COLS), pool = new Int8Array(COLS), touchAt = new Int16Array(COLS);
export function flush(b, step, tell) {
  const { h, wet } = b;
  let any = 0, np = 0;
  for (let c = 0; c < COLS; c++) { pool[c] = wet[c] ? (c && wet[c - 1] ? np - 1 : np++) : -1; any |= wet[c]; }
  if (!any) return 0;
  take.fill(0); touchAt.fill(-1);
  for (let g = 0; g < G.n; g++) {
    for (let k = G.start[g]; k < G.start[g + 1]; k++) {
      const i = G.pos[k], c = i % COLS, r = (i - c) / COLS;
      let hit = 0;
      const touch = (n) => { hit |= 1 << pool[n]; if (touchAt[pool[n]] < 0) touchAt[pool[n]] = i; };
      if (wet[c] && h[c] === r + 1) touch(c);
      for (let n = c - 1; n <= c + 1; n += 2) if (n >= 0 && n < COLS && wet[n] && h[n] <= r && surface(b, n) > r * UNIT) touch(n);
      for (let p = 0; p < np; p++) if (hit >> p & 1) take[p] += TUNE.flushPerBite * step;
    }
  }
  let total = 0;
  for (let p = 0; p < np; p++) {
    if (!take[p]) continue;
    let from = -1, to = -1, got = 0;
    for (let c = 0; c < COLS; c++) if (pool[c] === p) { if (from < 0) from = c; to = c; }
    while (got < take[p]) {                                      // from the top of the pool down, a unit at a time
      let best = -1;
      for (let c = from; c <= to; c++) if (wet[c] && (best < 0 || surface(b, c) > surface(b, best))) best = c;
      if (best < 0) break;
      wet[best]--; got++;
    }
    total += got;
    if (tell) tell(got, from, to, touchAt[p] % COLS, Math.floor(touchAt[p] / COLS));
  }
  return total;
}
// Marks what goes (G.mark) and gives the hard things beside it one hit each. tell(i, kind, gone). Returns how many hits.
export function strike(b, tell) {
  const { cells } = b, mark = G.mark;
  mark.fill(0);
  for (let k = 0; k < G.count; k++) mark[G.pos[k]] = 1;
  let hits = 0;
  const hit = (i) => {
    const v = cells[i];
    if (v < CELL.crust || mark[i]) return;
    hits++;
    const gone = v !== CELL.cube;
    mark[i] = gone ? 1 : 2;
    if (!gone) cells[i] = CELL.cubeCracked;
    if (tell) tell(i, v === CELL.crust ? 'crust' : 'cube', gone);
  };
  for (let k = 0; k < G.count; k++) {
    const i = G.pos[k], c = i % COLS;
    if (c > 0) hit(i - 1);
    if (c < COLS - 1) hit(i + 1);
    if (i >= COLS) hit(i - COLS);
    if (i + COLS < SIZE) hit(i + COLS);
  }
  return hits;
}
// Takes the marked cells out and lets the rest fall. tell(id, col, from, to) for each that moved.
export function collapse(b, tell) {
  const { cells, ids, h } = b, mark = G.mark;
  for (let c = 0; c < COLS; c++) {
    let to = 0;
    for (let r = 0; r < h[c]; r++) {
      const i = r * COLS + c;
      if (mark[i] === 1) continue;
      if (to !== r) {
        const j = to * COLS + c;
        cells[j] = cells[i];
        if (ids) { ids[j] = ids[i]; if (tell) tell(ids[i], c, r, to); }
      }
      to++;
    }
    for (let r = to; r < h[c]; r++) { cells[r * COLS + c] = 0; if (ids) ids[r * COLS + c] = 0; }
    h[c] = to;
  }
}
export function put(b, col, v, id = 0) {
  const r = b.h[col]++;
  b.cells[r * COLS + col] = v;
  if (b.ids) b.ids[r * COLS + col] = id;
  return r;
}

/* ------------------------------------------------------------------ liquid */
// One unit from column c runs to the nearest place at least two units lower that it can reach over the liquid and the steps between.
function runFrom(b, c, first) {
  if (!b.wet[c]) return false;
  const s = surface(b, c);
  let best = -1, dist = 99;
  for (let k = 0; k < 2; k++) {
    const d = k ? -first : first;
    for (let n = c + d; n >= 0 && n < COLS; n += d) {
      const t = surface(b, n);
      if (t >= s) break;
      if (t <= s - 2) { if (Math.abs(n - c) < dist) { best = n; dist = Math.abs(n - c); } break; }
    }
  }
  if (best < 0) return false;
  b.wet[c]--; b.wet[best]++;
  return true;
}
// Every move lowers the liquid's weight times its height, so this always comes to rest.
export function flow(b, odd = false) {
  let moved = false;
  for (let k = 0; k < COLS; k++) if (runFrom(b, odd ? COLS - 1 - k : k, odd ? -1 : 1)) moved = true;
  return moved;
}
export function level(b) { let n = 0; while (flow(b, n & 1) && n < 4000) n++; return n; }
// Liquid pushed over the top of the well goes to the nearest column with room. Returns what fits nowhere (it goes back up the pipe).
export function trim(b) {
  let over = 0;
  for (let c = 0; c < COLS; c++) {
    let extra = Math.min(b.wet[c], surface(b, c) - FULL);
    if (extra <= 0) continue;
    b.wet[c] -= extra;
    for (let d = 1; d < COLS && extra; d++) for (let n = c - d; n <= c + d && extra; n += 2 * d) {
      if (n < 0 || n >= COLS) continue;
      const k = Math.min(extra, Math.max(0, FULL - surface(b, n)));
      b.wet[n] += k; extra -= k;
    }
    over += extra;
  }
  return over;
}

/* ------------------------------------------------------------------ where a pour lands */
// n things (units of liquid, or whole pieces) with room[c] for each column. Returns the columns in the order they fall.
export function spreadOut(n, cellsWorth, spread, aim, room, rng) {
  const left = room.slice(), order = [], got = new Array(COLS).fill(0);
  const near = (c) => { for (let d = 0; d < COLS; d++) { if (left[c - d] > 0) return c - d; if (left[c + d] > 0) return c + d; } return -1; };
  const drop = (c) => { const k = near(c); if (k < 0) return false; left[k]--; got[k]++; order.push(k); return true; };
  if (spread === 'aim' && aim >= 0) {
    const reach = cellsWorth <= 2 ? 0 : cellsWorth <= 6 ? 1 : 2;
    for (let i = 0; i < n; i++) {
      let best = aim, low = Infinity;
      for (let c = aim - reach; c <= aim + reach; c++) {
        if (!(left[c] > 0)) continue;
        const v = (got[c] + 0.5) / (reach + 1 - Math.abs(c - aim)) + Math.abs(c - aim) * 1e-3;
        if (v < low) { low = v; best = c; }
      }
      if (!drop(best)) break;
    }
  } else if (spread === 'scatter' && cellsWorth !== n) {         // liquid by chance: blobs
    for (let i = 0; i < n;) {
      const c = randInt(rng, COLS), blob = Math.min(n - i, 2 + randInt(rng, 3));
      for (let k = 0; k < blob; k++, i++) if (!drop(c)) return order;
    }
  } else {                                                       // evenly; and hard pieces by chance: every column once before any twice
    let bag = [];
    for (let i = 0; i < n; i++) { if (!bag.length) bag = shuffled(rng, COLS); if (!drop(bag.pop())) break; }
  }
  return order;
}

/* ------------------------------------------------------------------ a whole turn at once, for the computer's trials */
export const R = { steps: 0, units: 0, bites: 0, flushed: 0, hits: 0, col: -1 };
export function resolve(b) {
  R.steps = R.units = R.bites = R.flushed = R.hits = 0; R.col = -1;
  while (findGroups(b)) {
    R.steps++;
    R.col = Math.round(middle().col);
    R.units += rawUnits(G.count, R.steps);
    R.bites += G.count;
    R.flushed += flush(b, R.steps);
    R.hits += strike(b);
    collapse(b);
  }
  return R;
}
