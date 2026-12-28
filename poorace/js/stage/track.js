// What lies on one floor: the beat studs, the chart's things, what the other one throws, and every mess that is made. A thing at beat q stands at q * beatPx - scroll,
// whatever happens to it: only things already hit move from there.
// ROUND 2 (CONTRACT.md 9). A thing with a `rate` is shown (beat - pos) * rate beats from the runner until they meet, exactly at `beat`; from then on it goes by the song, so it
// flies on while the runner sits in a heap. A jet is a curtain of drops the whole `len` of its lane, worked out from the clock (nothing is remembered of a drop). A lob is
// drawn over both floors (strip -1) while it is in the air; then the rules make a poo of it. What is spilt stays (`smears`, at most KEEP).
import { THINGS, LOOKS, SPRITES, RACE, spriteOf } from '../core/catalog.js';
import { clamp, num, mix, rgb, shade, pooOf, PUFF, DROP, SMEAR, SPARK, TAU } from './parts.js';
import { across } from './layout.js';

const NONE = [], ONE = [0], ALL = [0, 1, 2], NAMES = {}, GOLD = 0xffd24a, HAS = new Set(SPRITES);
for (const k in THINGS) NAMES[k] = (LOOKS[k] || ['']).map((_, i) => { const n = spriteOf(k, i), h = spriteOf(k, i, true); return [n, HAS.has(h) ? h : n]; });
const SNACKS = { beans: 'snack.beans', chili: 'snack.chili', donut: 'snack.donut' };
const MUCK = [122, 74, 34], SPRAY = [rgb([150, 94, 44]), rgb([116, 68, 32]), rgb([186, 126, 62])], KEEP = 60, JET = THINGS.jet.h, AIR = THINGS.flyer.high;
const hump = (d, w) => (Math.abs(d) < w ? 0.5 + 0.5 * Math.cos(d / w * Math.PI) : 0), chance = (i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

export class Track {
  constructor(p, stage, ids) { this.p = p; this.st = stage; this.ids = ids; this.seen = new Map(); this.smears = []; this.was = null; this.fade = 1; this.trail = -99; }
  note(t) { let m = this.seen.get(t.id); if (!m) { m = { born: this.st.beat, hit: -1, blown: false, met: null, lob: t.kind === 'lob', down: false, x0: 0, y0: 0, k0: 1, set: false }; this.seen.set(t.id, m); } return m; }
  /** Something spilt on a lane, for good. w: how long, as a multiple of the picture's 200 units. */
  smear(beat, lane, tint, w = 1, h = 1) { this.smears.push({ beat, lane, tint, w: this.st.R.next() < 0.5 ? -w : w, h, s: SMEAR[this.st.R.int(3)] }); if (this.smears.length > KEEP) this.smears.shift(); }

  step(list, r, me) {
    const st = this.st, S = st.strips[this.p], D = st.D, bp = S.beatPx, B = st.beat, p = this.p, L0 = S.laneX, right = S.x + S.w + 160, end = st.length;
    const q0 = Math.max(0, Math.ceil((S.scroll - 60) / bp)), q1 = Math.min(end, Math.floor((S.scroll + S.w + 60) / bp)), pulse = st.pulse, now = me.vp;
    // the count of the floor: a stud on every beat in every lane, a bar line across all three on every fourth
    const rise = S.laneY[2] - S.laneY[0], lean = L0[0] - L0[2], long = Math.hypot(rise, lean) * 1.42, tilt = Math.atan2(rise, -lean);
    for (let q = q0; q <= q1; q++) {
      const x = S.x + q * bp - S.scroll, near = Math.max(0, 1 - Math.abs(q - now) * 5), k = 1 + 0.3 * pulse + 0.35 * near;
      if (q % 4 === 0) { const o = D.add('beat.bar', x, S.laneY[1], p, 0, 1, tilt); o.kx = long / 110; o.ky = S.laneK[1] * (0.85 + 0.45 * pulse + 0.4 * near); o.al = q === 0 ? 1 : 0.8; }
      else for (let l = 0; l < 3; l++) { const o = D.add('beat', x + L0[l], S.laneY[l], p, 0, S.laneK[l] * k); o.ky = 0.62; o.al = 0.75 + 0.25 * pulse; if (near > 0.2 && l === Math.round(me.lane)) { o.glow = near * 0.5; } }
    }
    const boosting = r && r.state === 'boost', was = this.was == null ? now : this.was; this.was = now;
    if (boosting) { if (now - this.trail > 3) this.trail = now - 0.3; while (now - this.trail >= 0.3) { this.trail += 0.3; this.smear(this.trail - 0.3 + st.R.range(-0.08, 0.08), me.lane + st.R.range(-0.16, 0.16), shade(this.paint(p), st.R.range(-0.15, 0.12)), st.R.range(0.45, 0.8), st.R.range(0.7, 1)); } }      // what a boost leaves behind it
    for (const m of this.smears) { const x = S.x + m.beat * bp + across(L0, m.lane) - S.scroll; if (x < S.x - 260 || x > right + 100) continue; const o = D.add(m.s, x, across(S.laneY, m.lane), p, 0, across(S.laneK, m.lane)); o.kx = Math.abs(m.w); o.fx = m.w < 0 ? -1 : 1; o.ky = m.h; o.tint = m.tint; o.al = 0.9; }

    for (const t of list || NONE) {
      if (!t) continue; const T = THINGS[t.kind] || THINGS.low, q = num(t.beat, -1e6), rate = num(t.rate, num(T.rate, 1));
      if (t.kind === 'jet') { this.jet(t, q, S, me, now, list); continue; }
      if (t.kind === 'lob' && t.state !== 'hit') { this.lob(t, q, S, now); continue; }
      let at = q, m = null;
      if (rate !== 1) {
        if (T.warn && t.state === 'there' && now > q - T.warn && now < q - 0.12) this.sign(t, S, clamp((now - q + T.warn) * 4, 0, 1));
        m = this.seen.get(t.id); if (now < q && !(m && m.met != null)) at = now + (q - now) * rate; else { if (!m) continue; if (m.met == null) m.met = B - (now - q); if (t.state !== 'hit') at = q + Math.max(0, B - m.met) * (1 - rate); }
      }
      const base = S.x + at * bp - S.scroll; if (base < S.x - 260 || base > right) continue; m = m || this.note(t);
      if (t.state === 'taken') continue;
      const all = t.lane === -1 || t.lane === 'all' || t.kind === 'wall', lanes = all ? ALL : ONE; ONE[0] = clamp(num(t.lane, 1), 0, 2) | 0; const snack = t.kind === 'snack', mine = all ? Math.round(me.lane) : ONE[0];
      if (t.state === 'hit' && m.hit < 0) { m.hit = B; this.crash(t, m, mine, S, false); }
      if (boosting && !snack && !m.lob && m.hit < 0 && was < q && now >= q && now - was < 1 && mine === Math.round(me.lane)) { m.hit = B; m.blown = true; this.crash(t, m, mine, S, true); }
      if (m.lob && !m.down && t.kind === 'poo') { m.down = true; m.born = B; this.crash(t, m, mine, S, false); }      // it came down beside them
      if (t.kind === 'lob') continue;                                                                       // on somebody's head: only the mess is left
      const hx = me.X(now), al = this.fade, look = NAMES[t.kind] || NAMES.low, nm = look[clamp(num(t.look, 0) | 0, 0, look.length - 1)] || look[0];
      for (const l of lanes) {
        const x = base + L0[l], y = S.laneY[l], k = S.laneK[l], w = T.w, struck = m.hit >= 0 && l === mine; if (al <= 0.01) continue;
        const sh = D.add('shadow', x + 5 * k, y + 2 * k, p, 0, k * w / 150); sh.al = 0.55 * al;
        if (snack) { const o = D.add(SNACKS[t.snack] || 'snack.beans', x, y - (12 + 9 * Math.sin((B + q) * Math.PI)) * k, p, l + 1, k * (1 + 0.1 * pulse), 0.10 * Math.sin((B + q) * Math.PI)); o.al = al; o.glow = 0.12 + 0.12 * pulse; sh.al *= 0.7; continue; }
        if (!struck) {
          if (rate !== 1) { this.mover(t, x, y, k, l, at, q, nm[0], sh, al, list); continue; }
          const o = D.add(nm[0], x, y, p, l + 1, k); o.al = al * (t.kind === 'block' && l > me.lane + 0.3 && l < me.lane + 1.6 ? this.veil(x, hx, k, l, me.lane) : 1);      // a tall thing nearer than the runner lets him be seen through it as it goes by
          if (t.kind === 'poo') { o.tint = rgb(this.colour(t)); const s = B - m.born; if (m.down && s < 0.6) { const j = Math.exp(-s * 9) * Math.cos(s * 26); o.ky = 1 - 0.5 * j; o.kx = 1 + 0.45 * j; } }
          continue;
        }
        const u = B - m.hit, up = t.kind === 'flyer' ? Math.min(AIR * k, 0.62 * (S.laneY[2] - S.laneY[1])) * Math.max(0, 1 - u * u * 9) + 8 * k : 0;                  // a flyer that has hit somebody drops where it was
        if (m.blown) {                                                                 // through it at full tilt: away it flies
          if (u > 1.1) continue; const o = D.add(nm[1], x + u * 330 * k, y - up - (330 * u - 300 * u * u) * k, p, 4, k, u * 6); o.al = al * clamp((1.1 - u) * 3, 0, 1); if (t.kind === 'poo') o.tint = rgb(this.colour(t)); sh.al *= Math.max(0, 1 - u * 2); continue;
        }
        const j = Math.exp(-u * 5) * Math.cos(u * 22), o = D.add(nm[1], x, y - up, p, l + 1, k, t.kind === 'poo' ? 0 : 0.10 * j); o.al = al; o.ky = 1 + 0.12 * j; o.kx = 1 - 0.1 * j; if (t.kind === 'poo') o.tint = rgb(this.colour(t));
      }
    }
    // the finish: it stands in front of the near lane, so they run through behind its posts
    const fx = S.x + end * bp - S.scroll; if (fx > S.x - 260 && fx < right) { const top = S.top + 20, y = S.laneY[2] + 14 * S.laneK[2], k = Math.min(1.5 * S.laneK[2], (y - top) / 520); D.add('finish.arch', fx, y, p, 4, k); }
  }
  /** How much of something in lane l, nearer than the runner, is left to be seen where he runs. */
  veil(x, hx, k, l, lane) { return 1 - 0.55 * clamp(2.2 - Math.abs(x - hx) / (48 * k), 0, 1) * clamp((l - lane - 0.3) * 3, 0, 1); }

  /** A flyer or a roller. at: the beat of track it is over now. It hops over whatever stands in its lane. */
  mover(t, x, y, k, l, at, q, name, sh, al, list) {
    const st = this.st, B = st.beat, p = this.p, S = st.strips[p], fly = t.kind === 'flyer', look = num(t.look, 0) | 0; let lift = 0;
    for (const o of list) if (o && o !== t && o.state !== 'taken' && !o.rate && o.kind !== 'snack' && o.kind !== 'jet' && o.kind !== 'lob' && (o.lane < 0 || o.lane === l) && Math.abs(o.beat - at) < 0.6) lift = Math.max(lift, ((THINGS[o.kind] || THINGS.low).h + 12 - (fly ? 24 : 0)) * hump(o.beat - at, 0.6));
    if (fly) {
      // the shadow says which lane: it is as dark as it goes, and he flies no higher than leaves him over his own lane
      const high = Math.min(AIR * k, 0.62 * (S.laneY[2] - S.laneY[1])), o = st.D.add(name, x, y - high - (7 * Math.sin((B + q) * TAU) + lift) * k, p, l + 1, k); o.al = al; sh.k *= 1.15; sh.al = al; const s2 = st.D.add('shadow', x + 5 * k, y + 2 * k, p, 0, sh.k * 0.8); s2.al = al;
      if (look === 1) o.a = -(B + q) * TAU * 1.4; else if (look === 2) { o.a = 0.16 * Math.sin((B + q) * TAU); } else { const f = Math.sin((B + q) * TAU * 3); o.ky = 1 + 0.16 * f; o.a = 0.06 * f; }
      return;
    }
    const spin = look !== 2, a = spin ? (at - q) * S.beatPx / (40 * k) : 0.05 * Math.sin(st.time * 31), half = spin ? 40 * k : 0, s = Math.sin((B + q) * TAU * 2), hop = lift * k + (spin ? 5 * k * Math.abs(s) : 0);
    const o = st.D.add(name, x - Math.sin(a) * half, y - half + Math.cos(a) * half - hop, p, l + 1, k, a); o.al = al; if (!spin) { o.ky = 1 + 0.04 * s; o.kx = 1 - 0.03 * s; } else { o.kx = 1 + 0.04 * s; o.ky = 1 - 0.04 * s; }
    if (x > S.x - 60 && x < S.x + S.w && st.R.next() < 0.25) st.fx.part(p, PUFF[st.R.int(3)], this.un(x) - 34 * k, y - 4 * k, -40 * k, -24 * k, 0.32, 0.2 * k, 0.55 * k, 0xe9ddc6, 0, 3, 0.55, l + 1);
  }
  /** Something is coming up from behind in this lane. */
  sign(t, S, u) { const l = clamp(num(t.lane, 1), 0, 2) | 0, k = S.laneK[l], pu = this.st.pulse, o = this.st.D.add('warn', S.x + mix(-50, 50 + 0.35 * (S.laneX[l] + 44), u), S.laneY[l] - 46 * k, this.p, 4, k * (0.95 + 0.28 * pu), 0.10 * Math.sin(this.st.time * 24) * pu); o.al = this.fade; o.glow = 0.5 * pu; }

  /** Poo in the air between the floors, and the ring where it will come down. */
  lob(t, q, S, now) {
    const st = this.st, by = t.by === 0 || t.by === 1 ? t.by : 1 - this.p, from = num(t.from, q - RACE.dropAhead), u = clamp((now - from) / Math.max(0.25, q - from), 0, 1), l = clamp(num(t.lane, 1), 0, 2) | 0, k = S.laneK[l], x = S.x + q * S.beatPx - S.scroll + S.laneX[l], y = S.laneY[l], m = this.note(t), al = this.fade; m.lob = true; if (al <= 0.01 || t.state !== 'there') return;
    if (!m.set) { m.set = true; const a = st.runners[by]; if (a && a !== st.runners[this.p]) { const b = a.point('butt'); m.x0 = b.x; m.y0 = b.y; m.k0 = a.K(); } else { m.x0 = x; m.y0 = S.top; m.k0 = k; } }
    if (x > S.x - 200 && x < S.x + S.w + 200) { const o = st.D.add('target', x, y, this.p, 0, k * (1.75 - 0.75 * u) * (1 + 0.08 * st.pulse)); o.al = al * (0.75 + 0.25 * u); o.glow = 0.25 + 0.35 * st.pulse; const s = st.D.add('shadow', x, y, this.p, 0, k * (0.15 + 0.45 * u)); s.al = 0.6 * al * u; }
    const o = st.D.add(NAMES.lob[0][0], mix(m.x0, x, u), mix(m.y0, y - 26 * k, u) - 130 * 4 * u * (1 - u), -1, 4, mix(m.k0 * 0.75, k * 1.1, u), (st.beat - m.born) * 5); o.tint = rgb(this.paint(by)); o.al = al;
  }

  /** The lane is under the spray from `beat` to `beat + len`: pipes over it (or drains in it) from one end to the other, a puddle and a curtain of drops between them.
   *  In the far lane it is always drains, whatever its look: a pipe up there would be half behind the slab. */
  jet(t, q, S, me, now, list) {
    const st = this.st, D = st.D, p = this.p, l = clamp(num(t.lane, 1), 0, 2) | 0, k = S.laneK[l], y = S.laneY[l], bp = S.beatPx, len = num(t.len, 1.5), x0 = S.x + q * bp - S.scroll + S.laneX[l], x1 = x0 + len * bp, al = this.fade; if (x1 < S.x - 160 || x0 > S.x + S.w + 160 || al <= 0.01) return;
    const m = this.note(t); if (t.state === 'hit' && m.hit < 0) { m.hit = st.beat; this.crash(t, m, l, S, false); }
    const up = l === 0 || num(t.look, 0) === 1, H = Math.min(JET * k, 1.75 * (S.laneY[2] - S.laneY[1]), y - S.top - 60 * k), see = l > me.lane + 0.3 ? 0.62 : 1,      // no higher than it must be, and thinner when he runs behind it: what lies in the lanes beyond has to be seen
      T = st.time, hx = me.X(now), nearer = l > me.lane + 0.3, a = S.x - 40, b = S.x + S.w + 40, behind = list.filter((o) => o && o !== t && !o.rate && o.state === 'there' && o.lane >= 0 && o.lane < l && o.kind !== 'jet' && o.kind !== 'lob' && o.beat > q - 0.5 && o.beat < q + len + 0.5).map((o) => S.x + o.beat * bp - S.scroll + S.laneX[o.lane]),
      thin = (x) => { let v = nearer ? this.veil(x, hx, k * 1.3, l, me.lane) : 1; for (const c of behind) v = Math.min(v, 1 - 0.68 * clamp(1.9 - Math.abs(x - c) / (44 * k), 0, 1)); return v; },      // whatever stands in a lane beyond is seen through it
       id = num(t.id, 0) * 31;
    const n = Math.max(1, Math.round(len * bp / (120 * k))), w = (x1 - x0) / n; for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) * w; if (x < a - 60 || x > b + 60) continue; const o = D.add(SMEAR[(i + id) % 3], x, y, p, 0, k); o.kx = w * 1.35 / (200 * k); o.ky = 1.55 + 0.1 * Math.sin(T * 5 + i); o.fx = i & 1 ? -1 : 1; o.tint = SPRAY[1]; o.al = 0.95 * al; }
    const mist = Math.ceil((x1 - x0) / (38 * k)); for (let i = 0; i <= mist; i++) { const x = x0 + (x1 - x0) * i / mist; if (x < a || x > b) continue; const o = D.add(PUFF[i % 3], x, y - H * 0.48, p, l + 1, k); o.kx = 1.7; o.ky = H / (50 * k) * (1.1 + 0.06 * Math.sin(T * 9 + i * 2)); o.tint = SPRAY[i & 1]; o.al = 0.5 * al * thin(x) * see * see; }
    const cols = Math.ceil((x1 - x0) / (17 * k)); for (let i = 0; i <= cols; i++) {
      const x = x0 + (x1 - x0) * i / cols; if (x < a || x > b) continue; const v = thin(x) * al * see;
      for (let j = 0; j < 2; j++) {
        const c = chance(i * 7 + j * 3 + id), f = (T * (1.5 + 0.5 * c) + c * 9 + j * 0.5) % 1, h = up ? H * (1 - (1 - f) * (1 - f)) : H * (1 - f * (0.45 + 0.55 * f)), sway = up ? (c - 0.5) * 50 * f * k : (c - 0.5) * 12 * k;
        const dk = k * (1.4 + 0.6 * c), ky = up ? 4.4 - 2.6 * f : 2.6 + 2.2 * f, o = D.add(DROP[(i + j) & 1], x + sway, y - Math.max(h, 9 * dk * ky), p, l + 1, dk); o.ky = ky; o.tint = SPRAY[(i * 5 + j) % 3]; o.al = v * (up ? clamp((1 - f) * 4, 0, 1) : 1);
      }
      if (i % 3 === 1) { const c = chance(i + id), f = (T * 2.3 + c * 5) % 1, o = D.add(DROP[0], x + (c - 0.5) * 60 * f * k, y - 34 * k * 4 * f * (1 - f), p, l + 1, k * 1.2); o.tint = SPRAY[2]; o.al = v; }      // it splashes
    }
    const src = Math.max(1, Math.round(len)); for (let i = 0; i <= src; i++) { const x = x0 + (x1 - x0) * i / src; if (x < a - 80 || x > b + 80) continue; const o = D.add(NAMES.jet[up ? 1 : 0][0], x, up ? y : y - H, p, up ? 0 : l + 1, k, up ? 0 : 0.03 * Math.sin(T * 27 + i)); o.al = al * (up ? 1 : 0.35 + 0.65 * thin(x)); }
  }

  /** a runner's poo, for what is spilt */
  paint(by) { const c = pooOf(this.ids[by]); return c[0] + c[1] + c[2] > 540 ? [c[0] * 0.66, c[1] * 0.62, c[2] * 0.5] : c; }      // a very pale poo (the pigeon's) is darkened on the track, so it never reads as a toilet roll
  colour(t) { return this.paint(t.by === 0 || t.by === 1 ? t.by : this.ids.length > 1 ? 1 - this.p : this.p); }
  un(x) { const S = this.st.strips[this.p]; return x - S.x + S.scroll; }
  crash(t, m, lane, S, blown) {
    const st = this.st, fx = st.fx, k = S.laneK[lane], wet = t.kind === 'poo' || t.kind === 'lob' || t.kind === 'jet', x = t.beat * S.beatPx + S.laneX[lane], y = S.laneY[lane], p = this.p, R = st.R;
    if (wet) {
      const c = t.kind === 'jet' ? MUCK : this.colour(t), big = t.kind === 'lob' || t.kind === 'jet', dn = 1 / S.beatPx; fx.burst(p, DROP, x, y - (big ? 60 : 10) * k, big ? 26 : 14, big ? 620 : 460, 0.65, 1.4, 0.5, rgb(c), 1300, 0.3, 1, 170, k, 4, y);
      this.smear(t.beat, lane, shade(c, -0.08), big ? 1.25 : 0.9, big ? 1.5 : 1.1); for (let i = 0; i < (big ? 4 : 2); i++) this.smear(t.beat + R.range(-90, 190) * k * dn, clamp(lane + R.range(-0.45, 0.45), 0, 2), shade(c, R.range(-0.05, 0.16)), R.range(0.35, 0.7), R.range(0.6, 1));
      if (big) return;
    }
    if (t.kind === 'block' && !t.look) for (let i = 0; i < (blown ? 7 : 5); i++) { const q = fx.part(p, 'star', x, y - (30 + i * 26) * k, R.range(blown ? 200 : 40, blown ? 700 : 300) * k, -R.range(80, 480) * k, 1, 0.62 * k, 0.55 * k, 0, 1300 * k, 0.2, 1, 4); q.floor = y - 14 * k; }
    fx.burst(p, PUFF, x, y - 30 * k, blown ? 9 : 5, 260, 0.5, 0.5, 1.2, 0xf4eee0, 0, 3, 0.8, 0, k); if (blown) fx.burst(p, SPARK, x, y - 40 * k, 6, 420, 0.5, 0.8, 0.2, GOLD, 300, 1, 1, 60, k);
  }
}
