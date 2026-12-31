// The stage: turns the game (js/game) into what the renderer draws. CONTRACT.md section 4. Pure: no DOM.
//   friends.js  you and the lost ones    animals.js  the beasts    things.js  ground, exits, props, crops, zones, shots, drops
//   camera.js   layout.js (for the UI)   parts.js    the pools and springs, from Skid Marks
// Layers: 0 flat on the ground, 1 what stands (sorted by y), 2 what flies, 3 over everything.
import { VIEW, AREAS, FIRST } from '../core/catalog.js';
import { Fx, Layer, Stand, clamp, num, DROP, PUFF, SPLAT } from './parts.js';
import { Camera } from './camera.js';
import { You, Friends } from './friends.js';
import { Animals } from './animals.js';
import { Things } from './things.js';
import { Layout } from './layout.js';

const ARRIVED = 1.2, MOST = 4000;      // seconds `scene` says 'area'; the most stamps kept if nobody paints them

/** An exit, with the way out of it (ox, oy) and where its arrow lies (ax, ay): just inside. One that is not at an edge is a door: up. */
function wayOut(e, A) {
  const x = e.x + e.w / 2, y = e.y + e.h / 2, ox = e.x <= 0 ? -1 : e.x + e.w >= A.w ? 1 : 0, oy = ox ? 0 : e.y + e.h >= A.h ? 1 : -1; return { name: e.name || (AREAS[e.to] || {}).name || '', ox, oy, ax: x - ox * (e.w / 2 + 36), ay: y - oy * (e.h / 2 + 36) };
}

