// The Throne Room, the last of six: a gold toilet in a hall of its own, and who sits on it.
// Kengo comes in at the bottom (south) and works his way up (north). West: a gallery that climbs in three terraces to the landing.
// Middle: the vestibule with the gold doors, and steps down from it to the treasury (seen from the very start through a window).
// East: the powder room (stalls, the yellow key), service stairs down to the linen store, and from there the ticket booth.
// North: the throne hall, twelve-sided, round (0, 0): a raised walk under a low ceiling, a tall middle, six pillars, the throne.
export default function build({ level }) {
  const L = level({ id: 'e1m6', title: 'The Throne Room', music: 'm6', sky: 'dusk', par: 270 });
  const E = 0, N = Math.PI / 2, W = Math.PI, S = -Math.PI / 2, rad = Math.PI / 180;
  const UP = 96;                                              // the height of the landing, the vestibule and the hall's floor
  const arch = { light: 200, ftex: 'floor_carpet', ctex: 'ceil_wood', wall: 'gold_tile' };      // what a grand doorway is made of
  const plain = { light: 200, ftex: 'floor_white', ctex: 'ceil_panel', wall: 'doortrack', drop: 'gold_tile' };
  const SKY = { ctex: 'sky', ftex: 'floor_mat', wall: 'sky', light: 230 };

  /** a tall window, 128 high (two frames, one on the other): the sill, the two frames, and the garden and the sky outside.
   *  a, b: its ends on the room's wall, outside on the RIGHT walking a to b. f: the sill's height. */
  function tallWindow(a, b, f, props = {}) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, nx = uy, ny = -ux;
    const at = (u, out) => [Math.round(a[0] + ux * u + nx * out), Math.round(a[1] + uy * u + ny * out)];
    L.room({ ...SKY, floor: f - 24, ceil: f + 160 }, [at(-16, 28), at(len + 16, 28), at(len + 16, 72), at(-16, 72)]);
    L.room({ floor: f, ceil: f + 128, light: 235, ftex: 'floor_gold', ctex: 'ceil_wood', wall: 'gold_tile', ...props }, [at(0, -4), at(len, -4), at(len, 28), at(0, 28)]);
    L.line(at(0, 12), at(len, 12), { mid: 'window_frame', block: true });
    L.line(at(0, 28), at(len, 28), { mid: 'window_frame', block: true });
    L.wall(at(0, 28), at(len, 28), { part: 'mid', peg: 'top' });
  }

  // ════ the antechamber: where you queue
  const ante = L.room({ floor: 0, ceil: 128, light: 205, ftex: 'floor_lino', ctex: 'ceil_plaster', wall: 'tile_white' },
    [[-256, -1936], [-192, -2000], [192, -2000], [256, -1936], [256, -1680], [192, -1616], [-192, -1616], [-256, -1680]]);
  L.room({ ...ante.props, ftex: 'floor_carpet' }, [[-48, -1984], [48, -1984], [48, -1872], [-48, -1776], [-256, -1776], [-256, -1872], [-88, -1872], [-48, -1904]]);
  L.room({ ...ante.props, light: 250, ctex: 'ceil_light' }, L.box(-96, -1744, 192, 64));
  L.wall([-192, -1616], [-128, -1616], { tex: 'poster_flush' }); L.wall([-256, -1760], [-256, -1696], { tex: 'poster_wash' });
  L.wall([-128, -2000], [-64, -2000], { tex: 'clock' }); L.wall([64, -2000], [128, -2000], { tex: 'poster_wet' });
  // the ticket booth, behind the barrier: you see the raincoat now and get it from the other side
  L.solid(L.box(136, -1848, 16, 96), { wall: 'metal_yellow' });
  L.door({ floor: 0, ceil: 112, light: 200, ftex: 'floor_metal', ctex: 'ceil_panel', wall: 'doortrack', face: 'door_metal' }, L.box(136, -1832, 16, 64), { tag: 'gate', stay: true });
  L.line([144, -2000], [144, -1848], { mid: 'chain_fence', block: 'body', name: 'queue' }); L.line([144, -1752], [144, -1616], { mid: 'chain_fence', block: 'body', name: 'queue' });
  L.switch([256, -1760], [256, -1696], { tag: 'gate', once: true });
  // the window on the treasury
  L.room({ floor: 32, ceil: 96, light: 235, ftex: 'floor_gold', ctex: 'ceil_wood', wall: 'gold_tile' }, L.box(-64, -1616, 128, 32));
  L.line([-64, -1600], [64, -1600], { mid: 'window_frame', block: true });

  // ════ the treasury: the Golden Toilet on its plinth
  const treasury = L.room({ floor: 16, ceil: 144, light: 215, ftex: 'floor_check', ctex: 'ceil_plaster', wall: 'throne_wall' }, L.box(-128, -1584, 256, 192));
  L.room({ ...treasury.props, floor: 24, light: 240, step: 'gold_tile', ftex: 'floor_gold' }, L.ngon(0, -1488, 64, 8));
  L.room({ ...treasury.props, floor: 40, light: 255, step: 'gold_tile', ftex: 'floor_gold' }, L.ngon(0, -1488, 36, 8));
  L.room({ floor: 16, ceil: 16, light: 180, ftex: 'floor_carpet', ctex: 'ceil_wood', wall: 'gold_tile', drop: 'curtain_red', tag: 'guards', machine: { type: 'ceil', to: 144, speed: 130 } }, L.box(128, -1552, 16, 128));
  L.room({ floor: 16, ceil: 144, light: 150, ftex: 'floor_wood', ctex: 'ceil_wood', wall: 'wood_panel', tag: 'guardroom' }, L.box(144, -1552, 96, 128));
  for (let i = 0; i < 4; i++) L.room({ ...arch, floor: 32 + i * 16, ceil: 160 + i * 16, step: 'gold_tile', light: 205 }, L.box(-64, -1392 + i * 48, 128, 48));
  L.trigger([-128, -1424], [128, -1424], { name: 'guards', tag: 'guards', wake: 'guardroom', once: true });

  // ════ the gallery: three terraces, windows on the west, pictures on the east
  // (a doorway is two rooms, one each side of its door: as one room it would carry every shot past the shut door)
  L.room({ ...arch, floor: 0, ceil: 128 }, L.box(-272, -1888, 16, 128)); L.room({ ...arch, floor: 0, ceil: 128 }, L.box(-304, -1888, 16, 128));
  L.door({ ...arch, floor: 0, ceil: 128, wall: 'doortrack', face: 'door_wood' }, L.box(-288, -1888, 16, 128));
  const g0 = L.room({ floor: 0, ceil: 176, light: 195, ftex: 'floor_white', ctex: 'ceil_wood', wall: 'paper_stripes', drop: 'gold_tile' }, L.box(-544, -1936, 240, 224));
  const red = { ftex: 'floor_carpet', step: 'gold_tile' };
  L.room({ ...g0.props, ...red }, [[-464, -1872], [-304, -1872], [-304, -1776], [-368, -1776], [-368, -1712], [-464, -1712]]);
  for (let i = 0; i < 2; i++) L.room({ ...g0.props, ...red, floor: 16 + i * 16 }, L.box(-544, -1712 + i * 32, 256, 32));
  const g1 = L.room({ ...g0.props, floor: 48, ceil: 240, step: 'gold_tile' }, L.box(-544, -1648, 256, 288));
  L.room({ ...g1.props, ...red }, L.box(-464, -1648, 96, 288));
  for (let i = 0; i < 2; i++) L.room({ ...g1.props, ...red, floor: 64 + i * 16 }, L.box(-544, -1360 + i * 32, 256, 32));
  const g2 = L.room({ ...g0.props, floor: UP, ceil: UP + 192, light: 210, step: 'gold_tile', ftex: 'floor_gold' }, L.box(-544, -1296, 256, 368));
  L.room({ ...g2.props, ...red }, [[-464, -1296], [-368, -1296], [-368, -1072], [-288, -1072], [-288, -976], [-464, -976]]);
  tallWindow([-544, -1760], [-544, -1888], 24);
  tallWindow([-544, -1536], [-544, -1632], 72); tallWindow([-544, -1376], [-544, -1472], 72);
  tallWindow([-544, -1136], [-544, -1264], UP + 24); tallWindow([-544, -976], [-544, -1104], UP + 24);
  tallWindow([-352, -928], [-480, -928], UP + 24);
  // pictures in gold frames; the second one on the middle terrace is a door, and light comes out under it
  const picture = (x, y, w, h, f, more = {}) => L.room({ floor: f, ceil: f + 128, light: 225, ftex: 'floor_gold', ctex: 'ceil_wood', wall: 'throne_wall', drop: 'gold_tile', ...more }, L.box(x, y, w, h));
  picture(-288, -1648, 16, 128, 48); picture(-288, -1264, 16, 128, UP);
  const odd = picture(-288, -1496, 16, 128, 48, { light: 255, fx: 'flicker' });
  L.room({ ...g1.props, light: 255, fx: 'flicker', ftex: 'floor_gold' }, L.box(-328, -1480, 40, 96));
  L.door({ ...odd.props, fx: undefined, face: 'throne_wall', wall: 'gold_tile' }, L.box(-272, -1496, 16, 128), { stay: true });
  L.room({ floor: 48, ceil: 176, light: 230, ftex: 'floor_wood', ctex: 'ceil_wood', wall: 'wood_panel', secret: true }, L.box(-256, -1496, 96, 128));

  // ════ the vestibule
  L.room({ ...arch, floor: UP, ceil: UP + 128 }, L.box(-288, -1072, 48, 96));
  const vest = L.room({ floor: UP, ceil: UP + 192, light: 215, ftex: 'floor_gold', ctex: 'ceil_plaster', wall: 'paper_stripes', drop: 'gold_tile' },
    [[-240, -1112], [-168, -1184], [168, -1184], [240, -1112], [240, -864], [168, -792], [-168, -792], [-240, -864]]);
  L.door({ ...arch, floor: UP, ceil: UP + 128, face: 'door_wood', wall: 'doortrack' }, L.box(-64, -1200, 128, 16));
  L.room({ ...vest.props, ftex: 'floor_carpet' }, [[-48, -1184], [48, -1184], [48, -792], [-48, -792], [-48, -976], [-240, -976], [-240, -1072], [-48, -1072]]);
  for (const x of [-96, 96]) L.solid(L.ngon(x, -880, 28, 8), { wall: 'gold_tile' });
  for (const x of [-160, 96]) L.room({ floor: UP, ceil: UP + 128, light: 225, ftex: 'floor_gold', ctex: 'ceil_wood', wall: 'curtain_red', drop: 'gold_tile' }, L.box(x, -792, 64, 24));
  for (const x of [-160, 96]) L.room({ floor: UP, ceil: UP + 128, light: 225, ftex: 'floor_gold', ctex: 'ceil_wood', wall: 'mirror', drop: 'gold_tile' }, L.box(x, -1208, 64, 24));

  // ════ the powder room
  for (const x of [240, 272]) L.room({ ...plain, floor: UP, ceil: UP + 128 }, L.box(x, -1040, 16, 64));
  L.door({ ...plain, floor: UP, ceil: UP + 128, face: 'door_wood' }, L.box(256, -1040, 16, 64));
  const powder = L.room({ floor: UP, ceil: UP + 128, light: 215, ftex: 'floor_blue', ctex: 'ceil_plaster', wall: 'tile_white' }, L.box(288, -1184, 352, 304));
  L.room({ ...powder.props, light: 250, ctex: 'ceil_light' }, L.box(384, -1064, 160, 64));
  L.wall([320, -880], [384, -880], { tex: 'sinks' }); L.wall([576, -880], [640, -880], { tex: 'towels' });
  L.wall([288, -960], [288, -896], { tex: 'lamp_wall' }); L.wall([288, -1168], [288, -1104], { tex: 'mirror' });
  L.room({ floor: UP, ceil: UP, light: 180, ftex: 'floor_blue', ctex: 'ceil_panel', wall: 'tile_white', drop: 'sinks', tag: 'rush', machine: { type: 'ceil', to: UP + 128, speed: 150 } }, L.box(384, -880, 192, 16));
  L.room({ floor: UP, ceil: UP + 128, light: 150, ftex: 'floor_concrete', ctex: 'ceil_pipes', wall: 'pipes_up', tag: 'plumbing' }, L.box(384, -864, 192, 96));
  const stall = { floor: UP, ceil: UP + 128, light: 205, ftex: 'floor_white', ctex: 'ceil_panel', wall: 'tile_pink' };
  [304, 392, 480, 568].forEach((x, i) => { L.room(i < 3 ? stall : { ...stall, wall: 'tile_white', light: 190 }, L.box(x, -1304, 72, 104)); L.door({ ...stall, wall: 'doortrack', face: 'door_stall' }, L.box(x + 4, -1200, 64, 16), { stay: true }); });
  L.trigger([480, -1232], [552, -1232], { tag: 'rush', wake: 'plumbing', once: true });
  // the last stall has no toilet, and a crack in the back wall
  L.door({ ...stall, wall: 'tile_white', face: 'tile_crack' }, L.box(572, -1320, 64, 16), { stay: true });
  L.wall([572, -1304], [636, -1304], { tex: 'tile_crack', part: 'upper', xoff: 32 });
  L.room({ floor: UP, ceil: UP + 128, light: 230, ftex: 'floor_wood', ctex: 'ceil_wood', wall: 'shelves', secret: true }, L.box(528, -1416, 112, 96));

  // ════ the service stairs, and the linen store at the bottom
  const well = { ftex: 'floor_lino', ctex: 'ceil_plaster', wall: 'tile_mint', step: 'step_edge', light: 200 };
  L.room({ ...plain, floor: UP, ceil: UP + 112 }, L.box(640, -976, 32, 80));
  L.room({ ...well, floor: UP, ceil: 256 }, L.box(672, -1000, 96, 120));
  for (let i = 0; i < 5; i++) L.room({ ...well, floor: 80 - i * 16, ceil: 240 - i * 16 }, L.box(672, -1048 - i * 48, 96, 48));
  L.room({ ...well, floor: 0, ceil: 160 }, L.box(672, -1456, 96, 216));
  tallWindow([768, -1000], [768, -904], UP + 8); 
  const linen = L.room({ floor: 0, ceil: 128, light: 190, ftex: 'floor_wood', ctex: 'ceil_wood', wall: 'shelves' }, [[320, -1936], [768, -1936], [768, -1440], [448, -1440], [448, -1504], [320, -1504]]);
  L.room({ ...linen.props, light: 245, ctex: 'ceil_light' }, L.box(512, -1728, 128, 64));
  L.solid(L.box(448, -1616, 192, 32), { wall: 'shelves' }); L.solid(L.box(448, -1808, 192, 32), { wall: 'shelves' });
  L.wall([768, -1760], [768, -1632], { tex: 'washer' });
  L.room({ floor: 128, ceil: 128, light: 170, ftex: 'floor_wood', ctex: 'ceil_wood', wall: 'shelves', step: 'shelves', tag: 'moths', machine: { type: 'floor', to: 0, speed: 130 } }, L.box(512, -1952, 128, 16));
  L.room({ floor: 0, ceil: 128, light: 140, ftex: 'floor_dirt', ctex: 'ceil_wood', wall: 'cardboard', tag: 'mothhole' }, L.box(512, -2048, 128, 96));
  L.trigger([440, -1936], [440, -1504], { tag: 'moths', wake: 'mothhole', once: true });
  L.room({ ...plain, floor: 0, ceil: 112 }, L.box(256, -1840, 24, 64)); L.room({ ...plain, floor: 0, ceil: 112 }, L.box(296, -1840, 24, 64));
  L.door({ ...plain, floor: 0, ceil: 112, face: 'door_wood' }, L.box(280, -1840, 16, 64));

  // ════ the throne hall. First what lies round it, a side at a time; then the walk; then the middle
  const RING = UP + 16, TOP = RING + 128, side = L.ngon(0, 0, 640, 12);      // the walk is 128 high: one curtain, one picture
  /** a place by one of the twelve sides: u along it from its middle (anticlockwise), out of the hall from its wall */
  const by = (deg, u, out, whole = true) => { const i = ((deg / 30 - 1) % 12 + 12) % 12, a = side[i], b = side[(i + 1) % 12], n = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / n, uy = (b[1] - a[1]) / n, p = [(a[0] + b[0]) / 2 + ux * u + uy * out, (a[1] + b[1]) / 2 + uy * u - ux * out]; return whole ? p.map(Math.round) : p; };
  const slab = (deg, half, from, to) => [by(deg, -half, from), by(deg, -half, to), by(deg, half, to), by(deg, half, from)];
  const polar = (deg, r) => [Math.round(Math.cos(deg * rad) * r), Math.round(Math.sin(deg * rad) * r)];
  const back = { floor: RING, ceil: TOP, light: 165, ftex: 'floor_wood', ctex: 'ceil_wood', wall: 'wood_panel' };
  // closets behind curtains that go up
  const closet = (deg, name, deep = 176) => {
    L.room({ ...back, tag: name + '_in' }, slab(deg, 96, 12, deep));
    L.room({ ...back, ceil: RING, ftex: 'floor_carpet', wall: 'gold_tile', drop: 'curtain_red', tag: name, machine: { type: 'ceil', to: TOP, speed: 130 } }, slab(deg, 96, -12, 16));
  };
  closet(150, 'west'); closet(30, 'east'); closet(-30, 'low_east'); closet(-150, 'low_west');
  // behind the throne: a store, no friends in it
  L.room({ ...back, light: 220, wall: 'gold_tile' }, slab(90, 96, 12, 128));
  L.room({ ...back, ceil: RING, ftex: 'floor_carpet', wall: 'gold_tile', drop: 'curtain_red', tag: 'store', machine: { type: 'ceil', to: TOP, speed: 130 } }, slab(90, 96, -12, 16));
  // two deep alcoves, open from the start: good things in them and one way out
  for (const d of [0, 180]) { L.room({ ...back, light: 205, ftex: 'floor_carpet', wall: 'gold_tile' }, slab(d, 96, -12, 208)); L.room({ ...back, light: 240, ftex: 'floor_gold', wall: 'throne_wall', step: 'gold_tile', floor: RING + 8, ceil: TOP + 8 }, slab(d, 64, 144, 208)); }
  for (const d of [60, 120, -120]) for (const u of [-80, 80]) tallWindow(by(d, u - 48, 0), by(d, u + 48, 0), RING, { floor: RING + 8, ceil: TOP });
  // the curtain that is a door: light comes out under it
  L.room({ ...back, light: 245, ftex: 'floor_gold', wall: 'gold_tile', secret: true }, slab(-60, 80, 20, 124));
  L.door({ ...back, ftex: 'floor_gold', wall: 'gold_tile', face: 'curtain_red' }, slab(-60, 96, 10, 26), { stay: true });
  L.room({ ...back, light: 255, ftex: 'ceil_light', wall: 'gold_tile' }, slab(-60, 96, -12, 10));
  // the way in from the vestibule: the gold doors swing shut behind him like any other door (he has the key: Use opens them again, from
  // either side, but no friend can), then a curtain that goes up slowly, like in a theatre, and stays up. So the fight is fought in the hall, not from the doorway
  L.room({ ...arch, floor: UP, ceil: UP + 128, wall: 'curtain_red' }, L.box(-64, -752, 128, 96)); L.room({ ...arch, floor: UP, ceil: UP + 128, wall: 'curtain_red' }, L.box(-64, -792, 128, 24));
  L.door({ ...arch, floor: UP, ceil: UP + 128, face: 'door_yellow' }, L.box(-64, -768, 128, 16), { key: 'yellow', wait: 0.8, speed: 200 });

  L.door({ ...arch, floor: UP, ceil: UP + 128, face: 'curtain_red' }, L.box(-64, -656, 128, 16), { stay: true, speed: 34 });

  const walk = L.room({ floor: RING, ceil: TOP, light: 178, ftex: 'floor_check', ctex: 'ceil_wood', wall: 'throne_wall', step: 'gold_tile', drop: 'gold_tile' }, side);
  L.room({ ...walk.props, light: 255, fx: 'pulse', ftex: 'floor_gold' }, [by(-60, -72, -48), by(-60, -88, 5), by(-60, 88, 5), by(-60, 72, -48)]);      // light from under the odd curtain, on the floor
  const hall = L.room({ floor: UP, ceil: UP + 288, light: 225, ftex: 'floor_gold', ctex: 'ceil_plaster', wall: 'gold_tile' }, L.ngon(0, 0, 512, 12));
  L.room({ ...walk.props, floor: UP, ftex: 'floor_carpet' }, L.box(-64, -640, 128, 152));                     // the carpet cuts through the walk
  L.room({ ...hall.props, ftex: 'floor_carpet' }, L.box(-64, -496, 128, 320));
  const foot = { ...hall.props, floor: UP + 16, step: 'tile_white', ftex: 'floor_white' }; let feet = null;
  for (let d = 0; d < 360; d += 60) { const [x, y] = polar(d, 372); if (feet) L.room({ same: feet }, L.ngon(x, y, 76, 8)); else feet = L.room(foot, L.ngon(x, y, 76, 8)); L.solid(L.ngon(x, y, 52, 8), { wall: 'tile_white' }); }
  // the throne, under a hole in the roof: three steps, the bowl, the tank
  const dais = { ...hall.props, ceil: UP + 288, ctex: 'sky', step: 'gold_tile', light: 245 };
  L.room({ ...dais, floor: UP + 16, ftex: 'floor_gold' }, L.ngon(0, 0, 216, 8));
  L.room({ ...dais, floor: UP + 32, ftex: 'floor_gold' }, L.ngon(0, 0, 176, 8));
  L.room({ ...dais, floor: UP + 48, ftex: 'floor_carpet' }, L.ngon(0, 0, 136, 8));
  L.room({ ...dais, floor: UP + 64, light: 255, ftex: 'floor_gold' }, L.ngon(0, 8, 52, 8));
  L.room({ ...dais, floor: UP + 56, light: 255, ftex: 'water' }, L.ngon(0, 8, 28, 8));
  L.room({ ...dais, floor: UP + 120, light: 255, ftex: 'floor_gold' }, L.box(-64, 64, 128, 32));
  // the walk and the two alcoves call them in, always from the far side; what they left in their closets calls in the next.
  // The middle of the floor calls nobody, but for the line behind the throne: that opens the store
  const spoke = (deg, from, o) => L.trigger(polar(deg, from), by(deg, 0, 0), { once: true, ...o });
  spoke(-30, 480, { tag: 'west', wake: 'west_in' }); spoke(-150, 480, { tag: 'east', wake: 'east_in' }); spoke(90, 200, { tag: 'store' });
  L.trigger(by(0, -96, 72), by(0, 96, 72), { tag: 'west', wake: 'west_in', once: true }); L.trigger(by(180, -96, 72), by(180, 96, 72), { tag: 'east', wake: 'east_in', once: true });
  L.trigger(by(150, -96, 64), by(150, 96, 64), { tag: 'low_east', wake: 'low_east_in', once: true });
  L.trigger(by(30, -96, 64), by(30, 96, 64), { tag: 'low_west', wake: 'low_west_in', once: true });

  // ════ who is there
  const who = (type, x, y, angle, skill = 1, o = {}) => L.thing(type, x, y, { angle, skill, ...o });
  L.thing('player', 0, -1944, { angle: N });
  who('penguin', -176, -1712, S); who('rabbit', 64, -1680, W, 3);
  who('penguin', -416, -1776, E, 1, { ambush: true }); who('penguin', -496, -1760, S, 2, { ambush: true }); who('rabbit', -336, -1904, N, 3, { ambush: true });
  who('goose', -416, -1400, S, 1, { ambush: true }); who('bird', -480, -1500, S, 1, { ambush: true }); who('elephant', -416, -1180, S, 1, { ambush: true }); who('goose', -336, -960, S, 2, { ambush: true }); who('bird', -496, -1000, S, 3, { ambush: true });
  who('cow', 0, -960, W, 1, { ambush: true }); who('goose', 160, -880, W, 3, { ambush: true });
  who('rabbit', 200, -1520, W, 1, { ambush: true }); who('rabbit', 200, -1456, W, 2, { ambush: true });
  who('goose', 592, -928, W); who('penguin', 340, -1228, N, 1, { ambush: true }); who('bird', 480, -960, W, 2);
  who('rabbit', 424, -816, S, 1, { ambush: true }); who('rabbit', 480, -816, S, 1, { ambush: true }); who('rabbit', 536, -816, S, 3, { ambush: true });
  who('wombat', 704, -1560, N); who('penguin', 540, -1696, E); who('cow', 384, -1680, E, 2); who('wombat', 704, -1880, N, 3);
  who('rabbit', 544, -2000, N, 1, { ambush: true }); who('rabbit', 608, -2000, N, 1, { ambush: true });
  who('hippo', 0, 12, S);
  const inside = (type, deg, u, out, skill = 1) => { const p = by(deg, u, out); who(type, p[0], p[1], (deg + 180) * rad, skill, { ambush: true }); };
  inside('rabbit', 150, -56, 44); inside('rabbit', 150, 56, 44); inside('rabbit', 150, 0, 44, 2); inside('penguin', 150, -48, 96, 2); inside('rabbit', 150, 48, 96, 3); inside('rabbit', 150, 0, 96, 3);
  inside('penguin', 30, -56, 44); inside('penguin', 30, 56, 44); inside('penguin', 30, 0, 44, 2); inside('goose', 30, -48, 100, 3); inside('penguin', 30, 48, 100, 3);
  inside('rabbit', -30, -40, 52); inside('rabbit', -30, 40, 52, 2); inside('rabbit', -30, 0, 90, 3);
  inside('penguin', -150, -40, 52); inside('goose', -150, 40, 52, 2); inside('rabbit', -150, 0, 90, 3);

  // ════ what there is to pick up
  const put = (list) => list.forEach(([t, x, y, o]) => L.thing(t, x, y, o));
  const lay = (deg, list) => list.forEach(([t, u, out]) => { const p = by(deg, u, out); L.thing(t, p[0], p[1]); });
  put([['w_squeezy', 0, -1872], ['nuggets_box', -96, -1920], ['raincoat', 208, -1900], ['rolls', 200, -1660], ['patch', 208, -1860]]);
  put([['w_bucket', -496, -1900], ['scoops', -336, -1744], ['roll', -512, -1616], ['roll', -512, -1392], ['nuggets', -320, -1616], ['rolls', -320, -944], ['scoops', -512, -1120], ['scoops', -512, -1088]]);
  put([['w_horn', -208, -1432], ['rolls', -184, -1472], ['patch', -184, -1392]]);
  put([['w_throne', 0, -1488, { say: 'The Golden Toilet! Pull the chain and stand well back.' }], ['gas', 96, -1552], ['patch', -96, -1552], ['scoops', 96, -1440], ['rolls', -96, -1440]]);
  put([['shower', -200, -900], ['nuggets_box', 200, -1080], ['patch', -200, -1096]]);
  put([['key_yellow', 516, -1256], ['rolls', 428, -1240], ['nuggets', 312, -904], ['scoops', 608, -1160], ['nuggets', 340, -1260]]);
  put([['w_logger', 584, -1368], ['log', 544, -1344], ['log', 544, -1392], ['umbrella', 616, -1392]]);
  put([['w_softserve', 376, -1872, { say: 'The Soft Serve! Two flavours, both brown.' }], ['nuggets', 360, -1560], ['nuggets_box', 720, -1904], ['rolls', 544, -1480], ['scoops', 720, -1400], ['bumbag', 544, -1888]]);
  lay(0, [['scoops_tub', -40, 176], ['nuggets_box', 40, 176], ['rolls', 0, 112]]); lay(180, [['nuggets_box', -40, 176], ['gas', 40, 176], ['rolls', 0, 112]]);
  lay(150, [['rolls', 0, 144], ['nuggets_box', 60, 144], ['scoops', -60, 144]]); lay(30, [['rolls', 0, 144], ['gas', 60, 144], ['nuggets', -60, 144]]);
  lay(-30, [['rolls', 0, 144], ['scoops_tub', 56, 144], ['log', -56, 144]]); lay(-150, [['raincoat', 0, 144], ['gas', 56, 144], ['roll', -56, 144]]);
  lay(90, [['shower', 0, 92], ['gas_tank', -60, 92], ['nuggets_box', 60, 92]]);
  lay(-60, [['fresh', 0, 76], ['rolls', -52, 96], ['logs_crate', 52, 96]]);

  // ════ what stands about
  put([['plant', -216, -1940], ['plant', 112, -1648], ['bin', 120, -1968], ['roll_stack', 224, -1700], ['toilet', -104, -1520], ['toilet', -104, -1472]]);
  put([['lamp_tall', -520, -1912], ['plant', -328, -1916], ['lamp_tall', -312, -1504], ['plant', -520, -1504], ['lamp_tall', -520, -1284], ['plant', -520, -1120], ['lamp_tall', -312, -1108], ['candle', -112, -1416], ['candle', 112, -1416]]);
  put([['lamp_tall', -200, -1120], ['lamp_tall', 200, -856], ['plant', -128, -796], ['plant', 128, -796], ['lamp_hang', 0, -900]]);
  put([['toilet', 340, -1284], ['toilet', 428, -1284], ['toilet', 516, -1284], ['duck', 600, -1290], ['lamp_hang', 464, -1120], ['bin', 620, -1000], ['plant', 312, -1080]]);
  put([['lamp_hang', 720, -940], ['lamp_hang', 720, -1340], ['mop_bucket', 692, -1420], ['crate', 480, -1840], ['roll_stack', 344, -1620], ['roll_stack', 620, -1560], ['lamp_hang', 704, -1696], ['crate', 480, -1468], ['plunger', 340, -1910]]);
  put([['toilet', -100, 40], ['toilet', 100, 40], ['candle', -64, -100], ['candle', 64, -100], ['candle', -110, -56], ['candle', 110, -56]]);
  for (const d of [-75, -105, 75, 105, 15, -15, 165, 195]) { const [x, y] = polar(d, 606); L.thing('lamp_tall', x, y); }
  for (const d of [45, 135]) { const [x, y] = polar(d, 606); L.thing('plant', x, y); }
  for (const [d, r] of [[-38, 480], [142, 480]]) { const [x, y] = polar(d, r); L.thing('potty', x, y); }
  return L.done();
}
