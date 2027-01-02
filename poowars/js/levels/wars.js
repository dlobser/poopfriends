// Stall Wars: a new landscape for every seed. The same seed and shape always give the same map.
// (The generator, build.js and check.js began in angrypoop/js/levels; the shapes and the stalls are this game's.)
import { THEME_IDS, SHARED_THEMES, FOOD_IDS, LANDS, LAND_IDS } from '../core/catalog.js';
import { Builder } from './build.js';
import { PLACES } from './places.js';
import { check } from './check.js';

const H = 1700, EDGE = 480, FEET = 62;           // FEET: he stands that far behind his sling (world.js STAND.x)
const RIVER = 1590;

export function rng(seed) {
  let s = (Math.imul((seed | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ 0x5bd1e995) >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** land: one of LAND_IDS, or nothing: the seed picks. A map that does not pass the checks is thrown away and the next one tried: still the same for the same seed. */
export function warsMap(seed = 1, land, theme) {
  let L; for (let k = 0; k < 40; k++) { L = make(seed, k, land, theme); if (!L.bad.length) break; }
  if (L.bad.length) console.warn('no clean map', seed, L.land, L.bad); delete L.bad; return L;
}

/** A stall round somebody whose sling is at x: two walls of two panels, a roof, two boxes on it, a toilet. i: whose. */
function stall(b, i, x, y) {
  const f = i ? -1 : 1, me = x - f * FEET, B = b.L.blocks, n0 = B.length, tops = [];
  const wall = (at) => { let t = y; for (let k = 0; k < 2; k++) { t = b.put('door', 'panel', me + f * at, t, { up: true }); B[B.length - 1].on = k ? [B.length - 2] : null; } tops.push(B.length - 1); return t; };
  wall(-206); const top = b.put('door', 'beam', me + f * -40, wall(126)); B[B.length - 1].on = tops; for (let k = n0; k < B.length; k++) B[k].nail = true;
  b.put('card', 'square', me + f * -120, top); b.put('card', 'square', me + f * -60, top); for (let k = n0; k < B.length; k++) B[k].stall = i;
  const t = b.toilet('toilet', me - f * 92, y, { face: f }); b.L.toilets[t].stall = i;
}

function make(seed, attempt, wish, theme) {
  const R = rng(seed * 101 + attempt * 7919), rand = (a, b) => a + (b - a) * R(), pick = (l) => l[Math.floor(R() * l.length)];
  const some = pick(LAND_IDS), kind = LANDS[wish] ? wish : some, home = pick(kind === 'islands' ? ['sewer', 'sewer', 'garden'] : SHARED_THEMES), place = THEME_IDS.includes(theme) ? theme : LANDS[kind].theme || home, own = PLACES[kind];
  const apart = Math.round(rand(...(own ? own.far : [1700, kind === 'towers' || kind === 'islands' ? 1950 : 2150])) / 10) * 10, W = apart + EDGE * 2, mid = W / 2, x0 = EDGE, x1 = W - EDGE;
  const base = own ? own.base : { cliffs: 1060, towers: 1000, islands: 1330, valley: 1190 }[kind] || 1290, tilt = kind === 'islands' || kind === 'tunnel' ? 0 : own ? rand(-own.tilt, own.tilt) : rand(-60, 60), size = rand(0.75, 1), side = pick([-1, 1]);
  const waves = [0, 1, 2].map((i) => [rand(8, 24) / (i + 1), rand(0.0022, 0.0042) * (i + 1), rand(0, 6.28)]);
  const bump = (x, at, w) => { const u = Math.abs(x - at) / w; return u >= 1 ? 0 : 0.5 + 0.5 * Math.cos(u * Math.PI); };
  /** 1 inside [a, b], 0 outside, over s units */
  const step = (u) => { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); }, box = (x, a, b, s) => step((x - a) / s + 1) * step((b - x) / s + 1);
  const rough = (x) => { let y = 0; for (const [a, f, p] of waves) y += a * Math.sin(x * f + p); return y; };
  // the level place a stall stands on, from the wall behind to a little in front
  const yard = [[x0 - 370, x0 + 130], [x1 - 130, x1 + 370]], isle = [0.36, 0.5, 0.64].map((u, i) => [x0 + apart * u + rand(-15, 15), rand(80, 105), i === 1 ? rand(1180, 1330) : rand(1340, 1450)]), post = rand(1180, 1330);
  const q = own && { mid, apart, x0, x1, W, H, R, rand, pick, size, bump, box, at: (u) => x0 + apart * u, top: (x) => land(x) }; if (own && own.stones) q.stone = own.stones(q);
  const land = (x) => {
    let y = base + tilt * (x - mid) / mid + rough(x) * (own ? own.rough : 1); if (own) return own.land(x, y, q);
    if (kind === 'valley') y += 300 * size * bump(x, mid, apart * 0.42);
    if (kind === 'hill') y -= 620 * size * bump(x, mid + side * 60, apart * 0.36);
    if (kind === 'cheeks') y -= 430 * size * Math.max(bump(x, mid - apart * 0.155, apart * 0.17), bump(x, mid + apart * 0.155, apart * 0.17)) ** 0.62;
    if (kind === 'cliffs') y += (H - 170 - y) * box(x, mid - apart * 0.24, mid + apart * 0.24, 110);
    if (kind === 'tunnel') y -= mound * bump(x, mid, apart * 0.4) ** 0.6;
    if (kind === 'towers') { const low = H - 190 + rough(x) * 0.8, up = Math.max(box(x, yard[0][0] - 10, yard[0][1] + 30, 70), box(x, yard[1][0] - 30, yard[1][1] + 10, 70)); y = low + (y - low) * up; y = Math.min(y, low + (post - low) * box(x, mid - 100, mid + 100, 80)); }
    if (kind === 'islands') { const deep = H + 120; let up = Math.max(box(x, -200, yard[0][1] + 20, 90), box(x, yard[1][0] - 20, W + 200, 90)); let t = deep + (y - deep) * up; for (const [ix, iw, iy] of isle) t = Math.min(t, deep + (iy - deep) * box(x, ix - iw, ix + iw, 70)); y = t; }
    return y;
  };
  const mound = rand(560, 680);
  const spots = kind === 'islands' ? isle.map((i) => i[0]) : (kind === 'cliffs' ? [0.34, 0.5, 0.66] : kind === 'towers' ? [0.32, 0.5, 0.68] : [0.33, 0.5, 0.67]).map((u) => x0 + apart * u + (kind === 'towers' && u === 0.5 ? 0 : rand(-20, 20)));
  const flats = [...yard.map(([a, b]) => [a, b, land((a + b) / 2)]), ...own ? own.flats(q).map(([a, b, y]) => [a, b, y ?? land((a + b) / 2)]) : spots.map((x) => [x - 85, x + 85, land(x)])];
  const top = (x) => {
    let y = land(x); for (const [a, b, h] of flats) { const d = x < a ? a - x : x > b ? x - b : 0; if (d < 60) y += (h - y) * (0.5 + 0.5 * Math.cos(d / 60 * Math.PI)); }
    return Math.min(kind === 'islands' ? H + 60 : H - ((own && own.low) || 150), Math.max(420, y));
  };
  const ground = []; for (let x = 0; x <= W; x += 20) ground.push([x, Math.round(top(x) * 10) / 10]); if (ground[ground.length - 1][0] !== W) ground.push([W, ground[ground.length - 1][1]]);

  const b = new Builder({ id: `wars-${seed}`, land: kind, name: LANDS[kind].name, theme: place, W, H, ground });
  if (kind === 'islands') b.L.river = RIVER; if (own && own.river) b.L.river = own.river; if (own && own.early) own.early(b, q);
  let pipe = 0;                                     // the floor of the tunnel, level right through
  if (kind === 'tunnel') {
    pipe = Math.round((flats[0][2] + flats[1][2]) / 2); const n = 22, w = apart * 0.42, up = (x) => pipe - 290 - 60 * bump(x, mid, w), P = [[mid - w, pipe]];
    for (let k = 0; k <= n; k++) { const x = mid - w + 2 * w * k / n; P.push([x, up(x)]); } P.push([mid + w, pipe]); b.hole(...P);
  }
  for (const [i, x] of [[0, x0], [1, x1]]) stall(b, i, x, b.floor(x + (i ? 102 : -102), 330));

  if (own) {
    own.build(b, q); const up = () => Math.max(90, Math.min(land(mid), base) - rand(...own.sky));
    if (R() < 0.5) b.flyer('bat', mid - 260, up(), mid + 260); for (const s of [-1, 1]) b.bubble(pick(FOOD_IDS), mid + s * rand(180, 420), up());
    return finish(b);
  }
  // between them: a toilet to be healed at, creatures and bubbles with a snack in them, a few loose things to blow up
  const bowl = pick(['toilet', 'potty', 'squat']), under = (x) => (kind === 'tunnel' ? b.floor(x, 100, pipe - 150) : undefined), face = pick([-1, 1]);
  b.toilet(kind === 'towers' || kind === 'islands' ? 'potty' : bowl, spots[1], kind === 'tunnel' ? b.floor(spots[1], 100) : undefined, { face });
  if (kind === 'tunnel' && R() < 0.7) b.critter(pick(['duck', 'rat']), spots[1] + rand(-40, 40), under(spots[1]));
  const m = pick(['wood', 'card', 'soap', 'tile']), what = pick(['tower', 'pyramid', 'table']);
  for (const x of [spots[0], spots[2]]) {
    if (kind === 'tunnel') { b.critter('duck', x); continue; }
    if (kind === 'islands') { if (R() < 0.6) b.critter('duck', x); else b.tower(m, x, undefined, 2); continue; }
    if (what === 'tower') b.tower([m, 'card'], x, undefined, 3); else if (what === 'table') { const y = b.table(m, x); b.put('card', 'square', x, y); } else b.pyramid(m, x, undefined, 2);
  }
  if (kind !== 'tunnel' && kind !== 'islands' && kind !== 'towers' && R() < 0.6) b.critter(pick(['roach', 'rat', 'duck']), spots[1] + side * 150);
  const sky = () => Math.max(120, Math.min(land(mid), base) - rand(430, 640));
  for (const c of b.L.critters) if (c.t !== 'duck') c.x2 = c.x + 60;
  if (R() < 0.7) b.flyer('bat', mid - 260, sky(), mid + 260);
  for (const x of [mid - rand(180, 420), mid + rand(180, 420)]) b.bubble(pick(FOOD_IDS), x, sky());
  if (R() < 0.5) b.flyer('fly', mid + rand(-120, 120), sky() + 90);
  return finish(b);
  function finish(b) { const L = b.done(); L.sling = null; L.spawns = [x0, x1].map((x) => ({ x, y: b.floor(x, 60) })); L.bad = check(L); return L; }
}
