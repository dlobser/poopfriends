// How big each tool is for a brush size 0..1, in world units. The tools and the cursor both read this,
// so the circle under the pointer is always the area that is really affected.
import { BASE_R } from '../core/consts.js';
import { MATERIALS } from '../core/catalog.js';
import { clamp, lerp, sat } from './util.js';

/** particle radius multiplier: gentle, so a big brush is mostly MORE poo and only a bit bigger poo.
 *  Below about 0.12 it drops further: that is where sand and caterpillar crumbs live. */
export function rMul(size) {
  return size < 0.12 ? lerp(0.5, 0.8, sat(size / 0.12)) : lerp(0.8, 1.8, sat((size - 0.12) / 0.88));
}
export const particleR = (mat, size) => BASE_R * MATERIALS[mat].size * rMul(size);

/** half the thickness of the Soft Serve tube */
export const tubeHalf = (size) => lerp(3, 34, Math.pow(sat(size), 1.2));
/** height of The Classic */
export const stampHeight = (size) => lerp(48, 300, Math.pow(sat(size), 1.1));

export function toolRadius(tool, size) {
  size = sat(size);
  const c = Math.pow(size, 1.35);
  switch (tool) {
    case 'spray': return lerp(6, 92, c);
    case 'tube': return tubeHalf(size);
    case 'pellets': return lerp(8, 46, c);
    case 'fling': return lerp(16, 72, c);
    case 'drip': case 'dripper': return lerp(5, 30, c);
    case 'stamp': return stampHeight(size) * 0.5;
    case 'fart': return lerp(13, 115, c);
    case 'finger': return lerp(9, 78, c);
    case 'fan': return lerp(34, 170, c);
    case 'plunger': return lerp(36, 190, c);
    case 'hose': return lerp(12, 84, c);
    case 'dryer': return lerp(26, 150, c);
    case 'zap': return lerp(18, 110, c);
    case 'wipe': return lerp(14, 130, c);
    case 'poke': return 62;
    case 'eyes': return lerp(10, 60, c);
    case 'stink': return lerp(20, 80, c);
    case 'well': return lerp(18, 64, c);
    default: return 30;
  }
}

export const clampR = (r) => clamp(r, 1.2, 17);
