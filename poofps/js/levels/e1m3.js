// Spin Cycle: the laundry. A ring of rooms round the drum hall, which has a great washing drum in the middle.
// South: reception (start). South-east: the dryer hall. Middle: the drum hall. West: the washer hall, with the shelf walk on top of the
// machines and the blue key. North-west: the sheet room and the lift up to the walk. South-west: the sorting room, back to reception.
// East, blue door: the stain room, with the yellow key beyond the bleach; its back stairs come out on a balcony over the drum.
// North, yellow door: the drying yard and the exit.
export default function build({ level }) {
  const L = level({ id: 'e1m3', title: 'Spin Cycle', music: 'm3', sky: 'dusk', par: 240 });
  const E = 0, N = Math.PI / 2, W = Math.PI, S = -Math.PI / 2;
  const frame = { floor: 0, ceil: 128, light: 190, ftex: 'floor_metal', ctex: 'ceil_panel', wall: 'doortrack' };
  // a piece of a ring between two radii, from corner i to corner j of a regular polygon
  const ring = (cx, cy, r, q, sides, i, j) => { const a = L.ngon(cx, cy, r, sides), b = L.ngon(cx, cy, q, sides), at = (l, k) => l[((k % sides) + sides) % sides], out = []; for (let k = i; k <= j; k++) out.push(at(a, k)); for (let k = j; k >= i; k--) out.push(at(b, k)); return out; };
  // a window: a sill, a frame nobody gets through, and (x or y) which way it is looked through
  const window_ = (props, x, y, w, h, across) => { L.room({ ftex: 'floor_wood', ctex: 'ceil_wood', wall: 'wood_plank', light: 220, ...props }, L.box(x, y, w, h)); if (across === 'x') L.line([x + w / 2, y], [x + w / 2, y + h], { mid: 'window_frame', block: true }); else L.line([x, y + h / 2], [x + w, y + h / 2], { mid: 'window_frame', block: true }); };
  const friend = (type, x, y, angle, skill = 1, o = {}) => L.thing(type, x, y, { angle, skill, ...o });
  const some = (type, list) => { for (const [x, y] of list) L.thing(type, x, y); };

  // ════ the ways between the rooms (painted first: the rooms cover their ends)
  const way = { floor: 0, ceil: 144, light: 185, ftex: 'floor_lino', ctex: 'ceil_panel', wall: 'tile_band' };
  L.room({ ...way, wall: 'tile_white' }, L.box(304, -928, 256, 128));                       // reception to the dryer hall
  L.room(way, L.box(360, -368, 200, 144));                                                  // dryer hall to the drum hall
  L.room({ ...way, ceil: 192, light: 200 }, L.box(-720, -104, 260, 208));                   // drum hall to the washer hall
  L.room({ ...way, wall: 'tile_check' }, L.box(-880, 496, 128, 260));                       // washer hall to the sheet room
  L.room({ ...way, wall: 'tile_pink' }, L.box(-880, -624, 128, 128));                       // washer hall to the sorting room
  L.room({ ...way, wall: 'tile_white' }, L.box(-464, -928, 160, 128));                      // sorting room to reception
  L.room({ ...way, wall: 'tile_blue', light: 200 }, L.box(480, -64, 192, 128));             // drum hall to the stain room
  L.room({ ...way, wall: 'tile_yellow', light: 210 }, L.box(-64, 480, 128, 192));           // drum hall to the yard
  L.room({ ...way, ceil: 128, wall: 'tile_check' }, L.box(-1576, 832, 192, 128));           // sheet room to the lift

  // ════ the drum hall: an arcade of washers round a tall round hall, a moat of suds, the drum
  const arcade = L.room({ floor: 0, ceil: 128, light: 175, ftex: 'floor_lino', ctex: 'ceil_panel', wall: 'washer', drop: 'tile_mint' }, L.ngon(0, 0, 512, 16));
  const hall = L.room({ floor: 0, ceil: 352, light: 215, ftex: 'floor_white', ctex: 'ceil_plaster', wall: 'tile_mint' }, L.ngon(0, 0, 408, 16));
  for (const i of [5, 6, 9, 10, 13, 14]) { const [x, y] = L.ngon(0, 0, 408, 16)[i]; L.solid(L.ngon(x, y, 28, 8), { wall: 'tile_pink' }); }
  L.room({ ...hall.props, ctex: 'ceil_light', light: 230 }, L.ngon(0, 0, 344, 16));
  L.room({ ...hall.props, floor: -16, ftex: 'foam', wall: 'tile_pink', light: 225 }, L.ngon(0, 0, 320, 16));
  L.room({ ...hall.props, ftex: 'floor_blue', step: 'step_edge', light: 225 }, L.ngon(0, 0, 248, 16));
  const rim = L.room({ ...hall.props, floor: 96, step: 'metal_rivet', ftex: 'floor_metal', light: 225 }, L.ngon(0, 0, 192, 8));
  const drum = L.room({ ...hall.props, ceil: 288, drop: 'metal_rivet', ctex: 'ceil_light', ftex: 'foam', wall: 'metal_panel', light: 250, secret: true }, L.ngon(0, 0, 160, 8));
  L.room({ ...drum.props, secret: false, floor: 16, step: 'step_edge', ftex: 'floor_gold' }, L.ngon(-76, -56, 40, 8));
  L.room({ ...rim.props, step: 'metal_yellow', wall: 'metal_rivet', tag: 'hatch', machine: { type: 'floor', to: 0, speed: 50 } }, ring(0, 0, 192, 160, 8, 5, 6));
  for (const [a, b] of [[[177, -73], [177, 73]], [[-177, -73], [-177, 73]], [[-73, 177], [73, 177]]]) L.wall(a, b, { tex: 'gauges', part: 'lower', xoff: 23 });
  // the balcony: back from the stain room, a drop to the yellow door
  const balcony = L.room({ ...hall.props, floor: 128, step: 'washer', ftex: 'floor_wood', wall: 'tile_mint', light: 220 }, [[426, 284], [284, 426], [210, 330], [244, 244], [330, 210]]);
  const landing = { ...balcony.props, ceil: 256, wall: 'tile_blue', light: 190, ctex: 'ceil_panel' };
  L.room(landing, [[401, 309], [464, 372], [464, 560], [360, 560], [360, 452], [309, 401]]);
  for (let i = 0; i < 8; i++) L.room({ ...landing, floor: 112 - i * 16, ceil: 240 - i * 8, step: 'step_edge', ftex: 'floor_blue', light: 185 }, L.box(464 + i * 24, 464, 24, 96));
  window_({ floor: 168, ceil: 232, step: 'tile_blue', drop: 'tile_blue' }, 376, 560, 64, 104, 'y');
  // a washer in the arcade that is a door (its light is brighter, and there is a crack beside it)
  L.door({ ...arcade.props, light: 235, wall: 'metal_panel', face: 'washer' }, [[-378, -332], [-332, -378], [-343, -389], [-389, -343]], { stay: true });
  L.room({ floor: 0, ceil: 128, light: 205, ftex: 'foam', ctex: 'ceil_pipes', wall: 'pipes_up', secret: true }, [[-420, -312], [-312, -420], [-397, -505], [-505, -397]]);
  L.wall([-426, -284], [-378, -332], { tex: 'tile_crack', xoff: 24 });

  // ════ reception
  const rec = L.room({ floor: 0, ceil: 160, light: 205, ftex: 'floor_check', ctex: 'ceil_plaster', wall: 'tile_white' }, [[-320, -1120], [-224, -1216], [224, -1216], [320, -1120], [320, -704], [192, -576], [-192, -576], [-320, -704]]);
  L.room({ ...rec.props, light: 240, ctex: 'ceil_light' }, L.ngon(0, -912, 128, 8));
  L.room({ ...rec.props, floor: 40, step: 'wood_panel', ftex: 'floor_wood' }, [[-176, -704], [176, -704], [208, -672], [-208, -672]]);
  L.solid(L.box(-208, -976, 40, 40), { wall: 'tile_pink' }); L.solid(L.box(168, -976, 40, 40), { wall: 'tile_pink' });
  window_({ floor: 40, ceil: 104, light: 225 }, -128, -576, 256, 78, 'y');
  L.room({ ...rec.props, ceil: 128, light: 150, wall: 'door_metal', ftex: 'floor_mat' }, L.box(-64, -1248, 128, 32));      // the way in, shut behind you
  L.wall([-320, -800], [-320, -736], { tex: 'poster_wash' }); L.wall([320, -800], [320, -736], { tex: 'sign_arrow' });
  L.wall([-320, -1056], [-320, -992], { tex: 'clock' }); L.wall([320, -1056], [320, -992], { tex: 'poster_wet' });
  L.wall([-192, -1216], [-128, -1216], { tex: 'lamp_wall' }); L.wall([128, -1216], [192, -1216], { tex: 'lamp_wall' });
  L.door({ ...frame, face: 'door_metal' }, L.box(-400, -928, 16, 128), { tag: 'back', stay: true });

  // ════ the dryer hall
  const dry = L.room({ floor: 0, ceil: 256, light: 205, ftex: 'floor_lino', ctex: 'ceil_plaster', wall: 'tile_pink' }, [[544, -992], [640, -1088], [1408, -1088], [1536, -960], [1536, -336], [1376, -176], [640, -176], [544, -272]]);
  const bank = (x, y, w, h, t = 'dryer') => L.room({ ...dry.props, floor: 128, step: t, ftex: 'floor_metal' }, L.box(x, y, w, h));
  bank(704, -1088, 256, 64); bank(1088, -1088, 256, 64, 'washer'); bank(1472, -832, 64, 384); bank(704, -240, 192, 64, 'washer'); bank(1024, -240, 256, 64); bank(544, -768, 48, 320);
  L.room({ ...dry.props, ceil: 128, drop: 'tile_pink', wall: 'towels', light: 165 }, L.box(960, -1136, 128, 48));           // alcoves between the machines
  L.room({ ...dry.props, ceil: 128, drop: 'tile_pink', wall: 'shelves', light: 165 }, L.box(896, -176, 128, 40));
  L.room({ ...dry.props, ctex: 'sky', ceil: 288, wall: 'block_white', drop: 'block_white', light: 235 }, [[864, -832], [1232, -832], [1296, -768], [1296, -512], [1232, -448], [864, -448], [800, -512], [800, -768]]);      // a skylight
  const deck = { ...dry.props, ctex: 'sky', ceil: 288, wall: 'block_white', light: 240, floor: 48, ftex: 'floor_wood', step: 'step_wood' };
  L.room({ ...deck, floor: 16 }, L.box(832, -720, 432, 160)); L.room({ ...deck, floor: 32 }, L.box(864, -720, 368, 160)); L.room(deck, L.box(896, -752, 304, 224));
  L.solid(L.box(1032, -656, 32, 32), { wall: 'tile_mint' });
  L.room({ ...dry.props, floor: 16, step: 'step_edge', ftex: 'floor_gold', light: 245 }, L.ngon(688, -864, 40, 8));         // the Soft Serve's plinth
  for (const [x, y, w, h] of [[640, -656, 48, 176], [1376, -928, 48, 128], [1344, -400, 48, 112], [832, -368, 208, 40], [1136, -368, 128, 40], [912, -944, 240, 40]]) L.room({ ...dry.props, floor: 36, step: 'wood_plank', ftex: 'floor_white' }, L.box(x, y, w, h));      // folding tables: shoot over them

  // ════ the washer hall: two long rows of machines, three long aisles, the shelf walk round the top
  const wash = L.room({ floor: 0, ceil: 256, light: 200, ftex: 'floor_check', ctex: 'ceil_plaster', wall: 'tile_mint' }, L.box(-1664, -512, 960, 1024));
  const strip = L.room({ ...wash.props, light: 235, ctex: 'ceil_light' }, L.box(-1504, -240, 64, 560)); L.room({ same: strip }, L.box(-1200, -352, 64, 704)); L.room({ same: strip }, L.box(-896, -416, 64, 832));
  const top = L.room({ ...wash.props, floor: 128, step: 'washer', ftex: 'floor_wood', wall: 'shelves', light: 205 }, [[-1664, 512], [-1664, -512], [-960, -512], [-960, -416], [-1392, -416], [-1568, -272], [-1568, 336], [-1488, 416], [-960, 416], [-960, 512]]);
  const kerb = L.room({ ...top.props, floor: 152, step: 'step_wood', ftex: 'floor_wood' }, [[-1576, 320], [-1576, -276], [-1392, -426], [-1392, -442], [-1588, -281], [-1588, 320]]);      // a kerb: no falling off by accident on the way to the key
  L.room({ same: kerb }, L.box(-1264, -436, 208, 12));
  const row1 = L.room({ ...top.props, step: 'dryer', ftex: 'floor_metal' }, L.box(-1392, -416, 128, 512));
  const row2 = L.room({ ...top.props, step: 'washer', ftex: 'floor_metal' }, L.box(-1088, -96, 128, 512));
  for (const [x, y] of [[-1392, -240], [-1328, -80], [-1088, 64], [-1024, 224]]) L.room({ ...wash.props, light: 195, ftex: 'floor_drain' }, L.box(x, y, 64, 96));      // gaps to step into when a wombat comes
  // cupboards at the ends of the rows: they open when the blue key is taken
  const shell = { ...wash.props, floor: 126, ceil: 128, step: 'shelves', drop: 'tile_check' }, inside = { floor: 0, ceil: 128, light: 140, ftex: 'floor_drain', ctex: 'ceil_wood', wall: 'cardboard', tag: 'pack' };
  const front = { ...wash.props, floor: 128, ceil: 128, step: 'towels', drop: 'tile_check', wall: 'doortrack', light: 170, tag: 'spin', machine: { type: 'floor', to: 0, speed: 100 } };
  L.room(shell, L.box(-1392, 96, 128, 192)); L.room(shell, L.box(-1088, -288, 128, 192));
  L.room(inside, L.box(-1376, 112, 96, 160)); L.room(inside, L.box(-1072, -272, 96, 160)); L.room(inside, L.box(-688, -400, 112, 192));
  for (const [x, y] of [[-1392, 128], [-1280, 128], [-1088, -256], [-976, -256]]) L.room(front, L.box(x, y, 16, 128));
  L.room({ ...front, step: 'washer' }, L.box(-704, -368, 16, 128));
  L.room({ ...wash.props, ceil: 128, drop: 'tile_mint', wall: 'towels' }, L.box(-720, -512, 16, 112));
  // the key's shelf
  L.room({ ...top.props, floor: 144, step: 'step_edge', ftex: 'floor_gold', light: 250 }, L.ngon(-1008, -464, 36, 8));
  for (const [a, b] of [[[-1056, -512], [-1056, -416]], [[-1008, -512], [-1008, -416]]]) L.trigger(a, b, { tag: 'spin', wake: 'pack', once: true });
  // dusk through the high windows
  const dusk = { floor: 176, ceil: 256, light: 235, ftex: 'floor_concrete', ctex: 'sky', wall: 'sky' };
  for (const y of [-320, -48, 224]) { L.room(dusk, L.box(-1760, y, 64, 96)); window_({ floor: 176, ceil: 240 }, -1696, y, 32, 96, 'x'); }
  // the dryers by the door, whose top is a secret: a gap at their north end, and boxes for stairs
  L.room({ ...wash.props, floor: 128, step: 'dryer', ftex: 'floor_metal', light: 215 }, L.box(-784, 128, 80, 256));
  const boxes = { floor: 0, ceil: 256, light: 135, ftex: 'floor_wood', ctex: 'ceil_wood', wall: 'cardboard' };
  L.room({ ...boxes, ceil: 128, drop: 'tile_mint' }, L.box(-704, 400, 112, 80));
  for (let i = 0; i < 7; i++) L.room({ ...boxes, floor: 16 + i * 16, light: 140 + i * 8, step: 'cardboard' }, L.box(-672, 376 - i * 24, 80, 24));
  L.room({ ...boxes, floor: 128, light: 215, wall: 'tile_white', step: 'cardboard', secret: true }, [[-704, 144], [-592, 144], [-592, 232], [-672, 232], [-672, 208], [-704, 208]]);
  L.switch([-592, 152], [-592, 216], { tag: 'hatch', once: true });

  // ════ the sheet room: two rings of washing hung from the ceiling. You see feet under it
  const cx = -1008, cy = 896;
  const sheet = L.room({ floor: 0, ceil: 168, light: 200, ftex: 'floor_white', ctex: 'ceil_wood', wall: 'tile_check' }, L.ngon(cx, cy, 416, 16));
  L.room({ ...sheet.props, light: 225, ftex: 'floor_blue' }, L.ngon(cx, cy, 282, 16)); L.room({ ...sheet.props, light: 245, ftex: 'foam', floor: -8 }, L.ngon(cx, cy, 120, 8));
  const cloth = ['paper_stripes', 'curtain_red', 'paper_ducks', 'plaster_mint'];
  const hung = [], hang = (r, sides, gaps) => { for (let i = 0; i < sides; i++) if (!gaps.includes(i)) hung[i % 4] = L.room(hung[i % 4] ? { same: hung[i % 4] } : { ...sheet.props, ceil: 40, drop: cloth[i % 4], light: 215 }, ring(cx, cy, r, r - 12, sides, i, i + 1)); };
  hang(288, 16, [0, 4, 9, 15]); hang(160, 8, [1, 3, 6]);
  window_({ floor: 48, ceil: 112, light: 230, step: 'tile_check', drop: 'tile_check' }, -608, 832, 136, 128, 'x');
  // the lift, and the gallery to the walk
  const gal = L.room({ ...top.props, wall: 'tile_check', light: 190, ctex: 'ceil_wood', step: 'tile_check' }, L.box(-1664, 512, 96, 336));
  L.room(dusk, L.box(-1760, 608, 64, 128)); window_({ floor: 176, ceil: 240 }, -1696, 608, 32, 128, 'x');
  L.lift({ ...gal.props, step: 'lift_side', wall: 'metal_yellow', ftex: 'floor_metal', light: 220 }, L.box(-1664, 848, 96, 96), { low: 0 });

  // ════ the sorting room: a round pit of suds among the baskets
  const sort = L.room({ floor: 0, ceil: 192, light: 195, ftex: 'floor_wood', ctex: 'ceil_pipes', wall: 'plaster_peach' }, [[-464, -992], [-672, -1200], [-1088, -1200], [-1248, -1040], [-1248, -768], [-1088, -608], [-608, -608], [-464, -752]]);
  for (let i = 0; i < 3; i++) L.room({ ...sort.props, floor: -16 - i * 16, light: 210 + i * 12, ftex: i === 2 ? 'foam' : 'floor_white', wall: 'step_edge' }, L.ngon(-880, -896, 224 - i * 48, 8));
  L.solid(L.ngon(-880, -896, 40, 8), { wall: 'tile_pink' });
  for (const [x, y, w, h] of [[-1248, -960, 64, 128], [-944, -1200, 160, 56]]) L.room({ ...sort.props, ceil: 128, drop: 'plaster_peach', floor: 64, step: 'crates', wall: 'crates' }, L.box(x, y, w, h));
  L.room({ ...sort.props, ceil: 128, drop: 'plaster_peach', wall: 'tile_white' }, L.box(-480, -800, 32, 64));
  L.switch([-448, -800], [-448, -736], { tag: 'back', once: true });

  // ════ the stain room
  L.room({ ...frame, ceil: 120 }, L.box(552, -64, 32, 128)); L.door({ ...frame, ceil: 120, face: 'door_blue' }, L.box(560, -64, 16, 128), { key: 'blue' });
  const stain = L.room({ floor: 0, ceil: 224, light: 195, ftex: 'floor_drain', ctex: 'ceil_pipes', wall: 'tile_blue' }, [[656, -112], [1376, -112], [1456, -32], [1456, 480], [1376, 560], [656, 560]]);
  const pool = { ...stain.props, floor: -16, ftex: 'bleach', wall: 'tile_mint', light: 225 };
  L.room({ ...pool, damage: 10 }, [[880, -112], [1184, -112], [1248, 96], [1216, 320], [1248, 560], [928, 560], [864, 352], [832, 128]]);
  for (let i = 0; i < 4; i++) L.room({ ...pool, damage: 10, step: 'step_metal', tag: 'walk', machine: { type: 'floor', to: 0, speed: 12 + i * 10 } }, L.box(880 + i * 96, 416, 96, 96));      // a walkway that rises
  for (const [x, y] of [[880, 32], [960, -16], [1048, 24], [1096, 104], [1160, 168], [1232, 224]]) L.room({ ...stain.props, step: 'step_edge', ftex: 'floor_white', light: 230 }, L.ngon(x, y, 42, 8));
  L.solid(L.box(1008, 232, 64, 64), { wall: 'pipes_up' });
  const apse = L.room({ ...stain.props, ceil: 176, drop: 'tile_blue', wall: 'tile_white', light: 235 }, [[1440, 128], [1520, 128], [1568, 176], [1568, 272], [1520, 320], [1440, 320]]);
  L.room({ ...apse.props, floor: 16, step: 'step_edge', ftex: 'floor_gold', light: 250 }, L.ngon(1504, 224, 44, 8));
  L.trigger([1456, 128], [1456, 320], { tag: 'spill', wake: 'pack2', once: true });
  L.trigger([1504, 128], [1504, 320], { tag: 'spill', wake: 'pack2', once: true });
  L.room({ ...stain.props, ceil: 128, drop: 'tile_blue', wall: 'tile_white' }, L.box(1456, 352, 24, 64)); L.switch([1480, 352], [1480, 416], { tag: 'walk', once: true });
  const shut = { ...stain.props, floor: 128, ceil: 128, step: 'lockers', drop: 'tile_blue', wall: 'doortrack', light: 170, tag: 'spill', machine: { type: 'floor', to: 0, speed: 100 } };
  L.room({ ...inside, tag: 'pack2', wall: 'concrete_stain' }, L.box(1280, 576, 128, 64)); L.room(shut, L.box(1280, 560, 96, 16));
  L.room({ ...inside, tag: 'pack2', wall: 'concrete_stain' }, L.box(544, 136, 96, 160)); L.room(shut, L.box(640, 152, 16, 128));
  L.door({ ...frame, ceil: 120, face: 'door_metal' }, L.box(640, 464, 16, 96), { tag: 'spill', stay: true });
  window_({ floor: 48, ceil: 112, light: 235, step: 'tile_blue', drop: 'tile_blue' }, 976, 560, 192, 104, 'y');

  // ════ the drying yard
  L.room({ ...frame, ceil: 120 }, L.box(-64, 568, 128, 32)); L.door({ ...frame, ceil: 120, face: 'door_yellow' }, L.box(-64, 576, 128, 16), { key: 'yellow' });
  const yard = L.room({ floor: 0, ceil: 256, light: 235, ftex: 'floor_mat', ctex: 'sky', wall: 'brick_red' }, [[-480, 656], [1232, 656], [1440, 864], [1440, 1248], [1280, 1408], [-320, 1408], [-480, 1248]]);
  L.room({ ...yard.props, ftex: 'floor_concrete' }, [[-96, 656], [96, 656], [96, 912], [1440, 984], [1440, 1112], [-32, 1040], [-96, 960]]);
  L.room({ ...yard.props, floor: -12, ftex: 'water', wall: 'concrete' }, L.ngon(-256, 1136, 128, 8));
  const lines = {}, wall = (poly, tex) => { lines[tex] = L.room(lines[tex] ? { same: lines[tex] } : { ...yard.props, floor: 128, step: tex, ftex: 'floor_wood' }, poly); };     // washing on lines: too high to see over
  wall([[256, 720], [268, 720], [268, 896], [256, 896]], 'paper_ducks'); wall([[448, 752], [640, 752], [640, 764], [448, 764]], 'paper_stripes'); wall([[768, 720], [780, 720], [780, 904], [768, 904]], 'curtain_red');
  wall([[960, 800], [1144, 856], [1140, 868], [956, 812]], 'plaster_mint'); wall([[176, 1120], [188, 1120], [188, 1312], [176, 1312]], 'plaster_mint'); wall([[320, 1216], [512, 1216], [512, 1228], [320, 1228]], 'paper_ducks');
  for (const [a, b] of [[[376, 656], [440, 656]], [[976, 656], [1168, 656]], [[-480, 832], [-480, 960]]]) for (const part of ['upper', 'lower']) L.wall(a, b, { tex: 'brick_red', part });
  // the spinner: a post with four bent arms of washing
  const px = 760, py = 1168; L.solid(L.ngon(px, py, 20, 8), { wall: 'metal_yellow' });
  [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([a, b], i) => wall([[56, -6], [136, -6], [176, 50], [166, 58], [130, 6], [56, 6]].map(([u, v]) => [px + u * a - v * b, py + u * b + v * a]), cloth[i]));
  // a terrace for the geese, with steps at its west end
  L.room({ ...yard.props, floor: 64, step: 'brick_yellow', ftex: 'floor_white' }, L.box(960, 1296, 288, 112));
  for (let i = 0; i < 3; i++) L.room({ ...yard.props, floor: 16 + i * 16, step: 'step_edge', ftex: 'floor_white' }, L.box(888 + i * 24, 1312, 24, 96));
  // the exit: a hut in the far wall
  L.room({ ...frame, drop: 'brick_red' }, L.box(1440, 984, 32, 128)); L.door({ ...frame, drop: 'brick_red', face: 'door_exit' }, L.box(1448, 984, 16, 128));
  L.room({ floor: 0, ceil: 128, light: 245, ftex: 'floor_gold', ctex: 'ceil_light', wall: 'tile_white' }, L.box(1472, 952, 160, 192));
  L.exitSwitch([1632, 1016], [1632, 1080]);

  // ════════ who is there
  L.thing('player', 0, -1136, { angle: N });
  // reception and the dryer hall
  friend('penguin', -200, -760, E + 0.3);
  friend('penguin', 1000, -864, W); friend('penguin', 760, -560, W, 2); friend('rabbit', 1340, -700, W); friend('rabbit', 1340, -640, W); friend('goose', 1120, -600, W); friend('rabbit', 960, -290, W, 3); friend('cow', 1400, -460, W); friend('penguin', 1430, -1000, W, 3);
  // the drum hall
  friend('bird', -60, 330, S); friend('bird', 340, 60, S, 2); friend('bird', 60, -340, N, 3); friend('penguin', -200, 380, S); friend('penguin', 380, 150, W, 2); friend('goose', 0, 440, S, 2); friend('cow', -440, 60, E, 3);
  // the washer hall, before the key
  friend('wombat', -816, 440, S); friend('penguin', -1176, -340, E); friend('penguin', -1176, 340, S); friend('rabbit', -1480, 340, E); friend('goose', -1480, -240, N); friend('rabbit', -1176, 120, S, 3);
  friend('goose', -1616, 0, N); friend('penguin', -1328, -300, N, 3);      // on the walk
  // the ambush, when the blue key goes
  friend('wombat', -1328, 190, E, 1, { ambush: true }); friend('wombat', -1024, -190, E, 2, { ambush: true }); friend('rabbit', -630, -260, W, 1, { ambush: true }); friend('rabbit', -630, -300, W, 1, { ambush: true }); friend('rabbit', -630, -345, W, 1, { ambush: true }); friend('rabbit', -660, -385, W, 3, { ambush: true });
  // the sheets
  friend('rabbit', -1008, 680, E); friend('rabbit', -820, 1040, S); friend('penguin', -1180, 1060, E); friend('penguin', -1008, 830, S, 2); friend('cow', -1008, 1240, E, 2); friend('penguin', -1330, 980, S, 3);
  // the sorting room
  friend('penguin', -1120, -1040, E); friend('cow', -660, -1040, N, 2); friend('penguin', -1140, -740, E, 2); friend('rabbit', -560, -720, W, 3);
  // the stain room
  friend('goose', 1340, 60, W); friend('goose', 1340, 460, W, 2); friend('bird', 1000, 380, W); friend('penguin', 740, 400, S); friend('penguin', 1330, 330, W, 3); friend('cow', 740, 250, S, 3);
  friend('rabbit', 1310, 606, S, 1, { ambush: true }); friend('rabbit', 1350, 606, S, 1, { ambush: true }); friend('wombat', 592, 216, E, 1, { ambush: true });
  // the yard
  friend('cow', 360, 980, W); friend('penguin', 160, 780, W); friend('bird', 560, 900, W); friend('bird', 1000, 1100, W); friend('wombat', 1280, 1040, W); friend('goose', 1100, 1350, W); friend('bird', 300, 1300, S, 2); friend('rabbit', 860, 800, W, 2); friend('wombat', -380, 760, E, 3); friend('rabbit', 680, 840, W, 3); friend('bird', -300, 1300, S, 3);

  // ════════ to pick up
  some('w_softserve', [[688, -864]]); some('w_bucket', [[960, -640]]); some('w_logger', [[-76, -56]]);
  L.thing('key_blue', -1008, -464); L.thing('key_yellow', 1504, 224);
  some('nuggets', [[-120, -640], [120, -640], [860, -1000], [900, -300], [1440, -380], [-430, 130], [-1360, -192], [-1056, 112], [-1400, 900], [-1180, -700], [-992, 272], [1330, -40], [300, 1100], [700, 720]]);
  some('nuggets_box', [[1330, -940], [720, 500]]);
  some('scoops', [[1140, -700], [430, -130], [-1296, -32], [-420, 720], [1020, -156]]);
  some('log', [[-40, 60], [40, 60], [0, 90]]);
  some('roll', [[-280, -1090], [280, -1090], [600, -1000], [1010, -1110], [60, 440], [-430, -130], [-1620, -300], [-800, 780], [-1180, 940], [-1020, -720], [690, 40], [-200, 720], [1000, 1250]]);
  some('rolls', [[1400, -260], [470, -864], [-816, 0], [-1616, 480], [-760, -1130], [1400, 400], [420, 440], [660, 1300]]);
  some('patch', [[0, -1000], [1380, -560], [-1328, 40], [-940, 1200]]);
  L.thing('raincoat', -744, 320, { say: 'A raincoat! And a lever. What does it open?' });
  some('shower', [[-420, -420]]); some('bumbag', [[-380, -445]]); some('plan', [[-1008, 1000]]); some('sauce', [[1224, 1350]]);

  // ════════ what stands about
  some('roll_stack', [[1480, -340]]); L.thing('roll_stack', -130, -688, { unreachable: true }); L.thing('lamp_floor', 130, -688, { unreachable: true }); some('plant', [[-290, -1040], [290, -700], [-448, 1240]]); some('lamp_floor', [[1504, 992], [1504, 1104]]);
  some('bin', [[-1210, -1020], [-1210, -780], [-540, -1030], [1500, -400], [680, 530]]); some('crate', [[-1040, -640], [-990, -650], [-720, -1170]]); some('mop_bucket', [[-728, -470], [690, -80], [1400, 20]]); some('cone', [[820, -60], [840, 400]]);
  some('duck', [[-688, 440], [-300, 1120], [-340, -310], [60, -60], [-880, 1100]]); some('puddle', [[-320, -260], [-1180, -60], [-840, -60], [620, -860]]);
  some('lamp_hang', [[0, -760], [-1008, 896], [620, -300], [-880, -760], [-880, -1040], [-1616, 680]]); some('lamp_tall', [[120, 700], [-120, 700], [1400, 1140], [1400, 956]]); some('bulb_green', [[1060, 174], [920, 300]]); some('bulb_blue', [[1180, 440], [620, 0]]); some('candle', [[-610, 462]]); some('pipe_drip', [[900, 200], [-1040, -860]]);
  some('potty', [[1380, -700], [-1540, 380], [560, 1060]]); some('sink', [[1420, 460]]);
  return L.done();
}
