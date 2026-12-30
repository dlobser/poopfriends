// Don't Step In It: what is on the screen and when. Reads the run, writes a list of sprites in SHEET units in the order they are drawn. Nothing is made anew
// after the first second: the items, the bits and the words are kept and used again (HEAT).
import { TUNE as T, LAY, FOODS, PLAYER_COLORS, place } from '../core/catalog.js';
import { STRIDE, WAYS, STEPS, S as PX } from '../art/sheet.js';
import { TRIP } from '../game/field.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), BITS = 150, WORDS = 8, FLIES = 7;
const BALL = [0.8, 0.66, 0.6], WHITE = [1, 1, 1], BLACK = [0.07, 0.02, 0.09], POO = [0.56, 0.32, 0.13], POO2 = [0.34, 0.16, 0.12], WATER = [0.62, 0.86, 0.96], RED = [1, 0.12, 0.1], HOT = [1, 0.62, 0.2], GOLD = [1, 0.82, 0.28], PAPER = [1, 0.98, 0.93], BLUE = [0.4, 0.75, 0.9], GREEN = [0.75, 0.9, 0.35];

export function createStage({ run, half }) {      // half(name): half the size of a sprite, floor units
  const st = { items: [], itemN: 0, flash: { r: 0, g: 0, b: 0, a: 0 }, events: [], state: { busy: false }, sheets: [null, null], words: null, feet: false };
  const bits = [], words = [], flies = [], look = run.friends.map(() => ({ red: 0, squash: 0, spin: 0, eatT: 9, shake: 0 })), rings = run.friends.map((_, p) => PLAYER_COLORS[p].map((c) => Math.min(1, c / 255 * 1.1))), order = [];
  for (let i = 0; i < BITS; i++) bits.push({ on: false, s: 'bit', x: 0, y: 0, vx: 0, vy: 0, t: 0, life: 1, k: 1, r: 1, g: 1, b: 1, z: 0, vz: 0, grow: 0, a: 0, w: 0, g0: 0 }); for (let i = 0; i < WORDS; i++) words.push({ on: false, s: '', x: 0, y: 0, t: 0, life: 1, size: 1, rise: 0 }); for (let i = 0; i < FLIES; i++) flies.push({ on: false, x: 0, y: 0, a: i, t: i * 0.7, hx: 0, hy: 0 });
  let bi = 0, clock = 0, seed = 7, flashT = 0, flyT = 0; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, R = (a, b) => a + (b - a) * rnd(), X = (x) => LAY.x + x * LAY.z, Y = (y) => LAY.y + y * LAY.z;

  function put(s, x, y, a, b, c, d, col, al, soft = 0) { const it = st.items[st.itemN] || (st.items[st.itemN] = { s: '', x: 0, y: 0, a: 0, b: 0, c: 0, d: 0, r: 1, g: 1, bl: 1, al: 1, soft: 0, f: null, u: 1, v: 1 }); st.itemN++; it.s = s; it.x = x; it.y = y; it.a = a; it.b = b; it.c = c; it.d = d; it.r = col[0]; it.g = col[1]; it.bl = col[2]; it.al = al; it.soft = soft; return it; }
  /** a picture at a place on the floor, k times its size, turned by a */
  function pic(s, x, y, k, a = 0, col = WHITE, al = 1) { const h = half(s) * k * LAY.z, c = Math.cos(a) * h, n = Math.sin(a) * h; put(s, X(x), Y(y), c, n, -n, c, col, al); }
  /** soft shadow: w, h half sizes */
  const shade = (x, y, w, h, al = 0.32) => put('.blob', X(x), Y(y), w * LAY.z, 0, 0, h * LAY.z, BLACK, al, 0.25);
  function bit(s, x, y, vx, vy, life, k, col, vz = 0, grow = 0) { const b = bits[bi]; bi = (bi + 1) % BITS; b.on = true; b.s = s; b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.t = 0; b.life = life; b.k = k; b.r = col[0]; b.g = col[1]; b.b = col[2]; b.z = 0; b.vz = vz; b.grow = grow; b.a = rnd() * TAU; b.w = R(-4, 4); return b; }
  const burst = (s, x, y, n, v, k, col, a = 0, wide = Math.PI, up = 200) => { for (let i = 0; i < n; i++) { const q = a + R(-wide, wide), u = v * R(0.3, 1); bit(s, x, y, Math.cos(q) * u, Math.sin(q) * u, R(0.3, 0.7), k * R(0.5, 1.1), col, R(0.3, 1) * up); } };
  function word(s, x, y, size, life, rise = 40) { let w = words[0]; for (const o of words) { if (!o.on) { w = o; break; } if (o.t > w.t) w = o; } w.on = true; w.s = '#' + s; w.size = size * (LAY.upright ? 1.15 : 1); const at = st.words && st.words[w.s], hw = at ? at.hw * w.size : 60; w.x = clamp(x, hw, Math.max(hw, run.w - hw)); w.y = clamp(y, 20, run.h - 20); for (let n = 0; n < 3; n++) for (const o of words) if (o !== w && o.on && o.t < 0.7 && Math.abs(o.x - w.x) < 170 && Math.abs(o.y - w.y) < 50) w.y = o.y > 80 ? o.y - 54 : o.y + 54; w.life = life; w.t = 0; w.rise = rise; }
  const call = (s, size, life) => word(s, (run.room.x0 + run.room.x1) / 2, (run.room.y0 + run.room.y1) / 2 - 150, size, life, 0), flash = (c, a) => { st.flash.r = c[0]; st.flash.g = c[1]; st.flash.b = c[2]; flashT = a; }, poo = (p) => (p ? POO2 : POO), butt = (f, d = 34) => [f.x - Math.cos(f.a) * d, f.y - Math.sin(f.a) * d];

  const ON = {
    count: (e) => call(String(e.n), 170, 0.9), go: () => call('Go!', 150, 0.8),
    eat: (e) => { const l = look[e.p]; l.eatT = 0; l.squash = 1; burst('bit', e.x, e.y, 6, 190, 0.5, GOLD); const s = FOODS[e.kind].say; if (s) word(s, e.x, e.y - 118, 58, 1.2); if (e.kind === 'chili') flash(HOT, 0.25); }, kick: (e) => { word(FOODS.soap.say, e.x, e.y - 118, 58, 0.9); burst('bub', e.x, e.y, 9, 260, 0.7, WHITE); },
    points: (e) => { if (e.say === '+') word('+' + e.v, e.x, e.y - 72, 46 + Math.min(20, e.v / 4), 0.8); else { word(e.say, e.x, e.y - 104, 50, 1.1); } },
    letgo: (e) => { const f = run.friends[e.p], [x, y] = butt(f); look[e.p].squash = 1.4; for (let i = 0; i < 3 + e.k * 6; i++) bit('puff', x + R(-8, 8), y + R(-8, 8), -Math.cos(f.a) * R(40, 240), -Math.sin(f.a) * R(40, 240), R(0.35, 0.7), 0.3 + 0.35 * e.k, WHITE, 0, 1.2); if (e.k > 0.35) word('Pffft', x, y - 60, 40, 0.6); },
    burst: (e) => { const f = run.friends[e.p], [x, y] = butt(f); word('Too late!', f.x, f.y - 116, 62, 1.2); burst('bit', x, y, 24, 420, 0.9, poo(e.p), f.a + Math.PI, 1.6, 330); look[e.p].squash = 2; }, boulder: (e) => { const f = run.friends[e.p]; word('Clunk', f.x, f.y - 116, 60, 1.1); look[e.p].squash = 2; },
    lump: (e) => burst('bit', e.x, e.y, 5 + (e.r / 5 | 0), 180, 0.7, poo(e.p)),
    slip: (e) => { const f = run.friends[e.p], c = e.cause; look[e.p].spin = 1; burst('bit', e.x, e.y, c === 'wall' ? 3 : 16, 380, 0.8, c === 'wall' ? WHITE : poo(c === 'theirs' ? 1 - e.p : e.p), f.a, 1.1); word(c === 'wall' || c === 'robot' ? 'Bonk!' : c === 'ball' ? 'Yuck!' : 'Slip!', e.x, e.y - 118, 70, 1); flash(RED, 0.22); bit('shoe', e.x, e.y - 20, -Math.cos(f.a) * 160 + R(-60, 60), -Math.sin(f.a) * 160 + R(-60, 60), 0.9, 0.9, rings[e.p], 420); },
    down: (e) => { burst('bit', e.x, e.y, 26, 460, 1, poo(e.p)); flash(RED, 0.35); }, blast: (e) => { word('Boom!', e.x, e.y - 90, 90, 1); flash(GREEN, 0.18); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; bit('puff', e.x + Math.cos(a) * 40, e.y + Math.sin(a) * 40, Math.cos(a) * 330, Math.sin(a) * 330, R(0.45, 0.8), 0.6, WHITE, 0, 1.6); } burst('bit', e.x, e.y, 22, 700, 0.9, POO); },
    bell: () => call('Mop!', 130, 1.5), banked: (e) => { const r = run.room, v = e.side % 2 === 0; for (let i = 0; i < 26; i++) { const u = rnd(), x = v ? (e.side ? r.x0 : r.x1) : r.x0 + (r.x1 - r.x0) * u, y = v ? r.y0 + (r.y1 - r.y0) * u : e.side === 1 ? r.y1 : r.y0, a = [Math.PI, -Math.PI / 2, 0, Math.PI / 2][e.side] + R(-1, 1); bit(rnd() < 0.5 ? 'bub' : 'bit', x, y, Math.cos(a) * R(60, 330), Math.sin(a) * R(60, 330), R(0.4, 0.9), R(0.5, 1), rnd() < 0.5 ? WATER : POO, R(80, 320)); } },
    squeeze: () => {}, ping: (e) => burst('bub', e.x, e.y, 8, 260, 0.7, WHITE), pop: (e) => burst('bub', e.x, e.y, 14, 300, 0.8, WHITE), dirty: (e) => { word('Yuck!', e.x, e.y - 60, 50, 0.9); burst('bit', e.x, e.y, 10, 260, 0.7, POO); }, bonk: (e) => burst('bit', e.x, e.y, 5, 150, 0.6, POO), rest: (e) => burst('bit', e.x, e.y, 8, 170, 0.7, POO), carried: (e) => burst('foam', e.x, e.y, 6, 200, 0.4, WHITE),
    bump: (e) => { burst('star', e.x, e.y - 30, 5, 260, 0.4, GOLD); }, soaped: (e) => burst('bub', e.x, e.y, 10, 300, 0.7, WHITE), munch: (e) => burst('bit', e.x, e.y, 6, 140, 0.6, POO), gone: (e) => burst('bub', e.x, e.y, 3, 70, 0.4, WHITE),
    round: (e) => call(e.winner < 0 ? 'Nobody wins!' : (st.names ? st.names[e.winner] : 'Someone') + ' wins!', 92, 2.2), deal: () => { for (const b of bits) b.on = false; for (const f of flies) f.on = false; },
  };

  /* ---- a friend */
  function sprite(p, f, frame, al, tint, k, sq) {
    if (!frame) return; const s = LAY.z / PX, w = frame[2] * s, h = frame[3] * s * sq, l = look[p], jx = l.shake ? Math.sin(clock * 71 + p) * l.shake * 2.6 * LAY.z : 0, sw = w * (1 + (1 - sq) * 0.7), y = Y(f.y) + 7 * LAY.z - frame[5] * s * sq; const it = put(p ? '@1' : '@0', X(f.x) + jx + (frame[2] / 2 - frame[4]) * s * (sw / w), y + h / 2, sw / 2, 0, 0, h / 2, tint, al, k); it.f = frame;
  }
  function friend(p) {
    const f = run.friends[p], sh = st.sheets[p], l = look[p], fr = sh && sh.frames; if (!fr) { put('.blob', X(f.x), Y(f.y) - 30, 22, 0, 0, 34, rings[p], 1, 0.9); return; } const way = ((Math.round(f.a / TAU * WAYS) % WAYS) + WAYS) % WAYS, blink = f.grace > 0 && f.skid <= 0 && f.state === 'go' && run.state.phase === 'play' && f.carry <= 0 && Math.sin(clock * 34) > 0.2;
    let sq = 1; if (l.squash > 0) sq = 1 + Math.sin(l.squash * 9) * 0.09 * l.squash; const al = blink ? 0.45 : 1;
    if (f.state === 'down') { sprite(p, f, fr.down[0][f.stateT < 0.25 ? 0 : 1], 1, WHITE, 0, 1); return; }
    if (run.state.phase === 'count') { sprite(p, f, fr.idle[((Math.round(f.a / TAU * 4) % 4) + 4) % 4][0], 1, WHITE, 0, 1 + 0.02 * Math.sin(clock * 5)); return; }
    if (run.state.phase === 'fall' && f.state === 'go' && run.friends.length > 1 && run.state.winner === p) { sprite(p, f, fr.cheer[0][(clock * 5.3 | 0) % 4], 1, WHITE, 0, 1); return; }
    if (f.skid > 0 || f.carry > 0) { sprite(p, f, fr.slip[((Math.round(f.a / TAU * 8) % 8) + 8) % 8][(clock * 7 | 0) % 2], al, WHITE, 0, 1); return; }
    const phase = f.s / STRIDE % 1; if (f.holding) sprite(p, f, fr.hold[way][(phase * 4 | 0) % 4], al, RED, 0.16 + 0.5 * clamp(f.hold / T.hold.max, 0, 1), 1 - 0.1 * f.hold / T.hold.max); else sprite(p, f, fr.walk[way][(phase * STEPS | 0) % STEPS], al, f.cheese > 0 ? GOLD : f.chili > 0 ? HOT : RED, f.chili > 0 ? 0.35 : f.cheese > 0 ? 0.25 : l.red, sq);
  }
  function under(p) {      // on the floor under a friend: the circle that can step in it, and what is building up
    const f = run.friends[p], z = LAY.z, c = rings[p]; if (f.state !== 'go') { shade(f.x, f.y, 40, 20); return; } shade(f.x, f.y + 1, 24, 17, 0.36); put('.ring', X(f.x), Y(f.y), (T.feet + 4) * z, 0, 0, (T.feet + 4) * z, c, 0.95, 0.26);
    if (st.feet) put('.ring', X(f.x), Y(f.y), T.feet * z, 0, 0, T.feet * z, WHITE, 1, 0.12);
    const k = f.holding ? f.hold / T.hold.max : f.cheese > 0 ? f.cheese / T.cheese : f.beans > 0 ? 1 - f.beans / T.beans : f.chili > 0 ? f.chili / T.chili : f.prunes > 0 ? f.prunes / T.prunes : f.paper > 0 ? f.paper / T.paper : -1; if (k >= 0) { const q = f.holding ? (k > 0.75 && Math.sin(clock * 40) > 0 ? WHITE : RED) : f.cheese > 0 ? GOLD : f.beans > 0 ? GREEN : f.chili > 0 ? HOT : f.prunes > 0 ? POO : PAPER; put('.blob', X(f.x), Y(f.y), 40 * z, 0, 0, 40 * z, BLACK, 0.22, 0.7); put('.arc', X(f.x), Y(f.y), 38 * z, 0, 0, 38 * z, q, 1, k); }
  }
  function above(p) { const f = run.friends[p]; if (f.state !== 'go') return; const h = f.y - 78; if (f.beans > 0) pic('beans', f.x + 40, h, 0.62 + 0.12 * Math.sin(clock * 24), Math.sin(clock * 30) * 0.2); else if (f.cheese > 0 && f.cheese < 1.5) pic('cheese', f.x + 40, h, 0.6 + 0.14 * Math.sin(clock * 26), Math.sin(clock * 30) * 0.2); }

  function robot(o) {
    const d = o.dirty > 0, w = Math.sin(clock * (d ? 40 : 20)) * 0.03; shade(o.x + 4, o.y + 7, 40, 38, 0.36); pic('robot', o.x, o.y, 1, 0, WHITE); pic('robotface', o.x, o.y, 1, o.a + w, WHITE); pic('lamp', o.x, o.y, d ? 1.15 : 0.9, 0, d ? (Math.sin(clock * 16) > -0.2 ? RED : [0.5, 0.05, 0.05]) : [0.4, 0.95, 0.5]); if (d) put('.blob', X(o.x), Y(o.y), 58 * LAY.z, 0, 0, 58 * LAY.z, RED, 0.24 + 0.1 * Math.sin(clock * 16), 0);
  }
  function beetle(b) {
    const o = b.ball, still = b.state === 'push' && b.wait > 0; if (o) { const z = o.r / 21; shade(o.x + 3, o.y + 6, o.r * 1.15, o.r, 0.4); pic('ball', o.x, o.y, z, 0, BALL); pic('ballbits', o.x + Math.cos(b.a) * Math.sin(o.spin) * o.r * 0.55, o.y + Math.sin(b.a) * Math.sin(o.spin) * o.r * 0.55, z * (0.75 + 0.25 * Math.cos(o.spin)), b.a, WHITE, Math.cos(o.spin) > -0.3 ? 1 : 0); }
    shade(b.x + 2, b.y + 5, 26, 20, 0.34); pic('beetle' + (still ? 0 : (clock * 11 | 0) % 2), b.x, b.y, 1, b.state === 'push' ? b.a + Math.PI : b.a + Math.sin(clock * 18) * 0.05);
  }
  function food(o) { const t = o.t, k = t < 0.35 ? 1.25 * Math.sin(Math.min(1, t / 0.35) * 2.2) : 1 + 0.05 * Math.sin(clock * 5 + o.id), end = o.stay - t; if (end < 3 && Math.sin(clock * 18) > 0.45) return; put('.blob', X(o.x), Y(o.y), 46 * LAY.z, 0, 0, 46 * LAY.z, WHITE, 0.55, 0.45); if (o.kind !== 'corn') put('.ring', X(o.x), Y(o.y), 45 * LAY.z, 0, 0, 45 * LAY.z, rings[0], 0.75, 0.09); shade(o.x + 3, o.y + 8, 27 * k, 22 * k, 0.3); pic(o.kind, o.x, o.y - 3 - 3 * Math.abs(Math.sin(clock * 2.6 + o.id)), 1.12 * k); }

  function mop() {
    const m = run.mop, r = run.room; if (!m.phase) return; const a = [0, Math.PI / 2, Math.PI, -Math.PI / 2][m.side], v = m.dx !== 0, cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
    if (m.phase === 'warn') { const k = Math.sin(clock * 9), base = m.side === 0 ? r.x0 : m.side === 1 ? r.y0 : m.side === 2 ? r.x1 : r.y1, d = 60 + 16 * k, n = v ? 3 : LAY.upright ? 3 : 5; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, x = v ? base + m.dx * d : r.x0 + (r.x1 - r.x0) * u, y = v ? r.y0 + (r.y1 - r.y0) * u : base + m.dy * d; pic('arrow', x + 3, y + 5, 1.05, a, BLACK, 0.4); pic('arrow', x, y, 1.05, a, BLUE); } 
      put('.line', X(v ? base : cx), Y(v ? cy : base), v ? 0 : (r.x1 - r.x0) / 2 * LAY.z, v ? (r.y1 - r.y0) / 2 * LAY.z : 0, v ? -26 * LAY.z : 0, v ? 0 : 26 * LAY.z, BLUE, 0.45 + 0.25 * k, 14); pic('bell', cx, cy + 66, 1.1 + 0.06 * k, Math.sin(clock * 22) * 0.35 * Math.max(0, 1 - m.t / 2)); return; }
    // the wave: foam in front, water behind it, thinning out; the mop pushes
    const len = v ? r.y1 - r.y0 : r.x1 - r.x0, deep = Math.min(250, Math.abs(m.pos - m.from)), px = v ? m.pos : cx, py = v ? cy : m.pos, bx = px - m.dx * deep / 2, by = py - m.dy * deep / 2, z = LAY.z, it = put('.water', X(bx), Y(by), m.dx * deep / 2 * z, m.dy * deep / 2 * z, -m.dy * len / 2 * z, m.dx * len / 2 * z, WATER, 0.78, clock); it.u = deep; it.v = len;
    const load = Math.min(1, m.total / 900); put('.line', X(px - m.dx * 10), Y(py - m.dy * 10), v ? 0 : len / 2 * z, v ? len / 2 * z : 0, v ? -34 * z : 0, v ? 0 : 34 * z, POO, 0.3 + 0.6 * load, len / 68);
    const n = Math.ceil(len / 44); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n - 0.5, w = 12 * Math.sin(clock * 13 + i * 1.9), x = px + (v ? w : u * len), y = py + (v ? u * len : w); pic('foam', x, y, 0.8 + 0.14 * Math.sin(i * 2.3 + clock * 8), i * 1.3 + clock, WHITE, 1); if (load > 0.1 && i % 2) pic('ball', x + m.dx * 12, y + m.dy * 12, 0.5 + 0.5 * load, i, WHITE); }
    for (let i = 0, q = Math.max(1, Math.round(len / 330)); i < q; i++) { const u = (i + 0.5) / q - 0.5 + 0.03 * Math.sin(clock * 11 + i), x = px - m.dx * 82 + (v ? 0 : u * len), y = py - m.dy * 82 + (v ? u * len : 0); pic('mop', x, y, 1.35, a); }
  }
  /** flies like what is old: they look for it now and then */
  function flying(dt) {
    if ((flyT -= dt) <= 0) { flyT = 0.8; const F = run.field; for (const f of flies) { if (f.on && F.muck(f.hx, f.hy)) continue; f.on = false; for (let k = 0; k < 5; k++) { const x = R(0, run.w), y = R(0, run.h), i = F.at(x, y); if (F.amt[i] >= TRIP && !F.wet[i] && !F.paper[i]) { f.on = true; f.hx = x; f.hy = y; f.x = x; f.y = y - 60; break; } } } }
    for (const f of flies) if (f.on) { f.t += dt; f.x = f.hx + 26 * Math.sin(f.t * 2.9 + f.a) + 9 * Math.sin(f.t * 11); f.y = f.hy - 24 + 15 * Math.cos(f.t * 3.7 + f.a * 2) + 6 * Math.cos(f.t * 13); }
  }

  const sort = (a, b) => a.y - b.y, slot = []; const ask = (kind, y, o, p = 0) => { const q = slot[order.length] || (slot[order.length] = { kind: 0, y: 0, o: null, p: 0 }); q.kind = kind; q.y = y; q.o = o; q.p = p; order.push(q); };
  function build() {
    st.itemN = 0; const z = LAY.z; put('.muck', X(run.w / 2), Y(run.h / 2), run.w / 2 * z, 0, 0, run.h / 2 * z, WHITE, 1); for (const o of run.food) food(o); for (let p = 0; p < run.friends.length; p++) under(p); order.length = 0;
    for (let p = 0; p < run.friends.length; p++) ask(0, run.friends[p].y, null, p); if (run.robot) ask(1, run.robot.y, run.robot); if (run.beetle) ask(2, run.beetle.y, run.beetle); for (const s of run.soaps) ask(3, s.y, s); order.sort(sort);
    for (const q of order) { if (q.kind === 0) friend(q.p); else if (q.kind === 1) robot(q.o); else if (q.kind === 2) beetle(q.o); else { shade(q.o.x + 3, q.o.y + 7, 25, 17, 0.35); pic('soap', q.o.x, q.o.y, 1.1, Math.atan2(q.o.vy, q.o.vx)); } }
    for (let p = 0; p < run.friends.length; p++) above(p); mop();
    for (const f of flies) if (f.on) { shade(f.x, f.y + 26, 5, 3, 0.25); pic('fly', f.x, f.y, 1 + 0.14 * Math.sin(f.t * 60), f.t * 2.9); }
    for (const b of bits) if (b.on) { const u = b.t / b.life; b.g0 = b.k * (b.grow ? 0.5 + b.grow * u : u < 0.1 ? u * 10 : 1 - Math.max(0, u - 0.6) * 1.8); const s = b.s, h = half(s) * b.g0 * z, c = Math.cos(b.a) * h, n = Math.sin(b.a) * h, it = put(s, X(b.x), Y(b.y - b.z), c, n, -n, c, WHITE, b.grow ? 1 - u : 1); it.r = b.r; it.g = b.g; it.bl = b.b; }
    for (const w of words) if (w.on) { const at = st.words && st.words[w.s]; if (!at) continue; const u = w.t / w.life, k = w.size * z * (u < 0.14 ? 0.5 + u / 0.14 * 0.62 : u < 0.24 ? 1.12 - (u - 0.14) * 1.2 : 1), al = u > 0.78 ? (1 - u) / 0.22 : 1; put(w.s, X(w.x), Y(w.y - w.rise * u), at.hw * k, 0, 0, at.hh * k, WHITE, al); }
  }
  return Object.assign(st, {
    resize() { place(run.upright); }, settle() { for (const b of bits) b.on = false; for (const w of words) w.on = false; flashT = 0; st.flash.a = 0; build(); }, skip() {},
    step(dt) {
      clock += dt; st.events.length = 0; for (const e of run.events) { const f = ON[e.type]; if (f) f(e); } flashT = Math.max(0, flashT - dt * 1.2); st.flash.a = flashT;
      for (let p = 0; p < run.friends.length; p++) { const f = run.friends[p], l = look[p]; l.squash = Math.max(0, l.squash - dt * 2.4); l.shake = f.holding ? 0.3 + 1.3 * f.hold / T.hold.max : f.beans > 0 ? 1.4 - f.beans * 0.5 : f.cheese > 0 && f.cheese < 1.5 ? 1 : 0; l.red = 0;
        if (f.state === 'go' && run.state.phase === 'play') { if (f.chili > 0 && rnd() < dt * 40) { const [x, y] = butt(f, R(-6, 30)); bit('flame', x + R(-9, 9), y + R(-9, 9), -Math.cos(f.a) * 30, -Math.sin(f.a) * 30, R(0.25, 0.5), R(0.6, 1), WHITE, 90).a = R(-0.3, 0.3); } if (f.prunes > 0 && rnd() < dt * 22) { const [x, y] = butt(f); bit('bit', x, y, -Math.cos(f.a + R(-0.9, 0.9)) * 170, -Math.sin(f.a + R(-0.9, 0.9)) * 170, 0.35, 0.45, POO, 160); } if (f.holding && rnd() < dt * (4 + 14 * f.hold)) bit('bub', f.x + R(-16, 16), f.y - 70, R(-90, 90), R(-60, 20), 0.35, 0.35, BLUE, 120); if (f.skid > 0 && rnd() < dt * 34) burst('bit', f.x, f.y, 1, 240, 0.6, poo(p), f.a, 0.8); if (f.boostT > 0 && rnd() < dt * 26) { const [x, y] = butt(f); bit('puff', x, y, R(-20, 20), R(-20, 20), 0.4, 0.22, WHITE, 0, 1); } } }
      for (const b of bits) if (b.on) { b.t += dt; if (b.t >= b.life) { b.on = false; continue; } b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt; const e = Math.exp(-dt * 2.4); b.vx *= e; b.vy *= e; if (b.vz || b.z > 0) { b.vz -= 1100 * dt; b.z += b.vz * dt; if (b.z < 0) { b.z = 0; b.vz = 0; b.vx *= 0.3; b.vy *= 0.3; } } }
      for (const w of words) if (w.on && (w.t += dt) >= w.life) w.on = false; flying(dt); build();
    },
  });
}
