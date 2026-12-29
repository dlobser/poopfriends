// Round the Bend, the rules: the things lying in the pipes. Where a moving one is at a given time, whether a poop touches one, and
// (for the generator) what to put where.
import { TUNE, THINGS, ZONES, LOOKS } from './tune.js';
import { placeAt } from './swim.js';

const TAU = Math.PI * 2, P = { x: 0, y: 0, a: 0 };
export const FISH_BACK = 0.25;      // the part of a fish's round in which it darts back down the pipe; the rest it swims up towards the poops

/** Where along (point of the seg) and across the pipe a thing is at time t. Everything that moves is a function of the race's time alone. */
export const pointOf = (th, t) => {
  if (th.move !== 2) return th.i0;
  let u = t / th.period + th.phase; u -= Math.floor(u);
  const f = u < 1 - FISH_BACK ? u / (1 - FISH_BACK) : (1 - u) / FISH_BACK;
  return th.i0 - th.span * f;      // i0: the far (down) end of its beat
};
export const sideOf = (th, t) => (th.move === 1 ? th.side0 + th.amp * Math.sin(TAU * (t / th.period + th.phase)) : th.move === 2 ? th.side0 + th.amp * Math.sin(TAU * (t / 1.9 + th.phase)) : th.side0);
export const angleOf = (th, t) => th.a0 + TAU * (t / th.period + th.phase) * th.dir;

/** Put a moving thing where it is at time t. */
export function setThing(th, segs, t) {
  const g = segs[th.seg];
  if (th.move === 3) { th.a = angleOf(th, t); return; }
  if (!th.move) return;
  th.i = pointOf(th, t); th.side = sideOf(th, t); placeAt(g, th.i, th.side, P); th.x = P.x; th.y = P.y;
  if (th.move === 1) th.a = P.a - (Math.cos(TAU * (t / th.period + th.phase)) >= 0 ? 1 : -1) * Math.PI / 2;      // a duck faces the way it is bobbing
  else { let u = t / th.period + th.phase; u -= Math.floor(u); th.a = P.a + (u < 1 - FISH_BACK ? Math.PI : 0) + 0.45 * Math.cos(TAU * (t / 1.9 + th.phase)) * (u < 1 - FISH_BACK ? 1 : -1); }
  th.s = g.s0 + (g.s1 - g.s0) * th.i / (g.n - 1);
}
/** How far a poop's edge (radius r, middle at x, y) is from a thing's edge. Below 0 they touch. */
export function gapTo(th, x, y, r) {
  let dx = x - th.x, dy = y - th.y;
  if (th.bar) {      // a brush, a root (from the wall inwards) or a valve (both ways from its hub): a fat line
    const c = Math.cos(th.a), s = Math.sin(th.a), u = dx * c + dy * s, lo = th.bar === 2 ? -th.len : 0, m = u < lo ? lo : u > th.len ? th.len : u;
    dx -= c * m; dy -= s * m;
  }
  return Math.sqrt(dx * dx + dy * dy) - th.r - r;
}
/** How hard a side jet pushes a poop there, 0..1: strongest by its mouth and in the middle of its stream. */
export function jetPush(th, x, y) {
  const dx = x - th.x, dy = y - th.y, c = Math.cos(th.a), s = Math.sin(th.a), u = dx * c + dy * s, v = Math.abs(dy * c - dx * s);
  if (u < -20 || u > th.len || v > th.r) return 0;
  const f = 1 - v / th.r; return Math.min(1, f * 1.6) * (1 - 0.55 * Math.max(0, u) / th.len);
}
const MOVES = { sway: 1, swim: 2, spin: 3 };
/** A new thing at point i of a seg. `side` is where it sits (for a brush, a root and a jet: which wall, -1 or 1). */
export function makeThing(id, kind, g, i, side, o = {}) {
  const T = THINGS[kind], th = { id, kind, seg: g.id, i, s: 0, side, x: 0, y: 0, a: 0, r: T.r, look: o.look | 0, state: 'there', amp: o.amp || 0, period: o.period || 0, phase: o.phase || 0, len: o.len || 0, by: o.by == null ? -1 : o.by,
    move: MOVES[T.move] || 0, i0: i, side0: side, span: o.span || 0, a0: 0, dir: o.dir || 1, solid: !!T.solid, soft: T.soft || '', pick: T.pick || '', bar: kind === 'valve' ? 2 : kind === 'brush' || kind === 'root' ? 1 : 0, reach: 0 };
  const wall = kind === 'brush' || kind === 'root' || kind === 'jet';
  if (wall) th.side = th.side0 = side * g.w[Math.round(i)];
  placeAt(g, i, th.side, P); th.x = P.x; th.y = P.y; th.a = th.a0 = wall ? P.a + (side > 0 ? 1 : -1) * Math.PI / 2 : T.pick || T.soft ? 0 : P.a;
  th.s = g.s0 + (g.s1 - g.s0) * i / (g.n - 1);
  th.reach = (th.bar === 2 ? th.len : 0) + (wall ? 10 : 0) + th.r + TUNE.r + 14;      // units along the pipe within which it can matter
  return th;
}
export function dealLook(kind, rng) { const l = LOOKS[kind]; return l ? rng.int(l.length) : 0; }
/** The things of each seg, in order: what a poop in that pipe can meet. */
export function sortThings(D, things) { const by = D.segs.map(() => []); for (const th of things) by[th.seg].push(th); for (const l of by) l.sort((a, b) => a.i0 - b.i0); return by; }

