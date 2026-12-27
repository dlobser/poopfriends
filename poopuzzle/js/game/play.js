// The match itself, a step at a time (CONTRACT.md sections 1 and 3). Everything it remembers is in the plain object M (no functions in it),
// so a match can be copied whole. index.js wraps it; cpu.js plays it through the same presses as a person.
import { ANIMALS, ANIMAL_IDS, BOARD, CELL, MATCH } from '../core/catalog.js';
import { TUNE } from './tune.js';
import { seeded, randInt } from './rng.js';
import { think, newMind } from './cpu.js';
import { COLS, ROWS, ALL, UNIT, SPAWN, SIZE, FULL, DX, DY, G, inside, topRow, restRow, surface, findGroups, middle, rawUnits, heavy, flush, strike,
  collapse, put, flow, trim, spreadOut } from './well.js';

const EPS = 1e-6, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const attackOf = (friend) => (ANIMALS[friend] || ANIMALS[ANIMAL_IDS[0]]).attack;
const say = (M, type, p, more) => { M.events.push({ type, p, ...more }); };

/* ------------------------------------------------------------------ making one */
export function newMatch({ players = [], seed = 1, colours = 4, wins = MATCH.wins, speed = 1 } = {}) {
  const who = [0, 1].map((p) => {
    const q = players[p] || {}, friend = ANIMALS[q.friend] ? q.friend : ANIMAL_IDS[p];
    return { ...q, friend, name: q.name || ANIMALS[friend].name, cpu: clamp(q.cpu | 0, 0, 3) };
  });
  const M = {
    players: who, seed: seed | 0, colours: clamp(colours | 0, 3, 5), wins: Math.max(1, wins | 0), speed: speed || 1,
    state: { phase: 'ready', round: 1, wins: [0, 0], winner: null, champion: null, time: 0, pairs: 0, level: 0 },
    boards: [0, 1].map(() => ({
      cols: COLS, rows: ROWS, hidden: BOARD.hidden,
      cells: new Uint8Array(SIZE), ids: new Int32Array(SIZE), h: new Uint8Array(COLS), wet: new Uint16Array(COLS), dry: new Float32Array(COLS),
      tank: 0, aim: -1, pair: null, next: [[1, 1], [1, 1]], phase: 'wait', chain: 0, score: 0, sent: 0, cleared: 0, best: 0, danger: 0, submerged: 0,
    })),
    stats: [0, 1].map(() => ({ sent: 0, cleared: 0, best: 0, poured: 0, flushed: 0, dried: 0, evaporated: 0, returned: 0 })),
    side: [{}, {}], events: [], later: [], nextId: 1, serial: 0, t: 0, count: 0, deal: null, dealt: [], ticks: 0,
  };
  newRound(M);
  return M;
}
function newRound(M) {
  const S = M.state, serial = ++M.serial;
  S.phase = 'ready'; S.winner = null; S.time = 0; S.pairs = 0; S.level = 0;
  M.t = 0; M.count = 0; M.deal = seeded(M.seed, serial, 11); M.dealt = [];
  for (let p = 0; p < 2; p++) {
    const b = M.boards[p], keep = M.side[p];
    b.cells.fill(0); b.ids.fill(0); b.h.fill(0); b.wet.fill(0); b.dry.fill(0);
    b.tank = 0; b.aim = -1; b.pair = null; b.phase = 'wait'; b.chain = 0; b.sent = 0; b.cleared = 0; b.best = 0; b.danger = 0; b.submerged = 0;
    M.side[p] = {
      held: keep.held || { left: false, right: false, down: false }, inbox: [],      // held keys carry over; presses do not
      dir: 0, dirT: 0, soft: false, t: 0, from: M.players[1 - p].friend,
      taken: 0, queue: [], locked: 0, steps: 0, sentUnits: 0, carry: 0, aimCol: -1, mail: 0, mailCol: -1,
      low: 0, resets: 0, wetA: false, wetB: false, moving: false, film: new Float32Array(COLS), pour: null, alarm: false,
      rng: seeded(M.seed, serial, 23), mind: keep.mind ? newMind(keep.mind.level, M.seed, serial, p) : null,
    };
    const level = keep.mind ? keep.mind.level : M.players[p].cpu;
    if (level && !M.side[p].mind) M.side[p].mind = newMind(level, M.seed, serial, p);
    b.next = [take(M, p), take(M, p)];
  }
}
// The same pairs for both, unless debug.queue gave this player others.
function take(M, p) {
  const s = M.side[p];
  if (s.queue.length) return s.queue.shift();
  while (M.dealt.length <= s.taken) M.dealt.push([1 + randInt(M.deal, M.colours), 1 + randInt(M.deal, M.colours)]);
  return M.dealt[s.taken++].slice();
}
export function setCpu(M, p, level) { M.side[p].mind = level ? newMind(clamp(level | 0, 1, 3), M.seed, M.serial, p) : null; }

