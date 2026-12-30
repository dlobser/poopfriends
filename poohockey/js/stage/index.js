// Poop Hockey: what is on the screen and when (CONTRACT.md section 3). Reads the match, writes a list of sprites in SHEET units in the order they are drawn.
// Nothing is made anew after the first second: the items, the bits and the words are kept and used again (HEAT).
import { TABLE as T, TUNE, LAY, VIEW, ANIMALS, PLAYER_COLORS, MESS, place, sheetX, sheetY } from '../core/catalog.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (t) => 1 - (1 - t) ** 3, TAIL = 11, BITS = 190, WORDS = 8, DABS = 4096, PX = T.L + T.end, PY = T.W + T.wall;
const POOP = [0.52, 0.3, 0.13], TWIN = [0.46, 0.52, 0.18], WATER = [0.72, 0.92, 1], MUCK = [0.36, 0.2, 0.08], MUCK2 = [0.3, 0.34, 0.1], CRUMB = [0.62, 0.38, 0.16], K = TUNE.streak;
/** a friend's poo colour as rubber: lifted, so that the browns stand out from the dark floor */
const rubber = (id) => { const c = (ANIMALS[id] || ANIMALS.rabbit).poo.color, m = Math.max(...c), k = Math.max(1, 172 / m); return c.map((v) => Math.min(1, v * k / 255 + 0.03)); };

