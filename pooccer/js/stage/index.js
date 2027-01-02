// Pooccer: what the picture remembers between frames, and what a frame is made of (CONTRACT.md, "The look"). It reads the match and its events and never writes to them.
//   createStage({ match, friends, art }) -> { hold, step(dt, events, match), settle(), resize(), and for the renderer: lay(match, alpha) -> the sprites, cam, flash, ball, dabs }
// step() moves everything that has a life of its own; lay() puts karts, ball and all of that in a list, from the floor up. Positions are pitch units until lay() turns them into sheet units.
// Springs come to rest exactly: below a hair they are put to nothing, so that the picture always returns to where it was.
import { PITCH as P, KART, LAY, VIEW, TEAMS, FEEL, toX, toY, toA, stopOf, pointsOf } from '../core/catalog.js';
import { LUMPS } from '../render/ball.js';
import { createList, ONE } from './list.js';
import { ARENAS } from '../core/arenas.js';

const { cos, sin, hypot, atan2, min, max, abs, exp, PI } = Math, TAU = PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t, ease = (t) => 1 - (1 - t) ** 3, wrap = (a) => { a = (a + PI) % TAU; return a < 0 ? a + PI : a - PI; }, c1 = (c) => c.map((v) => v / 255);
const POO = [0.27, 0.125, 0.045], POOD = [0.15, 0.065, 0.025], GOLD = [1, 0.80, 0.28], FIRE = [1, 0.55, 0.18], WHITE = [1, 1, 1], CREAM = [1, 0.97, 0.90], INK = [0.10, 0.05, 0.12], FART = [0.62, 0.84, 0.26], SKY = [0.60, 0.88, 1], WATER = [0.36, 0.68, 0.78], PALE = [0.80, 0.92, 0.96], TEAM = TEAMS.map((t) => c1(t.color)), BRIGHT = TEAMS.map((t) => t.color.map((v) => min(1, v / 255 * 0.7 + 0.36)));
const SHADES = [[1.02, 1.02, 1], [0.86, 0.84, 0.84], [1.18, 1.14, 1.08]], DABS = 2048, TREAD = [[-24, 22], [-24, -22]], MIDX = P.L / 2, MIDY = P.W / 2;
/** a damped spring on o[n] with its speed in o[n + 'V'], back to `to` */
const spring = (o, n, to, k, c, dt) => { const v = n + 'V', h = dt / 2; for (let i = 0; i < 2; i++) { o[v] += ((to - o[n]) * k - o[v] * c) * h; o[n] += o[v] * h; } if (abs(o[n] - to) < 1e-3 && abs(o[v]) < 2e-2) { o[n] = to; o[v] = 0; } };

