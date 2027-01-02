// Down the Hatch: what is on the screen and when (CONTRACT.md section 2). Reads the run, writes the rings of the tube and a list of things in drawing order,
// in SHEET units. Nothing is made anew after the first second: rings, items, bits and words are kept and used again (HEAT).
import { TUNE as T, LAY, VIEW, ZONES, THINGS, ANIMALS, PLAYER_COLORS, POINTS, place, shrink, wrap, TAU } from '../core/catalog.js';
import { RING, POOL, MAX_RINGS, MAX_POOL } from '../render/index.js';
import { look, BENDS } from '../render/rings.js';
import { THINGS as SHAPES } from '../art/things.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), S01 = (v) => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }, lerp = (a, b, k) => a + (b - a) * k, GAP0 = 0.86, LAMP = 0.75, NEAR = 0.82, BITS = 90, WORDS = 12, GRID = 0.25, NG = 72;
const lit = (c) => { const m = Math.max(...c), k = Math.max(1, 178 / m); return c.map((v) => Math.min(1, v * k / 255 + 0.03)); }, col = (c, k = 1) => c.map((v) => Math.min(1, v / 255 * k));
const HOT = [1, 0.36, 0.12], AMBER = [1, 0.74, 0.16], MINT = [0.52, 1, 0.72], GUMC = [1, 0.66, 0.9], WHITE = [1, 1, 1], BLACK = [0.05, 0.02, 0.08], ACID = [0.90, 0.92, 0.18], FROTH = [1, 0.98, 0.72], MILKY = [1, 1, 0.98], GAS = [0.80, 0.86, 0.34], GUMMY = [0.99, 0.56, 0.78], STEAM = [1, 0.93, 0.76], fract = (v) => v - Math.floor(v), NOODLE = [[1, 0.86, 0.5], [0.98, 0.72, 0.42]], BONE = [0.98, 0.95, 0.86], SWEETS = [[1, 0.55, 0.78], [0.55, 0.9, 1], [1, 0.87, 0.4], [0.72, 1, 0.6]];

