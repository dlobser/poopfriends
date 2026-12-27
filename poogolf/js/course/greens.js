// Where the cup is: each entry is one idea for the last stretch of a hole. Same C as in routes.js. run: how much ground lies behind the cup.
// A sunk cup has its rim level with the ground, so a poo may roll in; a standing one has to be dropped into.
import { TOILETS } from '../core/catalog.js';
const mix = (a, b, d) => a + (b - a) * d;
const SINK = { squat: 44, potty: 90, toilet: 117, throne: 93 };      // from the rim to the bottom

/** Which toilet: the wide ones first. */
export function cupType(C, from = ['squat', 'toilet', 'potty', 'throne']) {
  const d = C.d, W = { squat: Math.max(0.25, 1.7 - 2.6 * d), toilet: 1.4, potty: C.n < 7 ? 0 : 0.3 + d, throne: C.n < 14 ? 0 : 0.35 * d };
  return C.weigh(from.map((t) => [t, W[t]]));
}
const face = (C) => (C.chance(0.12 + C.d * 0.16) ? 1 : -1);          // -1: the tank stands behind, and stops what flies too far
// tail: the ground falls away behind a tank. A big poo lying right against porcelain cannot be got over it, so nothing should come to rest there.
function sunk(C, t = cupType(C), tail = true) {
  const tank = t === 'toilet' || t === 'throne', f = tank ? -1 : 1;
  const L = C.land; L.need(110); const r = L.recess(TOILETS[t].w, SINK[t]);
  C.cupX = r.x; C.later((b) => { b.L.cup = b.toilet(t, r.x, C.y(r.base), { face: f }); });
  if (tank && tail) { L.flat(12, false); L.slope(140, 48); }
  return r;
}
function standing(C, x, y, t = cupType(C, ['toilet', 'toilet', 'potty', 'throne', 'squat']), f = face(C)) {
  C.cupX = x; C.later((b) => { b.L.cup = b.toilet(t, x, typeof y === 'function' ? y(b) : C.y(y), { face: f }); });
}

/** A standing cup on a little mound: what misses rolls off to where there is room to swing again. */
function mound(C, t = cupType(C, ['toilet', 'toilet', 'potty', 'throne', 'squat']), f) {
  const L = C.land, h = 46, w = TOILETS[t].w / 2 + 6; L.need(200 + h); L.slope(150, -h); L.flat(w, false); standing(C, L.x, L.y, t, f); L.flat(w, false); L.slope(150, h);
}

