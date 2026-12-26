// The arena: a floor and 2 or 3 tiers of ledges, mirrored about the middle, all in reach.
import { WORLD } from '../core/catalog.js';

const CX = WORLD.w / 2;
const ANY = ['one', 'two', 'two', 'walls', 'three'];

/** The worlds, in the order the picker shows them. js/look/rooms.js has a set for each id.
    three: chance of a third tier (default T.level.threeTiers). kinds: what a tier is drawn from, repeats count.
    h: how thick a ledge is (default T.level.ledgeH); its top never moves. */
export const WORLDS = [
  { id: 'bathroom', name: 'Home Bathroom', line: 'Lock the door' },
  { id: 'restroom', name: 'Public Restroom', line: 'Hover, never sit', kinds: ['two', 'two', 'walls', 'three'] },
  { id: 'powder', name: 'Powder Room', line: 'The towels are for show', kinds: ['one', 'two', 'three', 'three'], h: 24 },
  { id: 'plane', name: 'Row 38', line: 'Please return to your seat', three: 0.85, kinds: ['walls', 'walls', 'three', 'two'], h: 28 },
  { id: 'festival', name: 'Festival Loos', line: 'Day three', three: 0.45, kinds: ['two', 'three', 'three', 'one'], h: 24 },
  { id: 'kitchen', name: 'Kitchen', line: 'Not in here, please' },
  { id: 'diner', name: 'All-Night Diner', line: 'Bottomless coffee', three: 0.4, kinds: ['two', 'walls', 'walls', 'one'], h: 24 },
  { id: 'pizzeria', name: 'Pizzeria', line: 'Extra toppings', kinds: ['one', 'two', 'two', 'three'], h: 28 },
  { id: 'fancy', name: 'Chez Derrière', line: 'Jacket required', three: 0.7, kinds: ['two', 'two', 'one', 'three'], h: 24 },
  { id: 'park', name: 'Park', line: 'Please scoop' },
  { id: 'sewer', name: 'Sewer', line: 'Where it all ends up' },
  { id: 'litter', name: 'Litter Tray', line: 'You are very small', three: 0.65, kinds: ['walls', 'three', 'two', 'two'], h: 26 },
];
const named = (id) => WORLDS.find((w) => w.id === id);
/** `want` if it names a world, else one at random that is not `last`. rnd() -> 0..1 */
export function pickWorld(want, last, rnd = Math.random) {
  if (named(want)) return want;
  const from = WORLDS.filter((w) => w.id !== last);
  return from[Math.min(from.length - 1, Math.floor(rnd() * from.length))].id;
}
export const worldName = (id) => (named(id) || WORLDS[0]).name;

/** One tier as [left, right] spans of the left half and the middle; the right half is the mirror. */
function tier(kind, rng) {
  const out = [];
  const pair = (inner, w) => out.push([CX - inner - w, CX - inner], [CX + inner, CX + inner + w]);
  if (kind === 'one') {
    const w = rng.range(340, 520);
    out.push([CX - w / 2, CX + w / 2]);
  } else if (kind === 'two') {
    const w = rng.range(280, 460), room = CX - 80 - w;
    pair(rng.range(80, Math.max(90, Math.min(300, room))), w);
  } else if (kind === 'walls') { // two shelves fixed to the walls, a wide hole between them
    const w = rng.range(330, 520);
    pair(CX - w, w);
  } else { // three
    const c = rng.range(220, 300), gap = rng.range(100, 170);
    const w = rng.range(230, Math.min(330, CX - c / 2 - gap - 10));
    pair(c / 2 + gap, w);
    out.push([CX - c / 2, CX + c / 2]);
  }
  return out.map(([a, b]) => [Math.round(a), Math.round(b)]);
}

/** `want`: a world's id, else a random one; `before`: the one not to repeat. */
export function makeLevel(seed, rng, T, want, before) {
  const L = T.level, theme = pickWorld(want, before, () => rng.next()), W = named(theme), kinds = W.kinds || ANY;
  const platforms = [{ x: 0, y: L.floorY, w: WORLD.w, h: WORLD.h - L.floorY, kind: 'floor', oneWay: false }];
  const tiers = rng.next() < (W.three ?? L.threeTiers) ? 3 : 2;
  let below = [[0, WORLD.w]], y = L.floorY, last = '';
  for (let t = 0; t < tiers; t++) {
    y -= rng.pick(L.spacings);
    let spans = null;
    for (let tries = 0; tries < 60 && !spans; tries++) {
      const kind = rng.pick(kinds);
      if (kind === last || (t === 0 && kind === 'one')) continue;
      const s = tier(kind, rng);
      if (s.every(([a, b]) => below.some(([c, d]) => c - b <= L.reachGap && a - d <= L.reachGap))) { spans = s; last = kind; }
    }
    if (!spans) { spans = below.length === 1 ? [[CX - 380, CX - 120], [CX + 120, CX + 380]] : [[CX - 240, CX + 240]]; last = ''; }
    for (const [a, b] of spans) platforms.push({ x: a, y, w: b - a, h: W.h || L.ledgeH, kind: 'ledge', oneWay: true });
    below = spans;
  }
  return {
    seed, theme, platforms,
    spawns: [{ x: L.spawnX, y: L.floorY }, { x: WORLD.w - L.spawnX, y: L.floorY }],
  };
}
