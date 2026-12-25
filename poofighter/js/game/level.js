// The arena: a floor and 2 or 3 tiers of ledges, mirrored about the middle, all in reach.
import { WORLD } from '../core/catalog.js';

const THEMES = ['bathroom', 'kitchen', 'park', 'sewer'];
const CX = WORLD.w / 2;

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

export function makeLevel(seed, rng, T) {
  const L = T.level;
  const platforms = [{ x: 0, y: L.floorY, w: WORLD.w, h: WORLD.h - L.floorY, kind: 'floor', oneWay: false }];
  const tiers = rng.next() < L.threeTiers ? 3 : 2;
  let below = [[0, WORLD.w]], y = L.floorY, last = '';
  for (let t = 0; t < tiers; t++) {
    y -= rng.pick(L.spacings);
    let spans = null;
    for (let tries = 0; tries < 60 && !spans; tries++) {
      const kind = rng.pick(['one', 'two', 'two', 'walls', 'three']);
      if (kind === last || (t === 0 && kind === 'one')) continue;
      const s = tier(kind, rng);
      if (s.every(([a, b]) => below.some(([c, d]) => c - b <= L.reachGap && a - d <= L.reachGap))) { spans = s; last = kind; }
    }
    if (!spans) { spans = below.length === 1 ? [[CX - 380, CX - 120], [CX + 120, CX + 380]] : [[CX - 240, CX + 240]]; last = ''; }
    for (const [a, b] of spans) platforms.push({ x: a, y, w: b - a, h: L.ledgeH, kind: 'ledge', oneWay: true });
    below = spans;
  }
  return {
    seed, theme: rng.pick(THEMES), platforms,
    spawns: [{ x: L.spawnX, y: L.floorY }, { x: WORLD.w - L.spawnX, y: L.floorY }],
  };
}
