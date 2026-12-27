// Poo Golf: the course (CONTRACT.md section 4). hole(seed, n) is the same hole for ever; it is pure and touches nothing.
//   routes.js  ideas for the way there        greens.js  ideas for where the cup is
//   land.js    the ground, left to right      build.js   things put on it (they rest where they are put)
//   plan.js    a cheap player that proves a hole can be played and says how many strokes it takes
//   check.js   what could be wrong with a hole
import { GOLF, PHYS, CRITTERS, FOOD_IDS, placeOf } from '../core/catalog.js';
import { dice, seedOf } from './rng.js';
import { Land } from './land.js';
import { Builder } from './build.js';
import { ROUTES } from './routes.js';
import { GREENS } from './greens.js';
import { FIRST } from './words.js';
import { lineY, floorY, solid, parts, overlap, bounds } from './geom.js';
import { Table, plan } from './plan.js';
import { inspect, check } from './check.js';

export { check };
export const IDEAS = { routes: Object.keys(ROUTES), greens: Object.keys(GREENS) };
const mix = (a, b, d) => a + (b - a) * d, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** How hard hole n is meant to be, 0..1. */
export const hardness = (n) => (n < 4 ? 0 : 1 - Math.exp(-Math.pow((n - 3) / 30, 0.8)));

