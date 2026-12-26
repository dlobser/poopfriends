// Small helpers the abilities share. Everything goes through ctx, and every read has a fallback: an
// ability must keep working when a ctx function is missing or answers undefined.
import { WORLD } from '../core/catalog.js';
import { MAT } from '../core/consts.js';

export const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const face = (p) => (p.facing < 0 ? -1 : 1);
export const signOr = (v, d) => (v > 0 ? 1 : v < 0 ? -1 : d);
export const width = (p) => num(p.w, p.char && p.char.size ? p.char.size[0] : 60);
export const height = (p) => num(p.h, p.char && p.char.size ? p.char.size[1] : 80);
export const midY = (p) => p.y - height(p) / 2;
export const color = (p) => (p.char && p.char.poo) || [0.32, 0.22, 0.1];

/** Stunned, buried or flattened: whatever it was doing is over. */
export const interrupted = (p) => num(p.stun) > 0 || num(p.buried) >= 1 || num(p.squash) > 0;
export const hittable = (e) => !!e && !(num(e.invuln) > 0);

export function setFlags(p, f) { if (!p.flags) p.flags = {}; Object.assign(p.flags, f); }

/** Call a ctx function if it is there. */
export const call = (ctx, name, ...args) => (typeof ctx[name] === 'function' ? ctx[name](...args) : undefined);
export const sim = (ctx, name, ...args) => (ctx.sim && typeof ctx.sim[name] === 'function' ? ctx.sim[name](...args) : undefined);
export const enemyOf = (ctx, p) => {
  const e = call(ctx, 'enemy', p);
  if (e) return e;
  const list = ctx.state && ctx.state.players;
  return (list && list[1 - p.i]) || null;
};

const _butt = { x: 0, y: 0, dx: 0, dy: 0 };
/** Where the bum is now. The returned object is reused. */
export function butt(ctx, p) {
  const b = call(ctx, 'buttOf', p, _butt) || p.butt;
  if (b && Number.isFinite(b.x) && Number.isFinite(b.y)) return b;
  _butt.x = p.x - face(p) * width(p) * 0.45; _butt.y = p.y - height(p) * 0.4; _butt.dx = -face(p); _butt.dy = 0;
  return _butt;
}

/** Whole particles to emit this step for a steady rate; the remainder is kept in d.acc. */
export function drip(d, rate, dt) {
  d.acc = num(d.acc) + rate * dt;
  const n = Math.floor(d.acc);
  d.acc -= n;
  return n;
}

/** True once every `every` seconds of the ability's own clock. */
export function beat(d, key, every) {
  if (d.t < num(d[key])) return false;
  d[key] = d.t + every;
  return true;
}
/** True the first time d.t passes `at`. */
export function once(d, key, at = 0) {
  if (d[key] || d.t < at) return false;
  d[key] = true;
  return true;
}

/** What fighters fall with (the game's own number when it is where we expect it). */
export function gravity(ctx) {
  const T = ctx && ctx.TUNING;
  return num(T && T.move && T.move.gravity, num(T && T.gravity, 3000));
}

/** A hop of our own. The game cuts a jump short when UP is not held, so the rise is held to the arc
 *  it should have; hopRise() does that every step until the top. */
export function hop(p, d, v) { d.hopV = -v; p.vy = -v; d.hopT = d.t; }
export function hopRise(ctx, p, d, dt) {
  if (!(d.hopV < 0)) return false;
  d.hopV += gravity(ctx) * dt;
  if (d.hopV < 0 && p.y - height(p) > 10) { p.vy = Math.min(p.vy, d.hopV); return true; }
  d.hopV = 0;
  return false;
}
/** Feet on something again after a hop (the first moments still say onGround). */
export const landed = (p, d) => d.t - num(d.hopT) > 0.1 && !!p.onGround && p.vy >= -1;

