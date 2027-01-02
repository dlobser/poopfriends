// Poop Dig: how somebody is put together from his parts, and what of him moves between two steps of the game: springs, gait, the turn of the head. The stage keeps one `view` for every hero and creature.
import { HERO, GUT, COAT, KINDS, MARKS, colorOf } from '../core/catalog.js';
import { FIT } from '../art/beasts.js';
const S = Math.sin, K = Math.cos, PI = Math.PI, wrap = (a) => Math.atan2(S(a), K(a)), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lin = (v) => Math.pow(v / 255, 2.2);
const tones = new Map();
/** a tint as poop: a little deeper than the cake it was */
export const poo = (t) => { let c = tones.get(t); if (!c) tones.set(t, c = colorOf(t).map((v) => lin(v) * 0.86 + 0.004)); return c; };
const fresh = new Map(); /** a tint as crumbs of the cake itself */
export const crumb = (t) => { let c = fresh.get(t); if (!c) fresh.set(t, c = colorOf(t).map((v) => lin(v) * 1.1 + 0.006)); return c; };
export const MARK = MARKS.map((c) => c.map((v) => v / 255));
/** a spring: v.x runs after 0 */
const ring = (o, k, c, dt) => { o.v += (-k * o.x - c * o.v) * dt; o.x += o.v * dt; if (Math.abs(o.x) + Math.abs(o.v) * 0.02 < 1e-3) o.x = o.v = 0; };
export const view = (o) => ({ a: o.a, flip: K(o.a) < -0.1 ? -1 : 1, fy: K(o.a) < -0.1 ? -1 : 1, sx: 1, walk: 0, bite: 9, eat: false, butt: { x: 0, v: 0 }, body: { x: 0, v: 0 }, belly: 0.5, push: 0, spent: 0, glad: 0, tag: 3, hit: 0, hx: 0, hy: 0, shed: 0, wake: 0, swell: 0, seed: (o.id || o.k * 7) * 1.7, x: o.x, y: o.y });
/** the way he faces: he swings round to it; if he turns right about he is folded over instead of rolled through the ground. His back stays up. */
function face(v, a, dt, quick) {
  const d = wrap(a - v.a); if (Math.abs(d) > 2.1) { v.a = a; v.sx = -v.sx; v.flip = -v.flip; v.fy = -v.fy; } else v.a = wrap(v.a + d * (1 - Math.exp(-dt * quick)));
  const c = K(v.a); if (c < -0.3) v.flip = -1; else if (c > 0.3) v.flip = 1; const go = dt * 17; v.fy += clamp(v.flip - v.fy, -go, go); v.sx += clamp(1 - v.sx, -go, go);
}
const fold = (v) => (v < 0 ? Math.min(v, -0.28) : Math.max(v, 0.28));