export function createStage({ game, point = null } = {}) {
  if (!game || !game.player) game = Object.assign(Object.create(game || null), { player: {} });
  const events = [], items = [], paint = { stamps: [], stampN: 0, reset: true };
  const C = {
    game, point, fx: new Fx(77), flat: new Layer(0), stand: new Stand(), air: new Layer(2), top: new Layer(3), figures: [], exits: [], arena: { w: 2400, h: 1500 }, time: 0, areaT: 0, frame: 0, fresh: true,
    emit(type, x, y) { events.push({ type, x, y }); },
    see(x, y, m) { const v = C.camera.view; return x > v.x0 - m && x < v.x1 + m && y > v.y0 - m && y < v.y1 + m; },
    /** does something this big, standing here, stand in front of you? Then it goes half see-through */
    hides(x, foot, w, h) { const d = foot - C.you.y; return d > 0 && d < h - 24 && Math.abs(x - C.you.x) < w * 0.5 + 10; },
    toSheet: (x, y) => { const c = C.camera.cam; return [(x - c.x) * c.zoom + VIEW.w / 2, (y - c.y) * c.zoom + VIEW.h / 2]; },
    /** round somebody in the water */
    ripples(x, y, r) { for (let i = 0; i < 2; i++) { const u = (C.time * 0.7 + i / 2) % 1; C.flat.add('ring', x, y, r / 100 * (0.7 + 0.6 * u), 0, 0.7 * (1 - u)).ky = 0.45; } },
  };
  const camera = C.camera = new Camera(C), you = C.you = new You(C), friends = new Friends(C), animals = new Animals(C), things = new Things(C), layout = new Layout(C); C.figures.push(you.fig);
  let area = null;

  function arrive() {
    area = game.area; C.fresh = true; C.areaT = 0; C.fx.partN = 0; friends.clear(); things.clear(); camera.fresh = true; camera.trauma = 0; paint.reset = true; paint.stampN = 0;
    const A = AREAS[area] || AREAS[FIRST]; C.arena = S.arena = game.arena || { w: A.w, h: A.h }; S.room = area || FIRST; C.exits = (game.exits || A.exits).map((e) => wayOut(e, C.arena));
  }
  function hear(e, color) {
    const x = num(e.x), y = num(e.y), fx = C.fx;
    switch (e.type) {
      case 'fire': you.fire(); break;
      case 'splat': if (C.see(x, y, 80)) { const o = { tint: color, g: 700, floor: y + 14 }; fx.burst(PUFF, x, y - 6, 3, 70, 0.35, 0.4, 0.9, 0, { drag: 2, al: 0.4 }); fx.burst(DROP, x, y - 8, num(e.r) > 40 ? 6 : 2, 150, 0.4, 0.8, 0.4, 140, o); if (num(e.r) > 40) fx.burst(SPLAT, x, y - 8, 3, 140, 0.35, 0.2, 0.3, 120, o); } break;
      case 'plunk': things.ring(x, y, 80, 0.6); fx.burst(DROP, x, y - 4, 5, 90, 0.45, 0.7, 0.4, 170, { tint: 0xbfe3ea, g: 700, floor: y + 8 }); break;
      case 'gas': fx.burst(PUFF, x, y - 20, 8, 170, 0.8, 0.5, 1.5, 20, { drag: 2, al: 0.6, tint: color }); break;
      case 'smash': camera.jolt(0.6); fx.burst(PUFF, x, y - 30, 14, 230, 0.8, 0.7, 1.7, 50, { drag: 2, al: 0.8, tint: 0xcdbba6 }); fx.burst(SPLAT, x, y - 30, 12, 330, 0.8, 0.4, 0.3, 260, { tint: e.thing === 'logs' ? 0x96643f : 0xa89896, g: 900, floor: y + 30 }); break;
      case 'heal': fx.burst(['heart'], x || you.x, (y || you.y) - 60, 3, 70, 0.9, 0.4, 0.3, 50, { g: -50, drag: 1.5, still: true, layer: 3 }); break;
      case 'travel': you.puff(12); break;
      case 'liftoff': camera.jolt(0.8); break;
      case 'pit': camera.jolt(0.7); fx.burst(PUFF, x, y - 10, 8, 130, 0.6, 0.5, 1.1, 20, { drag: 2, al: 0.7, tint: 0xb8b4c4 }); break;
      case 'fuel': fx.burst(PUFF, x - 150, y - 110, 6, 90, 0.7, 0.5, 1.1, 30, { drag: 2, al: 0.7, tint: 0x8ea63c }); break;
      case 'light': fx.burst(['star'], x, y - 16, 6, 150, 0.6, 0.4, 0.2, 60, { drag: 2, tint: 0xd8ffa0, still: true }); break;
      case 'fling': camera.jolt(0.5); you.puff(10); break;
      case 'brew': fx.burst(['star'], x, y - 100, 5, 100, 0.8, 0.45, 0.25, 70, { drag: 1.5, still: true, layer: 3 }); break;
      case 'land': you.give.kick(-5); break;
      case 'wear': case 'strip': you.puff(); break;
      case 'eat': you.eatT = 0; break;
      case 'friend': you.cheerT = 0; fx.burst(['heart'], x || you.x, (y || you.y) - 60, 8, 130, 1.1, 0.5, 0.35, 60, { g: -50, drag: 1.5, still: true, layer: 3 }); break;
    }
  }

  const S = {
    game, cam: camera.cam, arena: C.arena, room: game.area, items, itemN: 0, figures: C.figures, fx: { parts: C.fx.parts, partN: 0, bands: [], texts: [] }, paint, shake: camera.shake, state: { busy: false, scene: 'area' }, layout: layout.layout, events,
    toSheet: C.toSheet, toFloor: (sx, sy) => { const c = camera.cam; return [(sx - VIEW.w / 2) / c.zoom + c.x, (sy - VIEW.h / 2) / c.zoom + c.y]; },
    step(dt) { events.length = 0; tick(clamp(num(dt), 0, 0.1)); },
    resize() { camera.fresh = true; events.length = 0; tick(0); },
    setInset(i) { for (const k in camera.inset) camera.inset[k] = Math.max(0, num(i && i[k])); if (C.areaT < 0.5) camera.fresh = true; },
  };

  function tick(dt) {
    C.time += dt; C.frame++; C.areaT += dt; C.flat.n = C.air.n = C.top.n = 0; if (game.area !== area || C.frame === 1) arrive(); else C.fresh = false;
    const M = game.mess, N = M && M.stamps && dt > 0 && !C.fresh ? Math.min(num(M.stampN), M.stamps.length) : 0;      // (what fell in the step that changed the area belongs to the last one)
    for (let i = 0; i < N && paint.stampN < MOST; i++) paint.stamps[paint.stampN] = Object.assign(paint.stamps[paint.stampN++] || {}, M.stamps[i]);
    if (dt > 0) for (const e of game.events || []) if (e) hear(e, N ? num(M.stamps[N - 1].color) : 0x683e22);
    things.ground(); things.zones(dt); things.exits(); you.step(dt); camera.step(dt); friends.step(dt); things.stand(dt); animals.step(dt); things.loot(dt); things.shots(); C.fx.step(dt); layout.step();
    const out = num(game.player.out) > 0; S.state.scene = out ? 'out' : C.areaT < ARRIVED ? 'area' : 'play'; S.state.busy = out;
    C.stand.sort(); let k = 0; for (const L of [C.flat, C.stand, C.air, C.top]) for (let i = 0; i < L.n; i++) if (L.l[i].on) items[k++] = L.l[i]; S.itemN = k; S.fx.partN = C.fx.partN;
  }
  tick(0); return S;
}
