// Bowl Patrol: what is on the screen and when. Reads the run, writes a list of sprites in SHEET units in the order they are drawn. Nothing is made anew
// after the first second: the items, the bits and the words are kept and used again (HEAT).
import { TUNE as T, LAY, VIEW, BOWL, POOPS, PLAYER_COLORS, place, slotAt } from '../core/catalog.js';
import { launch } from '../game/index.js';
import { S as PX } from '../art/sheet.js';
import { MOUTH } from '../art/things.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), BITS = 170, WORDS = 12, SPOTS = 34, CLOUD = [[0.66, 0.41, 0.18], [0.73, 0.48, 0.22], [0.6, 0.36, 0.15]], TRAIL = [1, 0.34, 0.3];
const WHITE = [1, 1, 1], DENT = [0.78, 0.58, 0.42], BLACK = [0.07, 0.02, 0.09], POO = [0.56, 0.32, 0.13], POOD = [0.4, 0.22, 0.1], WATER = [0.35, 0.8, 0.9], RED = [1, 0.16, 0.14], GOLD = [1, 0.82, 0.28], GREEN = [0.35, 0.95, 0.45], PALE = [1, 0.98, 0.9], GREY = [0.55, 0.52, 0.6], INSIDE = [0.7, 0.76, 0.77], DRIP = [[-50, 30, 10], [-31, 58, 7], [-6, 40, 13], [17, 66, 8], [44, 36, 11]];
const MURK = [[0.3, 0.75, 0.82], [0.42, 0.55, 0.38], [0.48, 0.37, 0.18], [0.36, 0.21, 0.09]], READY = ['', '', '#Cannon ready', '#Floater ready'], ICON = [['bomb', 0.98], ['handful', 1.02], ['cannon', 0.92], ['floater', 0.56]];
const MANY = ['', '', 'Double!', 'Triple!', 'Four!', 'Five!', 'Six!'];
const UPRIGHT = { plunger: 0.35, duck: 0.45, ball: 1 };      // some things only rock

