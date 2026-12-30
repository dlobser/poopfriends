// The waiting room: what stands where, where one can sit or stop, and a grid of where one can walk. All from a seed.
//   makeRoom({ seed, tall }) -> { tall, w, h, x0, y0, x1, y1, place, things, spots, exit, grid }
//   things: [{ kind, x, y (the middle of its foot), w, d, solid }]     spots: [{ kind, x, y (where the body ends up), ax, ay (where one stands first), face, seat, by: body id | -1, thing }]
import { ROOMS, THINGS, PLACES, TUNE } from '../core/catalog.js';
import { createRng } from './rng.js';
import { makeGrid, reachable, cellAt } from './path.js';

const WALL = { exit: 128, board: 170, chairs3: 198, chairs2: 132, cooler: 74, plant: 66, toilet: 138 };

function build(r, tall) {
  const R = tall ? ROOMS.tall : ROOMS.wide, things = [], spots = [], O = TUNE.r + 5;
  const put = (kind, x, y) => { const t = THINGS[kind], o = { kind, x: Math.round(x), y: Math.round(y), w: t.w, d: t.d, solid: t.w > 0 }; things.push(o); return things.length - 1; };
  const spot = (thing, kind, x, y, ax, ay, face, seat = false) => spots.push({ kind, x, y, ax, ay, face, seat, by: -1, thing });
  const chair = (x, y) => { const i = put('chair', x, y); spot(i, 'chair', x, y + 5, x, y + 23 + O, 2, true); };
  const side = (east, y) => { const x = east ? R.x0 + 23 : R.x1 - 23, i = put(east ? 'chairE' : 'chairW', x, y), s = east ? 1 : -1; spot(i, 'chair', x + s * 5, y + 4, x + s * (23 + O), y + 6, east ? 0 : 4, true); };
  // along the far wall, in any order
  const row = r.shuffle(tall ? ['exit', 'board', 'chairs2', 'cooler', 'toilet'] : ['exit', 'board', 'chairs3', 'cooler', 'plant', 'toilet', 'chairs2']);
  let free = R.x1 - R.x0 - row.reduce((s, k) => s + WALL[k], 0); const gaps = row.map(() => 0.6 + r()); gaps.push(0.6 + r()); const sum = gaps.reduce((a, b) => a + b, 0); let x = R.x0 + free * gaps[0] / sum, exit = null;
  row.forEach((k, n) => {
    const w = WALL[k], m = x + w / 2;
    if (k === 'chairs3' || k === 'chairs2') for (let i = 0, c = k === 'chairs3' ? 3 : 2; i < c; i++) chair(m + (i - (c - 1) / 2) * 66, R.y0 + 23);
    else if (k === 'cooler') spot(put('cooler', m, R.y0 + 22), 'cooler', m, R.y0 + 44 + O, m, R.y0 + 44 + O, 6);
    else if (k === 'plant') put('plant', m, R.y0 + 22);
    else if (k === 'board') { const i = put('board', m, R.y0); for (const s of [-1, 1]) spot(i, 'board', m + s * 38, R.y0 + O, m + s * 38, R.y0 + O, 6); }
    else if (k === 'toilet') spot(put('toilet', m, R.y0), 'toilet', m, R.y0 + O, m, R.y0 + O, 6);
    else { put('exit', m, R.y0); exit = { x: m, y: R.y0 + TUNE.r + 2 }; }
    x += w + free * gaps[n + 1] / sum;
  });
  // out on the floor: a bank of chairs and the magazines, on either side
  const flip = r() < 0.5, W = R.x1 - R.x0, H = R.y1 - R.y0, bank = tall ? 3 : 4;
  const bx = R.x0 + W * (tall ? (flip ? 0.36 : 0.64) : flip ? r.range(0.28, 0.36) : r.range(0.64, 0.72)), by = R.y0 + H * (tall ? r.range(0.34, 0.42) : r.range(0.44, 0.56));
  for (let i = 0; i < bank; i++) chair(bx + (i - (bank - 1) / 2) * 66, by);
  const tx = R.x0 + W * (tall ? (flip ? r.range(0.56, 0.66) : r.range(0.34, 0.44)) : flip ? r.range(0.64, 0.74) : r.range(0.26, 0.36)), ty = R.y0 + H * (tall ? r.range(0.66, 0.74) : r.range(0.42, 0.6)), t = put('table', tx, ty);
  spot(t, 'table', tx - 26, ty + 37 + O, tx - 26, ty + 37 + O, 6); spot(t, 'table', tx + 30, ty - 37 - O, tx + 30, ty - 37 - O, 2); spot(t, 'table', tx - 66 - O, ty, tx - 66 - O, ty, 0); spot(t, 'table', tx + 66 + O, ty, tx + 66 + O, ty, 4);
  // against the side walls
  const sy = R.y0 + H * r.range(0.5, 0.62); for (const e of [true, false]) { const y = sy + (e ? 0 : H * r.range(-0.12, 0.1)); side(e, y); side(e, y + 68); }
  const px = r() < 0.5; put('plant', px ? R.x0 + 32 : R.x1 - 32, R.y1 - 28); if (tall) put('plant', px ? R.x1 - 32 : R.x0 + 32, R.y0 + H * 0.3);
  return { tall, ...R, place: PLACES[r.int(PLACES.length)], things, spots, exit };
}

export function makeRoom({ seed = 1, tall = false, place } = {}) {
  const r = createRng(seed); let room;
  for (let n = 0; n < 30; n++) {
    room = build(r, tall); room.grid = makeGrid(room, TUNE.r + 1); const home = cellAt(room.grid, room.exit.x, room.exit.y);
    if (room.spots.every((s) => reachable(room.grid, home, cellAt(room.grid, s.ax, s.ay)))) break;
  }
  if (PLACES.includes(place)) room.place = place; return room;
}
