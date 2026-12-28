// Poo Wars: a new landscape for every seed. The same seed and place always give the same map.
import { THEME_IDS, FOOD_IDS } from '../core/catalog.js';
import { Builder } from './build.js';
import { check } from './check.js';

export function rng(seed) {
  let s = (Math.imul((seed | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ 0x5bd1e995) >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const NAMES = { valley: 'The Long Drop', mountain: 'Mount Number Two', twins: 'Cheeky Hills', steps: 'Splash Terrace', canyon: 'Bog Canyon', island: 'Floating Log' };
export const LAND_NAMES = NAMES;
export const SHAPES_OF_LAND = Object.keys(NAMES);

export function warsMap(seed = 1, theme) {
  // a map that does not pass the checks is thrown away and the next one tried: still the same for the same seed
  let L;
  for (let k = 0; k < 40; k++) { L = make(seed, k, theme); if (!L.bad.length) break; }
  delete L.bad;
  return L;
}

function make(seed, attempt, theme) {
  const R = rng(seed * 101 + attempt * 7919), rand = (a, b) => a + (b - a) * R(), pick = (l) => l[Math.floor(R() * l.length)];
  const place = THEME_IDS.includes(theme) ? theme : pick(THEME_IDS), kind = pick(SHAPES_OF_LAND);
  const apart = Math.round(rand(1800, 2600) / 10) * 10, edge = 400, W = apart + edge * 2, H = 1700, mid = W / 2;
  const base = 1240, tilt = rand(-70, 70);
  const waves = [0, 1, 2].map((i) => [rand(14, 34) / (i + 1), rand(0.0022, 0.0042) * (i + 1), rand(0, 6.28)]);
  const bump = (x, at, w) => { const u = Math.abs(x - at) / w; return u >= 1 ? 0 : 0.5 + 0.5 * Math.cos(u * Math.PI); };
  const size = rand(0.75, 1), side = pick([-1, 1]);
  const land = (x) => {
    let y = base + tilt * (x - mid) / mid;
    for (const [a, f, p] of waves) y += a * Math.sin(x * f + p);
    if (kind === 'valley') y += 230 * size * bump(x, mid, apart * 0.42);
    if (kind === 'mountain') y -= 520 * size * bump(x, mid + side * 90, apart * 0.34);
    if (kind === 'twins') y -= 340 * size * (bump(x, mid - apart * 0.2, apart * 0.17) + bump(x, mid + apart * 0.2, apart * 0.17));
    if (kind === 'steps') y -= side * 150 * size * Math.tanh((x - mid) / 160);
    if (kind === 'canyon') y += 330 * size * bump(x, mid, apart * 0.2) - 90 * bump(x, mid, apart * 0.4);
    if (kind === 'island') y += 180 * size * bump(x, mid, apart * 0.35);
    return y;
  };
  // level places: the two spawns, and flats for whatever stands on the land
  const x0 = edge, x1 = W - edge, flats = [[x0, 150], [x1, 150]];
  const spots = [0.2, 0.34, 0.5, 0.66, 0.8].map((u) => x0 + apart * u + rand(-30, 30));
  spots.forEach((x) => flats.push([x, 100]));
  const top = (x) => {
    let y = land(x);
    for (const [fx, fw] of flats) { const d = Math.abs(x - fx), k = d <= fw ? 1 : d >= fw + 70 ? 0 : 0.5 + 0.5 * Math.cos((d - fw) / 70 * Math.PI); y += (land(fx) - y) * k; }
    return Math.min(H - 170, Math.max(420, y));
  };
  const ground = [];
  for (let x = 0; x <= W; x += 20) ground.push([x, Math.round(top(x) * 10) / 10]);
  if (ground[ground.length - 1][0] !== W) ground.push([W, ground[ground.length - 1][1]]);

  const b = new Builder({ id: `wars-${seed}`, name: NAMES[kind], theme: place, W, H, ground, hint: 'Fling it at the other one.' });
  if (kind === 'island') {
    const y = land(mid) - rand(420, 500), w = rand(200, 280);
    b.lump([mid - w, y], [mid + w, y], [mid + w * 0.8, y + 60], [mid + w * 0.3, y + 120], [mid - w * 0.4, y + 110], [mid - w * 0.85, y + 55]);
  }
  // cover near each player, the same for both so nobody starts better off
  const m = pick(['wood', 'card', 'soap', 'tile']), cover = pick(['tower', 'table', 'pyramid']);
  for (const x of [spots[0], spots[4]]) {
    if (cover === 'tower') b.tower([m, 'card'], x, undefined, 3);
    else if (cover === 'table') { const y = b.table(m, x); b.put('card', 'square', x, y); } else b.pyramid(m, x, undefined, 2);
  }
  // the middle: toilets to heal at, creatures to take experience from, floating food
  const toilet = () => pick(['toilet', 'toilet', 'potty', 'squat']);
  if (kind === 'island') { b.toilet(toilet(), mid, b.floor(mid, 120), { face: pick([-1, 1]) }); if (R() < 0.5) b.toilet('squat', spots[2]); } else {
    b.toilet(toilet(), spots[2], undefined, { face: pick([-1, 1]) });
    if (R() < 0.6) b.toilet(toilet(), spots[pick([1, 3])], undefined, { face: pick([-1, 1]) });
  }
  const used = (x) => b.L.toilets.some((t) => Math.abs(t.x - x) < 60);
  for (const i of [1, 3]) if (!used(spots[i])) { if (R() < 0.6) b.critter(pick(['duck', 'duck', 'rat', 'roach']), spots[i]); else b.tower('soap', spots[i], undefined, 2); }
  const sky = () => Math.min(land(mid), base) - rand(480, 700);
  for (const c of b.L.critters) if (c.t !== 'duck') c.x2 = c.x + 60;
  b.flyer('bat', mid - 260, Math.max(120, sky()), mid + 260);
  for (const x of [mid - rand(180, 420), mid + rand(180, 420)]) b.bubble(pick(FOOD_IDS), x, Math.max(120, sky()));
  if (R() < 0.6) b.flyer('fly', mid + rand(-120, 120), Math.max(120, sky() + 90));
  const L = b.done();
  L.sling = null;
  L.spawns = [x0, x1].map((x) => ({ x, y: b.floor(x, 60) }));
  L.bad = check(L);
  return L;
}
