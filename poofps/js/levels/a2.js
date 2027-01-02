// Wash Day (1 v 1). A big laundry, long ways: two balconies face each other over the machines, each with stairs at one end and a goods lift at the other.
// Hot corridors join them down both sides, sinking to the floor half way. Behind each balcony is a yard where the towels hang. In the middle, the drum.
import { kit, spawner, N, S, E, W } from './arena-kit.js';
export default function build({ level }) {
  const L = level({ id: 'a2', title: 'Wash Day', music: 'm3', sky: 'day', arena: true }), { both, stairs, A, B } = kit(L), come = spawner(L), UP = 128;
  const hall = { floor: 0, ceil: 304, light: 205, ftex: 'floor_lino', ctex: 'ceil_panel', wall: 'tile_mint' };
  const hot = { floor: UP, ceil: UP + 128, light: 165, ftex: 'floor_metal', ctex: 'ceil_pipes', wall: 'pipes_across', step: 'step_metal', drop: 'metal_panel' };
  const yard = { floor: UP, ceil: UP + 240, light: 235, ftex: 'floor_mat', ctex: 'sky', wall: 'brick_yellow', step: 'step_wood' };
  const way = { ceil: UP + 112, light: 205, ftex: 'floor_metal', ctex: 'ceil_panel', wall: 'doortrack' };
  L.room(hall, L.box(-1200, -992, 2400, 1984));
  both((T) => {
    // ════ the balcony, its stairs and its lift
    const top = { ...hall, floor: UP, ftex: 'floor_check', wall: T.pick('tile_pink', 'tile_yellow'), step: T.pick('tile_pink', 'tile_yellow') }; L.room(top, T.box(-1200, 672, 2400, 320));
    L.room({ ...top, light: 250, ctex: 'ceil_light' }, T.box(-64, 768, 128, 64)); L.room({ ...top, light: 250, ctex: 'ceil_light' }, T.box(-832, 768, 128, 64)); L.room({ ...top, light: 250, ctex: 'ceil_light' }, T.box(704, 768, 128, 64));
    stairs(T, { ...hall, ftex: 'floor_white', step: 'step_edge', light: 220 }, -1040, 400, 176, 272, 'n', 0, UP);
    L.lift({ ...hall, floor: UP, ftex: 'floor_metal', step: 'lift_side', light: 240 }, T.box(736, 544, 128, 128), { low: 0, speed: 180, wait: 2.5 });
    T.line([-320, 672], [320, 672], { block: 'body', mid: 'chain_fence' });
    for (const x of [-1088, -512, 448, 960]) T.wall([x, 992], [x + 128, 992], { tex: 'shelves' });
    // machines: as high as your chest and your head; the tall ones can be walked on from the balcony
    const box = (x, y, w, h, f, tex, more) => L.room({ ...hall, floor: f, ftex: 'floor_white', step: tex, light: 220, ...more }, T.box(x, y, w, h));
    box(-352, 560, 704, 112, 112, 'dryer'); box(-704, 176, 384, 80, 128, 'washer'); box(192, 288, 384, 80, 128, 'washer'); box(864, 144, 80, 256, 56, 'cardboard'); box(-1008, 96, 128, 128, 56, 'crates', { ftex: 'floor_wood' });
    L.solid(T.box(-64, 336, 128, 96), { wall: 'lockers' });
    // ════ the hot corridor down the side, and the ways into it
    L.room(hot, T.box(1232, -992, 224, 1984)); L.room({ ...hot, floor: 0, ceil: 176, light: 150, ftex: 'floor_drain' }, T.box(1232, -240, 224, 480));
    stairs(T, { ...hot, ceil: UP + 128 }, 1232, 240, 224, 288, 'n', 0, UP); stairs(T, { ...hot, ceil: UP + 128 }, 1232, -528, 224, 288, 's', 0, UP);
    L.room({ ...way, floor: 0 }, T.box(1200, -80, 32, 160)); L.room({ ...way, floor: UP }, T.box(1200, 752, 32, 144)); L.room({ ...way, floor: UP }, T.box(1200, -896, 32, 144));
    for (const y of [352, -512]) L.room({ ...way, floor: UP + 32, ceil: UP + 112, step: 'metal_panel' }, T.box(1200, y, 32, 160));
    // ════ the yard at the back: towels in rows
    L.room(yard, T.box(-1008, 1024, 2016, 352)); L.room({ ...yard, floor: UP - 16, ftex: 'floor_dirt' }, T.box(-528, 1104, 1056, 192)); L.room({ ...yard, floor: UP - 32, ftex: 'floor_dirt' }, T.box(-400, 1136, 800, 128));
    for (const x of [-688, 528]) L.room({ ...way, floor: UP }, T.box(x, 992, 160, 32)); L.room({ ...way, floor: UP + 36, ceil: UP + 112, step: 'tile_mint' }, T.box(-96, 992, 192, 32));
    for (const [x, y] of [[-256, 1120], [-96, 1216], [96, 1120], [256, 1216]]) L.solid(T.box(x - 6, y - 32, 12, 112), { wall: 'towels' });
    for (const x of [-896, 832]) L.solid(T.box(x, 1152, 32, 128), { wall: 'towels' });
    // ════ behind one row of shelves there is a door
    const den = { floor: UP, ceil: UP + 112, light: 205, ftex: 'floor_carpet', ctex: 'ceil_wood', wall: 'paper_stripes' };
    L.room({ ...den, secret: true }, T.box(1088, 1040, 224, 144)); L.door({ ...den, face: 'vent', wall: 'doortrack' }, T.box(1296, 992, 96, 48)); L.room(den, T.box(1296, 1040, 96, 144)); T.thing('shower', 1152, 1112);
  });
  // ════ the drum
  [[344, 16], [304, 32], [264, 48]].forEach(([r, f]) => L.room({ ...hall, floor: f, ftex: 'floor_metal', step: 'step_metal', light: 190 + f }, L.ngon(0, 0, r, 8))); L.room({ ...hall, floor: 48, ftex: 'foam', light: 255 }, L.ngon(0, 0, 150, 8));
  both((T) => L.solid(T.poly([[200, -112], [232, -112], [264, 0], [232, 112], [200, 112], [228, 0]]), { wall: 'metal_rivet' }));
  L.thing('w_throne', 0, 0);
  both((T) => {
    const t = T.thing; t(T.pick('sauce', 'fresh'), 1344, 0); t('w_logger', 0, 1200); t('w_bucket', -512, 832); t('w_softserve', 384, 832); t('w_horn', -1104, 0); t('raincoat', 384, 176); t(T.pick('skates', 'steam'), -864, 1120);
    t('nuggets_box', 0, 912); t('nuggets', -576, 352); t('nuggets', 1344, 640); t('scoops_tub', 640, 448); t('scoops', -160, 496); t('logs_crate', 864, 1112); t('gas_tank', 1344, -640); t('rolls', 160, 496); t('rolls', 1104, 896); t('roll', -928, 320); t('roll', 704, 64); t('patch', -464, 592);
    t('lamp_floor', -1152, 704); t('lamp_floor', 1152, 704); t('bulb_red', 1344, 192); t('bulb_red', 1344, -192); t('bulb_green', 1344, 880); t('lamp_tall', -992, 1344); t('lamp_tall', 976, 1344); t('mop_bucket', -1152, 480); t('duck', 64, 80); t('roll_stack', 1152, 480); t('plant', -720, 1056); t('bin', -752, 944);
  });
  for (const T of [A, B]) come(T, -1104, 896, E);
  for (const T of [A, B]) { come(T, 1344, 912, S); come(T, 352, 1328, W); come(T, 1104, 272, N); }
  return L.done();
}