export function nextRound(M) {
  const S = M.state;
  if (S.phase !== 'roundover') return;
  if (S.champion !== null) { S.phase = 'over'; M.later.push({ type: 'over', p: S.champion, champion: S.champion }); return; }
  if (S.winner !== -1) S.round++;
  newRound(M);
}

/* ------------------------------------------------------------------ a step */
export function step(M, dt = 1 / 60) {
  M.events.length = 0;
  if (M.later.length) { M.events.push(...M.later); M.later.length = 0; }
  const S = M.state;
  if (S.phase === 'ready') {
    if (M.t >= M.count * TUNE.countTime - EPS) {
      if (M.count < 3) { say(M, 'count', -1, { n: 3 - M.count }); M.count++; } else { S.phase = 'play'; say(M, 'go', -1); }
    }
    M.t += dt;
    if (S.phase === 'ready') return;
  }
  if (S.phase !== 'play') return;
  S.time += dt; M.ticks++;
  for (let p = 0; p < 2; p++) if (M.side[p].mind) think(M, p, dt);
  for (let p = 0; p < 2; p++) stepWell(M, p, dt);
  for (let p = 0; p < 2; p++) {                                   // what was sent arrives after both have moved: neither side goes first
    const s = M.side[p], b = M.boards[p];
    if (s.mail) { b.tank += s.mail; s.aimCol = s.mailCol; s.mail = 0; }
    b.aim = b.tank > 0 && attackOf(s.from).spread === 'aim' ? s.aimCol : -1;
    alarm(M, p);
  }
  const pairs = Math.max(M.side[0].locked, M.side[1].locked), lv = Math.floor(pairs / TUNE.pairsPerLevel);
  S.pairs = pairs;
  if (lv !== S.level) { S.level = lv; say(M, 'speed', -1, { level: lv }); }
  const dead = [0, 1].filter((p) => M.boards[p].phase === 'dead');
  if (dead.length) {
    S.phase = 'roundover';
    S.winner = dead.length === 2 ? -1 : 1 - dead[0];
    if (S.winner >= 0 && ++S.wins[S.winner] >= M.wins) S.champion = S.winner;
    say(M, 'roundover', -1, { winner: S.winner });
  }
}
export const fallSpeed = (M) => Math.min(TUNE.fallMax, TUNE.fallStart * TUNE.fallGrow ** M.state.level) * M.speed;

function alarm(M, p) {
  const b = M.boards[p], s = M.side[p];
  let all = 0, near = 0;
  for (let c = 0; c < COLS; c++) {
    const v = Math.min(ALL, surface(b, c) / UNIT);
    all += v / COLS;
    if (Math.abs(c - SPAWN) <= 1) near = Math.max(near, c === SPAWN ? v : v * 0.85);
  }
  const v = b.phase === 'dead' ? 1 : clamp((Math.max(near, all * 1.05) / ROWS - TUNE.dangerFrom) / (TUNE.dangerTo - TUNE.dangerFrom), 0, 1);
  b.danger = v;
  if (!s.alarm && v >= TUNE.dangerOn) { s.alarm = true; say(M, 'dangeron', p); } else if (s.alarm && v <= TUNE.dangerOff) { s.alarm = false; say(M, 'dangeroff', p); }
}