export function createStage({ run: m, view, mode }) {
  const st = { items: [], itemN: 0, rings: new Float32Array(RING * MAX_RINGS), ringN: 0, ringFar: 0, lamp: new Float32Array(5), bends: new Float32Array(BENDS * 3), pool: new Float32Array(POOL * MAX_POOL), poolN: 0, flash: { r: 0, g: 0, b: 0, a: 0 }, events: [], state: { busy: false, scene: 'tube' }, clock: 0, words: null };
  const S = m.state, C = m.course, P = m.players, two = P.length === 2, ends = C.zones.map((z) => C.dist(z.from)), endD = C.length + 1.2, zcol = ZONES.map((z) => ({ a: col(z.a), b: col(z.b), dark: col(z.dark), tints: z.tints && z.tints.map(([k, a, b]) => [k, col(a), col(b)]) }));
  const food = P.map((q) => col((ANIMALS[q.friend] || ANIMALS.rabbit).food)), poo = P.map((q) => lit((ANIMALS[q.friend] || ANIMALS.rabbit).poo.color)), ring = PLAYER_COLORS.map((c) => col(c, 1.12));
  const body = P.map(() => ({ bump: 0, dir: 0, lean: 0, lx: 0, ly: 0, drop: 0, smile: 0, ow: 0, tint: [1, 1, 1] })), bits = [], words = [], thuds = [];
  for (let i = 0; i < BITS; i++) bits.push({ on: false, s: 'bit', x: 0, y: 0, vx: 0, vy: 0, g: 0, t: 0, life: 1, k: 1, r: 1, gr: 1, b: 1 }); for (let i = 0; i < WORDS; i++) words.push({ on: false, s: '', x: 0, y: 0, vy: 0, t: 0, life: 1, size: 1, turn: 1 }); for (let i = 0; i < 8; i++) thuds.push({ on: false, a: 0, w: 0, t: 0 });
  let bi = 0, shake = 0, red = 0, chew = 0, go = 0, pend = -1, out = -1, lost = -1, seed = 5, sx = 0, sy = 0, lx = 0, ly = 0.2; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, R = (a, b) => a + (b - a) * rnd();

  /* ---- where things are. The middle of the tube wanders as it goes away: gx, gy are where it is every GRID radii, from -1 on. A ring's middle never leaves the hole in front of it */
  const gx = new Float32Array(NG), gy = new Float32Array(NG);
  const wide = (D) => { let i = 0; while (i < 5 && D > ends[i + 1]) i++; let w = ZONES[i].wide; if (i < 5) w += (ZONES[i + 1].wide - w) * 0.5 * S01((D - ends[i + 1] + 3) / 3); if (i > 0) w += (ZONES[i - 1].wide - w) * 0.5 * (1 - S01((D - ends[i]) / 3)); const c = ZONES[i].churn; if (c && D > S.dist + 0.7) w *= 1 - c * (S.time > C.bigAt && C.big === 'squeeze' && S.time < C.bigAt + 8 ? 1.8 : 1) * S01((D - S.dist - 0.7) / 2) * Math.max(0, Math.sin(D * 0.85 - st.clock * 2.7)); return w; };      // a squeeze runs down the stomach's walls, never at the rim
  const bend = (D) => { let i = 0; while (i < 5 && D > ends[i + 1]) i++; const a = ZONES[i].bend, b = i ? ZONES[i - 1].bend : 0; return lerp(b, a, S01((D - ends[i]) / 6)); };
  /** the colour of ring i at D: the stomach changes on the way through */
  const tA = [0, 0, 0]; function hue(D, z, odd) { const c = zcol[z], L = c.tints; if (!L) return odd ? c.a : c.b; const f = clamp((D - ends[z]) / (ends[z + 1] - ends[z]), 0, 1); let i = 0; while (i < L.length - 2 && f > L[i + 1][0]) i++; const k = clamp((f - L[i][0]) / (L[i + 1][0] - L[i][0]), 0, 1), p = L[i][odd ? 1 : 2], q = L[i + 1][odd ? 1 : 2]; for (let j = 0; j < 3; j++) tA[j] = lerp(p[j], q[j], k); return tA; }
  /** the same with the two colours brought together: on ridges the light makes the rings, and a step in colour would draw a line in the valley */
  const tB = [0, 0, 0]; function even(D, z, odd) { const p = hue(D, z, odd); tB[0] = p[0]; tB[1] = p[1]; tB[2] = p[2]; const q = hue(D, z, !odd); for (let j = 0; j < 3; j++) tB[j] = lerp(tB[j], q[j], look.k && look.k.coil ? 0.5 : 0.42); return tB; }
  function sway() { const at = (D, o) => { const b = bend(D); o[0] = b * (Math.sin(D * 0.115 + 1) + 0.5 * Math.sin(D * 0.053 + 2)); o[1] = b * 0.8 * (Math.sin(D * 0.092 + 4) + 0.5 * Math.sin(D * 0.061)); }, o = tmp; const z = 4; gx[z] = gy[z] = 0; for (let i = z; i < NG - 1; i++) { at(S.dist + (i - z) * GRID, o); const k = shrink((i - z) * GRID) - shrink((i - z + 1) * GRID); gx[i + 1] = gx[i] + o[0] * k; gy[i + 1] = gy[i] + o[1] * k; } for (let i = z; i > 0; i--) { at(S.dist + (i - z) * GRID, o); const k = shrink((i - z) * GRID) - shrink((i - z - 1) * GRID); gx[i - 1] = gx[i] + o[0] * k; gy[i - 1] = gy[i] + o[1] * k; } }
  const tmp = [0, 0], along = (g, d) => { const f = clamp(d / GRID + 4, 0, NG - 1.01), i = f | 0; return g[i] + (g[i + 1] - g[i]) * (f - i); }, X = (d) => LAY.x + sx + along(gx, d) * LAY.R, Y = (d) => LAY.y + sy + along(gy, d) * LAY.R;

  /* ---- putting things in the list */
  const fresh = () => st.items[st.itemN] ? st.items[st.itemN++] : (st.items[st.itemN++] = { kind: 0, s: '', x: 0, y: 0, a: 0, b: 0, c: 0, d: 0, r: 0, g: 0, bl: 0, al: 0, soft: 0, r0: 0, r1: 0, w: 0, look: 0, seed: 0, from: 0, n: 0, slot: 0 });
  function put(s, x, y, a, b, c, d, q, al, soft = 1) { const it = fresh(); it.kind = 0; it.s = s; it.x = x; it.y = y; it.a = a; it.b = b; it.c = c; it.d = d; it.r = q[0]; it.g = q[1]; it.bl = q[2]; it.al = al; it.soft = soft; }
  /** a picture half h wide and v high, turned by t (0 upright, clockwise) */
  function pic(s, x, y, h, v, t, q, al, soft) { const c = Math.cos(t), n = Math.sin(t); put(s, x, y, c * h, n * h, -n * v, c * v, q, al, soft); }
  function arc(x, y, r0, r1, a, w, look, sd, q, al) { const it = fresh(); it.kind = 1; it.x = x; it.y = y; it.r0 = r0; it.r1 = r1; it.a = a; it.w = w; it.look = look; it.seed = sd; it.r = q[0]; it.g = q[1]; it.bl = q[2]; it.al = al; }
  const blob = (x, y, r, al, q = BLACK, s = 0.2) => put('.blob', x, y, r, 0, 0, r, q, al, s);
  function bit(s, x, y, vx, vy, life, k, q, g = 0) { const b = bits[bi]; bi = (bi + 1) % BITS; b.on = true; b.s = s; b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.t = 0; b.life = life; b.k = k; b.r = q[0]; b.gr = q[1]; b.b = q[2]; b.g = g; }
  const burst = (x, y, n, v, k, q, g = 0) => { for (let i = 0; i < n; i++) { const a = rnd() * TAU, u = v * R(0.3, 1); bit(rnd() < 0.25 ? 'drop' : 'bit', x, y, Math.cos(a) * u, Math.sin(a) * u, R(0.3, 0.65), k * R(0.6, 1.2), q, g); } };
  function word(s, x, y, size, life, turn = 1, vy = 0) { let w = words[0]; for (const o of words) { if (!o.on) { w = o; break; } if (o.t / o.life > w.t / w.life) w = o; } w.on = true; w.s = s; w.x = x; w.y = y; w.size = size; w.life = life; w.t = 0; w.turn = turn; w.vy = vy; }
  /** to everybody: once, or, with a phone between two people, once for each and the right way up */
  function call(s, size, life, up = 0.42) { if (LAY.upright && two) { word(s, LAY.x, LAY.y + up * LAY.R, size, life, 1); word(s, LAY.x, LAY.y - up * LAY.R, size, life, -1); } else word(s, LAY.x, LAY.y - up * LAY.R, size, life, 1); }
  const rimR = () => LAY.R * wide(S.dist), turnOf = (p) => (LAY.upright && two && p ? -1 : 1);
  /** a small word beside somebody, toward the middle */
  function tell(p, s, size, life = 0.75) { const a = P[p].a, r = rimR() - 165; word(s, LAY.x - Math.sin(a) * r, LAY.y + Math.cos(a) * r, size, life, turnOf(p), -60); }
  const spot = (a, r, o) => { o[0] = LAY.x - Math.sin(a) * r; o[1] = LAY.y + Math.cos(a) * r; return o; }, o2 = [0, 0];

  const ON = {
    count: (e) => { call('#' + e.n, 170, 0.85, 0); chew = 1; }, go: () => { call('#Gulp!', 150, 0.8, 0); go = 0.0001; },
    zone: (e) => { if (e.zone) call('#' + ZONES[e.zone].name, 76, 1.7); else pend = 0.9; },
    hit: (e) => { shake = 1; red = 1; body[e.p].ow = 0.7; spot(P[e.p].a, rimR() - 50, o2); burst(o2[0], o2[1], 14, 520, 1.3, body[e.p].tint, 300); tell(e.p, '#Ow!', 62); }, near: (e) => tell(e.p, '#Near!', 42, 0.55),
    pick: (e) => { spot(e.a, rimR() - 50, o2); burst(o2[0], o2[1], e.kind === 'sweet' ? 5 : 12, 340, 0.9, e.kind === 'heart' ? [1, 0.4, 0.6] : e.kind === 'flip' ? MINT : e.kind === 'milk' ? MILKY : AMBER); if (e.kind !== 'sweet') tell(e.p, e.kind === 'heart' ? '#Heart!' : e.kind === 'milk' ? '#Milk!' : '#Flip!', 48); body[e.p].smile = 0.5; },
    gum: (e) => { tell(e.p, '#Stuck!', 50, 0.8); }, empty: (e) => tell(e.p, '#No flips', 42, 0.6), clean: (e) => tell(e.p, `#+${POINTS.clean} clean!`, 50, 1.3), shove: (e) => { tell(e.p, '#Shoved!', 54, 0.9); body[e.p].smile = 0.9; },
    bump: (e) => { for (const b of body) b.bump = 0.5 + 0.5 * e.k; body[e.p].dir = 1; spot(e.a, rimR() - 55, o2); burst(o2[0], o2[1], 6, 300, 0.8, WHITE); shake = Math.max(shake, 0.18); },
    flop: (e) => { body[e.p].bump = 1; spot(e.a, rimR() - 14, o2); burst(o2[0], o2[1], 7, 260, 0.9, body[e.p].tint); }, flip: (e) => { body[e.p].smile = 0.35; }, back: (e) => { body[e.p].drop = 1; },
    gone: (e) => { spot(e.a, rimR() - 40, o2); splats[e.p].t = 0; splats[e.p].a = e.a; burst(o2[0], o2[1], 26, 700, 1.5, body[e.p].tint, 300); }, lost: (e) => { ON.gone(e); lost = 0; call('#Digested!', 110, 3, 0.1); },
    land: (e) => { let t = thuds[0]; for (const o of thuds) { if (!o.on) { t = o; break; } if (o.t > t.t) t = o; } t.on = true; t.a = e.a; t.w = e.w; t.t = 0;
      if (e.kind === 'wave' || e.kind === 'spray') return; const wetly = e.kind === 'bubble' || e.kind === 'tablet' || e.fall; if (wetly) { spot(e.a, rimR() - 40, o2); burst(o2[0], o2[1], e.kind === 'bubble' ? 16 : 12, e.fall ? 620 : 460, 1.3, ACID, 500); if (e.fall) shake = Math.max(shake, 0.3); } else if (e.kind === 'fold') shake = Math.max(shake, 0.22); },
    big: (e) => call(e.name === 'flood' ? '#Flood!' : '#Big squeeze!', 104, 1.5), burp: () => { call('#Burp!', 130, 1.1, 0.12); shake = Math.max(shake, 0.6); }, coat: (e) => { spot(e.a, rimR() - 60, o2); burst(o2[0], o2[1], 6, 300, 0.9, MILKY); },
    out: () => { out = 0; },
  };
  const splats = [{ t: 9, a: 0 }, { t: 9, a: 0 }];

  function step(dt) { st.events.length = 0; for (const e of m.events) { const f = ON[e.type]; if (f) f(e); } if (dt > 0) advance(dt); lay(); }
  function advance(dt) {
    { let ax = 0, ay = 0; for (const q of P) { ax -= Math.sin(q.a); ay += Math.cos(q.a); } const k = 1 - Math.exp(-dt * 5), f = 0.42 / P.length; lx += (ax * f - lx) * k; ly += (ay * f - ly) * k; } // the lamp leans toward whoever is on the rim
    st.clock += dt; shake = Math.max(0, shake - dt * 3.2); red = Math.max(0, red - dt * 2.6); chew = Math.max(0, chew - dt * 1.6); if (go) go += dt; sx = shake * shake * 16 * Math.sin(st.clock * 71); sy = shake * shake * 16 * Math.sin(st.clock * 57 + 1); if (pend > 0 && (pend -= dt) <= 0) call('#' + ZONES[0].name, 76, 1.5);
    for (let p = 0; p < P.length; p++) { const b = body[p], q = P[p], k = 1 - Math.exp(-dt * 14); b.bump = Math.max(0, b.bump - dt * 4.5); b.lean += (clamp(q.v / T.spin, -1, 1) - b.lean) * k; b.drop = Math.max(0, b.drop - dt * 3.2); b.smile = Math.max(0, b.smile - dt); b.ow = Math.max(0, b.ow - dt); const f = S01(q.depth * 1.45 - 0.05); for (let i = 0; i < 3; i++) b.tint[i] = lerp(lerp(food[p][i], poo[p][i], f), 1, q.coat > 0 ? 0.55 : 0); splats[p].t += dt; }
    for (const b of bits) if (b.on) { if ((b.t += dt) > b.life) { b.on = false; continue; } const f = Math.exp(-dt * 2.4); b.vx *= f; b.vy = b.vy * f + b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; } for (const w of words) if (w.on) { w.y += w.vy * w.turn * dt; if ((w.t += dt) > w.life) w.on = false; } for (const t of thuds) if (t.on && (t.t += dt) > 0.22) t.on = false;
    if (lost >= 0) lost += dt; if (out >= 0) { const was = out; out += dt; if (was < CUT && out >= CUT) { for (const w of words) w.on = false; for (const b of bits) b.on = false; st.state.scene = 'end'; } order.forEach((p, i) => { const at = PLOP + i * 0.7; if (was < at && out >= at) st.events.push({ type: 'plop', p, big: size(p) }); if (was < at + FALL && out >= at + FALL) { const e = endAt(i); burst(e.x, e.y + 40 * e.k, 24, 640 * e.k, 1.5 * e.k, [0.62, 0.86, 0.95], 900); st.events.push({ type: 'splash', p, big: size(p) }); if (i === order.length - 1) word('#Out!', LAY.x, e.top, 130 * e.k, 9); } }); }
    st.state.busy = S.phase === 'out';
  }

  /* ---- the tube */
  const hash = (i) => { const s = Math.sin(i * 91.7) * 4375.85; return s - Math.floor(s); };
  function tube() {
    const F = st.rings, K = look.k, COIL = !!K && !!K.coil, GAP = K ? K.pitch : GAP0, near = COIL ? NEAR + 0.5 * GAP + K.turn * GAP : NEAR, D0 = S.dist + (out > 0 ? out * S.speed : 0), first = Math.ceil((D0 - near) / GAP), last = Math.min(first + MAX_RINGS - 2, Math.floor((D0 + T.far) / GAP), Math.floor(endD / GAP)); let n = 0, px = LAY.x, py = LAY.y, pr = 1900, ps = 0, pz = null; const open = last * GAP + GAP > endD;
    const all = last - first + 1, total = Math.max(0, all) + 1; // written from the far end, so that a ring covers the seam of the one behind it
    for (let i = first; i <= last; i++) {
      const D = i * GAP, d = D - D0, s = d > -1 ? shrink(d) : 99, z = C.zones, Z = ZONES[zoneOf(D)], c = zcol[zoneOf(D)]; let x = K && d < 0 ? LAY.x + sx : X(d), y = K && d < 0 ? LAY.y + sy : Y(d), r = LAY.R * wide(D) * s; if (n && !K) { const far = Math.hypot(x - px, y - py), most = pr * 0.985 - far; if (r > most) r = Math.max(2, most); }
      const o = (total - 1 - n) * RING, sd = COIL ? D * 0.22 : K ? D * 0.22 + hash(i) * 0.35 : hash(i) * 6.28 + i * 0.4, u = clamp(Math.exp(-Math.max(0, d) * 0.17), 0, 1), q = COIL ? even(D, zoneOf(D), 0) : K ? even(D, zoneOf(D), i & 1) : hue(D, zoneOf(D), i & 1); F[o] = x; F[o + 1] = y; F[o + 2] = r; F[o + 3] = sd; F[o + 4] = px; F[o + 5] = py; F[o + 6] = pr; F[o + 7] = ps; F[o + 8] = Z.lobes; F[o + 9] = Z.amp; F[o + 10] = Z.frill; F[o + 11] = Z.fine; F[o + 12] = pz ? pz.lobes : 0; F[o + 13] = pz ? pz.amp : 0; F[o + 14] = pz ? pz.frill : 0; F[o + 15] = pz ? pz.fine : 0;
      F[o + 16] = lerp(c.dark[0], q[0], u); F[o + 17] = lerp(c.dark[1], q[1], u); F[o + 18] = lerp(c.dark[2], q[2], u); F[o + 19] = Z.wet ? Z.wet * (0.35 + 0.65 * u) : 0; if (K) { F[o + 20] = n ? 1 / pr : (T.eye + d - GAP) / (T.eye * LAY.R * wide(D - GAP)); F[o + 21] = fract((D - GAP) * 0.62); if (!n) { F[o + 4] = LAY.x + sx; F[o + 5] = LAY.y + sy; } } if (COIL) { F[o + 4] = c.dark[0]; F[o + 5] = c.dark[1]; F[o + 6] = c.dark[2]; F[o + 16] = q[0]; F[o + 17] = q[1]; F[o + 18] = q[2]; F[o + 20] = d; F[o + 21] = fract((D - GAP) * 0.5); F[o + 22] = hash(i - 1); F[o + 23] = hash(i); F[o + 24] = hash(i + 1); } px = x; py = y; pr = r; ps = sd; pz = Z; n++;
    }
    F[0] = px; F[1] = py; F[2] = 0; F[3] = 0; F[4] = px; F[5] = py; F[6] = pr; F[7] = ps; for (let i = 8; i < 12; i++) F[i] = 0; F[12] = pz ? pz.lobes : 0; F[13] = pz ? pz.amp : 0; F[14] = pz ? pz.frill : 0; F[15] = pz ? pz.fine : 0; const dk = zcol[zoneOf(D0 + T.far)].dark; F[16] = open ? 0.86 : dk[0] * 0.55; F[17] = open ? 0.96 : dk[1] * 0.55; F[18] = open ? 1 : dk[2] * 0.55; F[19] = 1; if (COIL) for (let i = 0, B = st.bends; i < BENDS; i++) { const d = i / 2 - 1, k = d > 0 ? 1 / shrink(d) : 0; B[i * 3] = along(gx, d) * k; B[i * 3 + 1] = along(gy, d) * k; B[i * 3 + 2] = wide(D0 + d); }
    st.ringN = total; st.ringFar = 0; while (st.ringFar < total - 1 && F[st.ringFar * RING + 2] < 0.26 * LAY.R) st.ringFar++; const L = st.lamp, LD = COIL ? K.lamp : LAMP, k = 1 / (LAY.R * shrink(LAMP)); L[3] = LAY.x + sx; L[4] = LAY.y + sy; L[0] = (X(LAMP) - L[3]) * k + lx; L[1] = (Y(LAMP) - L[4]) * k + ly; L[2] = LD;
  }
  const zoneOf = (D) => { let i = 0; while (i < 5 && D >= ends[i + 1]) i++; return i; };

  /** the acid: its surface, from far to near, each piece between two chords of the tube, tilted the way it sloshes */
  function wet() {
    st.poolN = 0; if (S.zone > 1) return -1; const t0 = S.time, DT = 0.14, B = st.pool; let any = false; for (let i = 0; i < 32; i += 4) if (C.pool(t0 + i * DT) > 0) any = true; if (!any) return -1; let rim = -1, n = 0;
    for (let i = 36; i >= -3; i--) { const t = t0 + i * DT * (i < 0 ? 0.6 : 1), D = C.dist(t), d = D - S.dist; if (d > T.far || d < -NEAR) continue; const h = C.pool(t), a = C.mid(t), s = shrink(d), r = LAY.R * wide(D) * s, x = X(d), y = Y(d), over = h > 0.001 ? 1 : 1.1, dim = 0.38 + 0.62 * Math.exp(-Math.max(0, d) * 0.16); if (d <= 0 && rim < 0) rim = Math.max(0, n - 2);
      for (const e of [-1, 1]) { const o = n++ * POOL, b = a - e * h, ax = Math.sin(b) * r, ay = Math.cos(b) * r, out = 0.09 * r * Math.sin(h) * e; B[o] = x - ax * over + out * Math.cos(a); B[o + 1] = y + ay * over + out * Math.sin(a); B[o + 6] = Math.sin(h) * 1.09; B[o + 2] = e; B[o + 3] = D; B[o + 4] = dim; B[o + 5] = 1 / s; } }
    if (n > 3) { const o = (n - 2) * POOL, wide_ = Math.hypot(B[o + POOL] - B[o], B[o + POOL + 1] - B[o + 1]); if (wide_ > 40) { const ux = (B[o + POOL] - B[o]) / wide_, uy = (B[o + POOL + 1] - B[o + 1]) / wide_, L = 1500; for (let e = 0; e < 2; e++) { const f = o + e * POOL, g = n++ * POOL, z = e ? 1 : -1; B[g] = B[f] - uy * L + ux * z * L * 0.5; B[g + 1] = B[f + 1] + ux * L + uy * z * L * 0.5; B[g + 2] = B[f + 2]; B[g + 3] = B[f + 3] - 1; B[g + 4] = 0.92; B[g + 5] = B[f + 5] / (1 + L * 1.0 / wide_); B[g + 6] = B[f + 6]; } } }      // and on, square to its surface, past the edge of the screen
    st.poolN = n; return rim < 0 ? n : rim;
  }
  function strip(from, n, al) { if (n < 4) return; const it = fresh(); it.kind = 2; it.from = from; it.n = n; it.al = al; }

  /* ---- a thing on its ring */
  const dimmed = [1, 1, 1], shade = (q, k, al = 1) => { dimmed[0] = q[0] * k; dimmed[1] = q[1] * k; dimmed[2] = q[2] * k; return dimmed; };
  /** what is made on the rim: it can be seen from the moment it is marked. true: it has been drawn */
  function made(th) {
    const left = th.t - S.time, K = th.kind; if (!THINGS[K].rim && !th.fall) return false; const all = m.warn + (th.lead || 0); if (left > all) return true; const r = rimR(), x = LAY.x + sx, y = LAY.y + sy, z = LAY.R / 384, k = clamp(1 - left / all, 0, 1), sn = Math.sin(th.a), cs = Math.cos(th.a);
    if (th.fall) { if (left <= 0) return false; const F = SHAPES[K], q = th.w * r / F[2]; blob(x - sn * (r - 8), y + cs * (r - 8), th.w * r * (0.5 + 0.6 * k), 0.55 * k); if (left > 1.05) return true; const u = 1 - left / 1.05, d = left * 2.6, g = (0.55 + 0.45 * u) * q, R0 = lerp(-0.86 * r, r - F[3] * q, u * u * (1.6 - 0.6 * u)); pic(K, X(d) - sn * R0, Y(d) + cs * R0, F[0] * g, F[0] * g, th.a + (1 - u) * 4 * (th.id & 1 ? 1 : -1), WHITE, Math.min(1, u * 6), 0.8); return true; }
    if (K === 'bubble') { if (left <= 0) return true; const g = 0.16 + 0.84 * S01(k), h = th.w * r * g * 1.12, w = 1 + (0.05 + 0.07 * (left < 0.5 ? 1 : 0)) * Math.sin(st.clock * (left < 0.5 ? 38 : 9) + th.id), b = r - h * 0.62; pic(K, x - sn * b, y + cs * b, h * w, h / w, th.a, ACID, Math.min(0.84, k * 5), 1); return true; }
    if (K === 'spray') { if (left <= 0 || left > 0.4) return true; for (let i = 0; i < 3; i++) { const u = 1 - left / 0.4 - i * 0.09; if (u < 0) continue; const a = th.a - th.from * (1 - u), b = r - 24 * z - Math.sin(Math.PI * u) * 150 * z, h = (32 - i * 8) * z; pic('drop', x - Math.sin(a) * b, y + Math.cos(a) * b, h, h, a, ACID, 1, 1); } return true; }
    // a jet: a spout at each end of it, a dribble, then right across for as long as it lasts
    const on = left <= 0 ? Math.min(1, -left * 12, (th.last + left) * 9) : 0, h = 66 * z * S01(k * 2.5) * (left < 0.4 && left > 0 ? 1 + 0.14 * Math.sin(st.clock * 46) : 1), b = r - 26 * z; if (left < -th.last) return true;
    if (!th.back) { if (on > 0) pic('.jet', x, y, th.w * r * 0.8 * on, r * 0.97, th.a, ACID, 0.93, fract(st.clock * 0.7) * 6.2832); else if (left < 0.45) pic('.jet', x, y, 9 * z, r * 0.95, th.a, ACID, 0.4 * (1 - left / 0.45), fract(st.clock * 0.7) * 6.2832); }
    pic('spout', x - sn * b, y + cs * b, h * 1.15, h, th.a, WHITE, 1, 1); if (on > 0) for (let i = 0; i < 4; i++) { const u = fract(st.clock * 2.6 + i * 0.25 + th.id * 0.13), a = th.a + (i - 1.5) * 0.12 * (1 + u), c = r - (50 + 90 * u) * z, g = 20 * z * (1 - u * 0.6); pic('drop', x - Math.sin(a) * c, y + Math.cos(a) * c, g, g, a, FROTH, 1 - u, 1); } return true;
  }
  function thing(th) {
    if (th.taken || made(th)) return; const d = th.D - S.dist, s = shrink(d); if (s > 1.6) return; const left = th.t - S.time, a = m.angleAt(th), x = X(d), y = Y(d), r = LAY.R * wide(th.D) * s, k = 0.42 + 0.58 * Math.exp(-Math.max(0, d) * 0.13), al = d < 0 ? clamp(1 - (s - 1) / 0.6, 0, 1) : 1, near = S01((th.D - S.dist < T.far - 0.2 ? T.far - d : 0) / 1.5);
    if (th.kind === 'noodle') { const h = (th.coil ? 25 : 30) * r / LAY.R; arc(x, y, r - 2 * h + 4 * s, r + 4 * s, a, th.w + 0.03, 1, th.id, shade(BLACK, 1), 0.35 * al * near); arc(x, y, r - 2 * h, r, a, th.w, 1, th.id, shade(NOODLE[th.coil ? 1 : 0], k), al * near); return; }
    if (th.kind === 'bone') { const h = 34 * r / LAY.R; arc(x, y, r - 2 * h, r + 2 * s, a, th.w, 2, th.id, shade(BONE, k), al * near); return; }
    if (th.kind === 'fold') { const shut = S01(1 - (left - 0.2) / 1.3), c = hue(th.D, zoneOf(th.D), 1), h = (0.10 + 0.31 * shut) * r; dimmed[0] = Math.min(1, c[0] * 1.2 + 0.1) * k; dimmed[1] = Math.min(1, c[1] * 1.12 + 0.05) * k; dimmed[2] = Math.min(1, c[2] * 1.3 + 0.08) * k; arc(x, y, r - h, r * 1.03, a, th.w * (0.55 + 0.45 * shut), 3, th.id, dimmed, al * near); return; }
    if (th.kind === 'string') { const h = 15 * r / LAY.R; arc(x, y, r - 2 * h - 14 * s, r - 14 * s, a, th.w, 1, th.id, shade(GUMMY, k), al * near); for (const e of [-1, 0, 1]) { const b = a + e * th.w * 0.86, g = (e ? 78 : 46) * r / LAY.R, R0 = r - g * 0.34; pic('gum', x - Math.sin(b) * R0, y + Math.cos(b) * R0, g, g * (1 + 0.06 * Math.sin(st.clock * 5 + e)), b, shade(WHITE, k), al * near, 0.8); } return; }
    if (th.kind === 'wave') { const on = left <= 0 && left > -th.last - 0.06, h = (on ? 46 : 24) * r / LAY.R, R0 = on ? rimR() : r, w = th.w + 0.04; if (left <= -th.last - 0.06) return; const px = on ? LAY.x + sx : x, py = on ? LAY.y + sy : y; arc(px, py, R0 - 2 * h, R0 + 3 * s, a, w, 1, th.id, shade(ACID, k), 0.95 * near); arc(px, py, R0 - 2 * h - 5 * s, R0 - 2 * h + 11 * s, a + (th.s || 1) * 0.05, w * 0.86, 1, th.id + 3, shade(FROTH, k), 0.95 * near); return; }
    if (th.kind === 'tablet') { const on = left <= 0, R0 = on ? rimR() : r, q = R0 / LAY.R, cx = on ? LAY.x + sx : x, cy = on ? LAY.y + sy : y, u = on ? clamp(1 + left / th.last, 0, 1) : 1; if (left < -th.last) return; const h = 84 * q * (0.45 + 0.55 * u), c = R0 - 58 * q * (0.45 + 0.55 * u); if (on) arc(cx, cy, R0 - 120, R0 + 4, a, th.w, 5, 0, FROTH, 0.75 * Math.min(1, u * 4)); pic('tablet', cx - Math.sin(a) * c, cy + Math.cos(a) * c, h, h, a + (on ? 0.1 * Math.sin(st.clock * 30) : st.clock), shade(WHITE, k), near * Math.min(1, u * 5), 0.8);
      for (let i = 0, n = on ? 11 : 4; i < n; i++) { const v = fract(st.clock * (1.1 + i * 0.07) + i * 0.37), b = a + (on ? ((i * 0.618) % 1 - 0.5) * 2 * th.w * 0.92 : (i - 1.5) * 0.1), g = (on ? 12 + 17 * ((i * 0.41) % 1) : 13) * q * Math.sin(Math.PI * Math.min(1, v * 1.15)) , e = R0 - (14 + (on ? 86 : 110) * v) * q; if (g > 0.5) pic('bubble', cx - Math.sin(b) * e, cy + Math.cos(b) * e, g, g, b, shade(FROTH, k), 0.95 * near * Math.min(1, u * 5), 1); } return; }
    if (th.kind === 'squeeze') { const shut = S01(1 - (left - 0.9) / 1.6), c = hue(th.D, zoneOf(th.D), 1), h = (0.12 + 0.26 * shut) * r, w = Math.PI - (Math.PI - th.w) * (2.4 - 1.4 * shut) * 1; dimmed[0] = Math.min(1, c[0] * 1.3 + 0.1) * k; dimmed[1] = Math.min(1, c[1] * 1.12 + 0.03) * k; dimmed[2] = Math.min(1, c[2] * 1.18 + 0.05) * k; arc(x, y, r - h, r * 1.03, a, Math.max(0.4, w), 3, th.id, dimmed, al * near); return; }
    const F = SHAPES[th.kind], pickup = th.fam === 'pick', K = th.w * r / F[2], bob = pickup ? 1 + 0.06 * Math.sin(st.clock * 7 + th.id) : 1, base = r - F[3] * K, px = x - Math.sin(a) * base, py = y + Math.cos(a) * base, t = a, h = F[0] * K;
    if (pickup) blob(px, py, h * 1.75, 0.6 * al * near, th.kind === 'sweet' ? [1, 0.95, 0.8] : th.kind === 'milk' ? MILKY : MINT, 0.1); else blob(x - Math.sin(a) * (r - 4 * s), y + Math.cos(a) * (r - 4 * s), h * 1.02, 0.5 * al * near);
    let hx = h * bob, hy = h * bob, turn = t; if (th.kind === 'worm') { const v = th.move === 'turn' ? Math.sign(m.angleAt(th) - angleSoon(th)) || 1 : th.move === 'close' ? th.rate : -Math.sign(th.rate); hx *= (1 + 0.08 * Math.sin(st.clock * 9 + th.id)) * (v < 0 ? -1 : 1); hy *= 1 - 0.1 * Math.sin(st.clock * 9 + th.id); } else if (th.kind === 'marble' && th.move) turn = a * 4; else if (th.kind === 'coin') hx *= 0.35 + 0.65 * Math.abs(Math.cos(st.clock * 2.2 + th.id));
    pic(th.kind, px, py, hx, hy, turn, shade(th.kind === 'sweet' ? SWEETS[th.id % 4] : WHITE, k), al * near, 0.8);
  }
  const angleSoon = (th) => { const l = th.t - S.time - 0.05; return l > 0 ? th.a + th.rate * Math.sin(Math.min(l, 2.6) * 1.9) * 0.62 : th.a; };

  /** a burp comes up the tube; steam off the acid */
  function air() {
    const l = S.burpIn; if (l < 1.5 && l > -0.55) for (let i = 0; i < 3; i++) { const d = Math.max(-0.75, l * 4.6 + i * 0.7), s = shrink(d), a = i * 2.1 + st.clock * 1.5 * S.burpDir, r = LAY.R * s; blob(X(d) - Math.sin(a) * r * 0.4, Y(d) + Math.cos(a) * r * 0.4, r * 0.72, 0.42 * (l < 0 ? 1 + l / 0.55 : S01((1.5 - l) * 2)), GAS, 0.1); }
    if (S.pool > 0.1) for (let i = 0; i < 5; i++) { const u = fract(st.clock * 0.3 + i * 0.37), d = 0.4 + i * 0.9, s = shrink(d), r = LAY.R * wide(S.dist + d) * s, c = Math.cos(S.pool) * r, e = (fract(i * 0.61) - 0.5) * 1.3 * Math.sin(S.pool) * r; blob(X(d) - Math.sin(S.mid) * c + Math.cos(S.mid) * e, Y(d) + Math.cos(S.mid) * c + Math.sin(S.mid) * e - u * 190 * s, (46 + 70 * u) * s, 0.34 * Math.sin(Math.PI * u) * Math.min(1, S.pool * 2), STEAM, 0.1); }
  }

  /* ---- the rim: the groove everybody sits on, and in it the places where things are about to land */
  function rim() {
    const r = rimR(), x = LAY.x + sx, y = LAY.y + sy, G = 30, c = zcol[S.zone].dark; arc(x, y, r - 46, r + 2, 0, Math.PI + 0.6, 5, 0, BLACK, 0.7); arc(x, y, r - 3, r + G + 3, 0, Math.PI + 0.02, 4, 0, shade(c, 0.62), 0.9);
    if (S.poolSoon > 0.02) arc(x, y, r + 3, r + G - 3, S.midSoon, S.poolSoon, 0, 0, ACID, 0.42); if (S.pool > 0.02) arc(x, y, r, r + G, S.mid, S.pool, 0, 0, ACID, 0.95);
    for (let i = m.things.length - 1; i >= 0; i--) {
      const th = m.things[i], left = th.t - S.time, warn = m.warn + (th.lead || 0); if (left <= -(th.last || 0) || left > warn || th.taken) continue; if (left <= 0) { arc(x, y, r + 2, r + G - 2, th.a, th.w, 0, 0, HOT, 0.8 + 0.2 * Math.sin(st.clock * 30)); continue; } const k = 1 - left / warn, soon = left < 0.5 ? 1 - left / 0.5 : 0, pickup = th.fam === 'pick';
      if (pickup) { arc(x, y, r + G * 0.5 - 5 - 4 * k, r + G * 0.5 + 5 + 4 * k, th.a, th.w * 0.8, 0, 0, MINT, 0.35 + 0.5 * k); continue; }
      const h = G * (0.16 + 0.36 * k * k + 0.10 * soon), mid = r + G * 0.5, q = tmp3; const base = th.fam === 'gum' ? GUMC : HOT, from = th.fam === 'gum' ? GUMC : AMBER; for (let j = 0; j < 3; j++) q[j] = Math.min(1, lerp(from[j], base[j], k * k) + 0.35 * soon * (0.5 + 0.5 * Math.sin(st.clock * 34)));
      if (soon) arc(x, y, r - 118, r + 4, th.a, th.w, 5, 0, base, 0.5 * soon); arc(x, y, mid - h - 3, mid + h + 3, th.a, th.w + 0.012, 0, 0, BLACK, 0.5); arc(x, y, mid - h, mid + h, th.a, th.w, 0, 0, q, 0.45 + 0.55 * k);
    }
    if (S.burpIn < m.warn && S.burpIn > -0.5) { const on = S.burpIn <= 0, k = on ? 1 : 1 - S.burpIn / m.warn, go = st.clock * (on ? 3.4 : 0.5 + k) * S.burpDir, h = (13 + 5 * k) * (on ? 1.15 : 1), v = 0.35 + 0.65 * k; for (let i = 0; i < 16; i++) { const a = i * TAU / 16 + go % (TAU / 16), q = r + G * 0.5; pic('chev', x - Math.sin(a) * q, y + Math.cos(a) * q, -h * S.burpDir * 1.5, h * 1.5, a, MINT, v, 1); } } // a burp is coming: which way it will blow
    for (const t of thuds) if (t.on) { const u = t.t / 0.22; arc(x, y, r - 6 - 26 * u, r + G + 20 * u, t.a, t.w, 0, 0, WHITE, 0.5 * (1 - u)); }
    for (let p = 0; p < P.length; p++) { const q = P[p]; if (q.gone || lost >= 0) continue; if (q.fly < 0) arc(x, y, r + G * 0.5 - 7, r + G * 0.5 + 7, q.a, T.hit + 0.02, 0, 0, ring[p], 1); if (q.flips > 0 && S.phase === 'run') { const b = q.fly < 0 ? q.a + Math.PI : q.from + Math.PI; arc(x, y, r + G * 0.5 - 5, r + G * 0.5 + 5, b, q.fly < 0 ? 0.03 : T.half, 0, 0, ring[p], q.fly < 0 ? 0.75 : 1); } }
  }
  const tmp3 = [0, 0, 0], faceTurn = [1, 1, 1];

  /** a player: the ring they wear, what is left of them, and a face. k: size, t: turned */
  function person(p, x, y, k, t, al, sq, face, stage3) {
    const b = body[p], s = stage3 || (P[p].depth < 0.24 ? 'bite' : P[p].depth < 0.56 ? 'lump' : 'pile'), h = SHAPES[s][0] * k, w = 64 * k, u = 1 + 0.22 * sq, v = 1 - 0.26 * sq, c = Math.cos(t), n = Math.sin(t), o = (dx, dy) => { o2[0] = x + c * dx - n * dy; o2[1] = y + n * dx + c * dy; };
    pic('float', (o(0, 16 * k), o2[0]), o2[1], w * u, w * v, t, ring[p], al, 0.6); o(0, (stage3 || s === 'pile' ? -6 : 0) * k + 10 * k * sq); pic(s, o2[0], o2[1], h * u, h * v, t, b.tint, al, 0.35); o(0, 16 * k); pic('floatF', o2[0], o2[1], w * u, w * v, t, ring[p], al, 0.6);
    o(b.lean * -7 * k, (s === 'pile' ? -18 : -12) * k + 8 * k * sq); pic(face, o2[0], o2[1], 40 * k * 0.92, 40 * k * 0.92, t, faceTurn, al, 1);
  }
  function players() {
    const r = rimR(), z = LAY.R / 384;
    for (let p = 0; p < P.length; p++) {
      const q = P[p], b = body[p], sp = splats[p]; if (sp.t < 1.6) { spot(sp.a, r - 24, o2); const g = 1 + 0.3 * Math.min(1, sp.t * 5); pic('splat', o2[0] + sx, o2[1] + sy, 84 * g * z, 84 * g * z, sp.a, b.tint, clamp(1.6 - sp.t, 0, 1), 0); } if (q.gone || lost >= 0) continue;
      let a = q.a, R0 = r - 50 * z, k = z, t = a, sq = b.bump, face = b.ow > 0 ? 'faceO' : b.smile > 0 ? 'faceG' : 'face', al = q.safe > 0 && S.phase === 'run' ? 0.35 + 0.65 * (Math.sin(st.clock * 30) > -0.2 ? 1 : 0) : 1;
      if (q.fly >= 0) { const f = q.fly, u = f * f * (3 - 2 * f); a = q.from; R0 = R0 * (1 - 2 * u); k *= 1 + 0.5 * Math.sin(f * Math.PI); t = a + Math.PI * u; face = 'faceG'; sq = 0; } else { t = a - b.lean * 0.16; if (b.drop > 0) { R0 *= 1 - b.drop * b.drop; k *= 1 + b.drop; } blob(LAY.x + sx - Math.sin(a) * (r - 6), LAY.y + sy + Math.cos(a) * (r - 6), 58 * z, 0.5); }
      const x = LAY.x + sx - Math.sin(a) * R0, y = LAY.y + sy + Math.cos(a) * R0; if (q.held > 0) { const w = 1 + 0.07 * Math.sin(st.clock * 40); pic('gum', LAY.x + sx - Math.sin(a) * (r - 26 * z), LAY.y + sy + Math.cos(a) * (r - 26 * z), 104 * z * w, 104 * z / w, a, WHITE, 1, 0.5); }
      if (q.coat > 0 && (q.coat > 1.2 || Math.sin(st.clock * 26) > -0.2)) { const w = 1 + 0.05 * Math.sin(st.clock * 7); put('.blob', x, y, 82 * k * w, 0, 0, 82 * k * w, MILKY, 0.55, 0.45); put('.ring', x, y, 78 * k * w, 0, 0, 78 * k / w, MILKY, 0.95, 0.09); }
      person(p, x, y, k, t, al, sq + 0.12 * Math.max(0, Math.sin(st.clock * 9 + p * 2)) * (S.phase === 'count' ? 1 : 0.35), face);
    }
  }
  /** the mouth: teeth above and below that come together on each count, open at Gulp and are left behind */
  function mouth() {
    if (S.phase !== 'count' && !(go > 0 && go < 0.55)) return; const g = go > 0 ? go / 0.55 : 0, s = 1 + g * g * 2.4, r = rimR(), shut = chew > 0 ? Math.sin(Math.min(1, (1 - chew) * 1.7) * Math.PI) : 0, z = LAY.R / 384;
    for (const e of [-1, 1]) for (let i = -3; i <= 3; i++) { const a = i * 0.34 + (e < 0 ? Math.PI : 0), q = (r * 1.42 - (0.30 * r) * shut) * s, x = LAY.x - Math.sin(a) * q, y = LAY.y + Math.cos(a) * q, h = (i ? 92 : 98) * z * s; pic('tooth', x, y, h, h, a, WHITE, 1, 1); }
  }

  /* ---- outside: a bottom over a bowl, and out they come, the smaller first */
  const CUT = 0.42, PLOP = 0.85, FALL = 0.3, order = two ? (P[0].score <= P[1].score ? [0, 1] : [1, 0]) : [0], size = (p) => (two ? clamp(0.8 + 0.55 * P[p].score / Math.max(1, P[0].score + P[1].score), 0.8, 1.35) : clamp(0.85 + P[p].score / 16000, 0.85, 1.3)), e4 = { x: 0, y: 0, k: 1, top: 0 };
  function endAt(i) { const k = LAY.upright ? 1.32 : 0.98, H = VIEW.h, mid = LAY.upright ? H * 0.5 : H * 0.55; e4.k = k; e4.x = VIEW.w / 2 + (two ? (i ? 92 : -92) * k : 0); e4.y = mid + 118 * k; e4.top = LAY.upright ? mid + 520 * k : mid - 250 * k; return e4; }
  function outside() {
    if (two && out < PLOP) { order[0] = P[0].score <= P[1].score ? 0 : 1; order[1] = 1 - order[0]; } const k = endAt(0).k, cx = VIEW.w / 2, w = VIEW.w / 2, H = VIEW.h, mid = e4.y - 118 * k, floor = e4.y + 220 * k; let sqz = 0; for (let i = 0; i < order.length; i++) { const u = (out - PLOP - i * 0.7) / 0.22; if (u > -1 && u < 1) sqz = Math.max(sqz, 1 - Math.abs(u)); }
    put('.fill', cx, floor / 2, w, 0, 0, floor / 2, WALLC, 1, 0.16); put('.fill', cx, (H + floor) / 2, w, 0, 0, (H - floor) / 2 + 1, FLOORC, 1, 0.3); blob(cx, floor + 60 * k, 300 * k, 0.4); pic('bowlB', cx, e4.y - 6 * k, 270 * k, 100 * k, 0, WHITE, 1, 1);
    for (let i = 0; i < order.length; i++) { const p = order[i], t = out - PLOP - i * 0.7; if (t < 0) continue; const e = endAt(i), g = size(p) * 1.55 * k, f = clamp(t / FALL, 0, 1), from = mid - 150 * k, y = lerp(from, e.y - 44 * g, f * f), sq = t > FALL ? Math.max(0, 1 - (t - FALL) * 3) * Math.abs(Math.cos((t - FALL) * 13)) : -0.4 * f; person(p, f < 1 ? lerp(cx, e.x, f) : e.x, y, g * (0.6 + 0.4 * f), 0, 1, sq, t < FALL ? 'faceO' : 'faceG', 'pile'); }
    pic('bowlF', cx, e4.y + 96 * k, 280 * k, 280 * k, 0, WHITE, 1, 1); pic('butt', cx, mid - 250 * k, 250 * k * (1 - 0.05 * sqz), 250 * k * (1 + 0.07 * sqz), 0, WHITE, 1, 0.6); if (out < CUT + 0.35) put('.fill', cx, H / 2, w, 0, 0, H / 2, WHITE, 1 - (out - CUT) / 0.35, 0);
  }
  const WALLC = [0.35, 0.68, 0.70], FLOORC = [0.93, 0.80, 0.62];

  /* ---- the list, from the back to the front */
  function lay() {
    st.itemN = 0; st.ringN = 0; st.poolN = 0; if (out >= CUT) { outside(); some(); return; } sway(); tube(); const L = m.things, near = wet();
    if (near > 0) strip(0, Math.min(st.poolN, near + 2), 0.94); let i = L.length - 1; if (S.zone === 1) air(); for (; i >= 0 && L[i].D > S.dist; i--) thing(L[i]); rim(); players(); if (near >= 0) strip(near, st.poolN - near, 0.84); for (; i >= 0; i--) thing(L[i]); mouth();
    if (red > 0.02) arc(LAY.x, LAY.y, LAY.R * 0.75, Math.hypot(VIEW.w, VIEW.h) * 0.62, 0, Math.PI + 0.3, 5, 0, HOT, 0.45 * red); if (out > 0) put('.fill', VIEW.w / 2, VIEW.h / 2, VIEW.w / 2, 0, 0, VIEW.h / 2, WHITE, S01(out / CUT), 0); some();
  }
  function some() {
    for (const b of bits) if (b.on) { const k = b.t / b.life, h = b.k * (1 - k * k) * (b.s === 'drop' ? 18 : 11); tmp3[0] = b.r; tmp3[1] = b.gr; tmp3[2] = b.b; pic(b.s, b.x + sx, b.y + sy, h, h, 0, tmp3, 1, 0.8); }
    for (const o of words) if (o.on) { const w = st.words && st.words[o.s]; if (!w) continue; const t = o.t, k = t < 0.08 ? 0.4 + t / 0.08 * 0.75 : t < 0.18 ? 1.15 - (t - 0.08) * 1.5 : 1, left = o.life - t; let hw = w.hw * o.size * k, hh = w.hh * o.size * k; const fit = Math.min(1, (VIEW.w - 24) / (2 * hw)), x = clamp(o.x, hw * fit + 8, VIEW.w - hw * fit - 8); put(o.s, x, o.y, hw * fit * o.turn, 0, 0, hh * fit * o.turn, WHITE, left < 0.2 ? left / 0.2 : 1); }
  }
  Object.assign(st, { step, resize() { place(two); }, settle() { for (const w of words) w.on = false; for (const b of bits) b.on = false; red = shake = sx = sy = 0; if (out >= 0) { out = 9; st.state.scene = 'end'; } lay(); st.state.busy = false; }, skip() { m.skip(); }, get rimR() { return rimR(); } });
  place(two); return st;
}
