// 1. Out of Order: the staff toilets. The crossing is the middle of it: the red door, a yellow shutter and two ledges too high to climb
// are all seen there first. Lobby -> crossing -> window corridor -> washroom -> cleaner's cupboard -> stairs -> staff room, whose switch
// rolls up the shutter across the crossing (you watch it through the window) -> yard -> lift -> stock room with the red key (and an
// ambush) -> walkway -> down off the second ledge, next to the red door -> basin hall -> the exit.
export default function build({ level }) {
  const L = level({ id: 'e1m1', title: 'Out of Order', music: 'm1', sky: 'day', par: 150 });
  const E = 0, N = Math.PI / 2, W = Math.PI, S = -Math.PI / 2, B = L.box;
  const white = { floor: 0, ceil: 128, light: 205, ftex: 'floor_white', ctex: 'ceil_plaster', wall: 'tile_white' };
  const frame = { floor: 0, ceil: 112, light: 195, ftex: 'floor_metal', ctex: 'ceil_panel', wall: 'doortrack', drop: 'tile_white' };
  const sill = { floor: 40, ceil: 104, light: 220, ftex: 'floor_white', ctex: 'ceil_plaster', wall: 'tile_white' };
  /** an opening 32 deep between two places; a and b dress the wall over (and under) it: a on the west or south side, b on the other */
  const hole = (props, [x, y, w, h], a, b, up = h > w) => {
    L.room(props, B(x, y, w, h));
    if (a) L.wall([x, y], up ? [x, y + h] : [x + w, y], { tex: a });
    if (b) L.wall(up ? [x + w, y] : [x, y + h], [x + w, y + h], { tex: b });
  };
  /** the same with panes in it: 64 a pane, 64 high */
  const pane = (props, r, a, b, up = r[3] > r[2]) => { hole({ ...sill, ...props }, r, a, b, up); const [x, y, w, h] = r; L.line(up ? [x + w / 2, y] : [x, y + h / 2], up ? [x + w / 2, y + h] : [x + w, y + h / 2], { mid: 'window_frame', block: true }); };
  const put = (list) => { for (const [type, x, y, o] of list) L.thing(type, x, y, o); };

  // ---- the lobby: you come in from the street
  const street = { floor: 0, ceil: 192, light: 245, ftex: 'floor_concrete', ctex: 'sky', wall: 'brick_red' };
  L.room(street, B(64, -608, 224, 96)); L.room(street, B(416, -608, 224, 96));
  const lobby = L.room({ ...white, light: 200, ftex: 'floor_lino', ctex: 'ceil_panel', drop: 'plaster_mint' }, [[96, -480], [608, -480], [608, -96], [544, -32], [96, -32]]);
  L.room({ ...lobby.props, ceil: 168, light: 225, ctex: 'ceil_plaster' }, [[224, -400], [480, -400], [512, -368], [512, -160], [480, -128], [224, -128], [192, -160], [192, -368]]);
  L.room({ ...lobby.props, ceil: 168, light: 250, ctex: 'ceil_light' }, B(320, -320, 64, 128));
  L.room({ ...lobby.props, floor: -8, light: 215, ftex: 'floor_mat', wall: 'door_metal', step: 'step_metal' }, B(288, -544, 128, 64));
  L.wall([288, -544], [288, -480], { tex: 'tile_white' }); L.wall([416, -544], [416, -480], { tex: 'tile_white' });
  pane({}, [128, -512, 128, 32], 'brick_red', null); pane({}, [448, -512, 128, 32], 'brick_red', null);
  L.room({ ...lobby.props, floor: 16, ftex: 'floor_wood', step: 'step_wood' }, B(96, -400, 40, 256)); L.wall([96, -400], [96, -144], { tex: 'lockers' });      // a bench by the lockers
  const desk = L.room({ ...lobby.props, floor: 40, ftex: 'floor_wood', step: 'wood_panel' }, [[608, -368], [608, -336], [536, -336], [504, -304], [504, -176], [472, -176], [472, -320], [520, -368]]);
  L.wall([608, -288], [608, -224], { tex: 'clock' }); L.wall([608, -176], [608, -112], { tex: 'towels' });
  L.wall([240, -32], [304, -32], { tex: 'sign_staff' }); L.wall([416, -32], [480, -32], { tex: 'poster_wash' });

  // ---- the crossing
  const cross = L.room({ ...white, ceil: 224, light: 200, ftex: 'floor_check', drop: 'tile_blue' }, [[0, 64], [64, 0], [576, 0], [640, 64], [640, 512], [576, 576], [0, 576]]);
  hole(frame, [320, -32, 64, 32], null, 'tile_white'); L.door({ ...frame, face: 'door_wood' }, B(320, -24, 64, 16));
  const light = L.room({ ...cross.props, ceil: 288, light: 240, ctex: 'sky' }, [[208, 128], [432, 128], [496, 192], [496, 400], [432, 464], [208, 464], [144, 400], [144, 192]]);      // a skylight
  for (const [x, y] of [[144, 128], [496, 128], [144, 464], [496, 464]]) L.solid(L.ngon(x, y, 28, 8), { wall: 'tile_blue' });
  const rim = L.room({ ...light.props, floor: 16, ftex: 'floor_white', step: 'tile_mint' }, L.ngon(320, 296, 88, 8)); L.room({ ...rim.props, floor: 8, ftex: 'water' }, L.ngon(320, 296, 64, 8));
  L.room({ ...cross.props, light: 180, floor: 48, ftex: 'ceil_wood', step: 'crates' }, B(0, 416, 72, 160));      // boxes under the hatch: down, not up
  L.wall([472, 576], [536, 576], { tex: 'sign_exit' }); L.wall([216, 576], [280, 576], { tex: 'poster_flush' }); L.wall([640, 152], [640, 216], { tex: 'sign_exit' });
  L.wall([0, 144], [0, 208], { tex: 'poster_wet' }); L.wall([448, 0], [512, 0], { tex: 'lamp_wall' }); L.wall([160, 0], [224, 0], { tex: 'lamp_wall' });

  // ---- the corridor with the windows
  const hallway = L.room({ ...white, light: 180, ftex: 'floor_lino', ctex: 'ceil_panel' }, [[304, 608], [464, 608], [464, 1056], [400, 1120], [304, 1120]]);
  hole({ ...white, ceil: 128, light: 200, ftex: 'floor_lino' }, [320, 576, 128, 32], 'tile_white', null);
  const sun = L.room({ ...hallway.props, light: 235 }, [[464, 656], [464, 784], [336, 736], [336, 608]]); L.room({ same: sun }, [[464, 864], [464, 992], [336, 944], [336, 816]]);      // sun on the floor
  pane({ light: 245 }, [464, 656, 32, 128], null, 'brick_yellow'); pane({ light: 245 }, [464, 864, 32, 128], null, 'brick_yellow');
  L.wall([304, 608], [304, 656], { tex: 'tile_white' }); L.wall([304, 816], [304, 880], { tex: 'sign_arrow' }); L.wall([320, 1120], [384, 1120], { tex: 'poster_wash' });
  // the easy secret: a glowing crack
  L.door({ ...white, wall: 'tile_white', face: 'tile_crack' }, B(288, 656, 16, 128), { stay: true });
  L.room({ ...white, light: 150, ftex: 'floor_wood', ctex: 'ceil_wood', wall: 'shelves', secret: true }, B(128, 640, 160, 160));

  // ---- the washroom and its stalls
  const wash = L.room({ ...white, light: 210, wall: 'tile_band', ftex: 'floor_blue', drop: 'tile_pink' }, [[-368, 656], [96, 656], [96, 832], [272, 832], [272, 1040], [-432, 1040], [-432, 720]]);
  hole({ ...white, ftex: 'floor_lino', ceil: 112 }, [272, 896, 32, 96], 'tile_band', 'tile_white');
  L.room({ ...wash.props, ceil: 176, light: 230 }, [[-336, 736], [32, 736], [64, 768], [64, 928], [32, 960], [-336, 960], [-368, 928], [-368, 768]]);
  const glow = L.room({ ...wash.props, ceil: 176, light: 252, ctex: 'ceil_light' }, B(-304, 784, 64, 128)); L.room({ same: glow }, B(-64, 784, 64, 128));
  L.room({ ...wash.props, ceil: 176, light: 230, floor: 48, ftex: 'floor_white', step: 'tile_mint' }, [[-208, 816], [-192, 800], [-112, 800], [-96, 816], [-96, 880], [-112, 896], [-192, 896], [-208, 880]]);      // a tiled block to duck behind
  L.room({ ...wash.props, floor: -8, ftex: 'floor_drain', step: 'tile_blue' }, B(112, 880, 128, 128));
  L.wall([-368, 656], [-304, 656], { tex: 'towels' }); L.wall([-304, 656], [16, 656], { tex: 'sinks' }); L.wall([16, 656], [80, 656], { tex: 'towels' }); L.wall([-432, 848], [-432, 1040], { tex: 'urinals' });
  L.wall([112, 832], [240, 832], { tex: 'mirror' }); L.wall([176, 1040], [240, 1040], { tex: 'towels' });
  const stall = { ...white, light: 190, ftex: 'floor_white', wall: 'tile_pink' };
  for (let i = 0; i < 6; i++) { const x = -416 + i * 96; L.room(i ? stall : { ...stall, light: 220, wall: 'tile_grubby' }, B(x, 1056, 80, 96)); if (i) L.door({ ...stall, wall: 'doortrack', face: 'door_stall' }, B(x + 8, 1040, 64, 16)); }
  L.room({ ...stall, light: 215 }, B(-408, 1040, 64, 16)); L.line([-408, 1048], [-344, 1048], { mid: 'bars', block: true });      // the one that is out of order
  for (let i = 0; i < 7; i++) { const x = -432 + i * 96; L.wall([Math.max(-432, x - 8), 1040], [i === 6 ? 176 : x + 24, 1040], { tex: 'tile_pink' }); }

  // ---- the cleaner's cupboard, the only dim place; the harder secret starts behind its odd panel and ends in the barred stall
  const dim = L.room({ ...white, light: 95, ftex: 'floor_concrete', ctex: 'ceil_wood', wall: 'shelves' }, [[-656, 704], [-464, 704], [-464, 912], [-608, 912], [-656, 864]]);
  hole({ ...frame, light: 130 }, [-464, 752, 32, 64], 'wood_plank', 'tile_band'); L.door({ ...frame, face: 'door_wood' }, B(-456, 752, 16, 64));
  L.room({ ...dim.props, light: 215 }, [[-528, 912], [-464, 912], [-476, 892], [-516, 892]]);      // light creeps out under the panel
  L.door({ ...white, light: 170, wall: 'wood_plank', face: 'vent' }, B(-528, 912, 64, 16), { stay: true });
  L.room({ ...white, ceil: 112, light: 165, ftex: 'floor_grate', ctex: 'ceil_pipes', wall: 'pipes_across', drop: 'vent', secret: true }, [[-528, 928], [-464, 928], [-464, 1072], [-416, 1072], [-416, 1136], [-496, 1136], [-528, 1104]]);
  for (let i = 0; i < 6; i++) L.room({ ...dim.props, floor: 16 + i * 16, ceil: 144 + i * 16, light: 110 + i * 14, ftex: 'floor_wood', wall: 'wood_plank', step: 'step_wood', drop: 'wood_plank' }, B(-632, 672 - i * 32, 104, 32));
  const top = L.room({ ...white, floor: 96, ceil: 224, light: 195, ftex: 'floor_wood', wall: 'plaster_peach' }, B(-656, 384, 144, 128));
  L.wall([-656, 416], [-656, 480], { tex: 'curtain_red' });

  // ---- the staff room, one floor up
  const staff = L.room({ ...white, floor: 96, ceil: 224, light: 205, ftex: 'floor_lino', wall: 'plaster_peach', drop: 'plaster_cream' }, [[-416, 128], [-32, 128], [-32, 576], [-480, 576], [-480, 192]]);
  const up = { ...frame, floor: 96, ceil: 208 };
  hole(up, [-512, 416, 32, 64], 'plaster_peach', 'plaster_peach'); L.door({ ...up, face: 'door_wood' }, B(-504, 416, 16, 64));
  L.room({ ...staff.props, ceil: 256, light: 225, ctex: 'ceil_wood' }, [[-352, 272], [-128, 272], [-96, 304], [-96, 448], [-128, 480], [-352, 480], [-384, 448], [-384, 304]]);
  const rug = L.room({ ...staff.props, ftex: 'floor_carpet' }, [[-416, 128], [-240, 128], [-240, 336], [-272, 368], [-480, 368], [-480, 192]]);      // the sofa corner
  const sofa = L.room({ ...rug.props, floor: 112, ftex: 'floor_mat', step: 'paper_stripes' }, [[-416, 128], [-256, 128], [-256, 200], [-384, 200], [-408, 224], [-408, 352], [-480, 352], [-480, 192]]);
  L.room({ ...sofa.props, floor: 136 }, [[-416, 128], [-256, 128], [-256, 152], [-406, 152], [-456, 202], [-456, 352], [-480, 352], [-480, 192]]);
  for (const [a, b] of [[[-480, 192], [-480, 368]], [[-416, 128], [-480, 192]], [[-416, 128], [-240, 128]]]) L.wall(a, b, { tex: 'paper_ducks' });
  L.room({ ...rug.props, floor: 112, ftex: 'floor_wood', step: 'step_wood' }, L.ngon(-316, 272, 36, 8));
  for (const [x, w, tex] of [[-464, 64, 'fridge'], [-400, 128, 'cupboards'], [-272, 64, 'oven'], [-208, 128, 'cupboards']]) L.wall([x, 576], [x + w, 576], { tex });
  L.wall([-32, 128], [-32, 240], { tex: 'tile_white' }); L.wall([-32, 368], [-32, 416], { tex: 'tile_white' }); L.wall([-32, 512], [-32, 576], { tex: 'tile_white' }); L.wall([-208, 128], [-144, 128], { tex: 'curtain_red' });
  pane({ floor: 120, ceil: 184 }, [-32, 240, 32, 128], 'tile_white', 'tile_white'); L.switch([-32, 168], [-32, 232], { tag: 'shutter', once: true });
  hole({ ...staff.props, ceil: 192, wall: 'tile_white', ftex: 'floor_metal' }, [-32, 416, 32, 96], 'tile_white', 'tile_white');

  // ---- the shutter and the yard
  const sky = { floor: 0, ceil: 256, light: 235, ftex: 'floor_concrete', ctex: 'sky', wall: 'brick_yellow' };
  const yard = L.room(sky, [[496, 608], [672, 608], [672, 384], [1232, 384], [1232, 1024], [1136, 1120], [560, 1120], [496, 1056]]);
  L.room({ ...frame, ceil: 0, light: 210, drop: 'metal_yellow', tag: 'shutter', machine: { type: 'ceil', to: 112, speed: 50 } }, B(640, 384, 32, 128));
  L.room({ ...yard.props, floor: 16, ftex: 'floor_mat', step: 'brick_red' }, [[560, 720], [720, 720], [752, 752], [752, 928], [720, 960], [608, 960], [560, 912]]);      // a bit of green
  const dip = L.room({ ...yard.props, floor: -16, ftex: 'floor_drain', step: 'concrete' }, L.ngon(920, 760, 104, 8)); L.room({ ...dip.props, floor: -24, ftex: 'water' }, L.ngon(920, 760, 56, 8));
  L.room({ ...yard.props, floor: 64, ftex: 'floor_grate', step: 'metal_rivet' }, [[832, 1040], [1008, 1040], [1008, 1120], [832, 1120]]);      // the skip
  const hop = L.room({ ...yard.props, ftex: 'floor_gold' }, B(752, 432, 28, 28)); for (const [x, y] of [[784, 432], [816, 416], [816, 448], [848, 432], [880, 416], [880, 448], [912, 432]]) L.room({ same: hop }, B(x, y, 28, 28));      // somebody's hopping game
  const dock = L.room({ ...yard.props, floor: 96, ftex: 'floor_metal', step: 'metal_yellow' }, [[1088, 384], [1232, 384], [1232, 752], [1120, 752], [1088, 720]]);
  L.lift({ ...dock.props, step: 'lift_side', ftex: 'floor_grate' }, B(1016, 592, 72, 96), { low: 0 });
  L.wall([1168, 384], [1104, 384], { tex: 'vent' });

  // ---- the stock room: the red key, and who is inside the shelves
  const stock = L.room({ ...white, floor: 96, ceil: 224, light: 180, ftex: 'floor_wood', ctex: 'ceil_wood', wall: 'wood_plank' }, [[1264, 224], [1328, 224], [1456, 96], [1664, 96], [1664, 512], [1600, 576], [1264, 576]]);
  hole(up, [1232, 480, 32, 64], 'brick_yellow', 'wood_plank'); L.door({ ...up, face: 'door_metal' }, B(1240, 480, 16, 64));
  L.wall([1328, 576], [1584, 576], { tex: 'shelves' }); L.wall([1472, 96], [1600, 96], { tex: 'shelves' });
  const patch = L.room({ ...stock.props, light: 225 }, B(1280, 448, 96, 112));
  L.solid([[1408, 360], [1536, 360], [1536, 216], [1448, 216], [1408, 256]], { wall: 'shelves' });
  L.room({ ...stock.props, light: 150, wall: 'cardboard', tag: 'pack' }, [[1456, 224], [1520, 224], [1520, 352], [1416, 352], [1416, 264]]);
  L.room({ ...stock.props, floor: 224, step: 'shelves', tag: 'ambush', machine: { type: 'floor', to: 96, speed: 110 } }, B(1520, 224, 16, 128));
  L.solid(B(1408, 448, 128, 32), { wall: 'shelves' });
  for (const [x, y, w, h, z] of [[1600, 448, 64, 64, 64], [1600, 96, 64, 64, 64], [1552, 96, 48, 40, 32]]) L.room({ ...stock.props, floor: 96 + z, ftex: 'ceil_wood', step: 'crates' }, B(x, y, w, h));
  L.room({ ...stock.props, floor: 112, ceil: 208, light: 245, ftex: 'floor_gold', wall: 'tile_yellow', drop: 'wood_plank', step: 'step_wood' }, B(1664, 216, 88, 128));
  L.trigger([1676, 216], [1676, 344], { tag: 'ambush', wake: 'pack', once: true });

  // ---- the walkway over the yard, back to the crossing (it opens with the ambush)
  const walk = L.room({ ...white, floor: 96, ceil: 224, light: 185, ftex: 'floor_carpet', wall: 'plaster_mint', drop: 'plaster_mint' }, B(704, 224, 528, 128));
  L.room({ ...frame, floor: 96, ceil: 96, drop: 'metal_yellow', tag: 'ambush', machine: { type: 'ceil', to: 208, speed: 60 } }, B(1232, 224, 32, 128));
  L.room({ ...walk.props, floor: 80, step: 'step_wood' }, B(672, 224, 32, 128));
  hole({ ...walk.props, floor: 64, ceil: 192, wall: 'tile_white', ftex: 'floor_metal' }, [640, 224, 32, 128], 'tile_white', null);
  for (const x of [736, 928]) { pane({ floor: 136, ceil: 200, light: 245 }, [x, 352, 128, 32], 'plaster_mint', 'brick_yellow'); L.room({ ...walk.props, light: 215 }, [[x, 352], [x + 128, 352], [x + 80, 240], [x - 24, 240]]); }

  // ---- behind the red door: the basin hall and the way out
  hole(frame, [640, 80, 32, 64], 'tile_white', null); L.door({ ...frame, face: 'door_red' }, B(648, 80, 16, 64), { key: 'red' });
  const vest = L.room({ ...white, light: 155, ftex: 'floor_gold', wall: 'tile_white' }, [[672, 48], [832, 48], [832, 176], [704, 176], [672, 144]]);
  const hall = L.room({ ...white, ceil: 224, light: 205, ftex: 'floor_white', drop: 'tile_mint' }, [[832, -352], [928, -448], [1312, -448], [1408, -352], [1408, 96], [1312, 192], [832, 192]]);
  pane({ floor: 136, ceil: 200 }, [992, 192, 128, 32], 'tile_white', 'plaster_mint');
  L.room({ ...hall.props, ceil: 288, light: 245, ctex: 'sky' }, L.ngon(1120, -112, 208, 8));
  for (const [x, y] of [[936, 64], [1304, 64], [936, -272], [1304, -272]]) L.solid(L.ngon(x, y, 28, 8), { wall: 'tile_yellow' });
  const pool = L.room({ ...hall.props, ceil: 288, light: 245, ctex: 'sky', floor: -16, ftex: 'water', step: 'tile_blue' }, L.ngon(1120, -112, 152, 8));
  L.room({ ...pool.props, floor: 0, ftex: 'floor_gold', step: 'gold_tile' }, L.ngon(1120, -112, 52, 8));
  L.room({ ...pool.props, floor: -4, ftex: 'floor_white' }, B(976, -144, 96, 64));      // stepping stones to it
  const s1 = L.room({ ...hall.props, floor: 16, step: 'step_edge' }, [[896, -352], [1344, -352], [1408, -352], [1312, -448], [928, -448], [832, -352]]);
  const stage = L.room({ ...hall.props, floor: 32, step: 'step_edge', light: 220 }, [[912, -384], [1328, -384], [1376, -384], [1312, -448], [928, -448], [864, -384]]);
  // places to wash, with curtains, and who is in them
  const nook = { ...white, ceil: 128, light: 190, ftex: 'floor_drain', wall: 'curtain_red', drop: 'tile_white' };
  L.room(nook, B(736, -128, 96, 112)); L.room(nook, B(736, -288, 96, 112)); L.room(nook, B(1408, -288, 80, 112)); L.room(nook, B(1408, -128, 80, 112));
  L.wall([1408, 8], [1408, 72], { tex: 'sign_exit' }); L.wall([1184, 192], [1248, 192], { tex: 'lamp_wall' }); L.wall([864, 192], [928, 192], { tex: 'poster_wet' });
  // the exit, on the step at the back
  const out = { ...frame, floor: 32, ceil: 144 };
  hole(out, [1088, -480, 64, 32], null, 'tile_white'); L.door({ ...out, face: 'door_exit' }, B(1088, -472, 64, 16));
  L.room({ ...white, floor: 32, ceil: 160, light: 230, ftex: 'floor_mat' }, [[1024, -480], [1216, -480], [1216, -560], [1184, -592], [1056, -592], [1024, -560]]);
  L.exitSwitch([1088, -592], [1152, -592]); L.wall([1168, -448], [1232, -448], { tex: 'sign_exit' });

  // ---- who is there
  L.thing('player', 352, -440, { angle: N });
  put([
    ['penguin', 320, 440, { angle: N }], ['penguin', 560, 420, { angle: N, skill: 3 }],                                        // one asleep, looking the other way
    ['penguin', 352, 1040, { angle: S }],
    ['penguin', -40, 980, { angle: E }], ['penguin', -330, 800, { angle: E }], ['penguin', 40, 720, { angle: W, skill: 2 }],
    ['rabbit', -184, 1090, { angle: S, ambush: true }], ['rabbit', 8, 1090, { angle: S, ambush: true, skill: 3 }],              // in the stalls
    ['penguin', -584, 448, { angle: N, skill: 2 }],
    ['penguin', -180, 500, { angle: W }], ['rabbit', -200, 200, { angle: W }], ['rabbit', -320, 400, { angle: W }], ['penguin', -90, 320, { angle: W, skill: 2 }], ['rabbit', -120, 170, { angle: W, skill: 3 }],
    ['penguin', 780, 640, { angle: W }], ['penguin', 940, 960, { angle: W }], ['rabbit', 660, 1040, { angle: S, skill: 2 }], ['rabbit', 620, 1040, { angle: S, skill: 2 }], ['rabbit', 700, 1060, { angle: S, skill: 3 }], ['penguin', 1160, 680, { angle: W, skill: 3 }],
    ['penguin', 1480, 500, { angle: W }], ['penguin', 1600, 380, { angle: W, skill: 3 }],
    ['rabbit', 1492, 250, { angle: E, ambush: true }], ['rabbit', 1492, 326, { angle: E, ambush: true }], ['rabbit', 1450, 300, { angle: E, ambush: true, skill: 2 }],
    ['penguin', 860, 288, { angle: E, skill: 3 }],
    ['penguin', 1240, 40, { angle: W }], ['penguin', 1010, -300, { angle: N }], ['goose', 1180, -410, { angle: N }],
    ['rabbit', 784, -72, { angle: E }], ['rabbit', 784, -232, { angle: E }], ['rabbit', 1450, -232, { angle: W, skill: 2 }], ['penguin', 1290, -340, { angle: W, skill: 2 }], ['penguin', 1450, -72, { angle: W, skill: 3 }],
  ]);
  // ---- what there is to pick up
  put([
    ['nuggets', 352, -240], ['roll', 560, -260], ['nuggets', 590, 112], ['roll', 330, 1080],
    ['rolls', 208, 680], ['raincoat', 208, 760],
    ['nuggets', 104, 1090], ['roll', -90, 1080], ['roll', -400, 690],
    ['w_softserve', -376, 1100, { say: 'The Soft Serve! Hold the trigger and crank.' }],
    ['roll', -630, 410],
    ['rolls', -430, 530], ['nuggets', -316, 272], ['patch', -230, 540],
    ['nuggets', 600, 840], ['roll', 680, 900], ['roll', 1120, 1060],
    ['nuggets', 1560, 540], ['roll', 1350, 400], ['key_red', 1724, 280, { say: 'The red key! That fits the red door.' }],
    ['roll', 1020, 288], ['patch', 980, 288],
    ['w_bucket', 1120, -112, { say: 'The Bucket Blaster! Best up close.' }], ['scoops', 1450, 40 - 112], ['rolls', 784, -250], ['nuggets', 880, 150], ['roll', 1060, -540],
  ]);
  // ---- what stands about
  put([
    ['plant', 120, -456], ['plant', 584, -456], ['duck', 490, -240, { unreachable: true }], ['bin', 570, -140], ['cone', 250, -250],
    ['duck', 320, 296], ['plant', 40, 60], ['plant', 590, 530], ['bulb_red', 600, 112], ['bin', 120, 545],
    ['plant', 420, 1060], ['bulb_blue', 208, 720],
    ['toilet', -280, 1130], ['toilet', -88, 1130], ['toilet', 8, 1130], ['bulb_green', -376, 1110], ['cone', -410, 1010], ['puddle', -360, 1000], ['puddle', 176, 944], ['bin', 250, 850], ['plant', -152, 848, { unreachable: true }], ['lamp_hang', -152, 760],
    ['mop_bucket', -490, 730], ['roll_stack', -620, 850], ['plunger', -560, 886], ['bulb_green', -496, 1030], ['plant', -536, 490],
    ['lamp_tall', -450, 372], ['lamp_hang', -240, 376], ['duck', -330, 288], ['bin', -60, 550], ['plant', -60, 150],
    ['bin', 530, 680], ['bin', 530, 720], ['bin', 530, 760], ['plant', 690, 760], ['plant', 590, 760], ['duck', 920, 740], ['crate', 1190, 980], ['crate', 1150, 1010], ['roll_stack', 1080, 1080], ['lamp_floor', 1000, 560], ['lamp_floor', 1000, 716],
    ['lamp_hang', 1320, 380], ['bulb_red', 1724, 280], ['mop_bucket', 1350, 236], ['roll_stack', 1520, 124],
    ['plant', 1200, 330], 
    ['lamp_floor', 700, 72], ['lamp_hang', 1230, -250], ['bulb_blue', 784, -72], ['bulb_blue', 1450, -72], ['duck', 1200, -160], ['plant', 912, -408], ['plant', 1328, -408],
  ]);
  return L.done();
}
