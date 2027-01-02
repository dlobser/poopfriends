// The Cistern (1 v 1). A round hall full of pillars. In the middle an island in plain sight of everything, and the best thing in the arena on it.
// Round the water runs a walk, a flight up; round that, behind the wall, a dark tunnel with a door or a window every few steps, which dips twice.
// Two of the eight pillars are lifts: ride one up and you are over everybody, and everybody sees you.
import { kit, spawner } from './arena-kit.js';
export default function build({ level }) {
  const L = level({ id: 'a1', title: 'The Cistern', music: 'm5', sky: 'night', arena: true }), { both, stairs, A, B } = kit(L), come = spawner(L), D = Math.PI / 180, UP = 96;
  const tunnel = { floor: UP, ceil: UP + 136, light: 150, ftex: 'floor_concrete', ctex: 'ceil_concrete', wall: 'sewer_brick' };
  const hall = { floor: UP, ceil: UP + 320, light: 190, ftex: 'floor_blue', ctex: 'ceil_concrete', wall: 'tile_band', step: 'sewer_slime' };
  const arch = { floor: UP, ceil: UP + 112, light: 185, ftex: 'floor_metal', ctex: 'ceil_concrete', wall: 'metal_rivet' };

  // ════ the tunnel
  L.room(tunnel, L.ngon(0, 0, 1440, 16));
  both((T) => {
    const dip = (floor, across, wid) => L.room({ ...tunnel, floor, light: 125, step: 'step_metal', ftex: floor < 40 ? 'water' : 'floor_metal' }, T.slab(1290, 45 * D, 300, wid, across));
    for (let i = 0; i < 3; i++) { dip(80 - i * 16, 234 - i * 36, 36); dip(80 - i * 16, -234 + i * 36, 36); } dip(32, 0, 288);
    for (const a of [90, 157.5]) L.room({ ...tunnel, light: 215, ctex: 'ceil_light' }, T.slab(1302, a * D, 64, 64));
  });
  L.solid(L.ngon(0, 0, 1216, 16), { wall: 'sewer_brick' });

  // ════ the hall: the walk, the water, the way down
  L.room(hall, L.ngon(0, 0, 1160, 16));
  const water = { ...hall, floor: 0, ftex: 'water', light: 180 }; L.room(water, L.ngon(0, 0, 880, 16));
  both((T) => {
    stairs(T, { ...hall, step: 'step_edge', ftex: 'floor_white', light: 205 }, 850, -80, 175, 160, 'e', 0, UP); stairs(T, { ...hall, step: 'step_edge', ftex: 'floor_white', light: 205 }, -80, 850, 160, 175, 'n', 0, UP);
    for (const a of [0, 45, 90, 135]) L.room(arch, T.slab(1165, a * D, 112, 128));
    for (const a of [22.5, 67.5, 112.5, 157.5]) { L.room({ ...arch, floor: UP + 36, light: 200, step: 'metal_rivet' }, T.slab(1165, a * D, 112, 144)); }
    // pillars, and low walls to get behind
    for (const a of [22.5, 112.5, 157.5]) L.solid(T.ngon(Math.round(560 * Math.cos(a * D)), Math.round(560 * Math.sin(a * D)), 60, 8), { wall: T.pick('tile_blue', 'tile_mint') });
    for (const a of [45, 135]) L.room({ ...water, floor: 52, ftex: 'floor_white', step: 'sewer_brick', light: 200 }, T.slab(720, a * D, 32, 220));
    const x = Math.round(560 * Math.cos(67.5 * D)), y = Math.round(560 * Math.sin(67.5 * D));
    L.lift({ ...hall, floor: 176, step: 'lift_side', ftex: 'floor_metal', light: 235 }, T.ngon(x, y, 76, 8), { low: 0, speed: 190, wait: 2.5 }); T.thing(T.pick('sauce', 'umbrella'), x, y);
  });
  // ════ the island
  [[316, 16], [276, 32], [236, 48], [196, 64]].forEach(([r, f]) => L.room({ ...hall, floor: f, ftex: f === 64 ? 'floor_gold' : 'floor_white', step: f === 64 ? 'gold_tile' : 'step_edge', light: 180 + f }, L.ngon(0, 0, r, 8)));
  L.thing('w_throne', 0, 0); both((T) => { T.thing('lamp_tall', 104, 104); T.thing('lamp_tall', -104, 104); });

  both((T) => {
    // a closet nobody told you about: the tiles there are another sort
    const a = 112.5 * D, inA = { ...tunnel, ceil: UP + 112, light: 210, wall: 'paper_ducks', ftex: 'floor_carpet' };
    L.room({ ...inA, secret: true }, T.slab(1530, a, 184, 200)); L.door({ ...inA, face: 'sewer_slime', wall: 'doortrack' }, T.slab(1428, a, 40, 112)); T.thing('shower', Math.round(1540 * Math.cos(a)), Math.round(1540 * Math.sin(a)));
    const at = (type, r, deg, o) => T.thing(type, Math.round(r * Math.cos(deg * D)), Math.round(r * Math.sin(deg * D)), o);
    at('raincoat', 1300, 45); at('w_softserve', 1300, 4); at(T.pick('skates', 'steam'), 1300, 90); at('w_horn', 1300, 135); at('w_bucket', 1060, 60); at('w_logger', 770, 45);
    at('nuggets_box', 1060, 20); at('nuggets', 1300, 70); at('scoops_tub', 1060, 112); at('logs_crate', 420, 135); at('gas_tank', 1300, 158); at('rolls', 770, 135); at('rolls', 1060, 158); at('roll', 420, 22); at('roll', 1300, 112); at('scoops', 420, 90); at('patch', 1060, 135);
    for (const d of [22, 112, 158]) at('bulb_blue', 1310, d); at('bulb_green', 1310, 45); at('bulb_red', 1310, 68); at('lamp_floor', 1100, 78); at('lamp_floor', 1100, 168); at('pipe_drip', 640, 80); at('duck', 660, 8); at('duck', 480, 60); at('plunger', 1100, 12);
  });
  for (const T of [A, B]) come(T, Math.round(1300 * Math.cos(12 * D)), Math.round(1300 * Math.sin(12 * D)), 102 * D);
  for (const T of [A, B]) { come(T, Math.round(1300 * Math.cos(79 * D)), Math.round(1300 * Math.sin(79 * D)), 169 * D); come(T, Math.round(1300 * Math.cos(147 * D)), Math.round(1300 * Math.sin(147 * D)), 57 * D); }
  return L.done();
}
