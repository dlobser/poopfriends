// The level every module is tested on: each thing the kit can do, once, in a few small rooms. Not part of the game.
// Kengo starts in the hall looking east (along +x). North: the yard. East: the stores (red door). West: the wash room (yellow
// door). South: the last room (blue door). The red key is past the yard: stairs, balcony, lift, lab, crusher.
export default function build({ level }) {
  const L = level({ id: 'test', title: 'The Test Toilet', music: 'm1', sky: 'day', par: 120 });
  const E = 0, N = Math.PI / 2, W = Math.PI, S = -Math.PI / 2;
  const frame = { floor: 0, ceil: 96, light: 190, ftex: 'floor_metal', ctex: 'ceil_panel', wall: 'doortrack' };      // what a doorway is made of

  // ---- the hall
  const hall = L.room({ floor: 0, ceil: 160, light: 200, ftex: 'floor_check', ctex: 'ceil_plaster', wall: 'tile_white' }, L.box(0, 0, 512, 384));
  L.room({ ...hall.props, ceil: 112, ctex: 'ceil_panel', drop: 'metal_panel' }, L.box(0, 320, 512, 64));      // a lowered ceiling with its own face (drop)
  const lit = L.room({ ...hall.props, light: 245, ctex: 'ceil_light' }, L.box(64, 160, 64, 64));              // a patch of light
  L.room({ same: lit }, L.box(352, 224, 64, 64));                                                            // same: a second patch, one sector
  L.solid(L.box(224, 160, 64, 64), { wall: 'tile_blue' });                                                   // a pillar with its own wall
  L.room({ ...hall.props, floor: 16, step: 'step_edge', ftex: 'floor_blue' }, L.ngon(400, 88, 48, 8));       // a dais: step is the riser
  L.wall([96, 0], [160, 0], { tex: 'poster_wash' });                                                         // a poster on a wall
  // a secret behind a wall that is a door (by use, stays open), with the way to a secret exit in it
  L.door({ ...hall.props, ceil: 96, wall: 'tile_grubby', face: 'tile_grubby' }, L.box(-16, 32, 16, 64), { stay: true });
  L.room({ floor: 0, ceil: 96, light: 150, ftex: 'floor_dirt', ctex: 'ceil_wood', wall: 'wood_plank', secret: true }, L.box(-112, 32, 96, 64));
  L.switch([-112, 32], [-112, 96], { tex: 'switch_exit', secretExit: true });                                // a secret exit

  // ---- north: a window you see through and a plain door to the yard, under the sky
  const yard = L.room({ floor: 0, ceil: 192, light: 240, ftex: 'floor_concrete', ctex: 'sky', wall: 'brick_yellow' }, L.box(0, 416, 512, 320));
  L.room({ ...hall.props, floor: 40, ceil: 104, ftex: 'floor_wood', wall: 'wood_panel' }, L.box(96, 384, 128, 32));
  L.line([96, 400], [224, 400], { mid: 'window_frame', block: true });                                       // a see-through line that stops shots
  L.room(frame, L.box(320, 384, 64, 32));
  L.door({ ...frame, face: 'door_wood' }, L.box(320, 392, 64, 16));                                          // a plain door: opens on use, shuts by itself
  L.line([400, 640], [400, 736], { mid: 'bars', block: true }); L.line([400, 640], [512, 640], { mid: 'bars', block: true });      // a cage across one floor
  for (let i = 0; i < 4; i++) L.room({ ...yard.props, floor: 16 + i * 16, step: 'step_edge', ftex: 'floor_white' }, L.box(512 + i * 32, 480, 32, 128));      // stairs
  const balcony = L.room({ ...yard.props, floor: 64, ceil: 224, ftex: 'floor_grate', wall: 'brick_red' }, L.box(640, 416, 192, 256));      // between two skies the wall above is sky
  L.line([704, 440], [704, 480], { block: 'body', mid: 'chain_fence', name: 'railing' });                    // a railing: stops bodies, not shots

  // ---- two lifts down to the lab: one you use from either side, one that goes when you step on it
  const lab = L.room({ floor: 0, ceil: 192, light: 170, ftex: 'floor_metal', ctex: 'ceil_pipes', wall: 'metal_rivet', fx: 'flicker' }, L.box(896, 416, 192, 256));
  L.lift({ ...balcony.props, step: 'lift_side', wall: 'metal_yellow', ftex: 'floor_metal' }, L.box(832, 464, 64, 64), { low: 0 });
  L.lift({ ...balcony.props, step: 'lift_side', wall: 'metal_yellow', ftex: 'floor_metal' }, L.box(832, 560, 64, 64), { low: 0, by: 'walk', wait: 4 });
  L.room({ ...lab.props, floor: -8, ftex: 'muck', wall: 'sewer_slime', damage: 5 }, L.ngon(992, 544, 40, 8)); // muck hurts a little
  L.room({ floor: 0, ceil: 128, light: 200, ftex: 'floor_drain', ctex: 'ceil_concrete', wall: 'concrete', drop: 'metal_yellow', fx: 'strobe', tag: 'crush', machine: { type: 'crusher', low: 8, speed: 60 } }, L.box(960, 672, 64, 96));
  L.trigger([960, 664], [1024, 664], { tag: 'crush', once: true });                                          // a trigger that works a tag, once
  const vat = L.room({ floor: 0, ceil: 160, light: 180, ftex: 'floor_lino', ctex: 'ceil_pipes', wall: 'pipes_across', fx: 'pulse' }, L.box(880, 768, 224, 224));
  L.room({ ...vat.props, floor: -16, ftex: 'bleach', wall: 'tile_mint', damage: 10, light: 220 }, L.box(912, 800, 64, 64));      // bleach hurts more

  // ---- east: the stores, behind the red door. Half way in the lights drop and a closet opens behind a sinking wall
  L.room(frame, L.box(512, 160, 32, 64));
  L.door({ ...frame, face: 'door_red' }, L.box(520, 160, 16, 64), { key: 'red' });
  const stores = L.room({ floor: 0, ceil: 128, light: 210, ftex: 'floor_wood', ctex: 'ceil_wood', wall: 'shelves', tag: 'ambush', machine: { type: 'light', to: 110 } }, L.box(544, 96, 256, 192));
  L.room({ ...stores.props, floor: 128, light: 160, step: 'shelves', machine: { type: 'floor', to: 0, speed: 90 } }, L.box(800, 128, 16, 64));
  L.room({ floor: 0, ceil: 128, light: 160, ftex: 'floor_wood', ctex: 'ceil_wood', wall: 'cardboard', tag: 'pack' }, L.box(816, 112, 96, 96));
  L.trigger([672, 96], [672, 288], { tag: 'ambush', wake: 'pack', once: true });                             // wake: the friends in there come out

  // ---- west: the wash room, behind the yellow door. One switch lifts a shutter, one raises stairs to a secret
  L.room(frame, L.box(-32, 192, 32, 64));
  L.door({ ...frame, face: 'door_yellow' }, L.box(-24, 192, 16, 64), { key: 'yellow' });
  const wash = L.room({ floor: 0, ceil: 160, light: 220, ftex: 'floor_white', ctex: 'ceil_plaster', wall: 'tile_mint' }, L.box(-288, 128, 256, 192));
  for (let i = 0; i < 3; i++) L.room({ ...wash.props, step: 'step_metal', tag: 'steps', machine: { type: 'floor', to: 16 + i * 16 } }, L.box(-256, 224 + i * 32, 96, 32));      // stairs that rise
  L.room({ ...wash.props, floor: 64, wall: 'gold_tile', secret: true }, L.box(-256, 320, 96, 64));
  L.room({ ...frame, ceil: 0, drop: 'metal_rivet', tag: 'shutter', machine: { type: 'ceil', to: 96 } }, L.box(-304, 160, 16, 64));
  L.room({ ...wash.props, ceil: 112, wall: 'tile_pink' }, L.box(-416, 144, 112, 96));
  L.switch([-192, 128], [-128, 128], { tag: 'shutter' });
  L.switch([-104, 128], [-40, 128], { tag: 'steps', once: true });
  L.trigger([-384, 144], [-384, 240], { teleport: 'home' });                                                 // a teleport, back to the hall
  L.thing('spot', 180, 280, { name: 'home', angle: S });

  // ---- south: the last room, behind the blue door. A switch ends the level; so does a walk out of the back door, which a trigger opens
  L.room(frame, L.box(224, -32, 64, 32));
  L.door({ ...frame, face: 'door_blue' }, L.box(224, -24, 64, 16), { key: 'blue' });
  const last = L.room({ floor: 0, ceil: 224, light: 230, ftex: 'floor_gold', ctex: 'ceil_plaster', wall: 'throne_wall' }, L.box(64, -416, 384, 384));
  L.exitSwitch([224, -416], [288, -416]);
  L.door({ ...frame, face: 'door_exit' }, L.box(448, -288, 16, 64), { tag: 'back' });                        // a door only a tag opens
  L.room({ ...last.props, ceil: 128, wall: 'plaster_peach' }, L.box(464, -304, 96, 96));
  L.trigger([64, -240], [448, -240], { tag: 'back' });
  L.trigger([512, -304], [512, -208], { exit: true });                                                       // an exit you walk through

  // ---- who is there
  L.thing('player', 64, 64, { angle: E });
  L.thing('penguin', 440, 340, { angle: W }); L.thing('penguin', 180, 640, { angle: S, skill: 2 }); L.thing('goose', 440, 690, { angle: S, unreachable: true });      // in the cage
  L.thing('bird', 760, 640, { angle: S, z: 110 }); L.thing('cow', 60, 690, { angle: E }); L.thing('wombat', 1040, 620, { angle: W, ambush: true }); L.thing('elephant', 1040, 920, { angle: S });
  L.thing('rabbit', 850, 140, { angle: W, ambush: true }); L.thing('rabbit', 850, 180, { angle: W, ambush: true, skill: 2 }); L.thing('rabbit', 885, 160, { angle: W, ambush: true, skill: 3 });
  L.thing('hippo', 256, -340, { angle: N });
  // ---- what there is to pick up: every kind
  L.thing('key_red', 920, 960); L.thing('key_yellow', 760, 250); L.thing('key_blue', -344, 192);
  ['roll', 'rolls', 'patch', 'raincoat', 'nuggets', 'nuggets_box', 'scoops', 'scoops_tub'].forEach((t, i) => L.thing(t, 200 + i * 40, 24));
  ['w_squeezy', 'w_bucket', 'w_softserve', 'w_logger', 'w_horn', 'w_throne'].forEach((t, i) => L.thing(t, 24, 130 + i * 36));
  ['log', 'logs_crate', 'gas', 'gas_tank', 'bumbag', 'plan'].forEach((t, i) => L.thing(t, 568 + i * 40, 120));
  L.thing('sauce', -60, 64); L.thing('shower', -232, 352); L.thing('umbrella', -184, 352); L.thing('boots', 920, 440); L.thing('fresh', 1060, 440);
  // ---- what stands about: every kind
  [['lamp_floor', 24, 440], ['lamp_tall', 488, 440], ['toilet', 40, 560], ['bin', 240, 712], ['cone', 280, 712], ['plant', 320, 712], ['crate', 400, 560], ['candle', 150, 560]].forEach(([t, x, y]) => L.thing(t, x, y));
  [['sink', -60, 290], ['mop_bucket', -100, 290], ['duck', -60, 160], ['roll_stack', -130, 290], ['plunger', -272, 144]].forEach(([t, x, y]) => L.thing(t, x, y));
  [['lamp_hang', 256, 290], ['bulb_red', 600, 192], ['bulb_blue', -90, 240], ['bulb_green', 1000, 544], ['pipe_drip', 1060, 800]].forEach(([t, x, y]) => L.thing(t, x, y));
  L.thing('puddle', 330, 300); L.thing('potty', 300, 560); L.thing('potty', 110, -380);
  return L.done();
}