/* ------------------------------------------------------------------ a hero */
export function stepHero(v, h, dt) {
  face(v, h.a, dt, 24); const d = Math.hypot(h.x - v.x, h.y - v.y); if (d < 40) v.walk += d * 0.135; v.x = h.x; v.y = h.y; v.bite += dt; for (const s of [v.butt, v.body]) for (let i = 0; i < 2; i++) ring(s, 520, 17, dt / 2);
  v.belly += (h.gut.length / GUT.holds - v.belly) * (1 - Math.exp(-dt * 9)); v.push = Math.max(0, v.push - dt); v.tag = Math.max(0, v.tag - dt); v.glad = Math.max(0, v.glad - dt); v.spent = Math.max(0, v.spent - dt);
}
/** o: { x, y, time, two, al, face, spin, flat } */
export function drawHero(L, v, h, o) {
  const id = h.friend, w = v.walk, go = h.moving ? 1 : 0, still = 1 - go, breath = S(o.time * 3 + v.seed) * 0.02 * still, sq = v.body.x, b = v.belly, dn = o.face === 'hurt'; let x = o.x, y = o.y, a = v.a + (o.spin || 0);
  const eating = v.bite < 0.42 && h.state === 'up', snap = v.bite < 0.055, look = o.face || (v.push > 0 && !(eating && snap) ? 'push' : eating ? (snap ? 'chew' : 'bite') : v.glad > 0 ? 'glad' : b > 0.92 ? 'full' : 'rest'), k = 0.97;
  if (v.push > 0) { x += S(o.time * 71) * 0.9; y += K(o.time * 83) * 0.9; }
  const draw = (kind, col, ox, oy, al, grow) => {
    const q = grow * k, far = kind ? col : [0.62, 0.56, 0.62], near = kind ? col : undefined, sw = S(w) * 0.62 * go, sc = S(w + PI) * 0.62 * go, lift = 0; L.frame(x + ox, y + oy, a, fold(v.sx) * (1 + sq * 0.5) * (o.flat ? 1.32 : 1), fold(v.fy) * (1 - sq * 0.55) * (o.flat ? 0.34 : 1));
    const P = (s, X, Y, r, n = 1, m = n) => L.part(s + '-' + id, X, Y, r, n * q, m * q, near, al, 0, kind), Q = (s, X, Y, r) => L.part(s + '-' + id, X, Y, r, q, q, far, al, 0, kind);
    Q('arm', 7, -4 + lift, sc * 0.9 + 0.1); Q('leg', -4, -4, sw * 0.9 + 0.12); const fat = 1 + (b - 0.4) * 0.17; P('body', 0, 0.5, breath, 1, fat + breath);
    const bx = v.butt.x; P('butt', -12.500 + bx * 5 + S(w * 2) * 0.6 * go, 1.5 + S(w) * 1.1 * go, S(w) * 0.07 * go, 1.13 - bx * 0.10, 1.13 + bx * 0.16); P('leg', -3.500, -5, sc * 0.9);
    const nod = eating ? (snap ? 1 : clamp((v.bite - 0.055) / 0.07, 0, 1) - 1) : 0; P(look, 11.500 + (eating ? (snap ? -1.5 : 1.6) : 0) + S(w * 2) * 0.4 * go, 3.500 + breath * 20, (look === 'bite' ? 0.10 : look === 'chew' ? -0.07 : look === 'push' ? 0.12 : 0) + nod * 0.02 + S(w) * 0.03 * go); P('arm', 5, -6, dn ? 1.8 : sw * 0.9 - 0.05);
  };
  draw(11, [0.05, 0.01, 0.05], 3, 5, 0.42 * o.al, 1.03); if (!o.two) draw(12, [0.12, 0.02, 0.09], 0, 1, 0.6 * o.al, 1.03); else for (const [i, j] of [[2.2, 0], [-2.2, 0], [0, 2.2], [0, -2.2]]) draw(12, MARK[h.k], i, j, 0.9 * o.al, 1.01); draw(0, null, 0, 0, o.al, 1);
}
/** where it comes out of him, and his mouth */
export const buttOf = (h) => [h.x - K(h.a) * (h.r + 2), h.y - S(h.a) * (h.r + 2)];