/* ------------------------------------------------------------------ which ideas */
const LESSONS = [
  { routes: ['drive'], green: 'flush', reach: 1150, cup: 'squat', hint: 'Drag back anywhere and let go. The poo goes in the pan.' },
  { routes: ['hills'], green: 'bowl', reach: 1350, cup: 'squat', hint: 'Not in yet? He goes where it lands. Have another.' },
  { routes: ['pond'], green: 'flush', reach: 1500, cup: 'squat', hint: 'Over the puddle, not through it.' },
];
/** What each place is made of: how much more often (or less) an idea comes there. The rest: SPARE. */
const SPARE = 0.3, TASTE = {
  garden: { drive: 1, hills: 1.8, dips: 1.4, pond: 1.2, valley: 2, slope: 1.6, runaway: 1.6, uphill: 1.6, mountain: 1.7, peaks: 2, canyon: 1, layup: 1.2, drop: 0.7, needle: 0.8, climb: 0.6, wall: 0.5,
    flush: 1.2, bowl: 1.3, stand: 1.2, volcano: 2, rise: 2.2, brink: 1.4, mesa: 0.9, island: 1, pit: 0.8, backboard: 0.6, guards: 0.6 },
  bathroom: { stairs: 2.2, terraces: 2.4, climb: 1.8, drop: 1.7, posts: 1.3, pads: 1.2, stones: 1.1, layup: 0.9, needle: 1, overhang: 0.9, boost: 1,
    shelf: 2.2, mesa: 1.7, ledge: 2.2, urinal: 2, stack: 1, backboard: 1.2, behind: 1.4, portaloo: 1.3, swing: 0.9 },
  kitchen: { wall: 2.4, crates: 2, headwind: 1.8, updraft: 1.5, spinner: 1.9, boost: 1.7, pads: 1.5, zoo: 1.4, crawl: 1.2, posts: 1, climb: 0.7, terraces: 0.7,
    stack: 2, guards: 2, lift: 1.8, swing: 1.5, covered: 1.6, plumbing: 1.5, shelf: 1.2, behind: 1.3 },
  sewer: { tunnel: 2.3, channels: 2.6, stones: 1.4, isles: 2, layup: 1.3, canyon: 1.6, crawl: 1.9, overhang: 1.5, needle: 1.7, updraft: 1, runaway: 0.8,
    den: 2.6, pit: 2.2, island: 1.8, ferry: 1.8, covered: 1.5, plumbing: 1.4, portaloo: 1, brink: 1.2, ledge: 0.8 },
};
/** Ideas that take strokes, and ideas that give them away: for the long pars. */
const SLOW = { climb: 2, terraces: 1.8, stairs: 1.5, peaks: 1.8, layup: 1.8, channels: 1.8, stones: 1.6, isles: 1.6, crawl: 1.6, mountain: 1.6, uphill: 1.4, canyon: 1.4, tunnel: 1.4, island: 1.5, stack: 1.1, shelf: 1, urinal: 1.4, swing: 1.5, ferry: 1.4, drop: 0.4, runaway: 0.4, slope: 0.4, boost: 0.5, bowl: 0.4, flush: 0.7, den: 0.7 };
const MEMORY = 9, BLOCK = 60;
/** The ideas of hole n. They depend on the ideas of the holes before it (so that nothing comes twice in a row), counted from the start of its block of sixty. */
function ideasOf(seed, n, swap, par) {
  if (n <= LESSONS.length || !par) return { ...LESSONS[Math.min(n, 3) - 1], calm: true };      // par 0: the last resort, a hole that always fits
  const from = Math.max(4, Math.floor((n - 1) / BLOCK) * BLOCK + 1), old = [];
  let P = null;
  for (let m = from; m <= n; m++) {
    const D = dice(seed, m, 71, m === n ? swap : 0), d = hardness(m), calm = m > 9 && (m + (seed & 7)) % 8 === 0, taste = TASTE[placeOf(m)];
    const w = (K, t) => Object.keys(K).filter((k) => m >= K[k].from && m <= (K[k].to || 1e9) && (!calm || K[k].easy)).map((k) => { const ago = old.lastIndexOf(t + k), a = ago < 0 ? 99 : old.length - ago; return [k, a <= 4 ? 0 : K[k].w(d) * (taste[k] || SPARE) * (m === n && par > 3 ? (SLOW[k] || 1) ** (par - 3) : 1) * (m > 9 && K[k].from > m - 6 ? 1.6 : 1) * Math.min(1, a / (MEMORY * 2))]; });
    const g = D.weigh(w(GREENS, 'g')), r = D.weigh(w(ROUTES, 'r')), routes = [r];
    const most = GOLF.W[1] - (m === n && par > 4 ? 900 : 1100), reach = m < 10 ? mix(2100, 3400, (m - 4) / 5) * (m === n ? [0, 0, 0.9, 1.15, 1.25][par] : 1) * D.rand(0.93, 1.1) : clamp((calm ? mix(2700, 3300, d) : mix(3100, 4250, d)) * (m === n ? STRETCH[par] : 1) * D.rand(0.9, 1.1), 2500, most);
    // as many ideas as there is room for
    for (let want = m < 6 ? 1 : m < 10 ? 2 : calm ? 2 : D.chance(0.25 + 0.5 * d + (m === n ? (par - 3) * 0.35 : 0)) ? 3 : 2, left = reach - 700 - ROUTES[r].len[0]; routes.length < want;) {
      const l = w(ROUTES, 'r').filter((e) => !routes.includes(e[0]) && ROUTES[e[0]].len[0] <= left && e[1] > 0); if (!l.length) break;
      const k = D.weigh(l); routes.push(k); left -= ROUTES[k].len[0] + 100;
    }
    P = { routes, green: g, reach, calm };
    old.push('g' + g, ...routes.map((k) => 'r' + k)); while (old.length > 26) old.shift();
  }
  return P;
}

/** The par hole n is laid out for: a long run of holes has all of them in it, and more of the long ones later. */
function wanted(seed, n) {
  if (n <= LESSONS.length) return 2;
  const d = hardness(n); return dice(seed, n, 17).weigh(n < 6 ? [[2, 0.5], [3, 0.5]] : n < 10 ? [[2, 0.2], [3, 0.6], [4, 0.2]] : [[2, mix(0.12, 0.1, d)], [3, mix(0.5, 0.42, d)], [4, mix(0.26, 0.33, d)], [5, mix(0.14, 0.24, d)]]);
}