export function createStage({ match, friends, art }) {
  let seed = 77 + (match.n | 0); const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, R = (a, b) => a + (b - a) * rnd(), L = createList(art.frames), { put, pic, blob, ring, line, glint, word } = L;
  const SMOKE = (ARENAS[match.arena] || ARENAS.washroom).look.dust, spot = match.spot;      // what wheels throw up here; where the ball lay at the kick-off
  const people = match.karts.filter((k) => k.who === 'person').map((k) => k.i);
  const st = { match, friends, hold: 0, flash: { r: 0, g: 0, b: 0, a: 0, side: 0 }, cam: { x: 0, y: 0, z: 1 }, dabs: new Float32Array(DABS * 10), dabN: 0, dry: 0, clock: 0,
    ball: { on: false, x: 0, y: 0, r: 1, a: 1, b: 0, c: 0, d: 1, n: 0, L: new Float32Array(LUMPS * 4), C: new Float32Array(LUMPS), base: 0.97, skin: 0.1, dark: 0, glow: 0, al: 1, R: new Float32Array(9) } };

  /* ---- things that live for a moment. Each kind has its own fixed store: the oldest makes room */
  const store = (n) => ({ a: Array.from({ length: n }, () => ({ on: false, t: 0, life: 1 })), i: 0 }), take = (s) => { const o = s.a[s.i]; s.i = (s.i + 1) % s.a.length; o.on = true; o.t = 0; return o; }, bits = store(200), puffs = store(110), rings = store(18), glints = store(18), lines = store(60), words = store(10), sucks = store(6), all = [bits, puffs, rings, glints, lines, words, sucks];
  /** something thrown: z is how high it is, vz how fast it rises. land: it leaves a splat this big where it comes down */
  function bit(s, x, y, vx, vy, life, k, col, o = {}) { const b = take(bits); b.s = s; b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.life = life; b.k = k; b.col = col; b.z = o.z || 0; b.vz = o.vz || 0; b.g = o.g ?? 800; b.a = R(0, TAU); b.w = o.w ?? R(-9, 9); b.land = o.land || 0; b.drag = o.drag ?? 2.4; b.glow = o.glow || 0; }
  function puff(x, y, vx, vy, life, r0, r1, col, al) { const b = take(puffs); b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.life = life; b.r0 = r0; b.r1 = r1; b.col = col; b.al = al; b.a = R(0, TAU); b.w = R(-1.5, 1.5); }
  function wave(x, y, r0, r1, thick, life, col, al = 0.9) { const o = take(rings); o.x = x; o.y = y; o.r0 = r0; o.r1 = r1; o.thick = thick; o.life = life; o.col = col; o.al = al; }
  function spark(x, y, r, life, col, a = R(0, 1.5)) { const o = take(glints); o.x = x; o.y = y; o.r = r; o.life = life; o.col = col; o.a = a; }
  function streak(x, y, a, len, w, life, col, al, v = 0) { const o = take(lines); o.x = x; o.y = y; o.dx = cos(a); o.dy = sin(a); o.len = len; o.w = w; o.life = life; o.col = col; o.al = al; o.v = v; }
  function say(s, x, y, size, life, o = {}) { const w = take(words); w.s = s; w.x = x; w.y = y; w.size = size; w.life = life; w.tx = o.tx ?? x; w.ty = o.ty ?? y; w.up = o.up ?? 40; w.big = o.big || 0; }
  /* ---- on the floor for good, or nearly (render/paint.js). A dab: r wide and len long (half sizes) along a; w how thick; kind 0 poo, 1 rubber; tear: fat at the front, a thin tail behind */
  function dab(x, y, r, len, a, w, kind = 0, tear = 0) { if (st.dabN >= DABS) return; const o = st.dabN++ * 10, D = st.dabs; len = max(len, r); D[o] = x; D[o + 1] = y; D[o + 2] = w; D[o + 3] = kind; D[o + 4] = cos(a) * len; D[o + 5] = sin(a) * len; D[o + 6] = r; D[o + 7] = rnd(); D[o + 8] = tear; D[o + 9] = 0; }
  function splat(x, y, r, a = 0, long = 1) { for (let i = 0; i < 4; i++) { const q = R(0, TAU), d = R(0, 0.6) * r, s = r * R(0.45, 1); dab(x + cos(q) * d, y + sin(q) * d, s, s * R(1, 1.4) * long, long > 1 ? a + R(-0.3, 0.3) : q, 0.7); } }
  /** n crumbs thrown round the direction a; each comes down as a teardrop pointing the way it flew */
  function fling(x, y, a, wide, n, v0, v1, r0, r1) { for (let i = 0; i < n; i++) { const q = a + R(-wide, wide), u = v0 + (v1 - v0) * rnd() ** 1.7; bit('bit', x, y, cos(q) * u, sin(q) * u, R(0.12, 0.40), R(0.45, 0.95), rnd() < 0.7 ? POO : POOD, { vz: R(60, 240), land: r0 + (r1 - r0) * rnd() ** 2, drag: 3 }); } }
  const crumbs = (x, y, a, wide, n, v, col, k = 0.6, s = 'bit', glow = 0) => { for (let i = 0; i < n; i++) { const q = a + R(-wide, wide), u = v * R(0.3, 1); bit(s, x, y, cos(q) * u, sin(q) * u, R(0.25, 0.6), k * R(0.6, 1.2), col, { vz: R(60, 260), glow }); } };

  /* ---- the camera: pushed in a direction and springing back, shaking, and a little nearer for the biggest moments. FEEL.shake turns all three down */
  const cam = { x: 0, xV: 0, y: 0, yV: 0, z: 0, zV: 0, amp: 0, t: 0, fx: 0, fy: 0 };
  /** nx, ny on the pitch; far in sheet units */
  function push(nx, ny, far) { const a = toA(atan2(ny, nx)); cam.x += cos(a) * far * 0.6; cam.y += sin(a) * far * 0.6; cam.xV += cos(a) * far * 16; cam.yV += sin(a) * far * 16; }
  const shake = (a) => { cam.amp = max(cam.amp, a); }, zoom = (k, x, y) => { cam.z = max(cam.z, k * 0.6); cam.zV += k * 14; cam.fx = x; cam.fy = y; };
  const flash = (c, a, side = 0, blinks = 1, life = 0.5) => { Object.assign(fl, { c, a, side, blinks, life, t: 0 }); }, fl = { c: WHITE, a: 0, side: 0, blinks: 1, life: 1, t: 1 };

  /* ---- the ball as it looks: how big it is shown, how it is turned, what sticks to it, how it is squashed (sq > 0: flat along the direction sa, < 0: drawn out along it) */
  const bv = { r: match.ball.r, rV: 0, sq: 0, sqV: 0, sa: 0, pop: 0, popV: 0, gulp: 0, rot: [1, 0, 0, 0, 1, 0, 0, 0, 1], lumps: [], n: 0, drop: 0, tail: [], size: match.ball.s, hot: 0 };
  function lump(dir, p, corn, big = 1) { if (bv.lumps.length >= LUMPS) return; const l = hypot(...dir) || 1; bv.lumps.push({ d: dir.map((v) => v / l), size: (corn ? 0.13 : R(0.24, 0.36)) * big, c: corn ? 3 : p, t: 0 }); }
  const anywhere = () => { const z = R(-1, 1), a = R(0, TAU), q = Math.sqrt(1 - z * z); return [cos(a) * q, sin(a) * q, z]; };
  /** a pile's worth of lumps where it stuck: dir, on the pitch as it lies now, is brought onto the ball as it is turned now */
  function stick(dir, shade) { const M = bv.rot, d = [0, 1, 2].map((i) => M[i] * dir[0] + M[3 + i] * dir[1] + M[6 + i] * dir[2]), off = (q) => d.map((v) => v + R(-q, q)); lump(d, shade, false, 1.12); lump(off(0.75), shade, false, 0.86); lump(off(0.8), 0, true); if (rnd() < 0.7) lump(off(1.1), 0, true); bv.n++; }
  function bare() { bv.lumps.length = 0; bv.n = 0; bv.rot = [1, 0, 0, 0, 1, 0, 0, 0, 1]; for (let i = 0; i < 3; i++) lump(anywhere(), i % 3, false, 0.62); lump(anywhere(), 0, true, 0.9); lump(anywhere(), 0, true, 0.8); for (const l of bv.lumps) l.t = 1; bv.sq = bv.sqV = bv.pop = bv.popV = 0; bv.tail.length = 0; bv.hot = 0; }
  /** it has rolled dx, dy: turned about the axis that lies across that */
  function roll(M, dx, dy, r) { const d = hypot(dx, dy); if (d < 1e-4) return; const x = -dy / d, y = dx / d, a = d / r, c = cos(a), s = sin(a), k = 1 - c, T = [c + x * x * k, x * y * k, y * s, x * y * k, c + y * y * k, -x * s, -y * s, x * s, c], O = M.slice(); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) M[i * 3 + j] = T[i * 3] * O[j] + T[i * 3 + 1] * O[3 + j] + T[i * 3 + 2] * O[6 + j]; }
  const squash = (nx, ny, k) => { if (k < abs(bv.sq) * 0.6) return; bv.sq = k; bv.sqV = 0; bv.sa = atan2(ny, nx); };
  bare(); bv.lumps.forEach((l) => { l.t = 1; });

  /* ---- the karts as they look */
  const kv = match.karts.map((k) => ({ lean: 0, leanV: 0, nose: 0, noseV: 0, hop: 0, hopV: 0, long: 0, longV: 0, hit: 0, hitV: 0, ha: 0, head: 0, headV: 0, turn: 0, way: 0, pop: 0, popV: 0, muck: [0, 0], at: null, puffT: 0, lineT: 0, flameT: 0, lungeT: 9, ready: true, vf: 0, vl: 0, boom: 0, shade: k.i }));
  const knock = (i, nx, ny, p) => { const o = kv[i]; o.hit = 0.22 * p; o.hitV = 0; o.ha = atan2(ny, nx); o.hopV += 3 + 8 * p; o.headV += R(-1, 1) * 8 * p; };
  const piles = new Map(), canV = match.cans.map(() => ({ pop: 0, popV: 0 })), bowls = [{ f: 0, a: 0, glow: 0, c: WHITE }, { f: 0, a: 2, glow: 0, c: WHITE }]; let gone = null, beat = 0, party = 0, partyC = WHITE;

  /* ------------------------------------------------------------------ what happens */
  const ON = {
    hit(e) {
      const p = e.power, big = e.ram && e.boost && p > 0.5, a = atan2(e.ny, e.nx); squash(e.nx, e.ny, 0.07 + 0.36 * p); knock(e.k, e.nx, e.ny, p); if (p < 0.12) { crumbs(e.x, e.y, a, 1, 2, 120, POO, 0.5); return; }
      push(e.nx, e.ny, 3 + 24 * p * p + (e.ram ? 5 : 0) + (big ? 12 : 0)); shake(13 * p ** 1.6 + (e.ram ? 3 : 0)); if (p > 0.62) zoom(0.012 + 0.05 * (p - 0.62) + (big ? 0.012 : 0), e.x, e.y);
      wave(e.x, e.y, 30, 44 + 92 * p, 4 + 6 * p, 0.16 + 0.16 * p, CREAM, 0.35 + 0.6 * p); if (p > 0.3) spark(e.x, e.y, 20 + 52 * p, 0.10 + 0.10 * p, e.ram ? GOLD : WHITE); crumbs(e.x, e.y, a, 1.1, 2 + (12 * p | 0), 200 + 620 * p, POO, 0.5 + 0.35 * p); fling(e.x, e.y, a, 0.75, 1 + (17 * p * p | 0), 200, 480 + 1300 * p, 3, 5 + 8 * p); if (p > 0.34) splat(e.x + e.nx * 10, e.y + e.ny * 10, 6 + 14 * p, a, 1.5);
      if (e.ram) { crumbs(e.x, e.y, a, 1.5, 5 + (7 * p | 0), 700, GOLD, 0.45, 'bit', 0.7); for (let i = 0; i < 5 + 6 * p; i++) streak(e.x + e.nx * 20, e.y + e.ny * 20, a + R(-0.9, 0.9), 40 + 70 * p, 3 + 3 * p, 0.2, CREAM, 0.85, 500 + 500 * p); } if (big) { wave(e.x, e.y, 66, 225, 12, 0.38, FIRE, 0.8); crumbs(e.x, e.y, a, 0.8, 10, 900, FIRE, 0.7, 'bit', 0.9); bv.hot = 1; } else if (e.ram && p > 0.5) bv.hot = max(bv.hot, 0.6);
    },
    nudge(e) { squash(match.ball.x - e.x, match.ball.y - e.y, 0.05); },
    wall(e) {
      const p = e.power, a = atan2(e.ny, e.nx); squash(e.nx, e.ny, 0.05 + 0.42 * p); if (p < 0.12) return; wave(e.x, e.y, 10, 26 + 60 * p, 4 + 5 * p, 0.2, CREAM, 0.7 * p + 0.15); crumbs(e.x, e.y, a, 1.3, 1 + (9 * p | 0), 160 + 380 * p, POO, 0.6);
      if (p > 0.2) { splat(e.x + e.nx * 2, e.y + e.ny * 2, 6 + 11 * p, a + PI / 2, 1.7); fling(e.x, e.y, a, 1.3, (9 * p | 0), 100, 260 + 620 * p, 2.6, 4.5 + 4 * p); } if (p > 0.3) { push(-e.nx, -e.ny, 12 * p * p); shake(6 * p * p); }
    },
    bump(e) { const p = e.power, a = atan2(e.ny, e.nx); knock(e.a, -e.nx, -e.ny, p); knock(e.b, e.nx, e.ny, p); if (p < 0.1) return; for (const s of [PI / 2, -PI / 2]) crumbs(e.x, e.y, a + s, 0.7, 2 + (10 * p | 0), 240 + 520 * p, GOLD, 0.4 + 0.2 * p, 'bit', 0.8); if (p > 0.25) { spark(e.x, e.y, 22 + 60 * p, 0.14, GOLD); wave(e.x, e.y, 10, 30 + 70 * p, 6, 0.2, CREAM, 0.3 + 0.5 * p); push(e.nx, e.ny, 14 * p * p); shake(9 * p * p + 1); } },
    spin(e) { const o = kv[e.k]; o.hopV += 16; for (let i = 0; i < 5; i++) { const a = R(0, TAU); bit('star', e.x, e.y, cos(a) * 330, sin(a) * 330, R(0.5, 0.8), R(0.6, 0.9), ONE, { vz: 260, glow: 0.4 }); } wave(e.x, e.y, 20, 130, 12, 0.3, GOLD, 0.9); shake(9); },
    bumper(e) { const a = atan2(e.ny, e.nx), p = e.power; bv.sq = max(bv.sq || 0, 0); wave(e.x, e.y, 10, 90 + 70 * p, 14, 0.35, WHITE, 0.9); for (let i = -2; i < 3; i++) streak(e.x, e.y, a + i * 0.35, 70 + 60 * p, 5, 0.25, GOLD, 0.9, 200); push(-e.nx, -e.ny, 5 * p); },
    launch(e) { const a = atan2(match.ball.vy, match.ball.vx); wave(e.x, e.y, 20, 150, 16, 0.4, GOLD, 0.95); for (let i = -2; i < 3; i++) streak(e.x - cos(a) * 30 - sin(a) * i * 22, e.y - sin(a) * 30 + cos(a) * i * 22, a + PI, 130, 6, 0.35, GOLD, 0.9, 240); push(e.dir, 0, 6); },
    kartWall(e) { const p = e.power, a = atan2(e.ny, e.nx); knock(e.k, e.nx, e.ny, p * 0.8); if (p > 0.15) { crumbs(e.x, e.y, a, 1.3, 1 + (7 * p | 0), 260 * p + 100, SMOKE, 0.5); for (let i = 0; i < 3 * p; i++) puff(e.x, e.y, e.nx * 60 + R(-40, 40), e.ny * 60 + R(-40, 40), 0.35, 7, 20, SMOKE, 0.45); } if (p > 0.5 && match.karts[e.k].who === 'person') { push(-e.nx, -e.ny, 7 * p); shake(3 * p); } },
    ram(e) { const o = kv[e.k]; o.lungeT = 0; o.longV += 7; o.ready = false; for (let i = 0; i < 5; i++) puff(e.x - cos(e.a) * 40, e.y - sin(e.a) * 40, -cos(e.a) * R(60, 260) + R(-60, 60), -sin(e.a) * R(60, 260) + R(-60, 60), R(0.25, 0.45), 8, 26, SMOKE, 0.7); for (const s of [-15, 0, 15]) streak(e.x - cos(e.a) * 46 - sin(e.a) * s, e.y - sin(e.a) * 46 + cos(e.a) * s, e.a + PI, 60, 4, 0.2, WHITE, 0.8, 120); },
    boost(e) { const o = kv[e.k]; if (!e.on) return; o.longV += 3; o.boom = 1; const a = match.karts[e.k].a; for (let i = 0; i < 7; i++) puff(e.x - cos(a) * 42, e.y - sin(a) * 42, -cos(a) * R(40, 220) + R(-90, 90), -sin(a) * R(40, 220) + R(-90, 90), R(0.4, 0.8), 9, 34, FART, 0.72); wave(e.x - cos(a) * 38, e.y - sin(a) * 38, 24, 56, 5, 0.24, FART, 0.8); },
    slideEnd(e) { if (!e.kick) return; const k = match.karts[e.k], a = k.a, p = e.clean; for (const s of [-20, 20]) { spark(e.x - cos(a) * 24 - sin(a) * s, e.y - sin(a) * 24 + cos(a) * s, 16 + 30 * p, 0.22, GOLD); crumbs(e.x - cos(a) * 26 - sin(a) * s, e.y - sin(a) * 26 + cos(a) * s, a + PI, 0.5, 1 + (5 * p | 0), 420, GOLD, 0.42, 'bit', 0.8); } kv[e.k].longV += 4 * p; },
    pile(e) { crumbs(e.x, e.y, 0, PI, 7, 230, POO, 0.55); splat(e.x, e.y, 9); wave(e.x, e.y, 12, 44, 5, 0.22, CREAM, 0.5); const o = piles.get(e.id); if (o) { o.sq = 0.45; o.sqV = 0; } },
    grow(e) { const o = piles.get(e.id), s = take(sucks); s.x = e.x; s.y = e.y; s.life = 0.17; s.pic = o ? o.pic : 'pile0'; s.shade = o ? o.shade : 0; s.a = o ? o.a : 0; s.pts = e.pts; s.more = e.more; crumbs(e.x, e.y, 0, PI, 6, 200, POO, 0.5); splat(e.x, e.y, 10); piles.delete(e.id); },
    can(e) { canV[e.i].pop = -1; wave(toP(e, 0), toP(e, 1), 8, 46, 6, 0.3, [0.6, 1, 0.7], 0.8); },
    pickup(e) { for (let i = 0; i < 9; i++) { const a = R(0, TAU); bit('bean', e.x, e.y, cos(a) * R(100, 330), sin(a) * R(100, 330), R(0.35, 0.6), R(0.7, 1), ONE, { vz: R(120, 300) }); } wave(e.x, e.y, 10, 70, 8, 0.3, [0.6, 1, 0.7], 0.9); say('Beans!', e.x, e.y, 34, 0.7); kv[e.k].popV += 5; },
    shot(e) { if (e.own) return; const b = bowls[e.goal]; b.glow = clamp(e.t + 0.25, 0.4, 1.6); b.c = BRIGHT[1 - e.goal]; },
    save(e) { const k = match.karts[e.k]; bowls[k.team].glow = 0; wave(e.x, e.y, 62, 135, 12, 0.4, SKY, 1); wave(e.x, e.y, 50, 92, 7, 0.3, WHITE, 0.9); say('Saved!', e.x, e.y, 56, 0.95, { up: 70 }); },
    burp(e) { for (let i = 0; i < 16; i++) { const a = R(0, TAU), v = R(80, 360); puff(e.x, e.y, cos(a) * v, sin(a) * v, R(0.5, 1), 12, 46, FART, 0.8); } wave(e.x, e.y, 20, 170, 16, 0.4, FART, 0.9); squash(1, 0, 0.3); say('Burp!', e.x, e.y, 60, 1, { up: 80 }); shake(9); },
    goal(e) {
      const s = e.side, B = match.ball, d = s ? 1 : -1, y = clamp(e.y, MIDY - 60, MIDY + 60), k = 0.6 + e.pts * 0.12, c = TEAM[e.team]; gone = { t: 0, side: s, x: e.x, y: e.y, vx: B.vx, vy: B.vy, r: bv.r, pts: e.pts }; bowls[s].f = 1.15; bowls[s].glow = 1.4; bowls[s].c = BRIGHT[e.team]; bv.sq = bv.sqV = 0;
      push(d, 0, 20 + 4 * e.pts); shake(9 + 2 * e.pts); zoom(0.022 + 0.007 * e.pts, s ? P.L : 0, MIDY); flash(c, 0.5, e.team ? 1 : -1, 3, 1.5); const x = MIDX + d * (MIDX - 6);
      for (let i = 0; i < 22 * k; i++) { const a = (s ? PI : 0) + R(-1.3, 1.3), v = R(120, 620) * k; bit(rnd() < 0.3 ? 'bub' : 'bit', x + d * 24, y, cos(a) * v, sin(a) * v, R(0.35, 0.8), R(0.5, 1), PALE, { vz: R(150, 420) }); } fling(x, y, s ? PI : 0, 1.2, 8 + 5 * e.pts, 160, 700 + 160 * e.pts, 4, 9 + e.pts); wave(x + d * 26, y, 20, 150 + 26 * e.pts, 18, 0.5, WHITE, 0.9); wave(x + d * 26, y, 20, 90, 10, 0.35, BRIGHT[e.team], 1);
      say('+' + e.pts, x - d * 40, y, 84 + 24 * e.pts, 1.9, { tx: x - d * (230 + 16 * e.pts), ty: LAY.upright ? MIDY : MIDY - 40, up: 0, big: 1 });
    },
    kickoff() { bare(); bv.size = 0; bv.r = match.ball.r; bv.rV = 0; bv.drop = 0.5; gone = null; for (const b of bowls) { b.f = b.glow = 0; } for (const o of kv) { o.pop = -0.45; o.popV = 0; o.at = null; o.lungeT = 9; o.lean = o.nose = o.long = o.hit = 0; o.muck[0] = o.muck[1] = 0; } sucks.a.forEach((s) => { s.on = false; }); piles.clear(); },
    count(e) { beat = 1; wave(spot.x, spot.y, 130, 40, 12, 0.5, GOLD, 0.9); zoom(0.006, spot.x, spot.y); void e; }, go() { beat = 0; wave(spot.x, spot.y, 30, 330, 24, 0.5, GOLD, 0.95); wave(spot.x, spot.y, 20, 190, 12, 0.35, WHITE, 0.9); zoom(0.014, spot.x, spot.y); for (const o of kv) o.longV += 2.5; for (let i = 0; i < 12; i++) streak(spot.x + cos(i * TAU / 12) * 60, spot.y + sin(i * TAU / 12) * 60, i * TAU / 12, 60, 5, 0.3, GOLD, 0.8, 500); },
    golden() { flash(GOLD, 0.4, 0, 2, 1.4); }, last(e) { if (e.n <= 3) zoom(0.005, MIDX, MIDY); },
    whistle(e) { const w = e.winner; flash(w < 0 ? GOLD : TEAM[w], 0.55, w < 0 ? 0 : w ? 1 : -1, 3, 1.8); zoom(0.045, MIDX, MIDY); shake(8); wave(MIDX, MIDY, 60, 700, 30, 0.8, w < 0 ? GOLD : BRIGHT[w], 0.8); party = 1.6; partyC = w < 0 ? GOLD : BRIGHT[w]; for (const o of kv) if (w < 0 || match.karts[kv.indexOf(o)].team === w) o.hopV += 10; },
  };
  const toP = (e, i) => { const c = match.cans[e.i]; return i ? c.y : c.x; };

  /* ------------------------------------------------------------------ one step of the picture. While it holds still at a hit, time nearly stands: only the shake goes on */
  function step(dt, events, m = match) {
    const held = st.hold > 0; st.clock += dt; for (const e of events) { const f = ON[e.type]; if (f) f(e); st.hold = max(st.hold, stopOf(e)); }
    const w = held || st.hold > 0 ? dt * 0.08 : dt; camera(dt); st.dry += w; world(w, m, held); floor(m);
  }
  function camera(dt) {
    spring(cam, 'x', 0, 420, 26, dt); spring(cam, 'y', 0, 420, 26, dt); spring(cam, 'z', 0, 150, 21, dt); cam.t += dt; cam.amp *= exp(-dt * 8); if (cam.amp < 0.15) cam.amp = 0;
    if (abs(cam.x) + abs(cam.y) < 0.05 && abs(cam.xV) + abs(cam.yV) < 1) cam.x = cam.y = cam.xV = cam.yV = 0; if (abs(cam.z) < 1e-4 && abs(cam.zV) < 1e-3) cam.z = cam.zV = 0;
    const k = clamp(FEEL.shake, 0, 1), a = cam.amp * k, t = cam.t, z = 1 + max(0, cam.z) * k, X = toX(cam.fx, cam.fy), Y = toY(cam.fx, cam.fy), x = clamp(cam.x * k + a * (sin(t * 71) + 0.6 * sin(t * 113 + 1)) * 0.6, -52, 52), y = clamp(cam.y * k + a * (sin(t * 83 + 2) + 0.6 * sin(t * 127)) * 0.6, -52, 52);
    st.cam.x = x + X * (1 - z); st.cam.y = y + Y * (1 - z); st.cam.z = z;
  }
  function world(dt, m, held) {
    if (fl.t < fl.life) { fl.t += dt; const u = min(1, fl.t / fl.life); st.flash.r = fl.c[0]; st.flash.g = fl.c[1]; st.flash.b = fl.c[2]; st.flash.side = fl.side; st.flash.a = u >= 1 ? 0 : fl.a * (1 - u) * (fl.blinks > 1 ? 0.45 + 0.55 * cos(u * TAU * fl.blinks) ** 2 : 1); } beat = max(0, beat - dt * 2);
    for (const s of all) for (const o of s.a) if (o.on && (o.t += dt) >= o.life) { o.on = false; if (s === bits && o.land) { const v = hypot(o.vx, o.vy); dab(o.x, o.y, o.land, o.land * (1.2 + min(2.4, v / 150)), atan2(o.vy, o.vx), R(0.55, 0.95), 0, 1); } if (s === sucks) swallow(o, m); }
    for (const o of bits.a) if (o.on) { const f = exp(-dt * o.drag); o.vx *= f; o.vy *= f; o.x += o.vx * dt; o.y += o.vy * dt; o.vz -= o.g * dt; o.z = max(0, o.z + o.vz * dt); o.a += o.w * dt; } for (const o of puffs.a) if (o.on) { const f = exp(-dt * 3.4); o.vx *= f; o.vy *= f; o.x += o.vx * dt; o.y += o.vy * dt; o.a += o.w * dt; } for (const o of lines.a) if (o.on && o.v) { o.x += o.dx * o.v * dt; o.y += o.dy * o.v * dt; }
    // the ball
    const b = m.ball; bv.drop = max(0, bv.drop - dt); bv.hot = max(0, bv.hot - dt * 1.1); bv.gulp = max(0, bv.gulp - dt * 5); if (!held || bv.sq < 0) spring(bv, 'sq', 0, 620, 17, dt); spring(bv, 'pop', 0, 260, 13, dt); spring(bv, 'r', b.r, 420, 24, dt); if (abs(bv.r - b.r) < 0.02 && abs(bv.rV) < 0.5) { bv.r = b.r; bv.rV = 0; } for (const l of bv.lumps) if (l.t < 1) l.t = min(1, l.t + dt * 6);
    if (b.on && bv.drop > 0 && bv.drop - dt <= 0.03 && bv.drop > 0.03) { squash(0, 1, 0.26); crumbs(b.x, b.y, 0, PI, 6, 200, POO, 0.5); wave(b.x, b.y, 20, 60, 6, 0.25, CREAM, 0.6); }
    if (b.on && !held) { roll(bv.rot, b.x - (bv.x ?? b.x), b.y - (bv.y ?? b.y), max(20, b.r)); bv.x = b.x; bv.y = b.y; const v = hypot(b.vx, b.vy); bv.tail.push([b.x, b.y, v]); if (bv.tail.length > 13) bv.tail.shift(); while (bv.n + sucks.a.filter((s) => s.on).length < b.s) stick(anywhere(), (rnd() * 3) | 0); if (bv.n > b.s) { bare(); while (bv.n < b.s) stick(anywhere(), (rnd() * 3) | 0); }
      if (bv.hot > 0.2 && v > 700 && rnd() < dt * 60) puff(b.x - b.vx / v * b.r, b.y - b.vy / v * b.r, R(-30, 30), R(-30, 30), 0.35, 10, 26, SMOKE, 0.4 * bv.hot); if (v > 520 && b.s > 1 && rnd() < dt * v / 90) dab(b.x + R(-0.5, 0.5) * b.r, b.y + R(-0.5, 0.5) * b.r, R(2.5, 5), R(5, 12), atan2(b.vy, b.vx), 0.7, 0, 1); } else if (!b.on) { bv.x = bv.y = undefined; }
    if (gone && (gone.t += dt) < 1.5) { const g = gone, d = g.side ? 1 : -1, cx = MIDX + d * (MIDX + 29); if (rnd() < dt * 26 && g.t > 0.25) bit(rnd() < 0.45 ? 'paper' : 'bub', cx + R(-14, 14), MIDY + R(-50, 50), -d * R(10, 210), R(-120, 120), R(0.8, 1.3), R(0.55, 0.95), ONE, { vz: R(240, 460), g: 330, drag: 1.2, w: R(-4, 4) }); }
    for (const [i, o] of bowls.entries()) { o.f = max(0, o.f - dt * (o.f > 1 ? 0.12 : 0.62)); o.a += dt * (0.7 + 11 * min(1, o.f)) * (i ? -1 : 1); o.glow = max(0, o.glow - dt); } for (const [i, o] of canV.entries()) { spring(o, 'pop', 0, 300, 15, dt); void i; }
    if (party > 0) { party -= dt; for (let i = 0; i < 2; i++) if (rnd() < dt * 60) bit(rnd() < 0.6 ? 'paper' : 'star', R(80, P.L - 80), R(60, P.W - 60), R(-60, 60), R(-60, 60), R(0.9, 1.5), R(0.6, 1), rnd() < 0.5 ? partyC : ONE, { z: R(160, 320), vz: 20, g: 220, drag: 0.6, w: R(-6, 6) }); }
    // the piles
    for (const p of m.piles) { let o = piles.get(p.id); if (!o) piles.set(p.id, o = { pic: 'pile' + ((p.seed * 97 | 0) % 4), shade: (p.seed * 31 | 0) % 3, a: p.seed * TAU, sq: 0, sqV: 0 }); if (o.sq || o.sqV) spring(o, 'sq', 0, 360, 13, dt); }
    for (const k of m.karts) kart(k, kv[k.i], dt, m, held);
  }
  /** the pile has reached the ball: it goes in with a gulp, and its lumps stay on */
  function swallow(s, m) { const b = m.ball; if (!b.on) return; const dx = s.x - b.x, dy = s.y - b.y, d = hypot(dx, dy) || 1; if (bv.n < b.s) stick([dx / d, dy / d, 0.35], s.shade); bv.rV += 130; bv.gulp = 1; bv.popV += s.more ? 13 : 5; if (s.more) { wave(b.x, b.y, b.r + 16, b.r + 66, 7, 0.35, GOLD, 0.95); crumbs(b.x, b.y, 0, PI, 7, 380, GOLD, 0.4, 'bit', 0.8); } }

  function kart(k, o, dt, m, held) {
    const c = cos(k.a), s = sin(k.a), f = k.vx * c + k.vy * s, l = -k.vx * s + k.vy * c, v = hypot(f, l), live = m.phase !== 'count', acc = dt > 0 && !held ? clamp((f - o.vf) / max(dt, 1 / 120), -4000, 4000) : 0; if (!held) { o.vf = f; o.vl = l; }
    const wantLean = k.spin > 0 ? sin(st.clock * 30) * 0.8 : clamp(-(f * k.w) / 1900, -1, 1) * (k.sliding ? 1.25 : 0.8), wantNose = k.hand ? 0.9 : k.boosting ? -1 : clamp(-acc / 3200, -0.6, 0.7);      // lean > 0: to its right side, away from the inside of the bend. nose > 0: it dips
    if (!held) { spring(o, 'lean', wantLean, 260, 15, dt); spring(o, 'nose', wantNose, 240, 16, dt); spring(o, 'long', k.ram > 0 ? 0.2 : k.boosting ? 0.09 : 0, 420, 19, dt); spring(o, 'hit', 0, 520, 15, dt); spring(o, 'head', 0, 160, 9, dt); } spring(o, 'hop', 0, 300, 14, dt); spring(o, 'pop', 0, 240, 13, dt); o.lungeT += dt; o.boom = max(0, o.boom - dt * 4); o.way = (o.way + f * dt) % 1200;
    const b = m.ball, want = k.spin > 0 ? 0 : b.on ? clamp(wrap(atan2(b.y - k.y, b.x - k.x) - k.a), -0.75, 0.75) : k.steer * 0.3; o.turn += (want - o.turn) * (1 - exp(-dt * 9));
    if (k.ramWait <= 0 && !o.ready && live) { o.ready = true; if (k.who === 'person') spark(k.x + c * 38, k.y + s * 38, 30, 0.22, GOLD); }
    if (held || !live || dt <= 0) { if (!live) o.at = null; return; }
    // wheels on the floor: rubber in a slide, and brown where they have been through a pile or a fresh splat of one
    const now = TREAD.map(([x, y]) => [k.x + c * x - s * y, k.y + s * x + c * y]), hard = (k.sliding || k.hand || k.spin > 0) && v > 110;
    for (const [i, w] of now.entries()) {
      for (const p of m.piles) if (p.fall <= 0 && hypot(p.x - w[0], p.y - w[1]) < p.r + 5) { if (o.muck[i] < 0.5) crumbs(w[0], w[1], k.a + PI, 0.6, 3, 200, POO, 0.45); o.muck[i] = 1; }
      if (o.at) { const [px, py] = o.at[i], dx = w[0] - px, dy = w[1] - py, d = hypot(dx, dy); if (d > 60) { o.at[i] = w; continue; } if (d >= 5) { const a = atan2(dy, dx), x = (px + w[0]) / 2, y = (py + w[1]) / 2; if (hard) dab(x, y, 5.2, d, a, 0.36 + 0.2 * clamp(abs(l) / 300, 0, 1), 1); if (o.muck[i] > 0.02) { dab(x, y, 3.9 + 1.3 * rnd(), d * 0.9 + 6, a + R(-0.05, 0.05), 0.5 * o.muck[i] * R(0.5, 1), 0); o.muck[i] = max(0, o.muck[i] - d / 280); } o.at[i] = w; } }
    } if (!o.at) o.at = now.map((w) => w.slice());
    if (hard && (o.puffT -= dt) <= 0) { o.puffT = 0.035; const w = now[(rnd() * 2) | 0], q = clamp(abs(l) / 260, 0.3, 1); puff(w[0], w[1], k.vx * 0.18 + R(-30, 30), k.vy * 0.18 + R(-30, 30), R(0.3, 0.6), 6, 14 + 14 * q, SMOKE, 0.28 + 0.24 * q); }
    if (k.boosting) { if ((o.puffT -= dt) <= 0) { o.puffT = 0.032; puff(k.x - c * 48, k.y - s * 48, k.vx * 0.12 + R(-46, 46), k.vy * 0.12 + R(-46, 46), R(0.4, 0.75), 7, 27, FART, 0.6); } if ((o.lineT -= dt) <= 0) { o.lineT = 0.03; const q = R(-52, 52); streak(k.x - c * R(10, 60) - s * q, k.y - s * R(10, 60) + c * q, atan2(k.vy, k.vx) + PI, R(34, 84), R(2, 3.6), 0.2, WHITE, 0.75); } }
    if (k.spin > 0 && rnd() < dt * 14) puff(k.x + R(-20, 20), k.y + R(-20, 20), R(-60, 60), R(-60, 60), 0.4, 8, 24, SMOKE, 0.4);
  }
  function floor() { /* what was laid is taken by render/paint.js when the next picture is drawn; without pictures (a hidden page, a test that steps many frames) the list simply fills up */ }

  /* ------------------------------------------------------------------ the list, from the floor up */
  const col = [1, 1, 1], tint = (c, k) => { col[0] = c[0] * k; col[1] = c[1] * k; col[2] = c[2] * k; return col; };
  function lay(m, al = 1) {
    L.start(); const z = LAY.z, up = LAY.upright, T = st.clock, b = m.ball, dir = (a) => toA(a);
    { const hx = (MIDX + 24) * z, hy = (MIDY + 24) * z, X = toX(MIDX, MIDY), Y = toY(MIDX, MIDY); if (up) put(X, Y, 5, 0, 0, -hx, hy, 0, null, ONE, 1); else put(X, Y, 5, 0, hx, 0, 0, hy, null, ONE, 1); }
    for (const [i, o] of bowls.entries()) { // the water in the two bowls, and the mark of a shot that is on its way in
      const x = i ? P.L + 29 : -29, X = toX(x, MIDY), Y = toY(x, MIDY), a = 25 * z, c = 63 * z, f = min(1, o.f), l = 1 - 0.35 * sin(min(1, max(0, (gone ? gone.t : 9) - 0.5)) * PI) * (gone && gone.side === i ? 1 : 0); put(X, Y, 6, 0, (up ? c : a) * l, 0, 0, (up ? a : c) * l, null, WATER, 1, o.a, f);
      if (o.glow > 0) { const k = 0.5 + 0.5 * sin(T * 22), q = min(1, o.glow * 3); put(X, Y, 3, 0.10, (up ? 122 : 88) * z, 0, 0, (up ? 88 : 122) * z, null, o.c, q * (0.35 + 0.55 * k)); }
    }
    if (m.phase === 'count' && b.on) { const k = 1 + 0.12 * beat; ring(toX(spot.x, spot.y), toY(spot.x, spot.y), 118 * z * k, (6 + 8 * beat) * z, GOLD, 0.35 + 0.6 * beat); }
    for (const o of lines.a) if (o.on) { const u = o.t / o.life, x = o.x, y = o.y, q = o.len * (0.4 + 0.6 * u); line(toX(x, y), toY(x, y), toX(x + o.dx * q, y + o.dy * q), toY(x + o.dx * q, y + o.dy * q), o.w * z, o.col, o.al * (1 - u)); }
    for (const k of m.karts) if (people.includes(k.i)) own(k, al, z);
    for (const [i, c] of m.cans.entries()) { // beans, or the place where they will be again
      const X = toX(c.x, c.y), Y = toY(c.x, c.y), o = canV[i]; if (!c.on) { put(X, Y, 7, clamp(1 - c.t / 8, 0, 1), 21 * z, 0, 0, 21 * z, null, [0.42, 0.74, 0.50], 0.55, 0.14, 0.25, 0.22, 0.28); continue; } const q = (1 + 0.05 * sin(T * 3.4 + i * 2) + o.pop * 0.7) * z; if (q <= 0.05) continue; pic('can', X + 4 * z, Y + 7 * z, q, 0.3, INK, 0.42, 0, 11); pic('can', X, Y, q, 0.3, ONE, 1, 0, 8); const g = (T * 0.45 + i * 0.27) % 1; if (g < 0.12) glint(X + 11 * z, Y - 12 * z, 17 * z * sin(g / 0.12 * PI), 0, WHITE, 0.9);
    }
    for (const p of m.piles) { const o = piles.get(p.id) || { pic: 'pile0', shade: 0, a: 0, sq: 0 }, X = toX(p.x, p.y), Y = toY(p.x, p.y), u = p.fall / p.full, k = z * 1.06; if (u > 0) { const g = 1 - u; blob(X, Y, (12 + 20 * g) * z, INK, 0.14 + 0.32 * g, 0.55); ring(X, Y, (40 - 13 * g) * z, 3.4 * z, INK, 0.12 + 0.34 * g); continue; } blob(X, Y, 45 * z, CREAM, 0.5, 0.45); pic(o.pic, X + 4 * z, Y + 7 * z, k, o.a, INK, 0.42, 0, 11); const c = cos(o.a), n = sin(o.a), h = 32 * k * (1 + o.sq * 0.7); put(X, Y, 8, 0, c * h, n * h, -n * h, c * h, art.frames[o.pic], SHADES[o.shade], 1); }
    // the ball's streak and shadow
    const bx = mix(b.px, b.x, al), by = mix(b.py, b.y, al), fall = bv.drop > 0 ? clamp(bv.drop / 0.5, 0, 1) ** 2 : 0, bh = fall * 260; if (b.on) {
      const Q = bv.tail, n = Q.length; for (let i = 1; i < n; i++) { const p = Q[i - 1], q = Q[i], v = q[2], k = clamp((v - 430) / 700, 0, 1); if (k <= 0) continue; const u = i / n, X0 = toX(p[0], p[1]), Y0 = toY(p[0], p[1]), X1 = toX(q[0], q[1]), Y1 = toY(q[0], q[1]); line(X0, Y0, X1, Y1, b.r * (0.25 + 0.62 * u) * z, bv.hot > 0.05 ? mixc(CREAM, FIRE, min(1, bv.hot * 1.4)) : CREAM, 0.30 * u * k + (bv.hot > 0.05 ? 0.18 * u : 0)); }
      const s = bv.r * (1 + bh * 0.002) * z; blob(toX(bx, by) + (5 + bh * 0.1) * z, toY(bx, by) + (9 + bh * 0.2) * z, s * 1.22, INK, 0.55 * (1 - fall * 0.6), 0.5);
    }
    for (const k of m.karts) cart(k, kv[k.i], al, z, m, T);
    for (const o of sucks.a) if (o.on) { // a pile on its way into the ball: drawn out towards it, smaller and smaller
      const u = o.t / o.life, e = u * u, x = mix(o.x, bx, e), y = mix(o.y, by, e), a = dir(atan2(by - o.y, bx - o.x)), k = 32 * z * 1.06, sx = k * (1 + 0.9 * sin(u * PI)) * (1 - 0.6 * e), sy = k * (1 - 0.35 * u) * (1 - 0.6 * e), c = cos(a), n = sin(a); put(toX(x, y), toY(x, y), 0, 0, c * sx, n * sx, -n * sy, c * sy, art.frames[o.pic], SHADES[o.shade], 1);
    }
    for (const o of puffs.a) if (o.on) { const u = o.t / o.life; pic('puff', toX(o.x, o.y), toY(o.x, o.y), mix(o.r0, o.r1, ease(u)) / 30 * z, o.a, o.col, o.al * (1 - u) * min(1, u * 8 + 0.4)); }
    L.ball = L.n; theBall(m, bx, by, bh, z); if (st.ball.on && !gone) worth(b, bx, by, bh, z);
    // piles still in the air are above everything that stands on the floor
    for (const p of m.piles) if (p.fall > 0) { const o = piles.get(p.id); if (!o) continue; const u = p.fall / p.full, h = u * u * 330, k = z * (1.06 + u * 0.7); pic(o.pic, toX(p.x, p.y), toY(p.x, p.y) - h * z, k, o.a + u * 2, SHADES[o.shade], clamp((1 - u) * 5, 0, 1)); }
    for (const o of rings.a) if (o.on) { const u = o.t / o.life; ring(toX(o.x, o.y), toY(o.x, o.y), mix(o.r0, o.r1, ease(u)) * z, o.thick * (1 - 0.7 * u) * z, o.col, o.al * (1 - u)); }
    for (const o of bits.a) if (o.on) { const u = o.t / o.life, k = o.k * (1 - 0.75 * u ** 4) * (1 + o.z * 0.003) * z, X = toX(o.x, o.y), Y = toY(o.x, o.y); if (o.z > 40) blob(X + o.z * 0.1 * z, Y + o.z * 0.12 * z, 9 * k, INK, 0.16, 0.2); pic(o.s, X, Y - o.z * 0.45 * z, k, o.a, o.col, u > 0.85 && !o.land ? (1 - u) / 0.15 : 1, o.glow); }
    for (const o of glints.a) if (o.on) { const u = o.t / o.life; glint(toX(o.x, o.y), toY(o.x, o.y), o.r * (0.5 + 0.8 * sin(min(1, u * 1.3) * PI * 0.8)) * z, o.a, o.col, 1 - u * u); }
    for (const k of m.karts) above(k, kv[k.i], al, z, T);
    for (const o of words.a) if (o.on) { const t = o.t, u = t / o.life, k = t < 0.09 ? 0.4 + t / 0.09 * 0.8 : t < 0.2 ? 1.2 - (t - 0.09) * 1.8 : 1, e = ease(min(1, u * (o.big ? 2.2 : 1))), left = o.life - t; word(o.s, toX(mix(o.x, o.tx, e), mix(o.y, o.ty, e)), toY(mix(o.x, o.tx, e), mix(o.y, o.ty, e)) - (o.up * (0.5 + 0.5 * e)) * z, o.size * k * z, left < 0.25 ? left / 0.25 : 1); }
    return L;
  }
  const mixt = [1, 1, 1], mixc = (a, b, t) => { for (let i = 0; i < 3; i++) mixt[i] = a[i] + (b[i] - a[i]) * t; return mixt; };
  const px = (k, al) => mix(k.px, k.x, al), py = (k, al) => mix(k.py, k.y, al), pa = (k, al) => k.pa + wrap(k.a - k.pa) * al;
  /** round the kart of a person: a ring in the team's colour that is also the gauge of the boost */
  function own(k, al, z) { const x = px(k, al), y = py(k, al), X = toX(x, y), Y = toY(x, y), r = 58 * z, c = BRIGHT[k.team], hot = k.boosting; blob(X, Y, r * 1.02, c, 0.20, 0.8); put(X, Y, 7, k.boost / 100, r, 0, 0, r, null, hot ? FIRE : k.boost < KART.boost.least + 3 ? [0.8, 0.3, 0.25] : GOLD, 0.95, 0.075, c[0] * 0.55, c[1] * 0.55, c[2] * 0.55); ring(X, Y, r + 1.8 * z, 2 * z, INK, 0.4); }
  const F = [1, 0], S = [0, 1];
  function cart(k, o, al, z, m, T) {
    const x = px(k, al), y = py(k, al), a = toA(pa(k, al)), c = cos(a), s = sin(a), X = toX(x, y), Y = toY(x, y), pop = max(0.05, 1 + o.pop), hop = max(0, o.hop), sz = z * pop * (1 + hop * 0.12), lunge = o.lungeT < 0.26 ? sin(min(1, o.lungeT / 0.26) * PI) : 0, long = 1 + o.long + 0.10 * lunge, wide = 1 - o.long * 0.55 - 0.05 * lunge, ha = toA(o.ha), hc = cos(ha), hs = sin(ha), h = o.hit, h2 = -0.45 * h;
    // everything on it goes through the same squeeze: flat along the direction it was hit from
    const sx = (u, v) => u - h * (u * hc + v * hs) * hc - h2 * (-u * hs + v * hc) * -hs, sy = (u, v) => v - h * (u * hc + v * hs) * hs - h2 * (-u * hs + v * hc) * hc;
    const part = (n, lx, ly, r, size, tn, kind = 0, alpha = 1, glow = 0, ox = 0, oy = 0) => { const f = art.frames[n], q = f.half * size, cr = cos(r), sr = sin(r), u0 = lx * long, v0 = ly * wide, u1 = cr * q * long, v1 = sr * q * wide, u2 = -sr * q * long, v2 = cr * q * wide, at = (u, v) => [(u * c - v * s) * sz, (u * s + v * c) * sz], p = at(u0, v0), e1 = at(u1, v1), e2 = at(u2, v2); put(X + sx(...p) + ox * z, Y + sy(...p) + oy * z, kind, glow, sx(...e1), sy(...e1), sx(...e2), sy(...e2), f, tn, alpha); };
    const body = 'body' + k.team, far = 1 + hop * 0.8, bx = -o.nose * -1.6 + lunge * 3, by = o.lean * 4.2, w = (((-o.way / 2) | 0) % 3 + 3) % 3, st_ = k.spin > 0 ? sin(T * 20) * 0.6 : k.steer * 0.46;
    part(body, 0, 0, 0, 1.03, INK, 11, 0.46, 0, 6 * far, 10 * far); for (const q of [-22, 22]) part('wheel0', 22, q, st_, 1, INK, 11, 0.4, 0, 5 * far, 8 * far);
    if (k.boosting || o.boom > 0) { const p = k.boosting ? 1 : o.boom; for (const q of [-8.5, 8.5]) part('flame', -58 - 6 * sin(T * 61 + q), q, 0, (0.72 + 0.22 * sin(T * 47 + q * 3)) * p, ONE, 0, 0.95, 0.85); }
    for (const q of [-22.5, 22.5]) { part('wheel' + w, 22, q, st_, 0.92, ONE); part('wheel' + w, -24, q, 0, 1.12, ONE); }
    const ready = clamp(1 - k.ramWait / KART.ram.wait, 0, 1), gl = k.ram > 0 ? 1 : ready >= 1 ? 0.12 : 0; part('bumper', 33 + bx + lunge * 5, by * 0.5, 0, 1, k.ram > 0 ? WHITE : ready >= 1 ? GOLD : mixc([0.42, 0.38, 0.44], [0.72, 0.62, 0.45], ready), 0, 1, gl);
    const squat = 1 + (o.nose < 0 ? o.nose * 0.02 : 0); part(body, bx, by, 0, squat, ONE, 8); const id = k.friend || friends[k.i], hx = -8 + bx * 2.1, hy = by * 2, turn = o.turn + o.head * 0.4 + (k.spin > 0 ? sin(T * 17) * 0.5 : 0);
    part('arms-' + id, hx + 1, by * 1.4, k.steer * 0.14, 1, ONE); part('head-' + id, hx, hy, turn, 1.0, INK, 11, 0.36, 0, 3, 5); part('head-' + id, hx, hy, turn, 1.0 + hop * 0.05, ONE);
    if (k.ram > 0 || lunge > 0.02) { const q = lunge; glint(X + sx(c * 42 * z, s * 42 * z), Y + sy(c * 42 * z, s * 42 * z), 40 * q * z, 0.4, WHITE, 0.95); } void F; void S; void m;
  }
  /** what must be seen over everything: stars round somebody who was spun, and who is who when there are several people */
  function above(k, o, al, z, T) {
    const X = toX(px(k, al), py(k, al)), Y = toY(px(k, al), py(k, al)); if (k.spin > 0) for (let i = 0; i < 4; i++) { const a = T * 7 + i * PI / 2, f = i & 1; pic(f ? 'fly' : 'star', X + cos(a) * 38 * z, Y + sin(a) * 26 * z - 16 * z, (f ? 0.95 : 0.62) * z, f ? a + PI / 2 : T * 5, ONE, min(1, k.spin * 5), 0.25); }
    const n = people.indexOf(k.i); if (n >= 0 && people.length > 1) { const y = Y - 60 * z; blob(X, y, 19 * z, tint(TEAM[k.team], 0.62), 0.92, 0.86); word('P' + (n + 1), X, y, 23 * z, 1); }
  }
  /** what the ball is worth, on it, always upright: it jumps when that changes, and is never too small to read on a phone */
  function worth(b, bx, by, bh, z) { const n = st.shown = pointsOf(b.s), size = max(35, bv.r * 1.08) * (1 + max(-0.4, bv.pop) * 0.9) * z; word(String(n), toX(bx, by), toY(bx, by) - bh * z, size, 0.96); }
  function theBall(m, bx, by, bh, z) {
    const o = st.ball, b = m.ball; let x = bx, y = by, r = bv.r, sq = bv.sq, sa = bv.sa; o.on = b.on; o.dark = 0; o.al = 1; if (!b.on) { // down the drain: carried on by its own speed, round and round, and gone
      if (!gone || gone.t > 1.15) return; const g = gone, t = g.t, d = g.side ? 1 : -1, cx = MIDX + d * (MIDX + 31), in_ = ease(min(1, t / 0.30)), u = clamp((t - 0.22) / 0.9, 0, 1), an = d * (2 + u * 15), q = 26 * (1 - u); o.on = true; x = mix(g.x, cx + cos(an) * q * 0.45, in_); y = mix(g.y, MIDY + sin(an) * q * 1.5, in_); r = g.r * mix(1, 0.86, in_) * (1 - 0.86 * u * u); o.dark = 0.72 * u * u; sq = 0; o.al = 1 - clamp((t - 1.05) / 0.1, 0, 1); roll(bv.rot, 3, 2, 30); }
    const v = b.on ? hypot(b.vx, b.vy) : 0, st1 = clamp((v - 380) / 1000, 0, 1) * 0.17, h = r * 1.34 * z * (1 + bh * 0.0012), X = toX(x, y), Y = toY(x, y) - bh * z; let xx = 1, xy = 0, yy = 1;
    // squashed by sq along sa, then drawn out along its flight
    const by1 = (k, a) => { const c = cos(a), s = sin(a), p = 1 - k, q = 1 + k * 0.55, A = p * c * c + q * s * s, B = (p - q) * c * s, D = p * s * s + q * c * c, X1 = xx * A + xy * B, X2 = xx * B + xy * D, Y2 = xy * B + yy * D; xx = X1; xy = X2; yy = Y2; }; if (sq) by1(sq, toA(sa)); if (st1 && abs(sq) < 0.2) by1(-st1 * (1 - abs(sq) * 4), toA(atan2(b.vy, b.vx)));
    o.x = X; o.y = Y; o.r = h / 1.34; o.a = xx * h; o.b = xy * h; o.c = xy * h; o.d = yy * h; const s = pointsShown(b); o.base = 0.965 - 0.115 * s; o.skin = 0.10 + 0.26 * s; o.glow = b.on && pointsOf(b.s) >= 4 ? 0.55 : 0; let n = 0;
    for (const l of bv.lumps) { const g = ease(l.t), q = o.base - (l.c === 3 ? 0.02 : 0.10) + 0.10 * (1 - g); o.L[n * 4] = l.d[0] * q; o.L[n * 4 + 1] = l.d[1] * q; o.L[n * 4 + 2] = l.d[2] * q; o.L[n * 4 + 3] = l.size * (0.72 + 0.28 * s) * g; o.C[n] = l.c; n++; } o.n = n;
    const M = bv.rot, Q = o.R; if (LAY.upright) for (let j = 0; j < 3; j++) { Q[j] = M[3 + j]; Q[3 + j] = -M[j]; Q[6 + j] = M[6 + j]; } else for (let i = 0; i < 9; i++) Q[i] = M[i];
  }
  const pointsShown = (b) => clamp((b.on ? b.s : bv.n) / 10, 0, 1);

  return Object.assign(st, {
    step, lay, resize() {}, bv, kv, view: VIEW,
    /** nothing moves any more: the match is over and the result is on the screen */
    settle() { for (const s of all) for (const o of s.a) o.on = false; Object.assign(cam, { x: 0, y: 0, z: 0, xV: 0, yV: 0, zV: 0, amp: 0 }); st.cam.x = st.cam.y = 0; st.cam.z = 1; st.hold = 0; st.flash.a = 0; fl.t = fl.life; bv.sq = bv.sqV = bv.pop = bv.popV = 0; for (const o of kv) o.hop = o.hopV = o.hit = o.hitV = o.pop = o.popV = 0; for (const b of bowls) b.f = b.glow = 0; party = 0; },
  });
}