/* ------------------------------------------------------------------ a creature */
export function stepBeast(v, c, dt) {
  if (c.glued || c.daze <= 0 || c.kind !== 'snail') face(v, c.state === 'warn' || c.state === 'fizz' ? c.fa : c.a, dt, 16); const d = Math.hypot(c.x - v.x, c.y - v.y); if (d < 40) v.walk += d * 0.085 + (c.chewing ? dt * 5 : 0); v.x = c.x; v.y = c.y; for (let i = 0; i < 2; i++) ring(v.body, 420, 12, dt / 2); v.hit = Math.max(0, v.hit - dt); v.shed = Math.max(0, v.shed - dt); v.wake = Math.max(0, v.wake - dt);
  v.swell += ((c.state === 'warn' ? 0.27 : c.state === 'aim' ? 0.2 : c.state === 'fizz' ? 0.10 : Math.min(3, c.meals || 0) * 0.07) - v.swell) * (1 - Math.exp(-dt * (c.state === 'warn' ? 6 : 14)));
}
export function drawBeast(L, v, c, x, y, time, al = 1) {
  const F = FIT[c.kind], wait = c.state === 'wait', dazed = c.daze > 0, tired = c.state === 'tired', soft = c.coat > 0 || c.grace > 0, warn = c.state === 'warn' || c.state === 'aim', held = c.hold > 0 || dazed || tired || c.carried > 0, sq = v.body.x, legs = c.kind + '-l' + (Math.floor(v.walk * 1.6) % F.legs + F.legs) % F.legs, breath = wait ? S(time * 2.4 + v.seed) * 0.035 : 0, chew = c.chewing && !held ? S(time * 40) * 0.9 : 0;
  let ox = v.hx * v.hit * 40 + chew, oy = v.hy * v.hit * 40; if (warn) { ox += S(time * 97) * 2.6; oy += K(time * 113) * 2.2; } else if (c.hold > 0 || c.glued) { ox += S(time * 90) * 0.9; } if (v.shed > 0) ox += S(time * 80) * 2.4 * v.shed / 0.25; x += ox; y += oy;
  const k = (KINDS[c.kind].r / 18) * (1.06 + v.swell * 0.6), col = wait ? [0.62, 0.62, 0.70] : undefined, look = held ? 'shut' : wait ? 'sleep' : soft ? 'scared' : 'angry', X = fold(v.sx) * (1 + sq * 0.6), Y = fold(v.fy) * (dazed && c.kind === 'snail' ? -1 : 1) * (1 - sq * 0.6 + breath + v.swell * 0.6), glow = warn ? 0.22 + 0.22 * S(time * 44) : 0;
  const all = (kind, tint, dx, dy, a) => { L.frame(x + dx, y + dy, v.a, X * k, Y * k); L.part(legs, 0, 0, 0, 1, 1, tint, a, 0, kind); L.part(c.kind, 0, wait ? -1.500 : S(v.walk * 3.2) * 0.8, breath * 0.4, 1, 1, tint, a, kind ? 0 : glow, kind); };
  all(11, [0.05, 0.01, 0.05], 3, 5, 0.45 * al); if (!wait) all(12, [0.10, 0.02, 0.08], 0, 1, 0.55 * al); all(0, col, 0, 0, al);
  for (let i = 0; i < Math.min(3, c.coat); i++) { const g = i === c.coat - 1 ? 1 + Math.max(0, v.hit) * 1.2 : 1; L.part('coat' + (i + 1), 0, -0.8, 0, g * 1.12, g * 1.12, [0.03, 0.01, 0.02], 0.5 * al, 0, 12); L.part('coat' + (i + 1), 0, 0, 0, g * 1.06, g * 1.06, poo(c.tints[i]), al); }
  if (c.state === 'eat') L.part('eye-angry-' + c.kind, F.ex, -F.ey, 0, F.es, F.es, col, al); else L.part(look === 'angry' || look === 'sleep' ? 'eye-' + look + '-' + c.kind : 'eye-' + look, F.ex, -F.ey, 0, F.es * (soft ? 1.05 : 1), F.es * (soft ? 1.05 : 1), col, al);
}
/** a lurker that has not moved yet: nothing but its eyes in the cake, and they follow him */
export function drawLurk(L, v, c, x, y, time, h) { const F = FIT.lurker, blink = (time * 0.37 + v.seed) % 1 < 0.05, a = h ? Math.atan2(h.y - y, h.x - x) : 0; L.blob(x, y, 21, [0.03, 0, 0.02], 0.5, 0.2, 15); L.pic(blink ? 'eye-shut' : 'eye-angry-lurker', x + K(a) * 2.5, y + S(a) * 2.5, F.es, 0, [0.95, 0.9, 0.95], 1, 0.06, 0, K(a) < 0 ? -1 : 1, 1); }
void HERO; void COAT;
