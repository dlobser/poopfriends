// Backed Up, the rules (CONTRACT.md sections 1 and 3). Pure and deterministic: no page, no clock, no Math.random.
//   index.js  createMatch and its debug helpers      play.js  the match, a step at a time
//   well.js   groups, falling, liquid                cpu.js   the computer        tune.js  the numbers
import { ANIMALS, CELL } from '../core/catalog.js';
import { TUNE } from './tune.js';
import { newMatch, step, nextRound, hand, setCpu } from './play.js';
import { COLS, ALL, ROWS, SPAWN, UNIT, inside, topRow, restRow, put, trim } from './well.js';

const KEYS = ['left', 'right', 'down', 'cw', 'ccw', 'drop'];
const LETTERS = '.RYGBP';                          // chili Red, corn Yellow, pea Green, berry Blue, donut Pink; # crust, O cube, o cracked cube; 1..4 units of liquid
const VALUE = { R: 1, Y: 2, G: 3, B: 4, P: 5, '#': CELL.crust, O: CELL.cube, o: CELL.cubeCracked };
const valueOf = (v) => (typeof v === 'string' ? VALUE[v] || VALUE[v.toUpperCase()] || 1 : v);

export function createMatch(options = {}) { return wrap(newMatch(options)); }

function wrap(M) {
  const other = (p) => 1 - p;
  const begin = () => { for (let n = 0; n < 600 && M.state.phase === 'ready'; n++) step(M); };
  const debug = {
    set(p, rows) {                                 // the top row of the list is the highest; the last is the floor
      const b = M.boards[p], list = (typeof rows === 'string' ? rows.split('\n') : rows).filter((r) => r.trim().length);
      b.cells.fill(0); b.ids.fill(0); b.h.fill(0); b.wet.fill(0); b.dry.fill(0);
      for (const row of [...list].reverse()) for (let c = 0; c < COLS; c++) {
        const x = row[c];
        if (x >= '1' && x <= '9') b.wet[c] += +x; else if (VALUE[x] && b.h[c] < ALL) put(b, c, VALUE[x], M.nextId++);
      }
      trim(b);
      const q = b.pair;
      if (q) q.row = Math.min(topRow(q.rot), Math.max(q.row, restRow(b.h, q.col, q.rot)));
    },
    give(p, units, fromFriend, col = SPAWN) {      // col: where it is aimed, if that friend aims
      const s = M.side[p], n = Math.max(0, Math.round(units));
      if (ANIMALS[fromFriend]) s.from = fromFriend;
      M.boards[p].tank += n; s.aimCol = col;
      const aimed = ANIMALS[s.from].attack.spread === 'aim';
      M.boards[p].aim = aimed && M.boards[p].tank ? col : -1;
      M.later.push({ type: 'send', p: other(p), to: p, units: n, col: aimed ? col : -1 });
    },
    queue(p, pairs) {                              // the next pairs to come (after the one in the air); then the usual ones go on
      const b = M.boards[p], s = M.side[p];
      s.queue = pairs.map((x) => [valueOf(x[0]), valueOf(x[1])]);
      for (let k = 0; k < 2; k++) if (s.queue.length) b.next[k] = s.queue.shift();
    },
    place(p, col, rot = 0) {                       // waits for a pair if there is none in the air; true if it went there
      begin();
      const b = M.boards[p];
      for (let n = 0; n < 900 && M.state.phase === 'play' && b.phase !== 'drop'; n++) step(M);
      const q = b.pair;
      if (!q || M.state.phase !== 'play' || !inside(col, rot) || restRow(b.h, col, rot) > topRow(rot)) return false;
      q.col = col; q.rot = rot; q.row = Math.max(restRow(b.h, col, rot), Math.min(topRow(rot), ROWS));
      M.side[p].inbox.push(['drop', true]);
      step(M);
      return true;
    },
    run(seconds) {                                 // returns everything that happened
      const all = [];
      for (let n = Math.round(seconds * 60); n > 0; n--) { step(M); all.push(...M.events); }
      return all;
    },
    auto(p, level = 2) { setCpu(M, p, level); },   // 0: hands off again
    clone() { return wrap(structuredClone(M)); },
    text(p) {
      const b = M.boards[p], out = [];
      for (let r = ALL - 1; r >= 0; r--) {
        let line = '';
        for (let c = 0; c < COLS; c++) {
          const v = b.cells[r * COLS + c], w = Math.min(UNIT, b.wet[c] - (r - b.h[c]) * UNIT);
          line += v ? (v <= 5 ? LETTERS[v] : v === CELL.crust ? '#' : v === CELL.cube ? 'O' : 'o') : r >= b.h[c] && w > 0 ? w : '.';
        }
        out.push(line);
      }
      return out.join('\n');
    },
  };
  return {
    step: (dt = 1 / 60) => step(M, dt),
    press(p, key, down) {
      if ((p !== 0 && p !== 1) || !KEYS.includes(key) || M.side[p].mind) return;
      if (M.state.phase === 'play') M.side[p].inbox.push([key, !!down]); else if (!down) hand(M, p, key, false);
    },
    next: () => nextRound(M),
    state: M.state, boards: M.boards, events: M.events, players: M.players, seed: M.seed, stats: M.stats,
    debug,
    tune: TUNE,
  };
}
