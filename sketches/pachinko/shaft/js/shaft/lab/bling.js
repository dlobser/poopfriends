// The lamps on one table, each way of placing them once (js/game/lights.js, js/game/bling.js): ?lab=bling&start&table=1&manual&mute. dev/toy-bling.mjs drives it. How a level places lamps: dev/r8-bling.md
import { lab } from './base.js';
const ring = (x, y, r, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const a = (i % n) / n * Math.PI * 2 - Math.PI / 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
const level = lab('bling', ({ lamps, bump, target, gate, chute, wall, both, toy }) => {
  both((p, id) => lamps(p[0][0] < 420 ? 'left' : 'right', p, 12), [[52, 860], [52, 300]]);                                              // up each wall: a run climbs with the lick
  lamps('z.C', [[560, 300], [590, 215], [660, 170], [735, 200], [765, 290]], 11, { color: 0x8fe6ff }); chute('z.C', 'The way up', [664, 268, 54], [0, -1], [[664, 130]], [420, 60], [0, 60]);      // an arc over a chute: the chute's own id
  lamps('ring', ring(280, 470, 78), 14, { color: 0xffb46a }); bump(280, 470, 34); bump(200, 640, 26); bump(470, 600, 30); lamps('ring2', ring(470, 600, 66), 12, { color: 0xb8f07a });      // round a bumper (or a wheel)
  target(96, 500, 'z.g'); target(96, 580, 'z.g'); gate('z.g', 'The flap', [650, 560], [760, 520]); lamps('z.g', [[640, 620], [770, 575]], 7, { color: 0xffb46a });                        // under a gate: the gate's own id
  lamps('lane', [[300, 1000], [420, 900], [540, 1000]], 10);                                                                             // a roof over the flippers
  if (globalThis.BLING_TOY) toy('blingtoy', { id: 'ring', x: 280, y: 720, r: 24 });
});
level.runs = true; level.tune = 'sewer';
export default level;