/* ------------------------------------------------------------------ laying them out (called once by buildDrain) */
export const GAP = 3.2 * TUNE.r;      // a way past is never narrower than this
const lerp = (a, b, t) => a + (b - a) * t;

/** Something solid at point i: off to one side, with a way past `gap` wide on the other. Returns a thing, or null if it will not fit. */
export function solidAt(id, kind, g, i, sgn, gap, rng) {
  const T = THINGS[kind], w = g.w[i]; gap = Math.max(GAP, gap);
  if (kind === 'brush' || kind === 'root') { const len = Math.min(T.reach * 2 * w * rng.range(0.9, 1.08), 2 * w - gap - T.r, w + 14); return len < 34 ? null : makeThing(id, kind, g, i, sgn, { len }); }
  if (kind === 'valve') { const len = rng.range(42, 50), side = sgn * rng.range(8, 16); return w + Math.abs(side) - len - T.r < GAP ? null : makeThing(id, kind, g, i, side, { len, period: rng.range(4.2, 5.4), phase: rng(), dir: rng.sign() }); }
  if (kind === 'fish') { const amp = 10, side = sgn * rng.range(0.3, 0.45) * w, span = Math.round(rng.range(15, 24)); return w - 6 + 0.3 * w - T.r < GAP || i - span < 10 ? null : makeThing(id, kind, g, i, side, { amp, span, period: span * g.ds / 85 / (1 - FISH_BACK), phase: rng(), look: dealLook(kind, rng) }); }
  if (kind === 'duck') { const amp = w - T.r - 6; return w - T.r < GAP ? null : makeThing(id, kind, g, i, 0, { amp: Math.min(amp, 62), period: rng.range(3.4, 4.6), phase: rng(), look: dealLook(kind, rng) }); }
  // a lump. If the way on its closed side would look wide enough to try but is not, close it
  let side = Math.max(0, gap + T.r - w); const shut = w - side - T.r;
  if (shut < GAP) side = Math.max(side, w - T.r - rng.range(2, 14)); else side = rng.range(0, 14);
  if (w + side - T.r < GAP) return null;
  return makeThing(id, kind, g, i, sgn * side, { look: dealLook(kind, rng) });
}
export { lerp, ZONES };
