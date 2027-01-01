// A made-up game, map and cast for the UI's tests (dev/ui-test.mjs) and for looking at it by hand: import('/poofps/dev/ui-fake.js').then((m) => m.install(app)).
import { DT } from '../js/core/catalog.js';
const LEVELS = [['e1m1', 'Out of Order', 'The staff toilets. Mind the wet floor.'], ['e1m2', 'Boiler Room', 'Pipes, muck and a lift that bites.'], ['e1m3', 'Spin Cycle', 'The laundry. Something is in the dryer.'], ['e1m4', 'The Kitchen', 'Wash your hands. Please.'], ['e1m5', 'Sewer Works', 'It all ends up somewhere.'], ['e1m6', 'The Throne Room', 'Somebody is already sitting there.']].map(([id, title, blurb]) => ({ id, title, blurb }));
/** rooms in a row with a red, a plain and a blue door, a step, a pillar, an exit */
export function fakeMap() {
  const sectors = [], lines = [], sec = (floor, ceil, machine = null) => sectors.push({ i: sectors.length, floor, ceil, light: 200, machine }) - 1, line = (x1, y1, x2, y2, f, b = null, more = {}) => lines.push({ i: lines.length, x1, y1, x2, y2, front: { sector: f }, back: b === null ? null : { sector: b }, block: false, act: null, seen: true, ...more });
  const a = sec(0, 128), d = sec(0, 0, { type: 'door', key: 'red' }), b = sec(0, 160), s = sec(16, 160), e = sec(0, 0, { type: 'door', key: null }), c = sec(0, 128), h = sec(0, 0, { type: 'door', key: 'blue' }), z = sec(0, 128);
  for (const [x, y, X, Y] of [[0, 0, 512, 0], [512, 0, 512, 160], [512, 224, 512, 384], [512, 384, 0, 384], [0, 384, 0, 0], [200, 160, 264, 160], [264, 160, 264, 224], [264, 224, 200, 224], [200, 224, 200, 160]]) line(x, y, X, Y, a);
  line(512, 160, 512, 224, a, d); line(528, 160, 528, 224, d, b); line(512, 160, 528, 160, d); line(528, 224, 512, 224, d);
  for (const [x, y, X, Y] of [[528, -200, 1100, -200], [1100, -200, 1100, 500], [1100, 500, 860, 500], [800, 500, 528, 500], [528, 500, 528, 224], [528, 160, 528, -200]]) line(x, y, X, Y, b);
  for (const [x, y, X, Y] of [[700, 0, 900, 0], [900, 0, 900, 200], [900, 200, 700, 200], [700, 200, 700, 0]]) line(x, y, X, Y, s, b);
  line(800, 500, 860, 500, b, e); line(800, 516, 860, 516, e, c); for (const [x, y, X, Y] of [[860, 516, 1000, 516], [1000, 516, 1000, 800], [1000, 800, 600, 800], [600, 800, 600, 690], [600, 630, 600, 516], [600, 516, 800, 516]]) line(x, y, X, Y, c);
  line(600, 690, 600, 630, c, h); line(584, 690, 584, 630, h, z); line(584, 630, 584, 560, z); line(584, 560, 400, 560, z); line(400, 560, 400, 620, z); line(400, 620, 400, 680, z, null, { act: { on: 'use', exit: true } }); line(400, 680, 400, 760, z); line(400, 760, 584, 760, z, null, { seen: false }); line(584, 760, 584, 690, z);
  return { id: 'e1m1', title: 'Out of Order', music: 'm1', par: 90, sectors, lines };
}
export function fakeGame(o = {}) {
  const g = { time: 10, state: 'play', heat: 0, events: [], message: '', messageAt: 0, friends: [{ id: 7, type: 'cow', x: 300, y: 500 }], items: [], shots: [], inputs: [],
    player: { x: 300, y: 100, z: 0, angle: 0.6, clean: 100, coat: 0, ammo: { nuggets: 50, scoops: 0, logs: 0, gas: 0 }, has: [1, 2], weapon: 2, keys: { red: false, yellow: false, blue: false }, power: {}, flopped: false },
    stats: { covered: 17, friends: 21, items: 30, itemsAll: 34, secrets: 1, secretsAll: 3, time: 83, par: 90 },
    step(input) { g.time += DT; g.inputs.push(input); if (g.inputs.length > 600) g.inputs.shift(); g.player.angle += input.turn; } };
  Object.assign(g.player, o); return g;
}
/** a cast with flat painted stand-ins, so that the places for real pictures can be seen to work */
export function fakeCast() {
  const sheet = (names, w, h, paint) => { const c = document.createElement('canvas'); c.width = w * names.length; c.height = h; const g = c.getContext('2d'), frames = {}; names.forEach((n, i) => { frames[n] = { x: i * w, y: 0, w, h, ax: w / 2, ay: h }; g.save(); g.translate(i * w, 0); paint(g, n); g.restore(); }); return { img: c, frames, scale: 1 }; };
  const faces = ['ahead', 'left', 'right', 'wince', 'grin'].flatMap((l) => [0, 1, 2, 3, 4].map((m) => `face_${l}_${m}`)), body = (col, w, h) => sheet(['stand_r0'], w, h, (g) => { g.fillStyle = '#1d1226'; g.fillRect(4, 2, w - 8, h - 2); g.fillStyle = col; g.fillRect(6, 4, w - 12, h - 6); g.fillStyle = '#fff'; g.fillRect(w / 2 - 12, 14, 8, 8); g.fillRect(w / 2 + 4, 14, 8, 8); });
  const kengo = sheet([...faces, 'stand_r0'], 60, 104, (g, n) => { if (n === 'stand_r0') { g.fillStyle = '#c98244'; g.fillRect(10, 4, 40, 100); return; } g.fillStyle = '#c98244'; g.fillRect(0, 0, 26, 26); }); for (const n of faces) Object.assign(kengo.frames[n], { w: 26, h: 26 });
  return { kengo, penguin: body('#3a4a66', 60, 90), rabbit: body('#efe3dc', 46, 76) };
}
export function install(app, o = {}) {
  app.levels = LEVELS; if (o.cast) app.cast = fakeCast(); app.started = [];
  const v = document.getElementById('view'); v.width = 427; v.height = 240; const g = v.getContext('2d'); if (g) { g.fillStyle = '#9fd8e8'; g.fillRect(0, 0, 427, 110); g.fillStyle = '#d9c6a0'; g.fillRect(0, 110, 427, 130); for (let i = 0; i < 20; i++) { g.fillStyle = i & 1 ? '#f3b6c4' : '#fbe3e6'; g.fillRect(i * 22, 50, 22, 90); } }
  const begin = (level, skill) => { app.level = level; app.skill = skill; app.started.push([level, skill]); app.map = fakeMap(); app.game = fakeGame(); app.screen = 'play'; app.ui.show('play'); return Promise.resolve(app.map); };
  app.start = (l = 0, s = app.skill) => begin(l, s); app.restart = () => begin(app.level, app.skill); app.next = () => { if (app.level + 1 < app.levels.length) return begin(app.level + 1, app.skill); app.screen = 'end'; app.ui.show('end'); };
  app.to = (s) => { app.screen = s; app.ui.show(s); }; app.ui.show('title');
}
