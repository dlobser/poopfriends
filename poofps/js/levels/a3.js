// The Pipe Loft (1 v 1). A maze on two floors: twenty-five little rooms in a square, joined by passages, some up in the loft, some down among the pipes.
// No dead ends. Where a loft room looks over a low one there is a window to throw through, or a gap to drop down.
import { kit, spawner, E, W, N, S } from './arena-kit.js';
const UPPER = ['11000', '10011', '00000', '11001', '00011'], P = 464, H = 104, UP = 128;      // rows from the north; 1: a loft room
// the passages of one half (the other half is made of these, turned): [column, row, 'e' | 's', what] : to the next room east or south
const WAYS = [[0, 0, 'e'], [0, 0, 's'], [1, 0, 's', 'lift'], [1, 0, 'e', 'drop'], [2, 0, 'e'], [2, 0, 's'], [3, 0, 'e'], [3, 0, 's', 'window'], [4, 0, 's'], [0, 1, 's'], [0, 1, 'e', 'window'], [1, 1, 'e'], [1, 1, 's'], [2, 1, 's'], [2, 1, 'e', 'window'], [3, 1, 'e'], [3, 1, 's'], [4, 1, 's', 'slot'], [0, 2, 'e'], [1, 2, 'e']];
export default function build({ level }) {
  const L = level({ id: 'a3', title: 'The Pipe Loft', music: 'm2', sky: 'day', arena: true }), { both, stairs, A, B } = kit(L), come = spawner(L);
  const up = (i, j) => UPPER[j][i] === '1', X = (i) => (i - 2) * P, Y = (j) => (2 - j) * P;
  const LOW = [{ wall: 'brick_red', ftex: 'floor_concrete' }, { wall: 'metal_rust', ftex: 'floor_grate' }, { wall: 'pipes_up', ftex: 'floor_concrete' }], HIGH = [{ wall: 'wood_plank', ftex: 'floor_wood' }, { wall: 'metal_yellow', ftex: 'floor_metal' }];
  const room = (i, j, half) => ({ floor: up(i, j) ? UP : 0, ceil: 288, light: up(i, j) ? 215 : 170, ctex: up(i, j) ? 'ceil_wood' : 'ceil_pipes', ...(up(i, j) ? HIGH[half] : LOW[(i + j * 2) % 3]) });
  const lane = { wall: 'brick_grey', ftex: 'floor_metal', ctex: 'ceil_concrete', step: 'step_metal', drop: 'brick_grey' };
  both((T) => {
    for (const [i, j, to, what] of WAYS) {
      if (T.half && i === 2 && j === 2) continue; const a = up(i, j), b = to === 'e' ? up(i + 1, j) : up(i, j + 1), x = X(i), y = Y(j), g = P - 2 * H, za = a ? UP : 0, zb = b ? UP : 0;      // g: how long a passage is
      const put = (from, len, wid, props) => L.room({ ...lane, light: 150, ...props }, to === 'e' ? T.box(x + H + from, y - wid / 2, len, wid) : T.box(x - wid / 2, y - H - from - len, wid, len));
      if (what === 'window') { const z = Math.max(za, zb); put(0, g, 128, { floor: z + 36, ceil: z + 112, light: 190, ftex: 'floor_wood' }); continue; }
      if (what === 'slot') { put(0, g, 96, { floor: za + 36, ceil: za + 112, light: 190, ftex: 'floor_wood' }); continue; }
      if (what === 'drop') { put(0, g, 128, { floor: 0, ceil: 240, light: 175, ftex: 'floor_drain' }); continue; }
      if (what === 'lift') { put(0, g, 128, { floor: 0, ceil: 240, light: 165 }); const q = [0, 112]; L.lift({ ...lane, floor: UP, ceil: 272, light: 235, step: 'lift_side' }, to === 'e' ? T.box(x + H + q[0], y - 64, q[1], 128) : T.box(x - 64, y - H - q[0] - q[1], 128, q[1]), { low: 0, speed: 170, wait: 2.5 }); continue; }
      if (za === zb) { put(0, g, 128, { floor: za, ceil: za + 128, light: a ? 180 : 140 }); continue; }
      const dir = to === 'e' ? (b ? 'e' : 'w') : (b ? 's' : 'n'); stairs(T, { ...lane, light: 185, ceil: 256 }, ...(to === 'e' ? [x + H, y - 64, g, 128] : [x - 64, y - H - g, 128, g]), dir, 0, UP);
    }
  });
  both((T) => {
    for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) {
      if (j === 2 && i > 1) continue; const q = room(i, j, T.half), x = X(i), y = Y(j), s = up(i, j) ? (i + j) % 2 : (i * 3 + j) % 3;
      L.room(q, s ? T.box(x - H, y - H, 2 * H, 2 * H) : T.poly([[x - H, y - 64], [x - 64, y - H], [x + 64, y - H], [x + H, y - 64], [x + H, y + 64], [x + 64, y + H], [x - 64, y + H], [x - H, y + 64]]));
      if (s === 2) L.solid(T.ngon(x, y, 30, 6), { wall: 'pipes_up' }); else if (s === 1 && !up(i, j)) L.room({ ...q, light: 245, ctex: 'ceil_light' }, T.box(x - 32, y - 32, 64, 64));
    }
  });
  // ════ the boiler in the middle: the heart of the maze, four ways in, four windows from nowhere to hide
  const core = { floor: 0, ceil: 320, light: 200, ftex: 'floor_concrete', ctex: 'ceil_pipes', wall: 'boiler' };
  L.room(core, L.ngon(0, 0, 268, 8)); L.room({ ...core, floor: 16, step: 'step_metal', ftex: 'floor_metal' }, L.ngon(0, 0, 168, 8)); L.room({ ...core, floor: 32, step: 'gold_tile', ftex: 'floor_gold', light: 255 }, L.ngon(0, 0, 96, 8));
  both((T) => { for (const s of [-1, 1]) L.solid(T.ngon(s * 124, 124, 32, 8), { wall: 'pipes_up' }); });
  L.thing('w_throne', 0, 0);
  both((T) => {
    // ════ a loose vent in a corner room
    const x = X(4), y = Y(0), den = { floor: 0, ceil: 112, light: 210, ftex: 'floor_carpet', ctex: 'ceil_wood', wall: 'paper_ducks' };
    L.room({ ...den, secret: true }, T.box(x + H + 24, y - 72, 144, 144)); L.door({ ...den, face: 'vent', wall: 'doortrack' }, T.box(x + H, y - 48, 24, 96)); T.thing('shower', x + H + 96, y);
    const at = (type, i, j, dx = 0, dy = 0) => T.thing(type, X(i) + dx, Y(j) + dy);
    at('w_softserve', 0, 0); at('w_horn', 4, 0, -40, -40); at('w_bucket', 2, 1, 40, 60); at('w_logger', 3, 1); at(T.pick('sauce', 'fresh'), 1, 0, 0, 40); at(T.pick('skates', 'steam'), 0, 2, -50, 0); at('raincoat', 0, 1);
    at('nuggets_box', 2, 0, 50, 50); at('nuggets', 1, 1, -60, 50); at('nuggets', 4, 1, 60, 0); at('scoops_tub', 1, 2, 0, 60); at('scoops', 3, 0, 60, 60); at('logs_crate', 1, 1, 60, -60); at('gas_tank', 3, 0, -60, 50); at('rolls', 2, 1, -60, -60); at('rolls', 4, 1, 0, 60); at('roll', 0, 0, 60, -60); at('roll', 1, 2, 60, -60); at('patch', 2, 0, -60, 50);
    for (const [b, i, j] of [['bulb_red', 2, 0], ['bulb_red', 1, 1], ['bulb_green', 4, 0], ['bulb_blue', 0, 2], ['bulb_blue', 3, 0], ['lamp_hang', 0, 0], ['lamp_hang', 1, 0], ['lamp_hang', 3, 1], ['lamp_hang', 4, 1], ['bulb_red', 1, 2]]) at(b, i, j, 48, 12); T.thing('lamp_floor', 224, 60);
  });
  for (const T of [A, B]) come(T, X(0), Y(0) + 40, S);
  for (const T of [A, B]) { come(T, X(4) - 40, Y(0) + 40, W); come(T, X(2) - 40, Y(0) + 40, E); come(T, X(0) - 40, Y(2) + 50, N); }
  return L.done();
}
