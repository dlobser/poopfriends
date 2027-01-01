// Level 2, "Boiler Room": what is under the toilets. Floors: 0 is the boiler hall, U (128) the catwalks and the control room, muck below.
// The round: toilets, stairs, balcony, lift down to the HALL. West: the coal and roll STORE, lift up, the gallery, over the boilers,
// the CONTROL ROOM (yellow key, closets open, a lift back down). East, yellow door: the PIPE RUN with the steam press, the PUMP ROOM
// (a switch raises the bridge to the red key). South, red door: up and out into the day.
export default function build({ level }) {
  const L = level({ id: 'e1m2', title: 'Boiler Room', music: 'm2', sky: 'day', par: 210 });
  const E = 0, N = Math.PI / 2, W = Math.PI, S = -Math.PI / 2, U = 128;
  const frame = { floor: 0, ceil: 96, light: 190, ftex: 'floor_metal', ctex: 'ceil_panel', wall: 'doortrack', drop: 'brick_red' };
  const rail = (...p) => { for (let i = 1; i < p.length; i++) L.line(p[i - 1], p[i], { block: 'body', mid: 'grate', name: 'railing' }); };

  // a kerb along the edge of a ledge, which lies on the left of the way from a to b: a low kerb, so he can throw down over it, with a post every so often; the line stops bodies
  const kerb = (on, ...p) => { for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), x = Math.round(-(b[1] - a[1]) / d * 8), y = Math.round((b[0] - a[0]) / d * 8); L.room({ ...on, floor: on.floor + 12, ftex: 'floor_gold', step: 'metal_yellow' }, [a, b, [b[0] + x, b[1] + y], [a[0] + x, a[1] + y]]); L.line(a, b, { block: 'body', name: 'railing' });
    const n = Math.max(1, Math.round(d / 112)), ux = (b[0] - a[0]) / d, uy = (b[1] - a[1]) / d; for (let k = 0; k <= n; k++) { const t = Math.min(d - 12, Math.max(0, k * d / n - 6)), q = (m) => [Math.round(a[0] + ux * m), Math.round(a[1] + uy * m)]; if (!ux || !uy) L.line(q(t), q(t + 12), { block: 'body', mid: 'grate' }); } } };

  // ───────── the toilets and the stairs down
  const loo = L.room({ floor: 224, ceil: 352, light: 225, ftex: 'floor_check', ctex: 'ceil_plaster', wall: 'tile_white' }, [[96, -640], [384, -640], [448, -576], [448, -256], [32, -256], [32, -576]]);
  L.room({ ...loo.props, light: 250, ctex: 'ceil_light' }, L.box(176, -512, 128, 64));
  L.room({ ...loo.props, floor: 240, step: 'step_edge', ftex: 'floor_blue' }, L.box(32, -544, 80, 224));
  L.wall([32, -544], [32, -320], { tex: 'stall' });
  L.wall([448, -512], [448, -320], { tex: 'sinks' });
  L.wall([320, -256], [384, -256], { tex: 'sign_staff' }); L.wall([96, -256], [160, -256], { tex: 'poster_wet' });
  for (let i = 0; i < 7; i++) L.room({ floor: 224 - i * 16, ceil: 320 - (i > 3 ? 48 : 0), light: 205 - i * 5, ftex: 'floor_metal', ctex: i > 3 ? 'ceil_pipes' : 'ceil_plaster', wall: i > 3 ? 'brick_red' : 'tile_white', step: 'step_metal', drop: 'pipes_across' }, L.box(176, -256 + i * 32, 128, 32));
  L.room({ floor: U, ceil: 240, light: 190, ftex: 'floor_metal', ctex: 'ceil_pipes', wall: 'brick_red' }, L.box(176, -32, 128, 32));

  // ───────── the boiler hall
  const hall = L.room({ floor: 0, ceil: 288, light: 190, ftex: 'floor_concrete', ctex: 'ceil_concrete', wall: 'brick_red' }, [[0, 0], [1056, 0], [1152, 96], [1152, 1088], [96, 1088], [0, 992]]);
  const pale = L.room({ ...hall.props, light: 225, ceil: 304, ctex: 'ceil_light' }, L.box(192, 560, 128, 64));
  L.room({ same: pale }, L.box(832, 608, 128, 64)); L.room({ same: pale }, L.box(832, 192, 128, 64));
  for (const [a, b, t] of [[[596, 0], [660, 0], 'pipes_up'], [[1152, 296], [1152, 424], 'gauges'], [[0, 368], [0, 464], 'pipes_up'], [[0, 592], [0, 720], 'vent']]) L.wall(a, b, { tex: t });
  // muck: a ring round the island and a channel off to the east wall
  const muck = L.room({ ...hall.props, floor: -32, light: 195, ftex: 'muck', wall: 'sewer_brick', step: 'concrete_stain', damage: 5 }, L.ngon(576, 496, 208, 8));
  L.room({ same: muck }, L.box(744, 448, 408, 96));
  L.room({ ...hall.props, floor: 0, ceil: 352, light: 245, ftex: 'floor_lino', ctex: 'sky', step: 'metal_yellow', drop: 'tile_mint' }, L.ngon(576, 496, 104, 8));      // the island, under a skylight
  const plate = L.room({ ...hall.props, ftex: 'floor_metal', light: 200, step: 'metal_rivet' }, L.box(368, 448, 112, 96));
  L.room({ same: plate }, L.box(560, 304, 64, 96)); L.room({ same: plate }, L.box(880, 448, 96, 96));
  const rung = L.room({ ...hall.props, floor: -16, ftex: 'floor_metal', step: 'step_metal' }, L.box(528, 648, 96, 40));      // ways up out of the muck
  L.room({ same: rung }, L.box(496, 304, 64, 40)); L.room({ same: rung }, L.box(992, 504, 64, 40)); L.room({ same: rung }, L.box(624, 304, 56, 40));
  // pillars
  for (const [x, y] of [[240, 752], [944, 752], [928, 320], [224, 336]]) L.solid(L.ngon(x, y, 30, 8), { wall: 'pipes_up' });
  // the balcony he comes in on, and the lift down (it goes when he steps on it)
  const walk = { ...hall.props, floor: U, light: 200, ftex: 'floor_grate', step: 'metal_yellow' };
  L.room(walk, [[0, 0], [480, 0], [480, 128], [64, 128], [0, 192]]);
  L.lift({ ...walk, ftex: 'floor_metal', step: 'lift_side', light: 215 }, L.box(480, 0, 96, 128), { low: 0, by: 'walk' });
  kerb(walk, [480, 128], [64, 128], [0, 192]);
  // the catwalks: west wall, then north over the boilers
  L.room(walk, [[0, 480], [112, 480], [112, 960], [1152, 960], [1152, 1088], [96, 1088], [0, 992]]);
  L.wall([112, 960], [1152, 960], { tex: 'pipes_across', part: 'lower' });
  for (const x of [256, 512]) { L.room({ ...walk, step: 'boiler' }, L.box(x, 896, 128, 64)); for (const q of [x, x + 128]) L.wall([q, 896], [q, 960], { tex: 'metal_rust', part: 'lower' }); }
  // the third boiler sinks when it is pressed: behind it, the Soft Serve
  L.lift({ ...walk, step: 'boiler' }, L.box(768, 896, 128, 192), { low: 0, wait: 4, speed: 140 }); for (const q of [768, 896]) L.wall([q, 896], [q, 960], { tex: 'metal_rust', part: 'lower' });
  const warm = { floor: 0, ceil: 112, light: 190, ftex: 'floor_mat', ctex: 'ceil_wood', wall: 'paper_ducks' };
  L.room({ ...warm, wall: 'brick_red', light: 160 }, L.box(784, 1088, 96, 24));
  L.room({ ...warm, secret: true }, [[752, 1112], [912, 1112], [944, 1160], [944, 1280], [720, 1280], [720, 1160]]);
  // a duct of pipes the bulbs hang from
  L.room({ ...hall.props, ceil: 208, light: 180, ctex: 'ceil_pipes', drop: 'pipes_across' }, L.box(112, 816, 1040, 48));
  // the ledge under the corner of the catwalks: only by dropping on to it
  L.room({ ...hall.props, floor: 56, light: 210, ftex: 'floor_wood', step: 'wood_plank', secret: true }, L.box(112, 880, 96, 80));
  kerb(walk, [0, 480], [112, 480], [112, 880]); rail([208, 960], [256, 960], [256, 896], [384, 896], [384, 960], [512, 960], [512, 896], [640, 896], [640, 960], [768, 960]); rail([896, 960], [1152, 960]);

  // ───────── the store: coal and rolls
  L.room({ ...frame, ceil: 112, light: 200, wall: 'brick_red' }, L.box(-32, 224, 32, 128));
  const store = L.room({ floor: 0, ceil: 256, light: 195, ftex: 'floor_wood', ctex: 'ceil_wood', wall: 'wood_plank' }, [[-32, 192], [-32, 416], [-256, 640], [-832, 640], [-832, 32], [-192, 32]]);
  for (const [r, z] of [[136, 16], [96, 32], [56, 48]]) L.room({ ...store.props, floor: z, light: 205 + z / 2, ftex: 'floor_dirt', step: 'metal_rust', ...(z === 48 ? { ceil: 336, ctex: 'sky', drop: 'brick_red', light: 245 } : {}) }, L.ngon(-688, 176, r, 8));      // the heap under the chute
  L.solid(L.box(-448, 256, 128, 64), { wall: 'crates' }); L.solid(L.box(-384, 320, 64, 64), { wall: 'crates' });
  L.room({ ...store.props, floor: 64, ftex: 'ceil_wood', step: 'crates' }, L.box(-512, 256, 64, 64)); L.room({ ...store.props, floor: 64, ftex: 'ceil_wood', step: 'crates' }, L.box(-256, 32, 64, 64));
  L.room({ ...store.props, floor: 64, ftex: 'ceil_wood', step: 'cardboard' }, L.box(-832, 384, 64, 128));
  const shelf = L.room({ ...store.props, ceil: 128, light: 215, wall: 'shelves', drop: 'wood_plank' }, L.box(-448, 16, 192, 16)); L.room({ same: shelf }, L.box(-848, 528, 16, 64));
  L.room({ ...store.props, light: 235, ctex: 'ceil_light' }, L.box(-640, 544, 128, 64));
  L.lift({ ...store.props, floor: U, ceil: 240, light: 220, ftex: 'floor_metal', ctex: 'ceil_light', wall: 'metal_yellow', step: 'lift_side' }, L.box(-640, 640, 96, 96), { low: 0 });
  // the gallery over it: blue light, a grille to look down through
  const gal = L.room({ floor: U, ceil: 240, light: 160, ftex: 'floor_metal', ctex: 'ceil_pipes', wall: 'pipes_across' }, [[-672, 736], [0, 736], [0, 864], [-192, 864], [-240, 912], [-400, 912], [-448, 864], [-672, 864]]);
  L.room({ ...gal.props, floor: 152, ceil: 216, light: 190, ftex: 'floor_metal', wall: 'metal_panel' }, L.box(-480, 640, 160, 96)); L.line([-480, 656], [-320, 656], { mid: 'grate', block: true });
  L.room({ ...gal.props, light: 185, wall: 'gauges' }, L.box(-384, 912, 128, 24));

  // ───────── the control room, over the hall on one side and the pumps on the other
  L.room({ ...frame, floor: U, ceil: 224, wall: 'metal_panel' }, L.box(1152, 1000, 32, 64)); L.wall([1184, 1000], [1184, 1064], { tex: 'metal_panel', part: 'upper' }); L.door({ ...frame, floor: U, ceil: 224, face: 'door_metal' }, L.box(1160, 1000, 16, 64));
  const ctl = L.room({ floor: U, ceil: 256, light: 205, ftex: 'floor_lino', ctex: 'ceil_panel', wall: 'metal_panel' }, [[1184, 616], [1504, 616], [1568, 680], [1568, 1088], [1184, 1088]]);
  L.room({ ...ctl.props, light: 245, ctex: 'ceil_light' }, L.box(1312, 832, 128, 64));
  L.room({ ...ctl.props, floor: 160, light: 215, ftex: 'floor_metal', step: 'gauges' }, L.box(1184, 760, 32, 128));
  const view = { ...ctl.props, floor: 160, ceil: 224, light: 210, ftex: 'floor_metal', step: 'gauges', wall: 'metal_yellow' };
  L.room({ ...view }, L.box(1152, 744, 32, 160)); L.line([1168, 744], [1168, 904], { mid: 'window_frame', block: true });
  L.room({ ...view, floor: 144, ceil: 208, step: 'step_metal', drop: 'metal_panel' }, L.box(1568, 824, 32, 160));      // low enough to step into: the red key is down there L.line([1584, 824], [1584, 984], { mid: 'window_frame', block: true });
  L.room({ ...ctl.props, floor: 144, light: 235, ftex: 'floor_gold', step: 'step_metal' }, L.ngon(1472, 712, 52, 8));
  for (const x of [1216, 1424]) {      // the lockers that sink when he takes the key
    L.room({ ...ctl.props, floor: 256, step: 'lockers', tag: 'keytrap', machine: { type: 'floor', to: U, speed: 130 } }, L.box(x, 1088, 128, 16));
    L.room({ ...ctl.props, light: 170, wall: 'towels', tag: 'mob' }, L.box(x, 1104, 128, 88));
  }
  L.trigger([1344, 616], [1568, 840 - 32], { tag: 'keytrap', wake: 'mob', once: true });
  // the short way back: this door opens with the lockers, on to a lift down into the hall
  L.room({ ...frame, floor: U, ceil: 224 }, L.box(1152, 632, 32, 64)); L.wall([1184, 632], [1184, 696], { tex: 'metal_panel', part: 'upper' }); L.door({ ...frame, floor: U, ceil: 224, face: 'door_metal' }, L.box(1160, 632, 16, 64), { tag: 'keytrap', stay: true });
  L.lift({ ...walk, ftex: 'floor_metal', step: 'lift_side' }, L.box(1040, 616, 112, 96), { low: 0, by: 'walk' });

  // ───────── the pipe run, behind the yellow door
  L.room(frame, L.box(1152, 192, 32, 64)); L.door({ ...frame, face: 'door_yellow' }, L.box(1160, 192, 16, 64), { key: 'yellow' });
  const run = { floor: 0, ceil: 128, light: 165, ftex: 'floor_metal', ctex: 'ceil_pipes', wall: 'pipes_across', step: 'step_metal', drop: 'metal_rivet' }, low = { ...run, floor: -48 };
  L.room({ ...low, ceil: 144, light: 185, ftex: 'floor_concrete', wall: 'brick_red' }, L.ngon(1536, -272, 180, 8));      // the valve room
  L.room(run, [[1184, 160], [1376, 160], [1472, 64], [1472, -32], [1600, -32], [1600, 112], [1424, 288], [1184, 288]]);
  for (let i = 0; i < 3; i++) L.room({ ...run, floor: -16 - i * 16, light: 170, wall: 'brick_red' }, L.box(1472, -64 - i * 32, 128, 32));
  L.room({ ...low, floor: -64, ceil: 144, light: 190, ftex: 'muck', step: 'metal_yellow', wall: 'concrete_stain', damage: 5 }, L.ngon(1536, -272, 60, 8)); L.solid(L.ngon(1536, -272, 24, 8), { wall: 'pipes_up' });
  L.room({ ...low, ceil: 80, light: 180, wall: 'metal_rivet' }, L.box(1696, -336, 392, 128));
  for (const x of [1720, 1848, 1976]) L.room({ ...low, ceil: 80, light: 200, ftex: 'floor_drain', ctex: 'ceil_concrete', wall: 'metal_rust', drop: 'metal_yellow', tag: 'press', machine: { type: 'crusher', low: -40, speed: 75 } }, L.box(x, -336, 80, 128));
  L.trigger([1472, -48], [1600, -48], { tag: 'press', once: true });
  // half way through the press, a pocket to stand in; its back wall is a vent that opens
  L.room({ ...low, ceil: 80, light: 175, wall: 'metal_rivet' }, L.box(1848, -400, 80, 64));
  L.door({ ...low, ceil: 48, face: 'vent', wall: 'doortrack' }, L.box(1856, -416, 64, 16), { stay: true });
  L.room({ ...low, ceil: 80, light: 190, ftex: 'floor_mat', wall: 'tile_yellow', secret: true }, [[1824, -416], [1952, -416], [1984, -448], [1984, -560], [1792, -560], [1792, -448]]);
  // past the press: a corner room and up again
  L.room({ ...low, ceil: 112, light: 180, ftex: 'floor_concrete', wall: 'brick_red' }, [[2088, -352], [2240, -352], [2304, -288], [2304, -96], [2240, -32], [2112, -32], [2088, -56]]);
  for (let i = 0; i < 3; i++) L.room({ ...run, floor: -32 + i * 16, light: 170, wall: 'brick_red' }, L.box(2112, -32 + i * 32, 128, 32));
  L.room(run, L.box(2112, 64, 128, 96)); L.room({ ...frame, drop: 'sewer_brick' }, L.box(2144, 160, 64, 32)); L.door({ ...frame, face: 'door_metal' }, L.box(2144, 168, 64, 16));

  // ───────── the pump room
  const pump = L.room({ floor: -40, ceil: 288, light: 185, ftex: 'muck', ctex: 'ceil_concrete', wall: 'sewer_brick', damage: 5 }, [[1600, 192], [2336, 192], [2432, 288], [2432, 1152], [1600, 1152]]);
  const quay = { ...pump.props, floor: 0, light: 195, ftex: 'floor_concrete', step: 'metal_rust', damage: 0 }, high = { ...quay, floor: 64, ftex: 'floor_metal' };
  L.room(quay, [[1600, 192], [2336, 192], [2432, 288], [2432, 576], [2288, 576], [2288, 352], [1600, 352]]);
  for (let i = 0; i < 4; i++) L.room({ ...high, floor: 16 + i * 16, step: 'step_metal' }, L.box(2288, 576 + i * 32, 144, 32));
  L.room(high, [[2288, 704], [2432, 704], [2432, 1152], [2064, 1152], [2064, 1024], [2224, 1024], [2288, 960]]);
  L.room({ ...high, light: 240, ftex: 'floor_gold', ceil: 336, ctex: 'sky', drop: 'tile_mint' }, L.ngon(1840, 864, 120, 8)); L.solid(L.ngon(1840, 936, 28, 8), { wall: 'gauges' });      // the red key's island
  for (const x of [1948, 2068, 2176]) L.room({ ...high, floor: -40, light: 200, step: 'metal_yellow', tag: 'bridge', machine: { type: 'floor', to: 64, speed: 60 } }, L.box(x, 816, x === 1948 ? 120 : x === 2068 ? 108 : 112, 96));
  L.room({ ...high, floor: 88, ftex: 'floor_gold', step: 'metal_yellow', tag: 'bridge', machine: { type: 'floor', to: 64, speed: 60 } }, L.box(2288, 816, 16, 96));      // a kerb that sinks as the bridge comes up, so nobody walks off here before
  for (const x of [1696, 2160]) for (let i = 0; i < 2; i++) L.room({ ...quay, floor: -14 - i * 14, step: 'step_metal', ftex: 'floor_metal' }, L.box(x, 352 + i * 32, 96, 32));      // up out of the muck
  for (const [x, y] of [[1712, 592], [2096, 592]]) L.solid(L.ngon(x, y, 44, 8), { wall: 'pipes_up' });
  L.solid(L.box(1920, 1088, 64, 64), { wall: 'drain_pipe' });
  kerb(quay, [2288, 576], [2288, 352], [2256, 352]); kerb(quay, [2160, 352], [1792, 352]); kerb(quay, [1696, 352], [1600, 352]); rail([2288, 576], [2288, 704]);
  kerb(high, [2064, 1152], [2064, 1024], [2224, 1024], [2288, 960], [2288, 912]); kerb(high, [2288, 816], [2288, 704]);
  L.room({ ...high, ceil: 192, light: 230, wall: 'tile_white', drop: 'sewer_brick' }, L.box(2192, 1152, 96, 32)); L.switch([2208, 1184], [2272, 1184], { tag: 'bridge', wake: 'gang', once: true });
  // who the bridge lets in: three bits of wall go up
  const shut = (p, poly) => L.room({ ...p, ceil: p.floor, drop: p.wall, tag: 'bridge', machine: { type: 'ceil', to: p.floor + 112, speed: 90 } }, poly), den = (p, poly) => L.room({ ...p, ceil: p.floor + 112, light: 160, ctex: 'ceil_pipes', wall: 'metal_rust', tag: 'gang' }, poly);
  shut(quay, L.box(1664, 176, 128, 16)); den(quay, L.box(1656, 64, 144, 112));
  shut(high, L.box(2432, 976, 16, 128)); den(high, L.box(2448, 968, 112, 144));
  shut(hall.props, L.box(896, -16, 128, 16)); den(hall.props, L.box(896, -128, 128, 112));
  // the overflow: from the pumps back to the hall, one way, knee deep
  const over = { ...pump.props, ceil: 88, light: 165, ctex: 'ceil_concrete', wall: 'sewer_slime', step: 'sewer_brick', drop: 'sewer_brick' };
  L.room({ ...over, floor: -24 }, [[1424, 384], [1600, 384], [1600, 480], [1464, 480]]);
  L.room({ ...over, floor: -8 }, [[1320, 448], [1360, 448], [1424, 384], [1464, 480], [1400, 544], [1320, 544]]);
  L.room({ ...over, floor: -32, light: 175 }, L.box(1152, 448, 168, 96));      // long enough that nobody can hop in from the bank

  // ───────── the way up and out, behind the red door
  L.room(frame, L.box(736, -32, 64, 32)); L.door({ ...frame, face: 'door_red' }, L.box(736, -24, 64, 16), { key: 'red' });
  L.room({ floor: 0, ceil: 128, light: 205, ftex: 'floor_white', ctex: 'ceil_plaster', wall: 'tile_white' }, L.box(704, -160, 128, 128)); L.wall([704, -128], [704, -64], { tex: 'sign_exit' }); L.wall([832, -128], [832, -64], { tex: 'lamp_wall' });
  const well = L.room({ floor: 0, ceil: 352, light: 235, ftex: 'floor_concrete', ctex: 'sky', wall: 'brick_yellow' }, [[576, -224], [640, -160], [1024, -160], [1088, -224], [1088, -480], [576, -480]]);
  const top = { ...well.props, floor: U, ftex: 'floor_mat', step: 'brick_grey', light: 245 };
  L.room(top, [[576, -480], [1088, -480], [1088, -656], [1024, -720], [640, -720], [576, -656]]);
  L.room(top, L.box(576, -480, 96, 96)); L.room(top, L.box(992, -480, 96, 96));
  L.lift({ ...top, ftex: 'floor_metal', step: 'lift_side' }, L.box(776, -480, 112, 96), { low: 0 });
  rail([672, -384], [672, -480], [776, -480]); rail([888, -480], [992, -480], [992, -384]);
  for (let i = 0; i < 2; i++) L.room({ ...top, floor: U + 16 + i * 16, step: 'step_edge', ftex: 'floor_white' }, L.box(752 + i * 16, -720 + i * 0, 160 - i * 32, 64 - i * 32));
  L.room({ ...top, floor: 160, ceil: 288, light: 240, ctex: 'ceil_plaster', ftex: 'floor_white', wall: 'tile_white', drop: 'brick_yellow' }, L.box(784, -768, 96, 48)); L.exitSwitch([800, -768], [864, -768]);

  // ───────── who is there
  // A shot is heard through every open doorway, so only the hall and two scouts listen; the rest wait until they see him.
  let deaf = false; const who = (type, x, y, angle, skill = 1) => L.thing(type, x, y, { angle, skill, ambush: deaf });
  who('player', 240, -528, N);
  // the hall
  who('penguin', 320, 720, S); who('penguin', 800, 720, E); who('penguin', 1040, 320, N, 2); who('penguin', 960, 640, E, 3);
  who('rabbit', 272, 272, N); who('rabbit', 1040, 176, N); who('rabbit', 176, 640, S, 3);
  who('goose', 448, 1024, E); who('goose', 704, 1024, E, 3);
  // the store: one comes to look when it hears him, as does one from the gallery
  who('penguin', -288, 480, E); who('penguin', -320, 832, E); deaf = true; who('penguin', -560, 128, E);
  who('rabbit', -560, 448, E); who('rabbit', -400, 192, E, 3); who('cow', -720, 448, E); who('cow', -560, 352, E, 3);
  // the gallery and the control room
  who('rabbit', -160, 800, W, 2); who('rabbit', -96, 800, W, 3); who('penguin', 1376, 992, W);
  who('rabbit', 1248, 1144, S); who('rabbit', 1312, 1144, S); who('penguin', 1488, 1144, S); who('rabbit', 1280, 1160, S, 2); who('penguin', 1528, 1144, S, 3);
  // the pipe run
  who('penguin', 1440, -208, N); who('penguin', 1632, -336, N, 2); who('rabbit', 1536, 32, N); who('rabbit', 1440, -336, N, 3);
  who('goose', 2192, -272, W, 2); who('rabbit', 2208, -128, S);
  // the pumps
  who('penguin', 1888, 256, E); who('penguin', 2368, 448, S); who('penguin', 2256, 256, W, 2);
  who('goose', 1856, 800, S); who('goose', 2144, 1088, S); who('goose', 1792, 832, S, 3); who('goose', 2112, 288, W, 2); who('rabbit', 1680, 272, E, 3);
  who('penguin', 1728, 120, N); who('rabbit', 1688, 120, N); who('rabbit', 1768, 120, N, 3);
  who('penguin', 2504, 1008, W); who('rabbit', 2504, 1072, W); who('rabbit', 2480, 1040, W, 2);
  who('penguin', 960, -80, N); who('penguin', 920, -72, N, 2);
  // the way out
  who('goose', 624, -432, N); who('goose', 1040, -432, N, 2); who('penguin', 672, -272, N); who('cow', 832, -560, N, 2);

  // ───────── what there is to find
  const put = (type, ...at) => { for (const [x, y, skill] of at) L.thing(type, x, y, skill ? { skill } : {}); };
  put('w_squeezy', [240, -368]);      // he starts with bare mitts: this stands in his way
  put('w_bucket', [576, 496]); put('scoops', [576, 560]); put('nuggets', [352, -576]); put('roll', [64, -360], [64, -416]);
  put('key_yellow', [1472, 712]); put('key_red', [1840, 832]);
  put('w_softserve', [832, 1216]); put('nuggets_box', [896, 1240]); put('raincoat', [160, 920]); put('boots', [1888, -504]); put('fresh', [1824, -528]);
  put('nuggets', [-688, 592], [-352, 880], [1232, 680], [2208, -320], [2368, 752]);
  put('scoops', [-688, 176], [1120, 1024], [1560, -144], [2400, 320]);
  put('rolls', [640, 64], [-176, 480], [2160, -208], [-640, 64], [1520, 1000], [2400, 544], [1008, 80]); put('roll', [-800, 592], [40, 800], [720, 80], [1232, 944], [1616, -160], [2176, 32], [1640, 320], [2400, 720], [736, -112], [800, -112]);
  put('patch', [416, -400], [416, -368], [416, -336], [-416, 64], [-384, 64], [1232, 640], [2128, 1120], [2384, 1120], [1248, 272], [1136, 720]);

  // ───────── furniture and light
  put('lamp_floor', [296, -288], [1024, 896], [144, 224], [-64, 384], [-664, 616], [-520, 616], [1120, 168], [1120, 280], [688, 32], [848, 32]); put('toilet', [64, -480]); put('bin', [416, -288]); put('mop_bucket', [416, -560]); put('plunger', [128, -600]); put('duck', [-800, 560], [752, 1184], [1968, -464]);
  for (const x of [320, 576]) L.thing('bulb_red', x, 840); L.thing('bulb_green', 832, 840); for (const x of [192, 448, 704, 1000]) L.thing('lamp_hang', x, 840);
  put('bulb_blue', [-512, 800], [-96, 800], [1888, -368]); put('bulb_red', [-320, 896], [1280, 224], [1536, 48], [2176, 104]); put('bulb_green', [1480, -272], [2240, -192]); put('pipe_drip', [1400, 224], [1600, -224], [1300, 496], [-224, 800], [2272, -128]);
  put('crate', [-96, 240], [-800, 352], [-224, 560], [-608, 288], [1040, 48], [1096, 1000 - 160], [2344, 272], [1536, -412]); put('roll_stack', [-320, 72], [-288, 560], [-480, 72], [-800, 64], [-768, 304]);
  put('cone', [656, 272], [360, 432], [1672, -216], [1672, -328]); put('lamp_tall', [2400, 992], [1632, 240], [1216, 1056]); put('sink', [1552, 1064]); put('bin', [1344, 1064]);
  put('plant', [616, -232], [1048, -232], [616, -664], [1048, -664], [720, -696], [944, -696]); put('puddle', [832, -288], [1100, 400]);
  return L.done();
}