function stepWell(M, p, dt) {
  const b = M.boards[p], s = M.side[p];
  const inbox = s.inbox; s.inbox = [];
  if (b.phase === 'dead') return;
  for (const [key, down] of inbox) hand(M, p, key, down);
  if (b.phase === 'drop') fallPair(M, p, dt);
  else {
    s.dirT = Math.min(TUNE.repeatDelay, s.dirT + dt);             // a held key is ready to go when the next pair comes
    s.t -= dt;
    if (b.phase === 'pour') pouring(M, p, dt);
    if (s.t <= EPS) advance(M, p);
  }
  liquid(M, p, dt);
  if (b.pair) { landing(b); b.submerged = depth(b); } else b.submerged = 0;
}
// A beat is over: what comes next.
function advance(M, p) {
  const b = M.boards[p], s = M.side[p];
  if (b.phase === 'wait') return spawn(M, p);
  if (b.phase === 'digest') return swallow(M, p);
  if (b.phase === 'settle') {
    if (findGroups(b)) return digest(M, p);
    if (s.steps) {
      say(M, 'chainend', p, { steps: s.steps, units: s.sentUnits });
      s.steps = 0; b.chain = 0;
    } else if (b.tank > 0 && pour(M, p)) return;
  }
  b.phase = 'wait'; s.t = TUNE.waitTime;
}