/* ------------------------------------------------------------------ one try at a hole */
const STYLE = { garden: 'garden', bathroom: 'bathroom', kitchen: 'kitchen', sewer: 'sewer' };
const STRETCH = [0, 0, 0.84, 0.98, 1.15, 1.35];
function make(seed, n, attempt, par, tight = 0, tall = 1) {
  const P = ideasOf(seed, n, Math.floor(attempt / 3), par), D = dice(seed, n, 13, attempt), d = Math.max(hardness(n) * (P.calm ? 0.55 : 1), n > 9 && par === 5 ? 0.5 : 0), land = new Land(n > 3 ? STYLE[placeOf(n)] : 'plain', D.rand), later = [];
  let dy = 0; land.tall = tall;
  const C = { ...D, d, n, land, later: (f) => later.push(f), y: (rel) => rel + dy, hint: null, cupX: 0 };
  const tee = Math.round(D.rand(250, 390));
  C.landingX = (cup) => tee + (cup - tee) * D.rand(0.4, 0.62);
  if (P.cup) C.pick = ((pick) => (l) => (l.includes(P.cup) ? P.cup : pick(l)))(D.pick);
  // the left end, the tee
  const bank = D.chance(0.5);
  if (bank) { land.to(0, -150); land.pts.shift(); land.slope(150, 150); }
  land.flat(tee + D.rand(170, 240) - land.x, false); land.need(330);
  // the way
  const k = P.routes.length, room = (P.reach - (land.x - tee) - (P.cup ? 250 : 380)) - tight;
  P.routes.forEach((id, i) => {
    const r = ROUTES[id], share = room * (k === 1 ? 1 : (r.len[0] + r.len[1]) / P.routes.reduce((s, q) => s + ROUTES[q].len[0] + ROUTES[q].len[1], 0));
    const len = P.cup ? room : clamp(share * D.rand(0.92, 1.08), r.len[0], r.len[1] * 1.15);
    if (i) land.flat(D.rand(30, 90)); r.build(C, len);
  });
  // the green and what is behind it
  if (P.cup) { const w = D.weigh; C.weigh = (l) => (l.some((e) => e[0] === P.cup) ? P.cup : w(l)); }
  GREENS[P.green].build(C);
  const run = mix(460, 280, d) * D.rand(0.8, 1.3), stop = D.chance(P.calm ? 0.85 : 0.8 - d * 0.25);
  land.flat(Math.max(run, C.cupX + 340 - land.x, stop ? 0 : GOLF.W[0] - land.x));
  if (stop) { land.slope(260, -mix(190, 130, d)); land.flat(Math.max(60, GOLF.W[0] - land.x), false); }
  dy = land.settle(GOLF.H[0], GOLF.H[1]);
  // too wide or too high for the sheet: the same hole again, a little tighter
  if (land.x > GOLF.W[1]) return tight < 1500 ? make(seed, n, attempt, par, tight + (land.x - GOLF.W[1]) * 1.15 + 30, tall) : { bad: ['too wide'] };
  if (!land.fits) return tall > 0.5 ? make(seed, n, attempt, par, tight, tall * Math.min(0.93, GOLF.H[1] / land.H)) : { bad: ['too high'] };

  const word = [...FIRST.any, ...FIRST[placeOf(n)], ...FIRST[placeOf(n)], ...(P.calm ? FIRST.easy : d > 0.45 ? FIRST.hard : [])];
  const nouns = D.chance(0.5) ? GREENS[P.green].nouns : ROUTES[D.pick(P.routes)].nouns;
  const b = new Builder({ id: `hole-${seed}-${n}`, n, seed, name: `The ${D.pick(word)} ${D.pick(nouns)}`, theme: placeOf(n), W: land.x, H: land.H, par: 3, tee: { x: tee, y: 0 }, cup: 0, far: land.x - 80, ground: land.pts, ponds: land.ponds.map((p) => ({ ...p })), hint: '' });
  const L = b.L;
  for (const f of later) f(b);
  L.tee.y = floorY(L, tee);
  const hints = [ROUTES[P.routes[0]].hints, GREENS[P.green].hints];
  L.hint = P.hint || C.hint || D.pick(D.pick(hints));
  L.ideas = [...P.routes, P.green];
  garnish(C, L, b, P);
  if (P.reach && L.toilets[L.cup]) L.toilets.forEach((t, i) => { t.goal = i === L.cup; });
  return { L };
}