export function createStage({ run, half }) {      // half(name): half the size of a sprite, room units
  const st = { items: [], itemN: 0, flash: { r: 0, g: 0, b: 0, a: 0 }, events: [], state: { busy: false }, sheets: [null, null], words: null, touch: false, armed: 0, caps: [null, null] };
  const bits = [], words = [], spots = [], look = run.players.map(() => ({ push: 0, kick: 0, slot: [1, 0, 0, 0], ready: 0, readyS: 0, cheer: 0 })), rings = run.players.map((_, p) => PLAYER_COLORS[p].map((c) => Math.min(1, c / 255 * 1.1)));
  for (let i = 0; i < BITS; i++) bits.push({ on: false, s: 'bit', x: 0, y: 0, vx: 0, vy: 0, t: 0, life: 1, k: 1, r: 1, g: 1, b: 1, a: 0, w: 0, grow: 0, fall: 0, g0: 0 }); for (let i = 0; i < WORDS; i++) words.push({ on: false, s: '', x: 0, y: 0, t: 0, life: 1, size: 1, rise: 0 }); for (let i = 0; i < SPOTS; i++) spots.push({ on: false, x: 0, y: 0, k: 1, sq: 1, a: 0, t: 0, dark: 0 });
  let bi = 0, si = 0, clock = 0, seed = 7, flashT = 0; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, R = (a, b) => a + (b - a) * rnd(), X = (x) => LAY.x + x * LAY.z, Y = (y) => LAY.y + y * LAY.z, room = run.room, rim = room.floor - BOWL.rim;

  function put(s, x, y, a, b, c, d, col, al, soft = 0) { const it = st.items[st.itemN] || (st.items[st.itemN] = { s: '', x: 0, y: 0, a: 0, b: 0, c: 0, d: 0, r: 1, g: 1, bl: 1, al: 1, soft: 0, f: null, u: 1, v: 1 }); st.itemN++; it.s = s; it.x = x; it.y = y; it.a = a; it.b = b; it.c = c; it.d = d; it.r = col[0]; it.g = col[1]; it.bl = col[2]; it.al = al; it.soft = soft; return it; }
  /** a picture at a place in the room, k times its size, turned by a, squeezed by sq */
  function pic(s, x, y, k, a = 0, col = WHITE, al = 1, sq = 1) { const h = half(s) * k * LAY.z, c = Math.cos(a), n = Math.sin(a), w = h * (2 - sq), v = h * sq; put(s, X(x), Y(y), c * w, n * w, -n * v, c * v, col, al); }
  /** the same on the sheet: r is its half size there */
  const icon = (s, x, y, r, a = 0, col = WHITE, al = 1) => { const c = Math.cos(a) * r, n = Math.sin(a) * r; put(s, x, y, c, n, -n, c, col, al); };
  const blob = (x, y, w, h, col, al, soft = 0.25) => put('.blob', X(x), Y(y), w * LAY.z, 0, 0, h * LAY.z, col, al, soft);
  function bit(s, x, y, vx, vy, life, k, col, fall = 0, grow = 0) { const b = bits[bi]; bi = (bi + 1) % BITS; b.on = true; b.s = s; b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.t = 0; b.life = life; b.k = k; b.r = col[0]; b.g = col[1]; b.b = col[2]; b.fall = fall; b.grow = grow; b.a = rnd() * TAU; b.w = R(-6, 6); return b; }
  const burst = (s, x, y, n, v, k, col, a = 0, wide = Math.PI, fall = 900) => { for (let i = 0; i < n; i++) { const q = a + R(-wide, wide), u = v * R(0.3, 1); bit(s, x, y, Math.cos(q) * u, Math.sin(q) * u, R(0.3, 0.7), k * R(0.5, 1.1), col, fall); } };
  function spot(x, y, k, sq, dark) { const o = spots[si]; si = (si + 1) % SPOTS; o.on = true; o.x = x; o.y = y; o.k = k; o.sq = sq; o.a = rnd() * TAU; o.t = 0; o.dark = dark; }
  function word(s, x, y, size, life, rise = 46) { let w = words[0]; for (const o of words) { if (!o.on) { w = o; break; } if (o.t > w.t) w = o; } w.on = true; w.s = '#' + s; w.size = size * (LAY.upright ? 1.05 : 1); const at = st.words && st.words[w.s], hw = at ? at.hw * w.size : 60; w.x = clamp(x, hw + 6, Math.max(hw + 6, room.W - hw - 6)); w.y = clamp(y, 96, room.H - 30); for (let n = 0; n < 3; n++) for (const o of words) if (o !== w && o.on && o.t < 0.6 && Math.abs(o.x - w.x) < 150 && Math.abs(o.y - w.y) < 46) w.y = o.y > 160 ? o.y - 50 : o.y + 50; w.life = life; w.t = 0; w.rise = rise; }
  const flash = (c, a) => { st.flash.r = c[0]; st.flash.g = c[1]; st.flash.b = c[2]; flashT = Math.max(flashT, a); }, call = (s, size, life) => word(s, room.W / 2, room.H * 0.4, size, life, 0);

  const ON = {
    flush: (e) => call(e.n < 31 ? 'Flush ' + e.n : 'Go!', LAY.upright ? 130 : 150, 1.1), clear: (e) => { if (e.clean) call('Clean flush! +100', LAY.upright ? 84 : 96, 1.5); for (const l of look) l.cheer = 1.4; },
    shoot: (e) => { const l = look[e.p], d = e.p ? -1 : 1; l.push = 0.22; l.kick = e.slot !== 1 ? 1 : Math.max(l.kick, 0.35); if (e.slot === 1) return; l.slot[e.slot] = 0; const c = Math.cos(e.a) * d, s = -Math.sin(e.a); for (let i = 0; i < 5; i++) bit('puff', e.x, e.y, c * R(60, 260) + R(-50, 50), s * R(60, 260) + R(-50, 50), R(0.3, 0.55), R(0.25, 0.5), WHITE, 0, 1.3); },
    ready: (e) => { const l = look[e.p]; l.slot[e.slot] = 1.0001; l.pop = l.pop || [0, 0, 0, 0]; l.pop[e.slot] = 1; l.ready = 1.1; l.readyS = e.slot; }, empty: (e) => word('No bombs left', e.x + (e.p ? -60 : 60), e.y - 130, 42, 1.4, 20), dry: (e) => { const l = look[e.p]; l.no = l.no || [0, 0, 0, 0]; l.no[e.slot] = 1; },
    hit: (e) => { if (e.how === 'cannon') { burst('bit', e.x, e.y, 14, 420, 1, POOD); burst('star', e.x, e.y, 4, 300, 0.45, GOLD); } else if (e.how === 'dent') { burst('bit', e.x, e.y, 12, 320, 0.9, POO); burst('star', e.x, e.y, 3, 220, 0.4, GOLD); } else burst('bit', e.x, e.y, 3, 170, 0.6, POO); },
    burst: (e) => { burst('bit', e.x, e.y, e.n ? 7 : 13, 420, 0.8, POO); if (!e.n) for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; bit('puff', e.x + Math.cos(a) * 16, e.y + Math.sin(a) * 16, Math.cos(a) * 270, Math.sin(a) * 270, R(0.3, 0.5), 0.5, WHITE, 0, 1.5); } },
    park: (e) => burst('bub', e.x, e.y, 6, 170, 0.5, WHITE, 0, Math.PI, 0), boing: (e) => burst('bub', e.x, e.y, 5, 220, 0.5, WHITE, 0, Math.PI, 0), fade: (e) => burst('puff', e.x, e.y, 4, 70, 0.5, WHITE, 0, Math.PI, 0), pop: (e) => { word('Pop!', e.x, e.y - 50, 54, 0.7); burst('bit', e.x, e.y, 20, 440, 1, POO); },
    out: (e) => { if (e.chained) word(MANY[Math.min(6, e.n)], e.x, e.y - 78, 46 + e.n * 5, 1); if (e.how !== 'nudge') burst('bit', e.x, e.y, 9, 380, 0.9, POO); word('+' + e.pts, e.x, e.y - 34, 44 + Math.min(18, e.pts / 8), 0.85); }, juggle: (e) => word('Juggle x' + Math.min(9, e.n), e.x, e.y - 52, 46, 0.8), split: (e) => burst('bit', e.x, e.y, 12, 380, 0.9, WATER), chain: (e) => burst('star', e.x, e.y, 5, 260, 0.45, GOLD),
    clack: (e) => burst('star', e.x, e.y, 3, 180, 0.35, PALE), tick: (e) => burst('bit', e.x, e.y + 20, 3, 140, 0.4, PALE), land: (e) => { if (e.fate !== 'gone') burst('puff', e.x, room.floor - 8, 3, 90, 0.35, PALE, -Math.PI / 2, 1.4, 0); }, bounce: (e) => burst('puff', e.x, room.floor - 8, 3, 90, 0.35, PALE, -Math.PI / 2, 1.4, 0), hop: (e) => burst('star', e.x, e.y, 3, 170, 0.4, WHITE), ring: (e) => word('Brrring', e.x, e.y - 48, 38, 0.5),
    clog: (e) => { word(e.n >= BOWL.full ? 'Out of order!' : 'Clogged!', e.x, e.y - 150, e.n >= BOWL.full ? 70 : 60, 1.2); burst('bub', e.x, e.y, 14, 420, 0.7, WATER, -Math.PI / 2, 0.8, 1000); flash(RED, 0.16); }, broken: (e) => { burst('bit', e.x, e.y, 22, 520, 1, POO, -Math.PI / 2, 0.9, 1000); }, fixed: (e) => { word(e.was >= BOWL.full ? 'Fixed!' : e.was ? 'Unclogged!' : 'Wasted!', e.x, e.y - 150, 66, 1.3); if (e.was && e.p >= 0) word('+100', e.x, e.y - 90, 54, 1.1); burst('bub', e.x, e.y, 18, 460, 0.7, WATER, -Math.PI / 2, 0.8, 1000); flash(GREEN, 0.12); }, wasted: (e) => word('Wasted!', e.x, e.y - 40, 48, 0.9),
    plop: (e) => { burst('bub', e.x, e.y + 8, e.big ? 6 : 2, 190, 0.4, WATER, -Math.PI / 2, 0.6, 900); word(e.big ? '+5' : '+1', e.x, e.y - 30, e.big ? 46 : 34, 0.5); }, spot: (e) => { if (e.wet) return; const big = e.kind === 'cannon' ? 1.1 : 0.42; if (e.floor) spot(e.x, room.floor + R(-14, 22), big, 0.36, e.kind === 'cannon'); burst('bit', e.x, e.y - 4, e.kind === 'cannon' ? 10 : 2, 170, 0.5, POO, -Math.PI / 2, 1.3); },
    splat: (e) => { word('Splat!', e.x, e.y - 96, 62, 0.9); burst('bit', e.x, e.y - 20, 14, 320, 0.9, POO); }, ouch: (e) => { word('Ow!', run.players[e.p].x, e.y - 90, 60, 0.7); burst('star', e.x, e.y, 5, 240, 0.5, GOLD); }, flood: () => { call('The pipes give up!', LAY.upright ? 88 : 110, 2.3); flash(RED, 0.3); },
  };

  function friend(q) {
    const sh = st.sheets[q.p], l = look[q.p], fr = sh && sh.frames, S = run.state, z = LAY.z, d = q.dir, py = q.y; let n = 'rest', i = (clock * 2.04 | 0) % 4;
    if (S.phase === 'fall' || S.phase === 'over') { n = 'sad'; i = (clock * 3.3 | 0) % 2; } else if (q.flinch > 0) { n = 'hurt'; i = Math.min(2, (1 - q.flinch / T.flinch) * 3 | 0); } else if (l.push > 0) { n = 'push'; i = (clock * 7 | 0) % 4; } else if (S.phase === 'breath' && l.cheer > 0) { n = 'cheer'; i = (clock * 5.3 | 0) % 4; }
    const base = fr ? fr.rest[0] : null, s = z / PX, feet = base ? py + (base[5] - base[7]) / PX : py + 40;      // the feet are where they have to be for it to come out at the right place
    pic('perch', q.x - d * 46, feet + 9, 1, 0, WHITE, 1); if (d < 0) st.items[st.itemN - 1].a *= -1; if (!fr) { blob(q.x - d * 40, py, 40, 60, rings[q.p], 1, 0.9); return; }
    const f = fr[n][i], low = n === 'rest' || n === 'push', tip = low ? -clamp(q.aim - 0.5, -0.55, 0.7) * 0.3 * d : 0, c = Math.cos(tip), v = Math.sin(tip), kick = l.kick * 7, fx = q.x - d * (base[6] - base[4]) / PX - d * kick * Math.cos(q.aim), jit = n === 'push' ? Math.sin(clock * 70) * 1.4 : 0;
    const w = f[2] / 2 * s, h = f[3] / 2 * s, ox = (f[2] / 2 - f[4]) * s * d, oy = (f[3] / 2 - f[5]) * s, it = put(q.p ? '@1' : '@0', X(fx + jit) + ox * c - oy * v, Y(feet) + ox * v + oy * c, w * c * d, w * v * d, -h * v, h * c, q.flinch > 0 ? POO : RED, 1, q.flinch > 0 ? 0.45 : n === 'push' && l.kick > 0.5 ? 0.18 : 0); it.f = f;
  }
  const cross = (x, y, r, w, col, al) => { const z = LAY.z, k = r * 0.7071 * z, u = w * 0.7071 * z; put('.line', X(x), Y(y), k, k, -u, u, col, al, r / w); put('.line', X(x), Y(y), k, -k, u, u, col, al, r / w); };
  /** the mark: where the next one bursts and how far that reaches, and dots on the way there */
  function aim(q) {
    if (run.state.phase === 'fall' || run.state.phase === 'over') return; const c = rings[q.p], z = LAY.z, L = launch(q, 'bomb', q.mx, q.my), gap = 46 / T.bomb.speed, lead = (clock * 1.3) % 1, x = q.mx, y = q.my, R0 = T.bomb.reach * z;
    for (let t = (0.4 + lead) * gap; t < L.T - 0.06; t += gap) { const px = X(L.x + L.vx * t), py = Y(L.y + L.vy * t + T.g * t * t / 2), r = 6 * z; put('.blob', px, py + 2 * z, r * 1.35, 0, 0, r * 1.35, BLACK, 0.25, 0.3); put('.blob', px, py, r, 0, 0, r, c, 0.85, 0.72); }
    put('.ring', X(x), Y(y), R0, 0, 0, R0, WHITE, 0.5, 0.028); put('.blob', X(x), Y(y), R0, 0, 0, R0, c, 0.1, 0.96); put('.ring', X(x), Y(y) + 2 * z, 23 * z, 0, 0, 23 * z, BLACK, 0.4, 0.26); put('.ring', X(x), Y(y), 22 * z, 0, 0, 22 * z, c, 1, 0.24); put('.blob', X(x), Y(y), 5 * z, 0, 0, 5 * z, WHITE, 1, 0.7);
  }
  /** a bomb on its way: a cross where it was sent, and a ring that closes until it is there */
  function sent() { const z = LAY.z; for (const s of run.shots) { if (s.gone || s.parked || (s.kind !== 'bomb' && s.kind !== 'floater')) continue; const c = rings[s.p], u = clamp(s.t / s.T, 0, 1), r = (20 + (T.bomb.reach - 20) * (1 - u)) * z; cross(s.tx, s.ty + 2, 17, 6, BLACK, 0.4); cross(s.tx, s.ty, 16, 4.5, c, 1); put('.ring', X(s.tx), Y(s.ty), r, 0, 0, r, c, 0.25 + 0.6 * u, 3.4 * z / r); } }
  /** the clouds: fat lumps of clay, lit from the top left, the ones at the edge as far out as it counts; the small ones a caught thing leaves are drawn under the big ones */
  function clouds() {
    for (let big = 0; big < 2; big++) for (const c of run.clouds) {
      if (c.t < 0 || c.r < 2 || (c.max > 80) !== !!big) continue; const B = T.bomb, f = clamp((c.t - B.grow - B.hold) / B.fade, 0, 1), al = 1 - f, n = big ? 10 : 7, r = c.r, turn = c.id * 1.7; blob(c.x, c.y + r * 0.06, r * 1.02, r * 1.02, BLACK, 0.3 * al, 0.7); blob(c.x, c.y, r * 0.8, r * 0.8, POOD, al * 0.95, 0.85);
      for (let ring = 0; ring < 2; ring++) for (let i = 0; i < n - ring * 4; i++) { const a = i / (n - ring * 4) * TAU + turn + ring + Math.sin(clock * 0.8 + i * 1.7) * 0.1, w = r * (ring ? 0.34 : 0.27 + 0.06 * ((i * 7 + c.id) % 3)), k = ring ? r * 0.36 : r - w * 0.96, x = c.x + Math.cos(a) * k, y = c.y + Math.sin(a) * k + Math.sin(clock * 3 + i * 2) * 1.5; blob(x, y, w, w, POOD, al, 0.86); blob(x - w * 0.07, y - w * 0.1, w * 0.86, w * 0.84, CLOUD[(i + ring) % 3], al, 0.6); blob(x - w * 0.28, y - w * 0.36, w * 0.34, w * 0.26, PALE, 0.5 * al, 0.1); }
    }
  }
  /** a faint line behind each thing, all the way it came; an arrow over the toilet it is headed for: red, green for the plunger; in the first flushes dots for the way ahead */
  function marks() {
    const z = LAY.z; for (const t of run.things) {
      if (t.state !== 'air') continue; const S = t.seen, plunger = t.kind === 'plunger', b = S.at >= 0 ? run.bowls[S.at] : null, good = plunger && b && b.n > 0, danger = b && !plunger, near = clamp(1 - S.t / 6, 0, 1), col = danger ? RED : good ? GREEN : plunger ? GOLD : PALE, H = t.trail, n = H.length;
      for (let i = 0; i < n; i += 2) { const x0 = H[i], y0 = H[i + 1], x1 = i + 2 < n ? H[i + 2] : t.x, y1 = i + 2 < n ? H[i + 3] : t.y, dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy); if (l < 1 || y1 < 0) continue; const age = (i + 2) / n, w = 2 + 2.6 * age, k = (l / 2 + w * 0.6) / l; put('.line', X((x0 + x1) / 2), Y((y0 + y1) / 2), dx * k * z, dy * k * z, -dy / l * w * z, dx / l * w * z, danger ? TRAIL : col, 0.24 + 0.5 * age * age, l * k / w); }
      if (plunger || run.state.n <= run.state.lines) for (let i = 0; i < S.n; i++) { if (S.py[i] < t.y + 26) continue; put('.blob', X(S.px[i]), Y(S.py[i]), 4.5 * z, 0, 0, 4.5 * z, col, (danger ? 0.5 : 0.35) * (1 - i / (S.n + 3)), 0.5); }
      if (danger || good) { const w = 0.6 + 0.55 * near + 0.07 * Math.sin(clock * (4 + 12 * near)), y = S.y - 44 - 12 * Math.abs(Math.sin(clock * (2.5 + 6 * near))); pic('arrow', S.x + 2, y + 4, w, Math.PI / 2, BLACK, 0.35); pic('arrow', S.x, y, w, Math.PI / 2, col, 0.55 + 0.45 * near); }
    }
  }
  const angle = (t) => (t.kind in UPRIGHT ? Math.sin(t.a) * UPRIGHT[t.kind] : t.a) + (t.buzz > 0 ? Math.sin(clock * 90) * 0.16 : 0);
  function toilet(b, i) {
    const z = LAY.z, cx = X(b.x), cy = Y(room.floor - MOUTH.half), h = MOUTH.half * z, sh = b.shake ? Math.sin(clock * 50) * b.shake * 4 * z : 0, n = Math.min(3, b.n), full = b.n >= BOWL.full, lvl = [13, 9, 5, 0][n], my = room.floor - MOUTH.half - MOUTH.rim; blob(b.x, room.floor - 3, 84, 13, BLACK, 0.34, 0.2);
    put('toilet', cx + sh, cy, h, 0, 0, h, WHITE, 1); blob(b.x, my, MOUTH.a, MOUTH.b, INSIDE, 1, 0.94); const top = my + lvl + Math.sin(clock * 2 + i) * 1.2; blob(b.x, top, MOUTH.a - 1, MOUTH.b - 1, MURK[n], 1, 0.94); blob(b.x - 12, top - 3, 17, 3, WHITE, 0.4 - n * 0.09, 0.3);
    b.stuff.forEach((o, k) => pic(o.kind, b.x + o.x * 1.1, top - 12 - (k === 2 ? 14 : 0) + Math.sin(clock * 2 + k * 2) * 1.6, 0.74, o.a, WHITE, 1)); return full;
  }
  function front(b, i) {
    const z = LAY.z, sh = b.shake ? Math.sin(clock * 50) * b.shake * 4 * z : 0, h = MOUTH.half * z, full = b.n >= BOWL.full, my = room.floor - MOUTH.half - MOUTH.rim; put('.front', X(b.x) + sh, Y(room.floor - MOUTH.half), h, 0, 0, h, WHITE, 1); if (!full) return;
    DRIP.forEach(([x, l, w], k) => { const y0 = my + 5 + 19 * Math.sqrt(1 - x * x / 3600), len = l + 5 * Math.sin(clock * 3 + k * 2 + i); put('.line', X(b.x + x), Y(y0 + len / 2), 0, len / 2 * z, -w * z, 0, MURK[3], 0.97, len / 2 / w); }); blob(b.x + 8, room.floor + 14, 128 + 6 * Math.sin(clock * 1.7 + i), 21, MURK[3], 0.92, 0.86); blob(b.x - 30, room.floor + 9, 34, 4, WHITE, 0.25, 0.2);
    const y = room.floor - 214, a = Math.sin(clock * 1.6 + i) * 0.05; pic('sign', b.x, y, 1.18, a); const w = st.words && st.words['#Out of order']; if (w) { const k = 21 * z; put('#Out of order', X(b.x), Y(y + 9), w.hw * k, w.hw * k * a, 0, w.hh * k, WHITE, 1); }
  }
  function things(back) { const z = LAY.z; for (const t of run.things) { if (t.state === 'gone' || t.state === 'out' || (t.state === 'down') !== back) continue; const al = t.state === 'down' ? clamp((1.3 - t.gone) * 2.5, 0, 1) : 1, k = (t.kind === 'towel' ? 0.94 : 1) * (1 + 0.1 * t.hit), hot = t.hit > 0.4; if (t.x < 0 || t.x > room.W) { const o = t.x < 0 ? -t.x : t.x - room.W; pic(t.kind, t.x, t.y, k, angle(t), WHITE, clamp(1 - o / 50, 0, 1)); continue; } if (t.y < 0) { const y = 34, w = 0.55 + 0.1 * Math.sin(clock * 10); pic('arrow', t.x, y + 60, w * 0.6, Math.PI / 2, WHITE, 0.5); void z; } pic(t.kind, t.x, t.y, k, angle(t), hot ? GOLD : t.hits < t.K.hits ? DENT : WHITE, al); } }
  /** what was caught: brown all over, and off it goes */
  function outs() { for (const t of run.things) { if (t.state !== 'out') continue; const k = 1 - t.gone * 0.35; if (t.x > -40 && t.x < room.W + 40 && t.y > -40) pic(t.kind, t.x, t.y, k, t.a, DENT, clamp((1.1 - t.gone) * 3, 0, 1)); } }
  function shots() {
    for (const s of run.shots) { if (s.gone) continue; if (s.kind === 'floater') { if (!s.parked) { pic('floater', s.x, s.y, 0.36, s.a + s.t * 9); continue; } s.push = Math.max(0, (s.push || 0) - 0.05); const end = s.life - s.t, sq = 1 + 0.045 * Math.sin(clock * 4) - 0.2 * s.push * Math.sin(s.push * 12), k = s.r / 46 * (end < 1 && Math.sin(clock * 26) > 0 ? 0.94 : 1); blob(s.x, s.y, 66 * k, 58 * k, PALE, 0.3, 0.3); pic('floater', s.x, s.y - 2, k * 1.02, Math.sin(clock * 1.8) * 0.08, WHITE, 1, sq); continue; }
      const a = s.kind === 'pellets' ? Math.atan2(s.vy, s.vx) : s.a + s.t * 8; if (s.kind === 'cannon' || s.kind === 'bomb') { const v = Math.hypot(s.vx, s.vy) || 1; for (let i = 1; i < 4; i++) blob(s.x - s.vx / v * i * 17, s.y - s.vy / v * i * 17, 17 - i * 3, 17 - i * 3, POOD, 0.34 - i * 0.08, 0.2); } pic(s.kind, s.x, s.y, s.kind === 'pellets' ? 1.02 : 1.06, a); if (s.kind === 'bomb' && rnd() < 0.5) bit('star', s.x, s.y - 16, R(-60, 60), R(-90, 0), 0.25, 0.3, GOLD, 0); }
  }
  /** the four slots: grey while they fill, and a jump, a flash and a ring when one is back */
  function slots(q) {
    const l = look[q.p], touch = st.touch && !q.p, caps = st.caps[q.p], phase = run.state.phase; if (phase === 'fall' || phase === 'over') return; if (q.p && run.pal && LAY.upright) return;
    for (let i = 0; i < 4; i++) {
      const o = slotAt(q.p, i, touch), x = o.x, y = o.y, on = touch ? st.armed === i : !!run.hands[q.p].fire[i], w = POOPS[i].wait, k = i ? (w ? 1 - q.wait[i] / w : 1) : q.stock ? q.bombs / q.stock : 1, up = i ? k >= 1 : q.bombs > 0 || phase === 'breath', pop = l.pop ? l.pop[i] : 0, no = l.no ? l.no[i] : 0, r = o.r * (1 + 0.34 * Math.sin(pop * Math.PI) * pop) * (on ? (touch ? 1.08 : 0.93) : 1), jx = no ? Math.sin(no * 40) * no * 6 : 0;
      put('.blob', x + jx + 2, y + 5, r * 1.1, 0, 0, r * 1.1, BLACK, 0.4, 0.8); put('.blob', x + jx, y, r, 0, 0, r, up ? rings[q.p] : GREY, up ? 1 : 0.72, 0.95); if (up) put('.blob', x - r * 0.2, y - r * 0.24, r * 0.72, 0, 0, r * 0.68, WHITE, 0.24, 0.1);
      icon(ICON[i][0], x + jx, y, half(ICON[i][0]) / 28 * r * 0.62 * ICON[i][1], up ? 0 : 0, up ? WHITE : [0.62, 0.62, 0.68], up ? 1 : 0.75); if (i ? !up : phase !== 'breath') put('.arc', x + jx, y, r * 1.2, 0, 0, r * 1.2, !i && q.bombs <= 3 ? RED : GOLD, 1, k); if (touch && on && i) put('.ring', x, y, r * 1.2, 0, 0, r * 1.2, WHITE, 1, 0.12);
      if (!i && phase !== 'breath') { const s = '#' + Math.min(50, q.bombs), at = st.words && st.words[s]; if (at) { const m = r * 0.8; put(s, x + jx + r * 0.55, y + r * 0.5, at.hw * m, 0, 0, at.hh * m, q.bombs <= 3 ? [1, 0.55, 0.45] : WHITE, 1); } }
      if (pop > 0) { const g = r * (1.1 + (1 - pop) * 1.1); put('.ring', x, y, g, 0, 0, g, WHITE, pop, 0.16); put('.blob', x, y, r, 0, 0, r, WHITE, pop * 0.7, 0.8); }
      const c = caps && !touch ? '#' + caps[i] : '', at = c && st.words && st.words[c]; if (at) { const s = Math.min(o.r * 0.68, o.r * 0.95 / at.hw), side = i === 1 ? -1 : i === 2 ? 1 : 0, yy = side ? y : y + (i ? -1.32 : 1.42) * o.r, xx = side ? x + side * (o.r * 1.12 + at.hw * s * 0.8) : x; put(c, xx, yy, at.hw * s, 0, 0, at.hh * s, WHITE, 0.95); }
    }
    if (l.ready > 0 && phase === 'play') { const u = 1.1 - l.ready, s = READY[l.readyS], at = st.words && st.words[s], k = (LAY.upright ? 46 : 32) * LAY.z * Math.min(1.12, 0.4 + u * 5), y = q.y - 112 - u * 24, hw = at ? at.hw * k : 0; if (at) put(s, clamp(X(q.x), LAY.x + hw + 4, LAY.x + room.W * LAY.z - hw - 4), Y(y), hw, 0, 0, at.hh * k, WHITE, clamp(l.ready * 3, 0, 1)); }
  }
  function build() {
    st.itemN = 0; const z = LAY.z; for (const o of spots) if (o.on) { const h = half('splat') * o.k * z, al = clamp((7 - o.t) / 2, 0, 1); put('splat', X(o.x), Y(o.y), h, 0, 0, h * o.sq, o.dark ? POOD : POO, al); }
    run.bowls.forEach(toilet); things(true); for (const q of run.players) friend(q); marks(); sent(); things(false); clouds(); outs(); run.bowls.forEach(front); shots(); for (const q of run.players) if (!(run.pal && q.p)) aim(q);
    for (const b of bits) if (b.on) { const u = b.t / b.life; if (b.s === '.ring') { const r = b.k * (0.25 + 0.75 * Math.sqrt(u)) * z; const it = put('.ring', X(b.x), Y(b.y), r, 0, 0, r, WHITE, 0.8 * (1 - u), 0.1); it.r = b.r; it.g = b.g; it.bl = b.b; continue; } b.g0 = b.k * (b.grow ? 0.5 + b.grow * u : u < 0.1 ? u * 10 : 1 - Math.max(0, u - 0.6) * 1.8); const h = half(b.s) * b.g0 * z, c = Math.cos(b.a) * h, n = Math.sin(b.a) * h, it = put(b.s, X(b.x), Y(b.y), c, n, -n, c, WHITE, b.grow ? 0.8 * (1 - u) : 1); it.r = b.r; it.g = b.g; it.bl = b.b; }
    for (const q of run.players) slots(q);
    for (const w of words) if (w.on) { const at = st.words && st.words[w.s]; if (!at) continue; const u = w.t / w.life, k = w.size * z * (u < 0.14 ? 0.5 + u / 0.14 * 0.62 : u < 0.24 ? 1.12 - (u - 0.14) * 1.2 : 1), al = u > 0.78 ? (1 - u) / 0.22 : 1; put(w.s, X(w.x), Y(w.y - w.rise * u), at.hw * k, 0, 0, at.hh * k, WHITE, al); }
  }
  void VIEW; void POO;
  return Object.assign(st, {
    resize() { place(run.upright); }, settle() { for (const b of bits) b.on = false; for (const w of words) w.on = false; flashT = 0; st.flash.a = 0; build(); }, skip() {},
    step(dt) {
      clock += dt; st.events.length = 0; for (const e of run.events) { const f = ON[e.type]; if (f) f(e); } flashT = Math.max(0, flashT - dt * 0.9); st.flash.a = flashT;
      for (const l of look) { l.push = Math.max(0, l.push - dt); l.kick = Math.max(0, l.kick - dt * 7); l.ready = Math.max(0, l.ready - dt); l.cheer = Math.max(0, l.cheer - dt); if (l.pop) for (let i = 1; i < 4; i++) l.pop[i] = Math.max(0, l.pop[i] - dt * 2.2); if (l.no) for (let i = 0; i < 4; i++) l.no[i] = Math.max(0, l.no[i] - dt * 4); }
      for (const b of bits) if (b.on) { b.t += dt; if (b.t >= b.life) { b.on = false; continue; } b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt; b.vy += b.fall * dt; const e = Math.exp(-dt * 2); b.vx *= e; b.vy *= e; }
      for (const o of spots) if (o.on && (o.t += dt) > 7) o.on = false; for (const w of words) if (w.on && (w.t += dt) >= w.life) w.on = false; build();
    },
  });
}