/* ------------------------------------------------------------------ the pair */
function spawn(M, p) {
  const b = M.boards[p], s = M.side[p];
  if (b.h[SPAWN] > ROWS) { b.phase = 'dead'; b.pair = null; say(M, 'dead', p); return; }
  const [a, z] = b.next.shift();
  b.next.push(take(M, p));
  b.pair = { col: SPAWN, row: ROWS, rot: 0, a, b: z, ida: M.nextId++, idb: M.nextId++, land: [[SPAWN, 0], [SPAWN, 1]], lockT: 0 };
  b.phase = 'drop';
  s.low = ROWS; s.resets = 0; s.wetA = s.wetB = false; s.soft = false; s.sentUnits = 0;
  landing(b);
  say(M, 'spawn', p);
}
function landing(b) {
  const q = b.pair, { h } = b, c2 = q.col + DX[q.rot], L = q.land;
  L[0][0] = q.col; L[1][0] = c2;
  L[0][1] = h[q.col] + (q.rot === 2 ? 1 : 0);
  L[1][1] = h[c2] + (q.rot === 0 ? 1 : 0);
}
function depth(b) {
  const q = b.pair, c2 = q.col + DX[q.rot];
  return (clamp(surface(b, q.col) / UNIT - q.row, 0, 1) * (b.wet[q.col] ? 1 : 0) + clamp(surface(b, c2) / UNIT - q.row - DY[q.rot], 0, 1) * (b.wet[c2] ? 1 : 0)) / 2;
}
export function hand(M, p, key, down) {
  const b = M.boards[p], s = M.side[p], q = b.pair;
  if (key === 'left' || key === 'right') {
    const d = key === 'left' ? -1 : 1;
    s.held[key] = down;
    if (down) { s.dir = d; s.dirT = 0; if (b.phase === 'drop') shift(M, p, d); } else if (s.dir === d) {      // let go: the other one, if it is still down
      s.dir = s.held[d < 0 ? 'right' : 'left'] ? -d : 0; s.dirT = 0;
    }
  } else if (key === 'down') { s.held.down = down; s.soft = down && b.phase === 'drop'; } else if (!down || b.phase !== 'drop' || !q) return;
  else if (key === 'cw') turn(M, p, 1);
  else if (key === 'ccw') turn(M, p, -1);
  else if (key === 'drop') {
    const rest = restRow(b.h, q.col, q.rot), rows = Math.max(0, Math.round(q.row - rest));
    q.row = rest;
    b.score += rows * 2;
    say(M, 'drop', p, { rows });
    lock(M, p);
  }
}
const again = (s, q) => { if (s.resets < TUNE.lockResets) { if (q.lockT > 0) s.resets++; q.lockT = 0; } };
// Being lifted counts too, and once the lock clock may not start again nothing lifts the pair: it cannot be held up for ever.
const lift = (s, q) => { if (s.resets >= TUNE.lockResets) return false; if (q.lockT === 0) s.resets++; return true; };
function shift(M, p, d) {
  const b = M.boards[p], q = b.pair, c = q.col + d;
  if (!inside(c, q.rot)) return false;
  const rest = restRow(b.h, c, q.rot);
  if (rest > topRow(q.rot) || q.row < rest - TUNE.ledge) return false;
  if (rest > q.row + EPS && !lift(M.side[p], q)) return false;
  q.col = c; q.row = Math.max(q.row, rest);
  again(M.side[p], q);
  say(M, 'move', p, { dir: d });
  return true;
}
function turn(M, p, d) {
  const b = M.boards[p], q = b.pair, s = M.side[p], rot = (q.rot + d + 4) % 4;
  const fits = (col, r, row, give) => {
    if (!inside(col, r)) return -1;
    const rest = restRow(b.h, col, r), top = topRow(r);
    row = Math.min(row, top);
    return rest <= top && row >= rest - give ? Math.max(row, rest) : -1;
  };
  let to = rot, col = q.col, row = fits(col, rot, q.row, rot === 2 ? 1 : TUNE.ledge), kicked = row >= 0 && rot === 2 && row > q.row + EPS;
  if (row < 0 && (rot === 1 || rot === 3)) {
    row = fits(col - DX[rot], rot, q.row, TUNE.ledge); kicked = true;
    if (row >= 0) col -= DX[rot];
    else {                                                        // no room on either side: the two change places
      to = q.rot === 0 ? 2 : 0;
      row = fits(col, to, q.row + (to === 2 ? 1 : -1), TUNE.ledge);
    }
  }
  if (row < 0) return false;
  if (row > q.row + EPS && to === rot && !lift(s, q)) return false;
  q.rot = to; q.col = col; q.row = row;
  again(s, q);
  say(M, 'turn', p, { dir: d, kicked });
  return true;
}
function fallPair(M, p, dt) {
  const b = M.boards[p], s = M.side[p], q = b.pair;
  s.dirT += dt;
  if (s.dir) while (s.dirT >= TUNE.repeatDelay) { s.dirT -= TUNE.repeatEvery; shift(M, p, s.dir); }
  const rest = restRow(b.h, q.col, q.rot), was = q.row;
  let v = fallSpeed(M);
  if (s.soft) v = Math.max(v, TUNE.softSpeed);
  if (depth(b) > 0) v *= TUNE.wetDrag;
  if (q.row > rest + EPS) {
    q.row = Math.max(rest, q.row - v * dt);
    if (s.soft) { const n = Math.ceil(was - EPS) - Math.ceil(q.row - EPS); if (n > 0) { b.score += n; say(M, 'soft', p); } }
    if (Math.floor(q.row + EPS) < s.low) { s.low = Math.floor(q.row + EPS); s.resets = 0; q.lockT = 0; }
  } else {
    q.row = rest;
    q.lockT = Math.min(1, q.lockT + dt / TUNE.lockDelay * (s.soft ? TUNE.lockSoft : 1));
  }
  plunge(M, p, q.row, q.row + DY[q.rot]);
  if (q.lockT >= 1 - EPS) lock(M, p);
}
// A bite's foot goes under: once each time it goes in.
function plunge(M, p, rowA, rowB) {
  const b = M.boards[p], s = M.side[p], q = b.pair, c2 = q.col + DX[q.rot];
  const under = (c, row) => b.wet[c] > 0 && surface(b, c) > row * UNIT + EPS;
  const a = under(q.col, rowA), z = under(c2, rowB);
  if (a && !s.wetA) say(M, 'splash', p, { col: q.col, row: Math.floor((surface(b, q.col) - 1) / UNIT) });
  if (z && !s.wetB) say(M, 'splash', p, { col: c2, row: Math.floor((surface(b, c2) - 1) / UNIT) });
  s.wetA = a; s.wetB = z;
}
function lock(M, p) {
  const b = M.boards[p], s = M.side[p], q = b.pair, c2 = q.col + DX[q.rot], r = Math.round(q.row), r2 = r + DY[q.rot];
  landing(b);
  const rowA = q.land[0][1], rowB = q.land[1][1];
  plunge(M, p, rowA, rowB);
  say(M, 'lock', p, { cells: [{ id: q.ida, col: q.col, row: r }, { id: q.idb, col: c2, row: r2 }] });
  if (q.rot === 2) { put(b, c2, q.b, q.idb); put(b, q.col, q.a, q.ida); } else { put(b, q.col, q.a, q.ida); put(b, c2, q.b, q.idb); }
  const moves = [];
  if (r > rowA) moves.push({ id: q.ida, col: q.col, from: r, to: rowA });
  if (r2 > rowB) moves.push({ id: q.idb, col: c2, from: r2, to: rowB });
  b.pair = null; s.soft = false; s.locked++;
  settle(M, p, moves, TUNE.lockPause);
  spill(M, p);
}
function settle(M, p, moves, least) {
  let time = 0;
  for (const m of moves) time = Math.max(time, TUNE.fallBase + TUNE.fallPerRoot * Math.sqrt(m.from - m.to));
  if (moves.length) say(M, 'fall', p, { moves, time });
  M.boards[p].phase = 'settle'; M.side[p].t = Math.max(time, least);
}
const spill = (M, p) => { const over = trim(M.boards[p]); if (over) { M.boards[p].tank += over; M.stats[p].returned += over; } };