/** Do the two hit boxes overlap (grown by padX, padY)? */
export function touching(p, e, padX = 0, padY = 0) {
  if (!e) return false;
  return Math.abs(p.x - e.x) < (width(p) + width(e)) / 2 + padX
    && Math.abs(midY(p) - midY(e)) < (height(p) + height(e)) / 2 + padY;
}

/** Loose poo around becomes p's, fresh, so throwing it at somebody scores. */
export function claimAround(ctx, p, x, y, r, shot, extra) {
  return sim(ctx, 'claim', x, y, r, p.i, { fresh: true, shot, ...extra });
}

/** A shock wave along the ground: loose poo and boulders fly out, and an enemy standing on (nearly) the
 *  same floor is popped up. Being in the air is the way out. Returns true if it got them. */
export function groundShock(ctx, p, o) {
  const { r, strength, up, out, stun = 0, shot } = o;
  claimAround(ctx, p, p.x, p.y - 20, r, shot);
  // players: false, because who is caught is decided here (a jump dodges it)
  call(ctx, 'blast', p.x, p.y + 12, r, strength, { by: p, players: false, boulders: true, lift: 0.9 });
  const e = enemyOf(ctx, p);
  if (!hittable(e)) return false;
  const dx = e.x - p.x, reach = r + width(e) / 2;
  const close = touching(p, e, 10, 6);
  const level = Math.abs(e.y - p.y) < 90 && e.onGround !== false;
  if (Math.abs(dx) > reach || !(close || level)) return false;
  const k = 1 - 0.45 * Math.abs(dx) / reach;
  call(ctx, 'knock', e, signOr(dx, face(p)) * out * k, -up * k, { stun });
  return true;
}

/** Push boulders that are in the way: a short burst from just behind them. */
export function shoveBoulders(ctx, p, d, dir, strength) {
  const list = ctx.state && ctx.state.boulders;
  if (!list) return false;
  for (const b of list) {
    const gap = (b.x - p.x) * dir - width(p) / 2 - b.r;
    if (gap > 26 || (b.x - p.x) * dir < 0) continue;
    if (b.y + b.r < p.y - height(p) || b.y - b.r > p.y) continue;
    if (!beat(d, 'shoveT', 0.12)) return true;
    call(ctx, 'blast', b.x - dir * (b.r + 14), b.y + 6, b.r * 2 + 40, strength, { by: p, players: false, boulders: true, lift: 0.2 });
    call(ctx, 'fx', 'dust', b.x - dir * b.r, p.y, { dir });
    return true;
  }
  return false;
}

/** Where to put a boulder of radius r behind a fighter (in front when its back is to the wall, below in the air). */
export function layAt(p, r, gap = 4) {
  if (p.onGround === false) return { x: clamp(p.x, r + 4, WORLD.w - r - 4), y: Math.min(p.y + r + gap, WORLD.h - 40 - r), dir: 0 };
  let dir = -face(p);
  const off = width(p) / 2 + r + gap;
  if (p.x + dir * off < r + 2 || p.x + dir * off > WORLD.w - r - 2) dir = -dir;
  return { x: p.x + dir * off, y: p.y - r - 1, dir };
}

/** The sim material something was made of -> the kind of load that puts out the same stuff. */
export function kindOfMat(mat) {
  switch (Math.round(mat)) {
    case MAT.B1: case MAT.CORN: case MAT.CUBE: case MAT.SEED: return 'pellets';
    case MAT.B2: case MAT.B3: return 'log';
    case MAT.B4: case MAT.B5: return 'softserve';
    case MAT.B7: case MAT.WATER: return 'squirts';
    default: return 'mush';
  }
}

/** Hold a fighter at a speed. The game leaves vx alone only in steps where an ability changed it, so a
 *  constant speed is written with an invisible wobble or friction would eat it every other step. */
export function drive(p, d, v) { d.odd = !d.odd; p.vx = v + (d.odd ? 0.5 : 0); }