export const GREENS = {
  flush: { from: 1, w: (d) => 1.1 - d * 0.7, easy: true, nouns: ['Flush', 'Drain', 'Pan'], hints: ['The rim is level with the ground. Rolling in counts.'],
    build(C) { C.land.open(C.rand(310, 420)); sunk(C); C.land.flat(200); } },

  bowl: { from: 2, w: (d) => 1 - d * 0.4, easy: true, nouns: ['Basin', 'Bowl', 'Plughole'], hints: ['Everything rolls down to it. Like life.', 'Get it into the basin and the basin does the rest.'],
    build(C) { const h = C.rand(90, 150); C.land.slope(mix(330, 230, C.d), h); C.land.flat(30, false); sunk(C, C.n >= 7 && C.chance(0.35) ? 'potty' : 'squat'); C.land.flat(30, false); C.land.slope(mix(330, 230, C.d), -h); C.land.flat(120); } },

  stand: { from: 4, w: () => 0.9, easy: true, nouns: ['Loo', 'Throne Room', 'Convenience'], hints: ['Drop it in from above. Toilets have no side door.'],
    build(C) { const L = C.land; L.need(260); L.open(C.rand(320, 420)); L.flat(40, false); mound(C); L.flat(220); } },

  pit: { from: 8, w: () => 0.8, nouns: ['Pit', 'Long Drop', 'Well', 'Sump'], hints: ['Down the hole, then into the hole.'],
    build(C) { const L = C.land, h = mix(170, 420, C.d) * C.rand(0.9, 1.1); L.open(300); L.ramp(h * 0.75, h); L.flat(mix(180, 150, C.d), false); const x0 = L.x; if (C.chance(0.5)) sunk(C); else mound(C); L.flat(mix(180, 150, C.d), false); L.ramp(h * 0.75, -h); L.flat(180); C.pitX = x0; } },

  mesa: { from: 7, w: () => 1, nouns: ['Plinth', 'Pedestal', 'High Table', 'Plateau'], hints: ['Land soft. It is a small table.'],
    build(C) { const L = C.land, h = mix(150, 460, C.d) * C.rand(0.85, 1.1), s = mix(200, 110, C.d); L.open(320); L.cliff(-h); L.flat(s, false); if (C.chance(0.6)) sunk(C); else mound(C); L.flat(s, false); L.cliff(h); L.flat(240); } },

  volcano: { from: 12, w: (d) => 0.4 + d * 0.5, nouns: ['Volcano', 'Pimple', 'Boil'], hints: ['Miss the top and it rolls all the way down.'],
    build(C) { const L = C.land, h = mix(160, 320, C.d), w = mix(420, 380, C.d); L.flat(80); L.slope(w, -h); L.flat(70, false); sunk(C, C.pick(['toilet', 'squat', 'potty']), false); L.flat(70, false); L.slope(w, h); L.flat(120); } },

  shelf: { from: 6, w: () => 0.75, nouns: ['Shelf', 'Mezzanine', 'Top Bunk'], hints: ['It is on the shelf. Of course it is on the shelf.'],
    build(C) { const L = C.land, h = mix(170, 330, C.d) * C.rand(0.85, 1.1), w = C.chance(1.2 - C.d) ? 480 : 320; L.need(h + 220); L.flat(420); const x = L.x, y = L.y; C.later((b) => b.shelf(x, C.y(y) - h, w)); standing(C, x + w / 2 - 92, () => C.y(y) - h, undefined, -1); L.flat(440); } },

  stack: { from: 9, w: () => 0.6, nouns: ['High Horse', 'Ivory Tower', 'Podium'], hints: ['Someone put it on crates. Someone is not your friend.'],
    build(C) { const L = C.land, k = C.int(1, C.d > 0.5 ? 3 : 2), wide = C.chance(0.75 - C.d * 0.3), t = cupType(C, wide ? ['squat', 'toilet', 'potty'] : ['toilet', 'potty', 'throne']); L.need(k * 120 + 220); L.flat(380); const x = L.x, y = L.y;
      C.later((b) => { if (wide) { b.crate(x - 60.5, C.y(y), k); b.crate(x + 60.5, C.y(y), k); } else b.crate(x, C.y(y), k); b.heap(x, wide ? 239 : 118, 80, C.y(y)); }); standing(C, wide && t !== 'squat' ? x + 28 : x, () => C.y(y) - k * 120, t, -1); L.flat(400); } },

  island: { from: 8, w: (d) => 0.6 + d * 0.6, nouns: ['Desert Island', 'Bath Toy', 'Moat', 'Castaway'], hints: ['Water in front, water behind. No pressure.'],
    build(C) { const L = C.land, s = mix(190, 95, C.d); L.flat(100); L.pond(mix(320, 620, C.d), 140); L.flat(s, false); sunk(C); L.flat(s, false); L.pond(mix(240, 380, C.d), 130); L.flat(240); } },

  brink: { from: 5, w: () => 0.8, nouns: ['Brink', 'Splashback', 'Edge'], hints: ['Water right behind it. Do not get greedy.'],
    build(C) { const L = C.land; L.open(340); if (C.chance(0.7)) sunk(C); else mound(C); L.flat(mix(130, 70, C.d), false); L.pond(C.rand(280, 420), 130); L.flat(240); } },

  backboard: { from: 4, w: (d) => 0.9 - d * 0.3, easy: true, nouns: ['Backboard', 'Dead End', 'Splat Wall'], hints: ['There is a wall behind it. Walls are friends.'],
    build(C) { const L = C.land; L.open(360); if (C.chance(0.65)) {
        const t = cupType(C); sunk(C, t, false);
        if (t === 'toilet' || t === 'throne') { L.to(L.x + 4, L.y - 78); L.to(L.x + 130, L.y - 110); } else L.flat(mix(70, 30, C.d), false);      // no gap behind the tank for a poo to sit in
      } else { mound(C); L.flat(130, false); } L.cliff(-C.rand(260, 420)); L.flat(300); } },

  urinal: { from: 11, w: (d) => 0.3 + d * 0.4, nouns: ['Gents', 'Urinal', 'Wall Hanging'], hints: ['It hangs on the wall. Drop it in from the front.'],
    build(C) { const L = C.land, k = C.int(2, 3), h = C.rand(110, k * 120 - 110); L.need(k * 120 + 60); L.flat(420); const x = L.x, y = L.y; C.cupX = x; C.later((b) => { b.crate(x + 115.5, C.y(y), k); if (h > 190) b.heap(x + 115.5, 118, 80, C.y(y)); b.L.cup = b.urinal(x, C.y(y) - h, -1); }); L.flat(480); } },

  portaloo: { from: 10, w: (d) => 0.5 + d * 0.5, nouns: ['Portaloo', 'Phone Box', 'Festival'], hints: ['No roof on it. In from the top, like the rain.'],
    build(C) { const L = C.land; if (C.chance(0.5)) { L.need(330); L.flat(380); mound(C, 'portaloo', 1); L.flat(280); } else { const sink = C.rand(120, 230), w = 170; L.need(320 - sink); L.flat(300); const r = L.recess(w, sink); C.cupX = r.x; C.later((b) => { b.L.cup = b.toilet('portaloo', r.x, C.y(r.base), { face: 1 }); }); L.flat(300); } } },

  covered: { from: 12, w: (d) => 0.5 + d * 0.5, nouns: ['Bus Shelter', 'Lid', 'Cubicle', 'Bunker'], hints: ['There is a roof on it. Low and rolling, please.'],
    build(C) { const L = C.land, gap = mix(260, 210, C.d); L.need(gap + 60); L.flat(420); const y = L.y, r = sunk(C, C.pick(['toilet', 'squat', 'toilet'])); C.later((b) => { b.shelf(r.x + 10, C.y(y) - gap, C.d > 0.6 ? 480 : 320); }); L.flat(300); } },

  behind: { from: 9, w: () => 0.8, nouns: ['Modesty Screen', 'Partition', 'Stall'], hints: ['Over the wall and straight down.'],
    build(C) { const L = C.land, h = mix(200, 380, C.d) * C.rand(0.9, 1.1), gap = mix(300, 250, C.d); L.need(h + 40); L.flat(300); const x = L.x, y = L.y; C.later((b) => { b.wall(x, C.y(y), h); b.heap(x, 28, 80, C.y(y)); }); L.flat(gap); if (C.chance(0.6)) { sunk(C); L.flat(120, false); } else { mound(C); L.flat(120, false); } if (C.chance(0.5)) { const x2 = L.x, y2 = L.y; C.later((b) => { b.wall(x2, C.y(y2), h + 60); }); } L.flat(280); } },

  guards: { from: 6, w: () => 0.9, nouns: ['Bodyguards', 'Queue', 'Checkpoint'], hints: ['Knock politely. Then knock hard.'],
    build(C) { const L = C.land, m = C.pick(['card', 'soap']), k = C.int(3, C.d > 0.4 ? 5 : 4), g = C.rand(270, 330), two = C.d > 0.25; L.need(340); L.flat(480); const y = L.y; let x; if (C.chance(0.5)) x = sunk(C).x; else { mound(C); x = C.cupX; } C.later((b) => { b.tower([m, 'card'], x - g, C.y(y), k); if (two) b.tower([m, 'soap'], x - g - 90, C.y(y), k - 1); }); L.flat(420); } },

  lift: { from: 20, w: (d) => 0.2 + d * 0.8, nouns: ['Stairlift', 'Elevator', 'Going Up'], hints: ['It goes up and down. Pick your moment.'],
    build(C) { const L = C.land, h = mix(200, 380, C.d); L.need(h + 330); L.flat(430); const x = L.x, y = L.y; C.cupX = x; C.later((b) => { const Y = C.y(y); b.L.cup = b.lift(C.pickT, x, Y - 90, x, Y - 90 - h, { face: -1 }); }); C.pickT = C.pick(['toilet', 'squat']); L.flat(430); } },

  ferry: { from: 24, w: (d) => 0.1 + d * 0.7, nouns: ['Ferry', 'Pedalo', 'Drifter'], hints: ['It drifts to and fro. So does the mind.'],
    build(C) { const L = C.land, w = mix(420, 620, C.d); L.need(330); L.flat(200); const x = L.x, y = L.y; L.pond(w + 260, 130); C.cupX = x + 130 + w / 2; C.later((b) => { const Y = C.y(y); b.L.cup = b.lift('toilet', x + 130, Y - 60, x + 130 + w, Y - 60, { face: -1 }); }); L.flat(280); } },

  swing: { from: 22, w: (d) => 0.1 + d * 0.6, nouns: ['Chandelier', 'Swinger', 'Pendulum'], hints: ['It swings. It has always swung.'],
    build(C) { const L = C.land, up = C.rand(560, 640), rope = C.rand(200, 260), t = C.pick(['toilet', 'potty']), s = C.rand(40, 110); L.need(up + 40); L.flat(420); const x = L.x, y = L.y; C.cupX = x; C.later((b) => { const Y = C.y(y); b.shelf(x, Y - up, 160); b.L.cup = b.hanging(t, x, Y - up + 30, rope, { swing: s, face: -1 }); }); L.flat(420); } },

  plumbing: { from: 10, w: () => 0.7, nouns: ['Plumbing', 'Shortcut', 'U-Bend'], hints: ['The pipe goes somewhere good. Find the front of it.'],
    build(C) { const L = C.land; L.need(560); L.flat(340); const y = L.y; let r; if (C.chance(0.5)) r = sunk(C, C.pick(['squat', 'toilet'])); else { mound(C, C.pick(['toilet', 'squat'])); r = { x: C.cupX }; } const up = C.rand(420, 500), px = C.landingX(r.x), a = -Math.PI * 0.75;
      C.later((b) => { const Y = C.y(y), x = Math.max(620, px), f = b.floor(x, 160); b.pipe(x, f - C.pipeUp, a, r.x, Y - up, Math.PI / 2); }); C.pipeUp = C.rand(150, 260); L.flat(380); } },

  rise: { from: 6, w: () => 0.9, nouns: ['Blind Spot', 'Hiding Place', 'Peekaboo'], hints: ['It is behind the hill. Honest.', 'Over the rise and stop. Stop. Stop!'],
    build(C) { const L = C.land, h = mix(170, 360, C.d) * C.rand(0.9, 1.1); L.open(300); L.slope(h * 1.5, -h); L.flat(70); L.slope(h * 1.1, h); L.flat(mix(130, 80, C.d), false); if (C.chance(0.65)) sunk(C); else { L.flat(40, false); mound(C); } L.flat(260); } },

  ledge: { from: 9, w: () => 0.8, nouns: ['Halfway Ledge', 'Window Sill', 'Soap Dish'], hints: ['Halfway down the wall. Too long and it is a long way back up.'],
    build(C) { const L = C.land, a = mix(150, 260, C.d), b = mix(200, 380, C.d); L.open(320); L.cliff(a); L.flat(mix(190, 120, C.d), false); sunk(C); L.flat(mix(110, 70, C.d), false); L.cliff(b); L.flat(360); } },

  den: { from: 11, w: (d) => 0.5 + d * 0.6, nouns: ['Den', 'Burrow', 'Broom Cupboard', 'Lair'], hints: ['It is in the cave. Low and straight, once you stand in front of it.'],
    build(C) {
      const L = C.land, h = mix(380, 520, C.d), hi = mix(270, 220, C.d), deep = mix(430, 620, C.d), t = C.pick(['squat', 'toilet']), w = TOILETS[t].w, sink = SINK[t]; L.open(420); const x0 = L.x, y = L.y;
      L.ramp(90, -h * 0.8); L.slope(140, -h * 0.2); L.flat(deep + 160); L.slope(200, h * C.rand(0.4, 0.9)); L.flat(280); const cx = x0 + deep; C.cupX = cx;
      C.later((b) => { const Y = C.y(y), e = cx + w / 2; b.hole([x0 - 70, Y - hi + 30], [x0 + deep * 0.3, Y - hi - 14], [x0 + deep * 0.6, Y - hi + 8], [e + 10, Y - hi + 4], [e + 60, Y - hi + 60], [e + 62, Y], [e + 7, Y], [e + 5, Y + sink], [e - w - 5, Y + sink], [e - w - 7, Y], [x0 - 70, Y]); b.L.cup = b.toilet(t, cx, Y + sink, { face: -1 }); });
    } },
};