/** Food off the safe line, a creature or two: small things that fit where they are put or are left out. */
function garnish(C, L, b, P) {
  const { land, d, n } = C; if (n < 3) return;
  let P0 = parts(L);
  const free = (list, x, y, r, w = r) => { const q = { x, y, pts: [[x - w, y - r], [x + w, y - r], [x + w, y + r], [x - w, y + r]] }; return x > 40 && x < L.W - 40 && y > 30 && !solid(L, x, y + r - 3) && !solid(L, x, y - r) && !solid(L, x - w, y) && !solid(L, x + w, y) && !list.some((p) => overlap(q, p) > -1 && Math.abs(bounds(p)[0] - x) < 900); };
  // the kitchen: somebody never tidies up
  for (const [x0, x1] of land.spots) if (C.chance(0.4 + d * 0.4) && x1 - x0 > 200) {
    const x = Math.round(C.rand(x0 + 100, x1 - 100)), m = C.pick(d < 0.5 ? ['card', 'soap', 'wood'] : ['card', 'wood', 'glass', 'tile']), what = C.pick(['tower', 'table', 'crate', 'beans', 'heap']), y = lineY(L.ground, x);
    if (Math.abs(x - C.cupX) < 230 || x < L.tee.x + 260 || !free(P0, x, y - 100, 96, 130)) continue;
    if (what === 'tower') b.tower([m, 'card'], x, y, C.int(2, 4)); else if (what === 'table') b.put('card', 'square', x, b.table(m, x, y)); else if (what === 'crate') { b.crate(x, y, 1); b.heap(x, 118, 70, y); }
    else if (what === 'beans') { b.beans(x, y); b.tower(m, x - 60, y, 2); b.tower(m, x + 60, y, 2); } else b.pyramid([m, 'card'], x, y, 3);
    P0 = parts(L);
  }
  const cup = C.cupX, try1 = (k, f) => { for (let i = 0; i < k; i++) if (f()) { P0 = parts(L); return true; } return false; };
  const food = () => C.pick(FOOD_IDS);
  const inAir = () => try1(6, () => { const x = C.rand(700, cup + 200), top = floorY(L, x), y = top - C.rand(330, 620); if (y < 60 || Math.abs(x - cup) < 170 || !free(P0, x, y, 60)) return false; b.bubble(food(), Math.round(x), Math.round(y)); return true; });
  const behind = () => try1(1, () => { const x = 70, y = floorY(L, x) - 24; if (!free(P0, x, y, 20)) return false; b.snack(food(), x, Math.round(y)); return true; });
  const onTop = () => try1(4, () => {      // up on a crate, a shelf, a floating thing: somewhere you would not go for the cup
    const s = [...L.statics.filter((o) => o.s !== 'post' && Math.abs(o.x - cup) > 200), ...L.lumps.map((p) => ({ lump: p }))]; if (!s.length) return false;
    const o = C.pick(s), x = o.lump ? (o.lump[0][0] + o.lump[1][0]) / 2 : o.x, y = (o.lump ? o.lump[0][1] : bounds(parts({ statics: [o] })[0])[1]) - 26; if (!free(P0, x, y, 20)) return false; b.snack(food(), Math.round(x), Math.round(y)); return true;
  });
  const onFlat = () => try1(5, () => { if (!land.flats.length) return false; const f = C.pick(land.flats); if (f.x1 - f.x0 < 120) return false; const x = C.rand(f.x0 + 40, f.x1 - 40), y = lineY(L.ground, x) - 24; if (Math.abs(x - cup) < 260 || !free(P0, x, y, 21)) return false; b.snack(food(), Math.round(x), Math.round(y)); return true; });
  if (C.chance(P.calm ? 0.3 : 0.5)) C.weigh([[inAir, 3], [onTop, 3], [onFlat, 1.2], [behind, 0.8]])();
  if (C.chance(0.12 + d * 0.15)) inAir();
  if (n > 5 && C.chance(0.25 + d * 0.3)) try1(4, () => {
    const t = C.weigh([['duck', 2], ['roach', 1.4], ['rat', d > 0.2 ? 1.2 : 0], ['bat', 1], ['fly', 1], ['plane', 0.5]]), D = CRITTERS[t];
    if (D.kind === 'fly') { const x = C.rand(800, cup), y = floorY(L, x) - C.rand(260, 480), x2 = x + C.rand(180, 360); if (y < 80 || !free(P0, x, y, 50, 110) || !free(P0, x2, y, 50, 80)) return false; b.flyer(t, Math.round(x), Math.round(y), Math.round(x2), Math.round(y)); return true; }
    if (!land.flats.length) return false; const f = C.pick(land.flats), w = f.x1 - f.x0; if (w < 260) return false;
    const x = f.x0 + w * 0.5, half = t === 'duck' ? 0 : Math.min(150, w / 2 - 70), y = lineY(L.ground, x); if (Math.abs(x - cup) < 260 || Math.abs(lineY(L.ground, x - half - 40) - y) > 1 || Math.abs(lineY(L.ground, x + half + 40) - y) > 1 || !free(P0, x, y - 40, 34, half + 40)) return false;
    b.critter(t, x - half, y, { x2: x + half }); return true;
  });
}