export function createStage({ match: m, view }) {
  // dabs: what was laid on the floor since the last picture, ten numbers each (render/paint.js takes them and empties the list). dry: seconds the muck has to dry
  const st = { items: [], itemN: 0, flash: { r: 0, g: 0, b: 0, a: 0 }, events: [], state: { busy: false }, isStandIn: false, dabs: new Float32Array(DABS * 10), dabN: 0, dry: 0, wash: null, clock: 0 };
  const cup = m.players.map((q) => rubber(q.friend)), ring = PLAYER_COLORS.map((c) => c.map((v) => Math.min(1, v / 255 * 1.12))), two = !m.players[1].cpu;
  const hands = [0, 1].map(() => ({ hit: 0, a: 0, lx: 0, ly: 0 })), tails = new Map(), bits = [], words = [], score = [{ n: 0, pop: 0 }, { n: 0, pop: 0 }], drops = [];
  for (let i = 0; i < BITS; i++) bits.push({ on: false, s: 'bit', x: 0, y: 0, vx: 0, vy: 0, t: 0, life: 1, k: 1, r: 1, g: 1, b: 1, z: 0, vz: 0 }); for (let i = 0; i < WORDS; i++) words.push({ on: false, s: '', x: 0, y: 0, t: 0, life: 1, size: 1, turn: 1, floor: false }); for (let i = 0; i < 2; i++) drops.push({ on: false, x: 0, y: 0, t: 0, life: 1, id: 0 });
  let bi = 0, clock = 0, over = -1, flashT = 0, seed = 5; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, R = (a, b) => a + (b - a) * rnd();

  /* ---- putting things in the list */
  function put(s, x, y, a, b, c, d, col, al, soft = 0) {
    const it = st.items[st.itemN] || (st.items[st.itemN] = {}); st.itemN++; it.s = s; it.x = x; it.y = y; it.a = a; it.b = b; it.c = c; it.d = d; it.r = col[0]; it.g = col[1]; it.bl = col[2]; it.al = al; it.soft = soft;
  }
  const COIL1 = [0.66, 0.4, 0.18], COIL2 = [0.6, 0.68, 0.26], BIG = [1, 0.5, 0.72], TINY = [1, 0.86, 0.3], shade = [1, 1, 1], WHITE = [1, 1, 1], BLACK = [0.05, 0.02, 0.08];
  /** a picture of half size h (sheet units), turned by a */
  function pic(s, x, y, h, a, col, al) { const c = Math.cos(a) * h, n = Math.sin(a) * h; put(s, x, y, c, n, -n, c, col, al); }
  /** squashed by k along the direction a, but not turned: the light on it stays where it was */
  function squash(s, x, y, h, a, k, col, al) { const c = Math.cos(a), n = Math.sin(a), u = 1 - k, v = 1 + k * 0.6; put(s, x, y, h * (u * c * c + v * n * n), h * (u - v) * c * n, h * (u - v) * c * n, h * (u * n * n + v * c * c), col, al); }
  function bit(s, x, y, vx, vy, life, k, col, vz = 0) { const b = bits[bi]; bi = (bi + 1) % BITS; b.on = true; b.s = s; b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.t = 0; b.life = life; b.k = k; b.r = col[0]; b.g = col[1]; b.b = col[2]; b.z = 0; b.vz = vz; b.land = 0; b.green = 0; return b; }
  const splash = (x, y, n, v, k, col, a = 0, wide = Math.PI) => { for (let i = 0; i < n; i++) { const q = a + R(-wide, wide), u = v * R(0.35, 1); bit(rnd() < 0.3 ? 'bub' : 'bit', x, y, Math.cos(q) * u, Math.sin(q) * u, R(0.3, 0.7), k * R(0.5, 1.1), col, R(60, 240)); } };
  /* ---- the muck. A dab: a lump r wide and len long (half sizes) lying along a; w how thick; tear: fat at the front with a thin tail behind */
  function dab(x, y, r, len, a, w, green = 0, tear = 0) { if (st.dabN >= DABS) return; const o = st.dabN++ * 10, D = st.dabs, L = Math.max(len, r); D[o] = x; D[o + 1] = y; D[o + 2] = w; D[o + 3] = green; D[o + 4] = Math.cos(a) * L; D[o + 5] = Math.sin(a) * L; D[o + 6] = r; D[o + 7] = rnd(); D[o + 8] = tear; D[o + 9] = clock; }
  /** a splat where something hit: a few lumps run together */
  function splat(x, y, r, green) { for (let i = 0; i < 4; i++) { const q = R(0, 6.283), d = R(0, 0.6) * r, s = r * R(0.45, 1); dab(x + Math.cos(q) * d, y + Math.sin(q) * d, s, s * R(1, 1.5), q, 0.75, green); } }
  /** n bits of it flying off round the direction a: each one lands as a teardrop pointing the way it flew */
  function fling(x, y, a, wide, n, v0, v1, r0, r1, green) { for (let i = 0; i < n; i++) { const q = a + R(-wide, wide), u = v0 + (v1 - v0) * rnd() ** 1.7, b = bit('bit', x, y, Math.cos(q) * u, Math.sin(q) * u, R(0.1, 0.36), 0.5 + rnd() * 0.5, green ? TWIN : CRUMB, R(50, 210)); b.land = r0 + (r1 - r0) * rnd() ** 2; b.green = green; } }
  const greenOf = (id) => { for (const c of m.poops) if (c.id === id) return c.twin ? 1 : 0; return 0; }, greenAt = (x, y) => { let g = 0, d = 1e9; for (const c of m.poops) { const q = (c.x - x) ** 2 + (c.y - y) ** 2; if (q < d) { d = q; g = c.twin ? 1 : 0; } } return g; };
  function word(s, x, y, size, life, turn = 1) { let w = words[0]; for (const o of words) { if (!o.on) { w = o; break; } if (o.t > w.t) w = o; } w.on = true; w.s = '#' + s; w.x = x; w.y = y; w.size = size; w.life = life; w.t = 0; w.turn = turn; }
  /** said to both: once in the middle, or, with a phone between two people, once for each, the right way up for them */
  function call(s, size, life, back = 150) { if (LAY.upright && two) { word(s, LAY.x, LAY.y + back * LAY.z, size, life, 1); word(s, LAY.x, LAY.y - back * LAY.z, size, life, -1); } else word(s, LAY.x, LAY.y - (LAY.upright ? -back : back * 1.2) * LAY.z, size, life, 1); }
  const flash = (c, a) => { st.flash.r = c[0]; st.flash.g = c[1]; st.flash.b = c[2]; flashT = a; };

  const ON = {
    count: (e) => call(String(e.n), 190, 0.9, 170), go: () => call('Go!', 170, 0.8, 170),
    hit: (e) => { const h = hands[e.p]; h.hit = 0.35 + 0.65 * e.k; h.a = e.a; const t = tails.get(e.id); if (t) { t.hit = 0.2 + 0.8 * e.k; t.a = e.a; } if (e.k > 0.22) splash(e.x, e.y, 1 + (e.k * 4 | 0), 200 + 460 * e.k, 0.55 + 0.4 * e.k, WATER, e.a, 1);
      if (e.k > 0.16) { const g = greenOf(e.id); fling(e.x, e.y, e.a, 0.8, 4 + (e.k * 22 | 0), 220, 520 + 1500 * e.k, 4, 8 + 14 * e.k, g); fling(e.x, e.y, e.a + Math.PI, 1.3, (e.k * 8) | 0, 150, 560, 3.5, 8, g); if (e.k > 0.3) splat(e.x + Math.cos(e.a) * 14, e.y + Math.sin(e.a) * 14, 12 + 26 * e.k, g); } },
    wall: (e) => { let b = null, d = 1e9; for (const c of m.poops) { const q = (c.x - e.x) ** 2 + (c.y - e.y) ** 2; if (q < d) { d = q; b = c; } } const t = b && tails.get(b.id); if (t) { t.hit = Math.max(t.hit, 0.15 + 0.7 * e.k); t.a = e.a; } if (e.k > 0.3) splash(e.x, e.y, 1 + (e.k * 3 | 0), 260 * e.k + 80, 0.5, WATER, e.a, 1.1);
      if (e.k > 0.2) { const g = b && b.twin ? 1 : 0, x = e.x + Math.cos(e.a) * 9, y = e.y + Math.sin(e.a) * 9; fling(x, y, e.a, 1.4, 3 + (e.k * 14 | 0), 120, 320 + 950 * e.k, 3.5, 6 + 11 * e.k, g); if (e.k > 0.32) splat(x, y, 10 + 20 * e.k, g); } },
    goal: (e) => { const s = e.x < 0 ? -1 : 1, c = ring[e.p]; score[e.p].n = e.score; score[e.p].pop = 1; flash(c, 1); splash(s * (T.L + 10), e.y, 22, 620, 1.05, WATER, s < 0 ? 0 : Math.PI, 1.3); call(e.own ? 'Own goal!' : 'Goal!', 150, 1.15, 170); st.events.push({ type: 'gurgle', x: s * T.L }); fling(s * (T.L - 12), e.y, s < 0 ? 0 : Math.PI, 1.25, 26, 200, 1350, 4, 15, greenAt(e.x, e.y)); },
    point: () => { point = 1.25; }, warn: (e) => call(MESS[e.kind], 86, 1.3, e.y < 0 && !LAY.upright ? -230 : 230)      /* not on top of the place itself */,
    mess: (e) => { if (e.kind === 'puddle') splash(e.x, e.y, 16, 420, 1, WATER); else if (e.kind === 'twin') splash(e.x, e.y, 8, 300, 0.8, TWIN); }, messEnd: (e) => { if (e.kind === 'twin' && e.x != null) splash(e.x, e.y, 14, 260, 0.9, TWIN); else if (e.kind === 'puddle' && pud.on) { splash(pud.x, pud.y, 8, 200, 0.7, WATER); } },
    serve: (e) => splash(e.x, e.y, 8, 260, 0.7, WATER), skid: (e) => fling(e.x, e.y, e.a + (rnd() < 0.5 ? 1.57 : -1.57), 0.9, 4, 120, 460, 3.5, 7.5, greenOf(e.id)),
    split: (e) => { fling(e.x, e.y, e.a, Math.PI, 40, 200, 1500, 4, 16, 0); splat(e.x, e.y, 40, 0); flash(POOP, 0.5); call('Splat!', 120, 0.9, 200); }, clump: (e) => { fling(e.x, e.y, 0, Math.PI, 10, 120, 520, 4, 11, 0); splat(e.x, e.y, 18, 0); },
    dripWarn: (e) => { const d = drops[0].on ? drops[1] : drops[0]; d.on = true; d.x = e.x; d.y = e.y; d.t = 0; d.life = TUNE.dripWarn; d.id = e.id; }, dripOff: (e) => { for (const d of drops) if (d.id === e.id) d.id = 0; },
    drip: (e) => { splash(e.x, e.y, 18, 520, 1.05, WATER); call('Drip!', 74, 0.8, 230); },
    over: (e) => { over = 0; point = 0; const q = m.players[e.winner]; flash(ring[e.winner], 1); overWord = two || q.cpu ? (two ? ANIMALS[q.friend].name + ' wins!' : 'The computer wins') : 'You win!'; },
  };
  let point = 0, overWord = ''; const pud = { on: false, x: 0, y: 0, k: 0, turn: 1, a: 0, r: TUNE.puddle.r };

  function step(dt) {
    clock += dt; st.clock = clock; st.dry += dt; st.events.length = 0; for (const e of m.events) { const f = ON[e.type]; if (f) f(e); }
    if (dt > 0) advance(dt); lay();
  }
  function advance(dt) {
    flashT = Math.max(0, flashT - dt * 2.2); if (point > 0 && (point -= dt) <= 0 && m.state.phase !== 'over') call('Match point', 80, 1.2, 230);
    for (const p of [0, 1]) { const h = hands[p], q = m.pushers[p], k = 1 - Math.exp(-dt * 16); h.hit = Math.max(0, h.hit - dt * 5); h.lx += (clamp(-q.vx * 0.011, -13, 13) - h.lx) * k; h.ly += (clamp(-q.vy * 0.011, -13, 13) - h.ly) * k; score[p].pop = Math.max(0, score[p].pop - dt * 0.8); }
    for (const t of tails.values()) { t.seen = false; if (t.hit > 0) t.hit = Math.max(0, t.hit - dt * 5.5); }
    for (const c of m.poops) {
      let t = tails.get(c.id); if (!t) { t = { x: new Float32Array(TAIL), y: new Float32Array(TAIL), n: 0, i: 0, hit: 0, a: 0, seen: true, age: 0, id: c.id, pen: false, px: 0, py: 0, ph: R(0, 9) }; tails.set(c.id, t); } t.seen = true; t.age += dt; t.i = (t.i + 1) % TAIL; t.x[t.i] = c.x; t.y[t.i] = c.y; t.n = Math.min(TAIL, t.n + 1); trail(c, t);
    }
    for (const t of tails.values()) if (!t.seen) tails.delete(t.id);
    const u = m.puddle; if (u) { pud.on = true; pud.x = u.x; pud.y = u.y; pud.turn = u.turn; pud.k = Math.min(1, pud.k + dt * 5); if (u.left < 0.7) pud.k = Math.max(0.05, u.left / 0.7); } else { pud.k = Math.max(0, pud.k - dt * 6); if (!pud.k) pud.on = false; } pud.a += pud.turn * dt * 1.5;
    st.wash = pud.on && pud.k > 0.5 ? pud : null;
    for (const b of bits) if (b.on) { if ((b.t += dt) > b.life) { b.on = false; if (b.land) { const v = Math.hypot(b.vx, b.vy); dab(b.x, b.y, b.land, b.land * (1.2 + Math.min(2.6, v / 140)), Math.atan2(b.vy, b.vx), R(0.6, 1), b.green, 1); } continue; } const f = Math.exp(-dt * 3); b.vx *= f; b.vy *= f; b.x += b.vx * dt; b.y += b.vy * dt; b.vz -= 700 * dt; b.z = Math.max(0, b.z + b.vz * dt); }
    for (const w of words) if (w.on && (w.t += dt) > w.life) w.on = false; for (const d of drops) if (d.on && (d.t += dt) > d.life) d.on = false;
    if (over >= 0) { over += dt; if (over > 0.9 && over - dt <= 0.9) call(overWord, 120, 9, 170); if (over < 2.6 && ((clock * 12) | 0) !== (((clock - dt) * 12) | 0)) { const s = m.state.winner ? 1 : -1; splash(s * R(120, 620), R(-280, 280), 7, 330, 1, rnd() < 0.5 ? ring[m.state.winner] : POOP); } }
    st.state.busy = m.state.phase === 'over' && over < 3;
  }

  /** the smear a rolling poop leaves, while the rules say it is leaving one (match.js: c.pen): lumps along its way, never two alike, a fat one now and then,
   *  and drops flung out to the sides */
  function trail(c, t) {
    if (c.state !== 'live' || !c.pen) { t.pen = false; return; } if (!t.pen) { t.pen = true; t.px = c.x; t.py = c.y; return; }
    const dx = c.x - t.px, dy = c.y - t.py, d = Math.hypot(dx, dy), gap = c.r * 0.3; if (d > 260) { t.px = c.x; t.py = c.y; return; } if (d < gap) return;
    const ux = dx / d, uy = dy / d, a = Math.atan2(dy, dx), g = c.twin ? 1 : 0; let s = gap;
    for (; s <= d; s += gap) {
      t.ph += R(0.12, 0.55); const wob = 0.8 + 0.3 * Math.sin(t.ph) + 0.16 * Math.sin(t.ph * 2.7 + 1), rr = c.r * K.w * wob, off = c.r * 0.14 * Math.sin(t.ph * 1.9), x = t.px + ux * s - uy * off, y = t.py + uy * s + ux * off, u = rnd();
      dab(x, y, rr, rr * 1.6, a, 0.6, g);
      if (u < 0.085) { const sd = rnd() < 0.5 ? -1 : 1, far = c.r * R(0.55, 2.1), q = a + sd * R(0.5, 1.3), rd = R(3.5, 10); dab(x + Math.cos(q) * far, y + Math.sin(q) * far, rd, rd * R(1.3, 3), q, R(0.6, 1), g, 1); }
      else if (u < 0.12) dab(x, y, rr * 1.5, rr * 1.7, a + R(-0.5, 0.5), 0.85, g);
    }
    t.px += ux * (s - gap); t.py += uy * (s - gap);
  }

  /* ---- the list, from the floor up */
  function lay() {
    st.itemN = 0; const z = LAY.z, f = st.flash; f.a = flashT; const flip = LAY.upright && two ? -1 : 1;
    for (const p of [0, 1]) { // the score, on the floor of each half
      const q = score[p], k = q.pop > 0 ? 1 + 0.35 * Math.sin(Math.min(1, (1 - q.pop) * 3) * Math.PI) : 1, h = 250 * z * k; num(q.n, sheetX(p ? 440 : -440, 0), sheetY(p ? 440 : -440, 0), h, p ? flip : 1, 0.2 + 0.7 * q.pop); }
    // the muck: one picture of the whole floor, lit and kept by render/paint.js
    put('.paint', LAY.x, LAY.y, sheetX(PX, 0) - LAY.x, sheetY(PX, 0) - LAY.y, sheetX(0, PY) - LAY.x, sheetY(0, PY) - LAY.y, WHITE, 1);
    if (pud.on) { const h = pud.r * 1.08 * ease(pud.k) * z, c = Math.cos(pud.a) * h, n = Math.sin(pud.a) * h, x = sheetX(pud.x, pud.y), y = sheetY(pud.x, pud.y), s = pud.turn; put('puddle', x, y, c, n, -n * s, c * s, WHITE, 0.86); }
    const w = m.warn; if (w) {
      const t = clamp(1 - w.t, 0, 1), x = sheetX(w.x, w.y), y = sheetY(w.x, w.y), blink = 0.55 + 0.45 * Math.sin(clock * 22);
      if (w.kind === 'puddle') { ringAt(x, y, TUNE.puddle.r * z * (0.35 + 0.65 * ease(t)), WATER, 0.95 * blink, 0.05); ringAt(x, y, TUNE.puddle.r * z * 0.5 * ease(t), WATER, 0.6, 0.08); }
      else if (w.kind === 'twin') { const a = LAY.upright ? (w.y < 0 ? 0 : Math.PI) : w.y < 0 ? Math.PI / 2 : -Math.PI / 2, d = (34 + 16 * Math.sin(clock * 14)) * z; pic('arrow', x + Math.cos(a) * d, y + Math.sin(a) * d, 42 * z, a, TWIN, 1); }
      else for (const c of m.poops) if (c.state === 'live') { const q = c.r + (TUNE[w.kind] - c.r) * t; ringAt(sheetX(c.x, c.y), sheetY(c.x, c.y), (q + 16) * z, w.kind === 'big' ? BIG : TINY, blink, 0.14); }
    }
    if (m.state.phase === 'play') say();
    for (const c of m.poops) if (c.state === 'live') blob(sheetX(c.x, c.y) + 6 * z, sheetY(c.x, c.y) + 10 * z, c.r * 1.2 * z, 0.5); for (const q of m.pushers) blob(sheetX(q.x, q.y) + 11 * z, sheetY(q.x, q.y) + 18 * z, TUNE.R * 1.17 * z, 0.55);
    for (const c of m.poops) {
      const t = tails.get(c.id), col = c.twin ? TWIN : POOP; let x = c.x, y = c.y, r = c.r, al = 1, dark = 1, a = c.a;
      if (c.state === 'drain') { const k = clamp(c.t / 0.62, 0, 1), s = c.x < 0 ? -1 : 1; if (k >= 1) continue; x = c.x + (s * (T.L + 30) - c.x) * ease(Math.min(1, k * 2)); y = c.y + Math.sin(k * 9) * 10 * (1 - k); r *= 1 - 0.85 * k * k; dark = 1 - 0.75 * k; a += k * 9; }
      else if (t && t.age < 0.22) r *= 1 + 0.9 * (1 - t.age / 0.22) ** 2; if (c.twin && c.left < TUNE.twin.fade) al = 0.45 + 0.55 * Math.abs(Math.sin(clock * 11));
      const X = sheetX(x, y), Y = sheetY(x, y), h = r * z * 40 / 35, e = t ? t.hit : 0, turn = (t ? t.a : 0) - (LAY.upright ? Math.PI / 2 : 0), D = shade; D[0] = col[0] * dark; D[1] = col[1] * dark; D[2] = col[2] * dark; squash('poop', X, Y, h, turn, 0.3 * e, D, al); pic('swirl', X, Y, r * z * 34 / 35, a, col === TWIN ? COIL2 : COIL1, al * dark);
    }
    for (const p of [0, 1]) {
      const q = m.pushers[p], h = hands[p], X = sheetX(q.x, q.y), Y = sheetY(q.x, q.y), a = h.a - (LAY.upright ? Math.PI / 2 : 0), k = TUNE.R / 61.6; squash('ring', X, Y, 66 * k * z, a, 0.12 * h.hit, ring[p], 1); squash('cup', X, Y, 60 * k * 0.97 * z, a, 0.18 * h.hit, cup[p], 1);
      const ox = (LAY.upright ? h.ly : h.lx) * z, oy = (LAY.upright ? -h.lx : h.ly) * z; blob(X + ox * 0.5 + 4 * z, Y + oy * 0.5 + 6 * z, 20 * z, 0.4); pic('knob', X + ox, Y + oy, 20 * 1.15 * z, 0, WHITE, 1);
    }
    for (const b of bits) if (b.on) { const k = b.t / b.life, h = b.k * (1 - k * k) * (b.s === 'bub' ? 16 : 10) * z, X = sheetX(b.x, b.y), Y = sheetY(b.x, b.y) - b.z * 0.4 * z, it = bitCol; it[0] = b.r; it[1] = b.g; it[2] = b.b; pic(b.s, X, Y, h * (1 + b.z * 0.004), 0, it, 1); }
    for (const d of drops) if (d.on) { // a drop from the ceiling: its shadow draws together where it will land
      const t = d.t / d.life; let x = d.x, y = d.y; for (const c of m.poops) if (c.id === d.id) { x = c.x; y = c.y; } if (!d.id) continue; const X = sheetX(x, y), Y = sheetY(x, y); ringAt(X, Y, (110 - 66 * t) * z, WATER, 0.25 + 0.6 * t, 0.12); const u = 1 - t; pic('drop', X, Y - u * u * 190 * z, (34 + 60 * u) * z, 0, WHITE, clamp(t * 4, 0, 1)); }
    if (m.state.phase !== 'play') say();
  }
  /** the words: over everything, but during play under the poops and the plungers, which nobody may lose sight of */
  function say() {
    for (const o of words) if (o.on) { const t = o.t, k = (t < 0.08 ? 0.4 + t / 0.08 * 0.75 : t < 0.18 ? 1.15 - (t - 0.08) * 1.5 : 1), left = o.life - t; num2(o.s, o.x, o.y, o.size * k, o.turn, left < 0.2 ? left / 0.2 : 1); }
  }
  const bitCol = [1, 1, 1], blob = (x, y, r, al) => put('.blob', x, y, r, 0, 0, r, BLACK, al, 0.35), ringAt = (x, y, r, col, al, w) => put('.ring', x, y, r, 0, 0, r, col, al, w);
  const DIG = Array.from({ length: 12 }, (_, i) => '#' + i), num = (n, x, y, size, turn, al) => num2(DIG[clamp(n, 0, 11)], x, y, size, turn, al);
  function num2(s, x, y, size, turn, al) { const w = st.words && st.words[s]; if (!w) return; let hw = w.hw * size, hh = w.hh * size; const fit = Math.min(1, (VIEW.w - 24) / (2 * hw)); hw *= fit; hh *= fit; put(s, x, y, hw * turn, 0, 0, hh * turn, WHITE, al); }

  Object.assign(st, { step, words: null, resize() { place(); }, settle() { for (const w of words) w.on = false; for (const b of bits) b.on = false; flashT = 0; lay(); }, skip() { if (over >= 0) { over = 3; st.state.busy = false; } } });
  place(); return st;
}