/* ------------------------------------------------------------------ digestion */
function digest(M, p) {                                           // the groups are in G
  const b = M.boards[p], s = M.side[p], step = ++s.steps, at = { ...middle() };
  b.chain = step; b.best = Math.max(b.best, step); M.stats[p].best = Math.max(M.stats[p].best, step);
  const groups = [];
  for (let g = 0; g < G.n; g++) {
    const cells = [];
    for (let k = G.start[g]; k < G.start[g + 1]; k++) { const i = G.pos[k], col = i % COLS; cells.push({ id: b.ids[i], col, row: (i - col) / COLS }); }
    groups.push({ food: b.cells[G.pos[G.start[g]]], cells });
  }
  const raw = rawUnits(G.count, step) * attackOf(M.players[p].friend).mult * heavy(M.state.time) + s.carry;
  const units = Math.floor(raw + EPS);
  s.carry = Math.max(0, raw - units);                             // the odd part of a unit is not lost: it goes with the next
  s.sentUnits += units;
  b.score += Math.round(G.count * 10 * TUNE.chainMult[Math.min(step, TUNE.chainMult.length) - 1]);
  b.cleared += G.count; M.stats[p].cleared += G.count;
  say(M, 'digest', p, { step, groups, units, col: at.col, row: at.row });
  const off = Math.min(units, b.tank);
  if (off) { b.tank -= off; say(M, 'offset', p, { units: off }); }
  const go = units - off;
  if (go > 0) {
    const o = M.side[1 - p], col = COLS - 1 - Math.round(at.col), aimed = attackOf(M.players[p].friend).spread === 'aim';
    o.mail += go; o.mailCol = col; o.from = M.players[p].friend;
    b.sent += go; M.stats[p].sent += go;
    say(M, 'send', p, { to: 1 - p, units: go, col: aimed ? col : -1 });
  }
  b.phase = 'digest'; s.t = TUNE.digestTime;
}
function swallow(M, p) {                                          // the bites are gone; what they touched is hit or drained; the rest falls
  const b = M.boards[p], s = M.side[p];
  findGroups(b);
  M.stats[p].flushed += flush(b, s.steps, (units, from, to, col, row) => {
    b.score += units * 5;
    say(M, 'flush', p, { units, cols: [from, to], col, row });
  });
  strike(b, (i, kind, gone) => say(M, 'hit', p, { id: b.ids[i], col: i % COLS, row: Math.floor(i / COLS), kind, gone }));
  const moves = [];
  collapse(b, (id, col, from, to) => moves.push({ id, col, from, to }));
  settle(M, p, moves, TUNE.lockPause);
}

