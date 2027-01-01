// The Kitchen: the staff canteen kitchen of the toilet block. Too many cooks. See CONTRACT.md 4, 12, 15.
// Kengo starts in the boot room in the south west. Boot room > scullery > KITCHEN (the hub) with three locked doors on it:
//   blue (west):   the far half of the cold store, whose back stairs come out on top of the kitchen's high cupboards, where the yellow key is
//   yellow (east): the pantry, down to the cellar, up the goods lift into the dining room, where the red key is (and the serving hatch back to the kitchen)
//   red (north):   the delivery yard, Dumpy, and the exit in the gatehouse
// The blue key is in the near half of the cold store, behind a door that a switch across the kitchen opens for a few seconds.
export default function build({ level }) {
  const L = level({ id: 'e1m4', title: 'The Kitchen', music: 'm4', sky: 'day', par: 300 });
  const E = 0, N = Math.PI / 2, W = Math.PI, S = -Math.PI / 2, B = L.box;
  const frame = { floor: 0, ceil: 96, light: 180, ftex: 'floor_metal', ctex: 'ceil_panel', wall: 'doortrack' };
  /** a raised block whose sides show the right rows of a texture 128 high (from = the row at its top edge; back: the edges that stand against solid wall) */
  const block = (props, poly, side, from = 0, back = []) => { const r = L.room({ ...props, step: side }, poly); if (from) poly.forEach((a, i) => back.includes(i) || L.wall(a, poly[(i + 1) % poly.length], { part: 'lower', yoff: from })); return r; };
  /** a doorway in a wall with a door half way. along: 'x' you walk east or west through it, 'y' north or south */
  const doorway = (x, y, w, h, along, face, opts = {}, props = {}) => { const f = { ...frame, ...props }; L.room(f, B(x, y, w, h)); return L.door({ ...f, face }, along === 'x' ? B(x + w / 2 - 8, y, 16, h) : B(x, y + h / 2 - 8, w, 16), opts); };

  /** the wall over a doorway, as seen from one room */
  const above = (a, b, tex) => L.wall(a, b, { tex, part: 'upper' });

  // ---- 1. the boot room
  const boot = L.room({ floor: 0, ceil: 128, light: 190, ftex: 'floor_lino', ctex: 'ceil_plaster', wall: 'plaster_cream' }, [[128, 704], [192, 640], [448, 640], [512, 704], [512, 896], [448, 960], [192, 960], [128, 896]]);
  L.room({ ...boot.props, light: 240, ctex: 'ceil_light' }, B(256, 768, 128, 64));
  L.room({ ...boot.props, ceil: 128, wall: 'lockers', light: 160 }, B(224, 960, 192, 40));                       // the lockers, in a bay
  block({ ...boot.props, floor: 16, ftex: 'floor_wood' }, B(224, 648, 192, 32), 'wood_panel');                    // a bench
  L.wall([192, 640], [448, 640], { tex: 'towels' });
  doorway(512, 768, 32, 64, 'x', 'door_wood'); above([512, 768], [512, 832], 'plaster_cream');

  // ---- 2. the scullery: a washing-up bowl as big as a pond
  const scull = L.room({ floor: 0, ceil: 128, light: 200, ftex: 'floor_white', ctex: 'ceil_panel', wall: 'tile_white' }, [[544, 576], [1104, 576], [1104, 944], [1072, 1024], [608, 1024], [544, 960]]);
  L.room({ ...scull.props, light: 245, ctex: 'ceil_light' }, B(960, 704, 64, 64)); L.room({ ...scull.props, light: 245, ctex: 'ceil_light' }, B(960, 832, 64, 64));
  L.room({ ...scull.props, floor: 16, ftex: 'floor_metal', step: 'metal_panel' }, L.ngon(760, 800, 128, 8));
  L.room({ ...scull.props, floor: 0, ftex: 'water', light: 220 }, L.ngon(760, 800, 100, 8));
  L.room({ ...scull.props, floor: 16, ftex: 'floor_metal', step: 'metal_panel' }, L.ngon(760, 800, 28, 8));       // the plug
  block({ ...scull.props, floor: 48, ftex: 'floor_wood' }, B(624, 968, 272, 56), 'cupboards', 72, [2]);                // the draining board, up by crates
  L.room({ ...scull.props, floor: 32, ftex: 'floor_wood', step: 'crates' }, B(896, 968, 24, 56)); L.room({ ...scull.props, floor: 16, ftex: 'floor_wood', step: 'crates' }, B(920, 968, 24, 56));
  L.wall([544, 576], [864, 576], { tex: 'sinks' }); L.wall([1104, 640], [1104, 704], { tex: 'poster_wash' }); L.wall([1104, 832], [1104, 896], { tex: 'sign_staff' });
  // secret: the cracked tiles
  L.door({ ...scull.props, ceil: 96, wall: 'doortrack', face: 'tile_crack' }, B(912, 560, 128, 16), { stay: true });
  L.wall([912, 576], [1040, 576], { part: 'upper', xoff: 64 }); above([544, 768], [544, 832], 'tile_white');
  L.room({ floor: 0, ceil: 112, light: 130, ftex: 'floor_dirt', ctex: 'ceil_wood', wall: 'wood_plank', secret: true }, [[896, 464], [1056, 464], [1056, 560], [896, 560]]);
  L.room({ ...scull.props, ceil: 104, light: 190, wall: 'tile_check', drop: 'tile_yellow' }, B(944, 1024, 128, 32));      // the arch into the kitchen

  // ---- 3. the kitchen, the hub
  const kit = L.room({ floor: 0, ceil: 224, light: 205, ftex: 'floor_check', ctex: 'ceil_panel', wall: 'tile_yellow' }, [[896, 1056], [1936, 1056], [1984, 1104], [1984, 1920], [1920, 1984], [944, 1984], [896, 1936]]);
  const lamp = L.room({ ...kit.props, light: 245, ctex: 'ceil_light' }, B(1024, 1408, 64, 64)); for (const [x, y] of [[1344, 1408], [1728, 1408], [1088, 1792], [1408, 1792], [1728, 1792], [1216, 1088], [1664, 1152]]) L.room({ same: lamp }, B(x, y, 64, 64));
  const wood = { ...kit.props, ftex: 'floor_wood' };
  // the high cupboards: a wall of them from the west, and the tallest at the end with the yellow key on it
  block({ ...wood, floor: 96 }, B(896, 1248, 384, 96), 'cupboards', 32, [3]); block({ ...wood, floor: 112 }, B(1280, 1248, 64, 96), 'cupboards', 16);
  const tower = L.room({ ...wood, floor: 128, light: 235, step: 'cupboards' }, B(1344, 1232, 176, 128)); void tower;
  L.trigger([1360, 1232], [1360, 1360], { tag: 'bake', wake: 'ovens', once: true });
  // the fridge beside them: its top is a drop from the cupboards, and there is a hole in the wall behind it
  block({ ...kit.props, floor: 72, ftex: 'floor_white', light: 215 }, B(896, 1344, 96, 96), 'fridge', 56, [3]);
  L.room({ ...kit.props, floor: 72, ceil: 136, light: 150, ftex: 'floor_metal', ctex: 'ceil_concrete', wall: 'vent', drop: 'vent' }, B(864, 1360, 32, 64));
  L.room({ floor: 72, ceil: 136, light: 190, ftex: 'floor_white', ctex: 'ceil_concrete', wall: 'tile_white', secret: true }, B(784, 1360, 80, 64));
  L.switch([784, 1360], [784, 1424], { tag: 'chill', once: true });
  // the island: a horseshoe of worktop, up by crates
  block({ ...wood, floor: 48 }, [[1216, 1536], [1312, 1536], [1312, 1632], [1568, 1632], [1568, 1536], [1664, 1536], [1664, 1728], [1216, 1728]], 'cupboards', 72);
  L.room({ ...kit.props, floor: 32, ftex: 'floor_wood', step: 'crates' }, B(1664, 1632, 32, 64)); L.room({ ...kit.props, floor: 16, ftex: 'floor_wood', step: 'crates' }, B(1696, 1632, 32, 64));
  block({ ...wood, floor: 64, ftex: 'floor_metal' }, B(1216, 1536, 96, 64), 'metal_panel');                       // the till
  // the worktop on the east wall, over the hatch
  block({ ...wood, floor: 48 }, B(1904, 1168, 80, 224), 'cupboards', 72, [1]);
  L.room({ ...kit.props, floor: 32, ftex: 'floor_wood', step: 'crates' }, B(1904, 1392, 80, 24)); L.room({ ...kit.props, floor: 16, ftex: 'floor_wood', step: 'crates' }, B(1904, 1416, 80, 24));
  for (const [x, y] of [[1136, 1576], [1624, 1424]]) L.solid(L.ngon(x, y, 30, 8), { wall: 'tile_check' });       // two pillars
  // a sunken drain in the middle of the floor
  L.room({ ...kit.props, floor: -8, ftex: 'floor_drain', step: 'step_edge' }, L.ngon(1792, 1552, 56, 8));
  // three ovens, and three, and a window on the yard. The cold ones on the left: one is a door
  const bay = { ...kit.props, ceil: 128, light: 175, ftex: 'floor_metal', ctex: 'ceil_concrete', wall: 'oven', drop: 'metal_panel' };
  for (const x of [1040, 1280]) { L.room(x === 1040 ? { ...bay, light: 145 } : bay, B(x, 1984, 192, 32)); for (const q of [x, x + 192]) L.wall([q, 1984], [q, 2016], { tex: 'metal_panel' }); }
  L.door({ ...bay, ceil: 96, wall: 'doortrack', face: 'oven' }, B(1104, 2016, 64, 16), { stay: true });
  const inside = L.room({ floor: 0, ceil: 112, light: 130, ftex: 'floor_grate', ctex: 'ceil_concrete', wall: 'metal_rust', secret: true }, B(1040, 2032, 192, 96));
  L.room({ ...inside.props, secret: undefined, floor: 40, ceil: 104, light: 210, wall: 'metal_panel' }, B(1088, 2128, 128, 48)); L.line([1088, 2152], [1216, 2152], { mid: 'window_frame', block: true });
  L.room({ ...bay, floor: 128, step: 'oven', tag: 'bake', machine: { type: 'floor', to: 0, speed: 110 } }, B(1280, 2016, 192, 16));
  L.room({ ...bay, light: 120, wall: 'metal_rust', tag: 'ovens' }, B(1280, 2032, 192, 96));
  L.room({ ...kit.props, floor: 40, ceil: 104, light: 230, ftex: 'floor_wood', ctex: 'ceil_wood', wall: 'wood_panel', step: 'tile_yellow', drop: 'tile_yellow' }, B(1520, 1984, 192, 64)); L.line([1520, 2016], [1712, 2016], { mid: 'window_frame', block: true });
  // the switch for the cold store, right across the room from its door
  L.room({ ...kit.props, ceil: 128, light: 235, wall: 'tile_white', drop: 'tile_white' }, B(1984, 1664, 24, 64)); L.switch([2008, 1664], [2008, 1728], { tag: 'cold' });
  // the serving hatch, with a tray shelf under it, 22 high on purpose: friends come down by it (they manage 24), Kengo cannot climb it (20)
  L.room({ ...kit.props, floor: 22, ftex: 'floor_metal', step: 'metal_panel' }, B(1568, 1056, 192, 32));
  L.room({ ...kit.props, floor: 40, ceil: 104, light: 200, ftex: 'floor_wood', ctex: 'ceil_wood', wall: 'wood_panel', step: 'tile_yellow', drop: 'tile_yellow' }, B(1568, 960, 192, 96)); for (const part of ['upper', 'lower']) L.wall([1568, 960], [1760, 960], { tex: 'plaster_peach', part });

  // ---- 4. the cold store, near half
  const ice = { floor: 0, ceil: 128, light: 112, ftex: 'floor_blue', ctex: 'ceil_concrete', wall: 'metal_panel' };
  const coldDoor = { ...frame, ceil: 112, light: 130, wall: 'metal_panel' };
  L.room(coldDoor, B(832, 1568, 64, 128)); L.door({ ...coldDoor, wall: 'doortrack', face: 'door_metal' }, B(856, 1568, 16, 128), { tag: 'cold', wait: 5 }); above([896, 1568], [896, 1696], 'tile_yellow');
  const near = L.room({ ...ice }, [[512, 1504], [544, 1472], [800, 1472], [832, 1504], [832, 1760], [544, 1760], [512, 1728]]);
  L.wall([544, 1760], [800, 1760], { tex: 'fridge' }); L.wall([832, 1504], [832, 1568], { tex: 'tile_white' }); L.wall([832, 1696], [832, 1760], { tex: 'tile_white' }); L.switch([832, 1696], [832, 1760], { tag: 'cold' });
  L.room({ ...near.props, floor: 16, ftex: 'floor_white', step: 'tile_blue', light: 150 }, L.ngon(592, 1616, 48, 8));
  L.room({ ...near.props, floor: 128, wall: 'fridge', step: 'fridge', tag: 'thaw', machine: { type: 'floor', to: 0, speed: 110 } }, B(576, 1456, 192, 16));
  L.room({ ...near.props, light: 90, tag: 'frozen' }, B(576, 1376, 176, 80));
  L.trigger([664, 1472], [664, 1760], { tag: 'thaw', wake: 'frozen', once: true });
  L.room({ ...ice, floor: 32, ceil: 104, light: 130, wall: 'tile_blue' }, B(480, 1552, 32, 128)); L.line([496, 1552], [496, 1680], { mid: 'grate', block: true });

  // ---- 5. the cold store, far half: snow drifts, ice blocks and a frozen pond, behind the blue door
  doorway(832, 1856, 64, 64, 'x', 'door_blue', { key: 'blue' }); above([896, 1856], [896, 1920], 'tile_yellow');
  const far = L.room({ ...ice, ceil: 160, light: 118 }, [[96, 1280], [160, 1216], [480, 1216], [480, 1824], [832, 1824], [832, 1952], [480, 1952], [448, 1984], [160, 1984], [96, 1920]]);
  L.room({ ...far.props, ceil: 128, wall: 'fridge', light: 105 }, B(512, 1824, 256, 128));
  L.room({ ...far.props, floor: 8, ftex: 'foam', step: 'tile_white', light: 135 }, [[96, 1760], [176, 1728], [256, 1792], [272, 1888], [192, 1984], [160, 1984], [96, 1920]]);
  L.room({ ...far.props, floor: 8, ftex: 'foam', step: 'tile_white', light: 130 }, [[96, 1280], [160, 1216], [272, 1216], [256, 1312], [160, 1376], [96, 1376]]);
  L.room({ ...far.props, floor: -8, ftex: 'water', light: 135 }, [[240, 1392], [368, 1376], [416, 1440], [384, 1504], [256, 1504], [208, 1448]]);
  L.room({ ...far.props, floor: 16, ftex: 'floor_white', step: 'tile_blue', light: 165 }, L.ngon(336, 1616, 64, 8));
  block({ ...far.props, floor: 48, ftex: 'floor_white', light: 130 }, B(96, 1520, 80, 128), 'tile_blue'); block({ ...far.props, floor: 64, ftex: 'floor_white', light: 130 }, B(352, 1792, 64, 64), 'tile_blue');
  L.solid(B(224, 1680, 48, 48), { wall: 'metal_rivet' }); L.solid(B(384, 1512, 32, 32), { wall: 'metal_rivet' });
  L.room({ ...far.props, floor: 0, ceil: 128, light: 95, wall: 'shelves' }, B(56, 1680, 40, 64));
  for (let i = 0; i < 5; i++) L.room({ ...far.props, floor: 16 + i * 16, ceil: 192, light: 120 + i * 12, ftex: 'floor_metal', step: 'step_metal' }, B(480 + i * 64, 1232, 64, 96));      // up
  L.room({ ...kit.props, floor: 96, ceil: 192, light: 190, ftex: 'floor_wood', wall: 'metal_panel', step: 'step_metal' }, B(800, 1232, 64, 96)); L.room({ ...kit.props, floor: 96, ceil: 192, ftex: 'floor_wood', wall: 'wood_panel', step: 'step_metal' }, B(864, 1248, 32, 80));

  // ---- 6. the pantry, behind the yellow door
  doorway(1984, 1472, 32, 64, 'x', 'door_yellow', { key: 'yellow' }); above([1984, 1472], [1984, 1536], 'tile_yellow');
  const pan = L.room({ floor: 0, ceil: 128, light: 155, ftex: 'floor_wood', ctex: 'ceil_wood', wall: 'shelves' }, [[2016, 1328], [2080, 1264], [2560, 1264], [2560, 1824], [2496, 1888], [2016, 1888]]);
  L.room({ ...pan.props, light: 205, ctex: 'ceil_light' }, B(2048, 1472, 64, 64)); L.room({ ...pan.props, light: 205, ctex: 'ceil_light' }, B(2240, 1792, 64, 64)); L.room({ ...pan.props, light: 205, ctex: 'ceil_light' }, B(2432, 1408, 64, 64));
  above([2016, 1472], [2016, 1536], 'wood_plank'); L.solid(B(2160, 1424, 48, 320), { wall: 'shelves' }); L.solid([[2336, 1408], [2384, 1408], [2416, 1712], [2368, 1712]], { wall: 'shelves' });
  L.room({ ...pan.props, light: 120, wall: 'cardboard' }, B(2560, 1520, 96, 128)); block({ ...pan.props, floor: 16, ftex: 'floor_wood', light: 120, wall: 'cardboard' }, B(2624, 1520, 32, 128), 'cardboard');
  // secret: one of the fridges hums. Its door answers only to the switch behind the fridge in the kitchen
  L.wall([2176, 1888], [2432, 1888], { tex: 'fridge' });
  L.door({ ...pan.props, wall: 'doortrack', face: 'fridge', ceil: 104 }, B(2304, 1888, 64, 16), { tag: 'chill', stay: true });
  const hum = L.room({ floor: 0, ceil: 128, light: 150, ftex: 'floor_white', ctex: 'ceil_concrete', wall: 'tile_mint', secret: true }, B(2240, 1904, 208, 128));
  L.room({ ...hum.props, secret: undefined, floor: 24, ceil: 80, wall: 'metal_panel', drop: 'fridge', step: 'fridge' }, B(2368, 1888, 64, 16)); L.wall([2368, 1888], [2432, 1888], { part: 'upper', yoff: -80 }); L.wall([2368, 1888], [2432, 1888], { part: 'lower', yoff: 104 }); L.line([2368, 1896], [2432, 1896], { mid: 'bars', block: true });
  L.room({ ...hum.props, secret: undefined, floor: 16, step: 'gold_tile', ftex: 'floor_gold', light: 200 }, B(2360, 1936, 88, 64));

  // ---- 7. down to the cellar, and the goods lift up
  for (let i = 0; i < 4; i++) L.room({ ...pan.props, floor: -16 - i * 16, light: 150 - i * 6, ftex: 'floor_concrete', wall: 'brick_grey', step: 'step_wood' }, B(2416, 1232 - i * 32, 128, 32));
  const cel = L.room({ floor: -64, ceil: 96, light: 140, ftex: 'floor_concrete', ctex: 'ceil_wood', wall: 'brick_grey' }, [[2320, 944], [2384, 880], [2784, 880], [2832, 928], [2832, 1072], [2768, 1136], [2320, 1136]]);
  L.room({ ...cel.props, floor: -72, ftex: 'muck', damage: 5, light: 160 }, L.ngon(2720, 1024, 56, 8));             // somebody let the grease trap run over
  for (const [y, h, z] of [[944, 64, -16], [1008, 32, -32], [1040, 32, -48]]) L.room({ ...cel.props, floor: z, ftex: 'floor_wood', step: 'crates' }, B(2320, y, 64, h));
  L.lift({ ...frame, ceil: 112, light: 190, wall: 'metal_yellow', step: 'lift_side' }, B(2496, 768, 96, 112), { low: -64 });
  L.wall([2592, 880], [2720, 880], { tex: 'pipes_across' });

  // ---- 8. the dining room
  const din = L.room({ floor: 0, ceil: 192, light: 200, ftex: 'floor_carpet', ctex: 'ceil_plaster', wall: 'plaster_peach' }, [[1440, 320], [1504, 256], [2688, 256], [2880, 448], [2880, 704], [2816, 768], [2240, 768], [2048, 960], [1440, 960]]);
  for (const x of [1728, 2080, 2432]) { L.room({ ...din.props, floor: 32, ceil: 96, light: 235, ftex: 'floor_wood', ctex: 'ceil_wood', wall: 'wood_panel', step: 'plaster_peach', drop: 'plaster_peach' }, B(x, 224, 128, 32)); L.line([x, 240], [x + 128, 240], { mid: 'window_frame', block: true }); }
  const lawn = L.room({ floor: -16, ceil: 192, light: 245, ftex: 'floor_mat', ctex: 'sky', wall: 'brick_red' }, B(1664, 48, 960, 176)); void lawn;
  L.room({ ...din.props, ftex: 'floor_wood', light: 215 }, [[1760, 768], [2176, 768], [2016, 928], [1760, 928]]);          // bare boards by the hatch, where the queue stands
  L.wall([2240, 768], [2048, 960], { tex: 'paper_ducks' }); L.wall([2688, 256], [2880, 448], { tex: 'paper_ducks' });
  // the stage, with the red key, in front of curtains
  const stage = L.room({ ...din.props, floor: 32, ceil: 160, light: 230, ftex: 'floor_wood', ctex: 'ceil_wood', wall: 'curtain_red', step: 'wood_panel', drop: 'wood_panel' }, B(1440, 448, 224, 352));
  L.room({ ...din.props, floor: 16, ftex: 'floor_wood', step: 'step_wood' }, B(1664, 512, 32, 224));
  L.room({ ...stage.props, floor: 160, light: 120, step: 'curtain_red', tag: 'bow', machine: { type: 'floor', to: 32, speed: 120 } }, B(1424, 496, 16, 256));
  L.room({ ...stage.props, light: 110, wall: 'wood_plank', tag: 'cast' }, B(1312, 496, 112, 256));
  L.trigger([1600, 448], [1600, 800], { tag: 'bow', wake: 'cast', once: true });
  // the second lot, behind him, at the far end: a curtain in an alcove
  const nook = L.room({ ...din.props, ceil: 128, light: 170, ctex: 'ceil_wood', wall: 'wood_panel' }, B(2880, 480, 32, 192));
  L.room({ ...nook.props, floor: 128, step: 'curtain_red', wall: 'wood_plank', tag: 'bow', machine: { type: 'floor', to: 0, speed: 120 } }, B(2912, 480, 16, 192));
  L.room({ ...nook.props, light: 110, wall: 'wood_plank', tag: 'cast' }, B(2928, 480, 112, 192));
  // tables
  const table = (x, y, r, n, h = 32) => block({ ...din.props, floor: h, ftex: 'floor_white', light: 215 }, L.ngon(x, y, r, n), 'wood_panel');
  table(1872, 432, 56, 8); table(2144, 480, 72, 8, 16); table(2432, 416, 64, 8, 16); table(1888, 680, 56, 8); table(2624, 608, 56, 8);
  block({ ...din.props, floor: 48, ftex: 'floor_metal', light: 220 }, [[2128, 640], [2400, 640], [2400, 688], [2128, 688]], 'cupboards', 72);      // the salad bar
  L.solid(B(2288, 544, 32, 32), { wall: 'wood_panel' }); L.solid(B(2000, 560, 32, 32), { wall: 'wood_panel' });
  // the way back to the kitchen: crates up to the serving hatch, and two hops down on the other side (too high to climb from there)
  L.room({ ...din.props, floor: 32, ftex: 'floor_wood', step: 'crates' }, B(1600, 936, 128, 24)); L.room({ ...din.props, floor: 16, ftex: 'floor_wood', step: 'crates' }, B(1600, 912, 128, 24));

  // ---- 9. deliveries, behind the red door: the dock
  doorway(1792, 1984, 64, 32, 'y', 'door_red', { key: 'red' }); above([1792, 1984], [1856, 1984], 'tile_yellow');
  const dock = L.room({ floor: 0, ceil: 128, light: 165, ftex: 'floor_concrete', ctex: 'ceil_wood', wall: 'cardboard' }, B(1744, 2016, 272, 128));
  L.room({ ...dock.props, floor: 16, ftex: 'floor_wood', step: 'crates' }, B(1952, 2016, 64, 48)); L.room({ ...dock.props, ceil: 128, light: 225, ctex: 'ceil_light' }, B(1792, 2048, 64, 64));
  doorway(1808, 2144, 128, 32, 'y', 'door_metal', {}, { ceil: 112, light: 200 });

  // ---- 10. the yard, 48 lower, under the sky
  const yard = L.room({ floor: -48, ceil: 224, light: 240, ftex: 'floor_concrete', ctex: 'sky', wall: 'brick_red' }, [[736, 2240], [800, 2176], [2336, 2176], [2400, 2240], [2400, 2912], [2272, 3040], [864, 3040], [736, 2912]]);
  L.room({ same: yard }, B(1520, 2048, 192, 128));
  above([1808, 2176], [1936, 2176], 'brick_red');
  const plat = L.room({ ...yard.props, floor: 0, ftex: 'floor_metal', step: 'metal_yellow' }, B(1728, 2176, 352, 128));
  for (const [x, z] of [[1696, -16], [1664, -32], [2080, -16], [2112, -32]]) L.room({ ...plat.props, floor: z, step: 'step_metal' }, B(x, 2176, 32, 128));
  const stack = (x, y, w, h, high, t = 'crates') => block({ ...yard.props, floor: -48 + high, ftex: 'floor_wood' }, B(x, y, w, h), t);
  stack(1520, 2112, 192, 64, 128);      // right outside the kitchen window: light and sky come in, but the yard does not see him (glass hides nobody)
  stack(1216, 2432, 128, 64, 64); stack(1216, 2432, 64, 64, 128); stack(1184, 2720, 64, 128, 64, 'cardboard'); stack(1472, 2560, 64, 128, 128); stack(1536, 2560, 64, 64, 64); stack(960, 2336, 64, 64, 64, 'cardboard'); stack(2016, 2432, 128, 64, 64); stack(960, 2848, 64, 64, 64);
  block({ ...yard.props, floor: 80, ftex: 'floor_white' }, B(1664, 2832, 384, 128), 'metal_panel'); block({ ...yard.props, floor: 32, ftex: 'floor_blue' }, B(1568, 2848, 96, 96), 'tile_blue');      // the van
  L.room({ ...yard.props, floor: -56, ftex: 'muck', damage: 5 }, [[1760, 2544], [1856, 2496], [1936, 2560], [1904, 2656], [1792, 2672], [1728, 2608]]);
  const shed = L.room({ ...yard.props, ceil: 80, light: 150, ctex: 'ceil_wood', wall: 'crates', drop: 'metal_yellow', ftex: 'floor_dirt' }, B(2400, 2464, 192, 256)); L.room({ ...shed.props, floor: -32, ftex: 'floor_wood', step: 'crates' }, B(2528, 2464, 64, 256));
  L.line([2176, 2752], [2176, 2992], { mid: 'chain_fence', block: 'body' });
  for (const [a, b, tex] of [[[1040, 2176], [1104, 2176], 'pipes_up'], [[2400, 2272], [2400, 2400], 'vent'], [[1088, 3040], [1216, 3040], 'vent'], [[2112, 3040], [2176, 3040], 'pipes_up'], [[736, 2400], [736, 2464], 'pipes_up'], [[736, 2560], [736, 2592], 'metal_yellow'], [[736, 2656], [736, 2688], 'metal_yellow']]) L.wall(a, b, { tex });
  // the gatehouse
  doorway(704, 2592, 32, 64, 'x', 'door_exit', {}, { floor: -48, ceil: 48 }); above([736, 2592], [736, 2656], 'metal_yellow'); above([704, 2592], [704, 2656], 'tile_white');
  const gate = L.room({ floor: -48, ceil: 80, light: 220, ftex: 'floor_lino', ctex: 'ceil_panel', wall: 'tile_white' }, [[544, 2528], [704, 2528], [704, 2720], [544, 2720]]);
  L.room({ ...gate.props, light: 250, ctex: 'ceil_light' }, B(576, 2560, 64, 64)); L.exitSwitch([544, 2592], [544, 2656]);

  // ---- who is there
  const who = (t, list) => { for (const [x, y, angle, skill = 1, o = {}] of list) L.thing(t, x, y, { angle, skill, ...o }); }, deaf = { ambush: true }, high = { unreachable: true }, van = { ...deaf, ...high };      // high: stays where it stands and throws
  who('penguin', [[1000, 760, W], [960, 940, W], [620, 640, E, 2],                                                                // scullery
    [1160, 1440, S], [1500, 1464, S], [1060, 1880, E], [1760, 1880, W, 2], [1800, 1240, W], [1620, 1870, S, 3],                    // kitchen
    [720, 1540, E], [600, 1700, E], [700, 1416, N, 1, deaf],                                                                       // cold, near
    [180, 1440, N], [400, 1904, E], [130, 1600, E, 2, high],                                                                       // cold, far
    [2280, 1480, S], [2440, 1060, N], [2352, 976, E, 3],                                                                           // pantry, cellar
    [2040, 440, E], [2304, 400, N], [2700, 500, W], [1740, 860, E], [1370, 560, E, 1, deaf], [1370, 690, E, 2, deaf],              // dining
    [1984, 2230, W, 1, deaf], [1360, 2300, E, 1, deaf], [2250, 2380, W, 2, deaf], [820, 2400, E, 3, deaf]]);                                                     // yard
  who('rabbit', [[1040, 660, W, 2], [700, 900, W, 3], [1420, 1180, W], [1560, 1120, W], [1700, 1180, W, 2], [1900, 1800, W, 3],
    [620, 1410, N, 1, deaf], [660, 1410, N, 2, deaf], [730, 1400, N, 3, deaf], [1320, 2080, S, 1, deaf], [1376, 2080, S, 1, deaf], [1430, 2080, S, 2, deaf],
    [2260, 1700, N], [2290, 1640, N], [2100, 1800, N, 3], [2970, 520, W, 1, deaf], [2970, 600, W, 1, deaf], [3010, 560, W, 2, deaf]]);
  who('goose', [[1260, 1690, S], [1944, 1230, W], [1620, 1580, S, 3], [384, 1824, S, 1, high], [2260, 664, W, 1, high], [1560, 880, E, 2], [2560, 2590, W, 1, deaf], [1792, 2896, N, 2, van], [1900, 2896, N, 3, van]]);
  who('bird', [[1480, 1800, S, 1, { z: 90 }], [1060, 1500, E, 3, { z: 90 }], [2500, 540, W, 1, { z: 90 }], [1100, 2600, E, 1, { z: 60, ...deaf }], [1700, 2440, N, 2, { z: 60, ...deaf }]]);
  who('cow', [[1760, 1740, S, 2], [300, 1880, E], [320, 1290, N, 3], [2220, 570, W], [1376, 620, E, 1, deaf]]);
  who('wombat', [[1100, 1700, E, 3], [340, 1310, N], [2600, 960, W], [1560, 2400, E, 2, deaf]]);
  who('elephant', [[940, 2624, E, 1, deaf], [1340, 2920, E, 3, deaf]]);

  // ---- keys and the arsenal
  L.thing('player', 200, 800, { angle: E });
  L.thing('key_blue', 592, 1616); L.thing('key_yellow', 1464, 1296); L.thing('key_red', 1536, 624);
  L.thing('w_bucket', 1030, 840); L.thing('w_softserve', 1440, 1680); L.thing('w_logger', 336, 1616); L.thing('w_horn', 2400, 1968);
  const put = (o) => { for (const [t, l] of Object.entries(o)) for (const [x, y, skill] of l) L.thing(t, x, y, skill ? { skill } : {}); };
  put({
    nuggets: [[280, 920], [700, 1000], [2440, 1320]],
    nuggets_box: [[1944, 1340], [200, 1660], [2050, 1840], [1984, 2040], [2500, 320], [880, 2480]],
    scoops: [[960, 1120], [560, 1500], [2480, 1700], [2200, 2230], [1080, 2480]],
    scoops_tub: [[1000, 500]],
    log: [[2640, 1560], [2640, 1610], [2144, 480]],
    logs_crate: [[1780, 2280], [2560, 2500]],
    roll: [[240, 664], [950, 640], [1160, 1120], [1944, 1180], [760, 1500], [2540, 1300], [2300, 710], [1540, 360], [900, 2370]],
    rolls: [[1040, 500], [930, 1400], [1000, 1880], [180, 1250], [2040, 1360], [2780, 900], [2640, 340], [1480, 900], [2040, 2230], [2560, 2680], [1500, 2760]],
    shower: [[1180, 2090]], patch: [[920, 500], [1624, 1700], [76, 1712], [2432, 416], [2240, 2880]], raincoat: [[824, 1392], [2560, 2540]], sauce: [[1090, 2080]],
  });
  // ---- what stands about
  put({
    lamp_hang: [[1160, 1620], [1760, 1620], [1440, 1120], [1900, 2080], [2144, 560], [1900, 560], [2540, 520]], lamp_floor: [[160, 720], [1480, 480], [1480, 770]], lamp_tall: [[772, 2570], [772, 2680], [1990, 890], [2780, 660]],
    bulb_red: [[1312, 2000], [1440, 2000], [1376, 2090], [2400, 1100], [2700, 920]], bulb_blue: [[700, 1616], [580, 1690], [200, 1560], [336, 1560], [336, 1860], [640, 1888], [200, 1300], [560, 1280]], bulb_green: [[2270, 1960]], candle: [[800, 1374], [2120, 500], [2450, 440]],
    plant: [[480, 890], [1470, 930], [2660, 290], [1540, 290]], bin: [[1080, 620], [1936, 1640], [1850, 2230], [2320, 2260]], mop_bucket: [[576, 620], [1960, 1100]], roll_stack: [[150, 880], [2590, 1630]], crate: [[1980, 2110], [2760, 1090], [2330, 2940], [2290, 2976]],
    cone: [[820, 2540], [820, 2710], [1730, 2480]], duck: [[1136, 1960], [700, 820]], plunger: [[1060, 1950]], puddle: [[1180, 1950], [1000, 700], [2460, 940]], pipe_drip: [[2720, 1000], [1040, 1100]],
    potty: [[1120, 1400], [1540, 1500], [1440, 1590], [1880, 1720], [680, 1740], [230, 1380], [440, 1840], [2280, 1560], [2590, 1540], [2560, 1100], [2080, 360], [2350, 590], [2700, 640], [1330, 530], [1420, 2400], [1120, 2780], [880, 2760], [2280, 2300], [1000, 2480]],
  });
  L.thing('toilet', 2300, 110, { unreachable: true }); L.thing('plant', 1780, 110, { unreachable: true }); L.thing('plant', 2500, 110, { unreachable: true });
  return L.done();
}
