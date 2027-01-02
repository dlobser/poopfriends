// Stall Court (1 v 1). A courtyard at dusk with rows of stalls in it, and you can get up on their roofs: by steps, by a lift, and by a hop over the
// lanes if you run. One roof has a second storey. Round it all goes an arcade, low and dark. In the middle, in the open, the fountain.
import { kit, spawner, E, N, S, W } from './arena-kit.js';
export default function build({ level }) {
  const L = level({ id: 'a4', title: 'Stall Court', music: 'm4', sky: 'dusk', arena: true }), { both, stairs, A, B } = kit(L), come = spawner(L), R = 1248, Q = 1024, TOP = 128;
  const arcade = { floor: 0, ceil: 136, light: 145, ftex: 'floor_check', ctex: 'ceil_wood', wall: 'plaster_peach' };
  const court = { floor: 0, ceil: 480, light: 215, ftex: 'floor_lino', ctex: 'sky', wall: 'brick_red', drop: 'brick_red' };
  const gate = { ...arcade, ceil: 120, light: 185, wall: 'block_white', drop: 'block_white' };
  L.room(arcade, [[-R, -R + 160], [-R + 160, -R], [R - 160, -R], [R, -R + 160], [R, R - 160], [R - 160, R], [-R + 160, R], [-R, R - 160]]);
  both((T) => { for (const c of [-640, 0, 640]) { L.room({ ...arcade, light: 230, ctex: 'ceil_light' }, T.box(c - 32, 1120, 64, 64)); L.room({ ...arcade, light: 230, ctex: 'ceil_light' }, T.box(1120, c - 32, 64, 64)); } });
  L.solid([[-Q - 40, -Q + 120], [-Q + 120, -Q - 40], [Q - 120, -Q - 40], [Q + 40, -Q + 120], [Q + 40, Q - 120], [Q - 120, Q + 40], [-Q + 120, Q + 40], [-Q - 40, Q - 120]], { wall: 'plaster_peach' });
  L.room(court, [[-Q, -Q + 144], [-Q + 144, -Q], [Q - 144, -Q], [Q, -Q + 144], [Q, Q - 144], [Q - 144, Q], [-Q + 144, Q], [-Q, Q - 144]]);
  both((T) => {
    for (const c of [-608, 32, 640]) { L.room(gate, T.box(c - 80, Q, 160, 40)); L.room(gate, T.box(Q, c - 80, 40, 160)); }
    for (const c of [-288, 336]) { L.room({ ...gate, floor: 40 }, T.box(c - 80, Q, 160, 40)); L.room({ ...gate, floor: 40 }, T.box(Q, c - 80, 40, 160)); }
    const roof = { ...court, floor: TOP, ftex: 'floor_wood', step: T.pick('stall', 'lockers'), light: 235 }, cell = { ...court, ftex: 'floor_white', wall: T.pick('tile_pink', 'tile_mint'), step: T.pick('tile_pink', 'tile_mint'), light: 170 };
    // ════ the long row: steps at its west end, stalls with their doors off along both sides
    L.room(roof, T.box(-752, 336, 1008, 176)); stairs(T, { ...court, ftex: 'floor_wood', step: 'step_wood' }, -928, 344, 176, 160, 'e', 0, TOP);
    for (const [x, y] of [[-640, 336], [-288, 336], [64, 336], [-464, 432], [-112, 432]]) L.room(cell, T.box(x, y, 96, 80));
    // ════ the tall row, a hop away: a lift at its end, and a second storey
    L.room(roof, T.box(352, 144, 176, 656)); L.lift({ ...court, floor: TOP, ftex: 'floor_metal', step: 'lift_side', light: 240 }, T.box(384, 32, 112, 112), { low: 0, speed: 180, wait: 2.5 });
    stairs(T, { ...roof, step: 'step_wood' }, 352, 480, 176, 160, 'n', TOP, TOP + 96); L.room({ ...roof, floor: TOP + 96, ftex: 'floor_gold', step: T.pick('tile_yellow', 'tile_blue') }, T.box(352, 640, 176, 160));
    L.room(cell, T.box(448, 240, 80, 96)); L.room(cell, T.box(352, 368, 80, 96));
    // ════ hedges and boxes to get behind
    const low = (x, y, w, h, f = 56, o = {}) => L.room({ ...court, floor: f, ftex: 'floor_mat', step: 'wood_panel', light: 220, ...o }, T.box(x, y, w, h));
    low(-512, 96, 256, 48); low(720, 224, 48, 288); low(-640, 720, 320, 48); low(64, 720, 160, 64, 96, { ftex: 'floor_wood', step: 'crates' }); low(-912, 32, 64, 160, 96, { ftex: 'floor_wood', step: 'crates' });
    // ════ behind the plaster
    const den = { floor: 0, ceil: 112, light: 210, ftex: 'floor_carpet', ctex: 'ceil_wood', wall: 'curtain_red' };
    L.room({ ...den, secret: true }, T.box(R + 24, 120, 144, 176)); L.door({ ...den, face: 'plaster_cream', wall: 'doortrack' }, T.box(R, 160, 24, 96)); T.thing('shower', R + 96, 208);
  });
  // ════ the fountain
  [[272, 16, 'floor_white', 'step_edge'], [232, 32, 'floor_white', 'step_edge'], [192, 48, 'water', 'tile_blue'], [88, 64, 'floor_gold', 'gold_tile']].forEach(([r, floor, ftex, step]) => L.room({ ...court, floor, ftex, step, light: 225 + floor / 4 }, L.ngon(0, 0, r, 8)));
  L.thing('w_throne', 0, 0);
  both((T) => {
    const t = T.thing; t(T.pick('sauce', 'umbrella'), 440, 736); t('w_logger', -240, 464 + 16); t('w_bucket', -592, 376); t('w_softserve', 1136, -288); t('w_horn', -1136, 288 - 640); t('raincoat', 112, 376); t(T.pick('skates', 'steam'), -288, 1136);
    t('nuggets_box', 440, 424 + 480 - 380 - 330); t('nuggets', -480, 832); t('nuggets', 1136, 448); t('scoops_tub', -720, 240); t('scoops', 288, 624); t('logs_crate', 832, 352); t('gas_tank', 336, 1136); t('gas', -384, 192); t('rolls', -240, 376); t('rolls', 832, 832 - 64); t('roll', 640, 64); t('roll', -832, 832 - 64); t('patch', 400, 416); t('rolls', 1136, -832);
    t('lamp_tall', -976, 480); t('lamp_tall', 944, 144); t('lamp_tall', 304, 960); t('lamp_hang', -288, 1120); t('bulb_red', 1120, 288); t('bulb_blue', 1120, -288); t('lamp_hang', 336, 1120); t('plant', -560, 992 - 24); t('plant', 176, 992); t('candle', 200, 200 - 140); t('duck', 130, 40); t('bin', 992, 320); t('cone', 640, 880);
  });
  for (const T of [A, B]) come(T, -992, 1136 - 24, E);
  for (const T of [A, B]) { come(T, 1136, 832, S); come(T, 1136, -96, N); come(T, -136, 880, W); }
  return L.done();
}
