// The lamps: the room goes dark for a song, a pool and a beam on whoever matters, coloured beams that sweep in bars and swell with the bass, the
// mirror ball in the big parts, the loudspeakers. After PooToones' lights.js in what it wants, drawn with the art's LIGHT sprites.
// Nothing strobes: whatever swells does so on danced beats (never more than about two and a half a second), by a quarter of its brightness.
import { clamp, mix, TAU } from './parts.js';

const HOUSE = [0xff4fa3, 0x56c8c2, 0xffd23f, 0xb48cff, 0xff8a3d, 0x6fb8ff];      // hot pink, teal, yellow, violet, orange, sky
const SETS = [[0, 1, 2, 3], [1, 3, 0, 5], [4, 0, 2, 1], [3, 5, 1, 0], [2, 4, 3, 0]];
const LAMP = 0xfff0cf, GLINTS = 16;

export function createLights(S) {
  const me = { light: { dim: 0, wash: [1, 1, 1], spot: { x: 0, y: 0, r: 200 } }, dim: 0.1, on: 0, ball: 0, ballSide: 1, beams: [0, 0, 0, 0], set: 0, fade: 1, was: 0, turn: 0, mainT: 0, x: 0, y: 0, r: 0, star: null, starUntil: -1, big: 0, glints: [] };
  for (let i = 0; i < GLINTS; i++) me.glints.push({ a: i / GLINTS * TAU, h: ((i * 7) % GLINTS) / GLINTS, s: 0.7 + ((i * 5) % 7) / 9 });
  me.color = (i) => HOUSE[SETS[me.set][i & 3]];
  const lerp = (a, b, t) => { const q = (s) => Math.round(mix((a >> s) & 255, (b >> s) & 255, t)) << s; return q(16) | q(8) | q(0); };
  const col = (i) => (me.fade >= 1 ? me.color(i) : lerp(HOUSE[SETS[me.was][i & 3]], me.color(i), me.fade));
  /** a new phrase: other colours */
  me.next = () => { me.was = me.set; me.set = (me.set + 1 + S.R.int(SETS.length - 1)) % SETS.length; me.fade = 0; };
  me.star_ = (a, until) => { me.star = a; me.starUntil = until; };
  me.step = (h) => {
    const N = S.now, on = S.settings.lights ? 1 : 0, live = on && !S.resting && S.song, e = N.energy, k = (r) => 1 - Math.exp(-h * r);
    me.on += ((live ? 1 : on * 0.25) - me.on) * k(1.1); me.dim += ((!on ? 0 : S.finale ? 0.35 : !live ? 0.16 : S.halted ? 0.4 : e > 1.35 ? 0.58 : 0.7) - me.dim) * k(0.9); me.fade = Math.min(1, me.fade + h / 1.2);
    me.big += (((e > 1.45 && N.measured && live) || S.finale === 1 ? 1 : 0) - me.big) * k(0.5); me.ball += ((me.big > 0.45 ? 1 : 0) - me.ball) * k(1.3); if (me.ball < 0.012) me.ballSide = S.plan.side < 0 ? 1 : -1;      // it hangs on the side where the singer is not
    for (let i = 0; i < 4; i++) me.beams[i] += ((i < (S.resting ? 0 : e > 0.6 ? 4 : 2) ? 1 : 0) - me.beams[i]) * k(1.8); if (!S.halted) me.turn += h;
    if (me.star && (S.B > me.starUntil || !me.star.on)) me.star = null; const a = me.star && !N.singing ? me.star : S.singer || me.star || S.dancers[0]; if (a) { const q = me.x ? k(3.4) : 1; me.x += (a.x - me.x) * q; me.y += (a.y - me.y) * q; me.a = a; }
    const L = me.light, w = col(0), g = 0.30 * me.on; L.dim = me.dim; for (let i = 0; i < 3; i++) L.wash[i] = mix(1, 0.45 + 0.55 * ((w >> (16 - 8 * i)) & 255) / 255, g * 1.6); if (on && a && me.on > 0.3) { L.spot = me.spot || (me.spot = { x: 0, y: 0, r: 0 }); L.spot.x = me.x; L.spot.y = me.y - 88 * S.U; L.spot.r = 205 * S.U * (0.8 + 0.2 * me.on); } else L.spot = null;
  };
  const beam = (D, x0, y0, x1, y1, wide, tint, al, layer) => { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), o = D.add('beam', x0, y0, Math.atan2(-dx, dy), layer, 1); o.kx = wide / 120; o.ky = l / 600; o.tint = tint; o.al = al; o.add = 1; };
  const pool = (D, x, y, k, tint, al) => { const o = D.add('pool', x, y, 0, 0, k); o.tint = tint; o.al = al; o.add = 1; };
  me.draw = (D) => {
    const U = S.U, W = S.W, C = S.camera, N = S.now, z = 235, y = S.line(z), p = S.near(z), sx = Math.min(505 * U, W / 2 - 40 * U);
    // the loudspeakers, one to a side; the cones go with the bass
    for (const e of [-1, 1]) { const x = W / 2 + e * sx, k = U * p, s = D.add('shadow', x, y + 2 * U, 0, 0, k * 1.35); s.al = 0.7; D.add('prop.speaker', x, y, 0, 0, k, -e); const c = 1 + 0.13 * S.thump; for (const [dx, up, q] of S.cones) D.add('prop.speaker.cone', x - e * dx * k, y - up * k, 0, 0, k * q * c); }
    if (me.on < 0.02) return; const on = me.on, top = -40 * U, e = N.energy, sw = 0.75 + 0.25 * S.pulse, t = S.B / 16 * TAU;
    // coloured beams from the back, sweeping once in four bars, and what they put on the floor
    for (let i = 0; i < 4; i++) { const b = me.beams[i]; if (b < 0.03) continue; const s = (i % 2 ? 1 : -1), far = i < 2 ? 0.40 : 0.16, x0 = W / 2 + s * W * far, x1 = W / 2 - s * W * (far * 0.45) + Math.sin(t + i * 1.7) * W * (i < 2 ? 0.2 : 0.26), y1 = S.line(90 + 40 * i), al = b * on * sw * (0.15 + 0.10 * clamp(e, 0, 2)); beam(D, x0, top, x1, y1 + 6 * U, 215 * U, col(i), al, 0); pool(D, x1, y1, U * 0.85, col(i), al * 1.25); }
    // the lamp on the singer, or on whoever has the solo
    if (me.a) { beam(D, me.x + (W / 2 - me.x) * 0.5, top, me.x, me.y + 6 * U, 250 * U, LAMP, 0.21 * on, 0); pool(D, me.x, me.y, U * 0.95, LAMP, 0.5 * on); }
    // the mirror ball comes down on its cord beside the words, and what it throws about
    if (me.ball > 0.01) {
      const x = W / 2 + W * 0.27 * me.ballSide * (W > S.H ? 1 : 0.8), k = 0.62 * U, s = S.settings, words = N.hasWords && s.lyrics && s.lyricPos < 0.3, view = C.bottom - C.top, y1 = mix(C.top - 80 * U, words ? C.top + (0.33 + 0.08 * (s.lyricSize - 1) + s.lyricPos * 0.5 - 0.03 + (W > S.H ? 0 : 0.08)) * view : C.top + 98 * U, me.ball), B = S.cord; B.x0 = B.x1 = x; B.y0 = -60 * U; B.y1 = y1 - 40 * U; B.w = 4 * U; B.al = me.ball; S.fx.out.bands[0] = B; const o = D.add('ball', x, y1, Math.sin(me.turn * 0.5) * 0.04, 0, k); o.al = clamp(me.ball * 2, 0, 1);
      for (let i = 0; i < GLINTS; i++) { const g = me.glints[i], q = g.a + me.turn * 0.22, c = Math.cos(q), gx = W / 2 + Math.sin(q) * W * 0.52, gy = C.top + (0.10 + 0.72 * g.h) * (C.bottom - C.top) - c * 18 * U, al = clamp(c * 1.6 + 0.7, 0, 1) * me.ball * (0.34 + 0.12 * Math.sin(me.turn * 1.3 + i * 2.4)); if (al < 0.03) continue; const o = D.add('glint', gx, gy, 0.3 * i, 0, U * g.s); o.tint = i % 3 ? 0xffffff : col(i); o.al = al; o.add = 1; }
    } else S.fx.out.bands.length = 0;
  };
  return me;
}