/* ------------------------------------------------------------------ the pour */
function pour(M, p) {
  const b = M.boards[p], s = M.side[p], at = attackOf(s.from), most = Math.min(b.tank, Math.round(TUNE.pourMax * heavy(M.state.time))), hard = at.kind !== 'wet';
  const cost = at.kind === 'pellets' ? TUNE.pelletUnits : at.kind === 'cubes' ? TUNE.cubeUnits : 1, n = Math.floor(most / cost);
  if (!n) return false;
  const room = [];
  for (let c = 0; c < COLS; c++) room.push(hard ? Math.max(0, ROWS + 1 - b.h[c]) : Math.max(0, FULL - surface(b, c)));
  const order = spreadOut(n, hard ? n : n / UNIT, at.spread, s.aimCol, room, s.rng);
  if (!order.length) return false;
  const cols = new Array(COLS).fill(0);
  for (const c of order) cols[c] += cost;
  const units = order.length * cost;
  M.stats[p].poured += units;
  b.phase = 'pour';
  if (hard) {
    s.t = TUNE.dropTime + TUNE.dropEvery * order.length;
    say(M, 'pour', p, { units, cols, kind: at.kind, from: s.from, time: s.t });
    b.tank -= units;
    const kind = at.kind === 'cubes' ? 'cube' : 'crust', land = [];
    for (const col of order) { const id = M.nextId++; land.push({ id, col, row: put(b, col, CELL[kind], id), kind }); }
    s.pour = { land, time: s.t, t: 0, n: 0 };
    spill(M, p);
  } else {
    s.t = Math.min(TUNE.pourLongest, TUNE.pourBase + TUNE.pourPerUnit * units);
    say(M, 'pour', p, { units, cols, kind: 'wet', from: s.from, time: s.t });
    s.pour = { cols: cols.slice(), done: new Array(COLS).fill(0), time: s.t, t: 0 };
  }
  return true;
}
function pouring(M, p, dt) {
  const b = M.boards[p], w = M.side[p].pour;
  w.t += dt;
  if (w.land) {
    while (w.n < w.land.length && w.t >= TUNE.dropTime + TUNE.dropEvery * w.n - EPS) say(M, 'land', p, w.land[w.n++]);
    return;
  }
  const f = M.side[p].t <= EPS ? 1 : Math.min(1, w.t / w.time);
  let any = false;
  for (let c = 0; c < COLS; c++) {
    const n = Math.round(w.cols[c] * f) - w.done[c];
    if (n > 0) { b.wet[c] += n; b.tank -= n; w.done[c] += n; any = true; }
  }
  if (any) spill(M, p);
}

/* ------------------------------------------------------------------ liquid: it finds its level, dries, wears away */
function liquid(M, p, dt) {
  const b = M.boards[p], s = M.side[p], { wet, dry, h } = b;
  let any = 0;
  for (let c = 0; c < COLS; c++) any |= wet[c];
  if (any && M.ticks % TUNE.flowEvery === 0) {
    const moved = flow(b, (M.ticks / TUNE.flowEvery) % 2 === 1);
    if (moved && !s.moving) say(M, 'level', p);
    s.moving = moved;
  } else if (!any) s.moving = false;
  const time = TUNE.dryTime * (attackOf(s.from).dry || 1), q = b.pair;
  for (let c = 0; c < COLS; c++) {
    if (wet[c] < UNIT) {
      if (dry[c]) dry[c] = Math.max(0, dry[c] - dt / TUNE.dryFade);
      if (!wet[c]) { s.film[c] = 0; continue; }
      if ((s.film[c] += dt) >= TUNE.filmTime) { s.film[c] = 0; wet[c]--; M.stats[p].evaporated++; }
      continue;
    }
    s.film[c] = 0;
    dry[c] = Math.min(1, dry[c] + dt / time * (1 + (wet[c] / UNIT - 1) * TUNE.dryDeep));
    if (dry[c] < 1) continue;
    if (q && ((q.col === c && q.row < h[c] + 1) || (q.col + DX[q.rot] === c && q.row + DY[q.rot] < h[c] + 1))) continue;      // not round a bite that is in it: when that has settled
    const id = M.nextId++, row = put(b, c, CELL.crust, id);
    wet[c] -= UNIT; dry[c] = 0; M.stats[p].dried += UNIT;
    say(M, 'skin', p, { col: c, row, id });
  }
}