/* ------------------------------------------------------------------ par */
// The plan's strokes against what bots with a human sort of hand need in the real world (dev/course-solve.mjs, 450 holes, 5 rounds each),
// and a little more or less where the plan is blind.
const BLIND = { swing: 0.5, crates: 0.3, stack: 0.25, stones: 0.25, island: 0.25, pads: 0.2, isles: 0.2, layup: 0.15, drop: -0.25, ledge: -0.25, mesa: -0.2, den: -0.2, backboard: -0.15, bowl: -0.15 };
/** Strokes a decent player takes on average. p: a plan of the hole. */
export function expected(L, p) {
  let s = 0.42 + 0.89 * p.strokes; for (const i of L.ideas || []) s += BLIND[i] || 0;
  return s;
}
const parOf = (L, p) => clamp(Math.round(expected(L, p)), GOLF.parMin, GOLF.parMax);
export function estimatePar(level) { return parOf(level, plan(level)); }

/* ------------------------------------------------------------------ the hole */
export const stats = { tries: 0, why: {} };       // for the tests: how often a try was thrown away, and why
export function hole(seed, n) {
  seed = seedOf(seed); n = Math.max(1, Math.floor(Number(n) || 1));
  const par = wanted(seed, n); let last = null, best = null, off = 9;
  for (let a = 0, good = 0; a < 60 && good < (par > 4 ? 9 : 5); a++) {
    stats.tries++;
    const { L, bad } = make(seed, n, a, a < 24 ? par : a < 42 ? 3 : a < 54 ? 2 : 0); let why = bad;
    if (!why) {
      why = inspect(L);
      if (!why.length) {
        last = L; const p = plan(L); why = check2(L, p);
        if (!why.length) {
          const e = expected(L, p), o = Math.max(0, Math.abs(e - par) * (e < par ? 1.4 : 1) - (par === 5 && e > 5 ? 1 : e < par ? 0.7 : 0.5)) + (n > 9 && par > 2 && e < 2.5 ? 1 : 0); L.par = n <= 3 ? 2 : parOf(L, p); good++;
          if (o < off) { off = o; best = L; } if (n <= 3 || !o) return L;
          why = ['another par than wanted'];
        }
      }
    }
    const w = `${why[0].replace(/-?\d+(\.\d+)?/g, '#')}`; stats.why[w] = (stats.why[w] || 0) + 1; stats.last = { n, a, why, ideas: L && L.ideas };
  }
  if (!best) stats.poor = (stats.poor || 0) + 1;
  return best || last;
}
function check2(L, p) {
  if (!(p.strokes < 14)) return ['nothing gets into the cup'];
  if (p.stuck.length) return p.stuck.map((s) => `no way on from ${Math.round(s.x)}, ${Math.round(s.y)}`);
  if (expected(L, p) > 6.1) return ['longer than par ' + GOLF.parMax];
  return [];
}
