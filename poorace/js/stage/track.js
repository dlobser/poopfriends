// What lies on one floor: the beat studs, the chart's things, poos dropped by the other one, skid marks. A thing at beat q stands at q * beatPx - scroll, whatever
// happens to it: only things already hit move from there.
import { THINGS } from '../core/catalog.js';
import { clamp, num, rgb, shade, pooOf, PUFF, DROP, SPLAT, SPARK } from './parts.js';
import { across } from './layout.js';

const NONE = [], ONE = [0], ALL = [0, 1, 2], NAMES = {}, GOLD = 0xffd24a;
for (const k in THINGS) NAMES[k] = [`thing.${k}`, `thing.${k}.hit`];
const SNACKS = { beans: 'snack.beans', chili: 'snack.chili', donut: 'snack.donut' }, FALL = 0.55;      // FALL: beats a dropped poo is in the air

export class Track {
  constructor(p, stage, ids) { this.p = p; this.st = stage; this.ids = ids; this.seen = new Map(); this.marks = []; this.was = null; this.fade = 1; }
  note(t) { let m = this.seen.get(t.id); if (!m) { m = { born: this.st.beat, hit: -1, blown: false, gone: false, landed: false }; this.seen.set(t.id, m); } return m; }
  mark(beat, lane, tint, w) { this.marks.push({ beat, lane, tint, w, s: SPLAT[this.st.R.int(4)] }); if (this.marks.length > 16) this.marks.shift(); }

  step(list, r, me) {
    const st = this.st, S = st.strips[this.p], D = st.D, bp = S.beatPx, B = st.beat, R = st.R, p = this.p, L0 = S.laneX, right = S.x + S.w + 160, end = st.length;
    const q0 = Math.max(0, Math.ceil((S.scroll - 60) / bp)), q1 = Math.min(end, Math.floor((S.scroll + S.w + 60) / bp)), pulse = st.pulse, now = me.vp;
    // the count of the floor: a stud on every beat in every lane, a bar line across all three on every fourth
    const rise = S.laneY[2] - S.laneY[0], lean = L0[0] - L0[2], long = Math.hypot(rise, lean) * 1.42, tilt = Math.atan2(rise, -lean);
    for (let q = q0; q <= q1; q++) {
      const x = S.x + q * bp - S.scroll, near = Math.max(0, 1 - Math.abs(q - now) * 5), k = 1 + 0.3 * pulse + 0.35 * near;
      if (q % 4 === 0) { const o = D.add('beat.bar', x, S.laneY[1], p, 0, 1, tilt); o.kx = long / 110; o.ky = S.laneK[1] * (0.85 + 0.45 * pulse + 0.4 * near); o.al = q === 0 ? 1 : 0.8; }
      else for (let l = 0; l < 3; l++) { const o = D.add('beat', x + L0[l], S.laneY[l], p, 0, S.laneK[l] * k); o.ky = 0.62; o.al = 0.75 + 0.25 * pulse; if (near > 0.2 && l === Math.round(me.lane)) { o.glow = near * 0.5; } }
    }
    for (const m of this.marks) { const x = S.x + m.beat * bp + across(L0, m.lane) - S.scroll; if (x < S.x - 200 || x > right) continue; const o = D.add(m.s, x, across(S.laneY, m.lane), p, 0, S.laneK[1]); o.kx = m.w; o.ky = 0.32; o.tint = m.tint; o.al = 0.85; }

    const boosting = r && r.state === 'boost', was = this.was == null ? now : this.was; this.was = now;
    for (const t of list || NONE) {
      if (!t) continue; const q = num(t.beat, -1e6), base = S.x + q * bp - S.scroll; if (base < S.x - 260 || base > right) continue; const m = this.note(t);
      if (t.state === 'taken') continue;
      const all = t.lane === -1 || t.lane === 'all' || t.kind === 'wall', lanes = all ? ALL : ONE; ONE[0] = clamp(num(t.lane, 1), 0, 2) | 0; const snack = t.kind === 'snack', mine = all ? Math.round(me.lane) : ONE[0];
      if (t.state === 'hit' && m.hit < 0) { m.hit = B; this.crash(t, m, mine, S, false); }
      if (boosting && !snack && m.hit < 0 && was < q && now >= q && now - was < 1 && mine === Math.round(me.lane)) { m.hit = B; m.blown = true; this.crash(t, m, mine, S, true); }
      const hx = me.X(now), lift = 1 + 0.035 * pulse, al = this.fade;
      for (const l of lanes) {
        const x = base + L0[l], y = S.laneY[l], k = S.laneK[l], w = (THINGS[t.kind] || THINGS.low).w, struck = m.hit >= 0 && l === mine; if (al <= 0.01) continue;
        const sh = D.add('shadow', x + 5 * k, y + 2 * k, p, 0, k * w / 150); sh.al = 0.55 * al;
        if (snack) { const o = D.add(SNACKS[t.snack] || 'snack.beans', x, y - (12 + 9 * Math.sin((B + q) * Math.PI)) * k, p, l + 1, k * (1 + 0.1 * pulse), 0.10 * Math.sin((B + q) * Math.PI)); o.al = al; o.glow = 0.12 + 0.12 * pulse; sh.al *= 0.7; continue; }
        const nm = NAMES[t.kind] || NAMES.low;
        if (!struck) {
          const o = D.add(nm[0], x, y, p, l + 1, k); o.al = al * (t.kind === 'block' && l > me.lane + 0.3 && l < me.lane + 1.6 ? 1 - 0.55 * clamp(2.2 - Math.abs(x - hx) / (48 * k), 0, 1) * clamp((l - me.lane - 0.3) * 3, 0, 1) : 1);      // a tall thing nearer than the runner lets him be seen through it as it goes by o.ky = lift; o.kx = 2 - lift;
          if (t.kind === 'poo') {
            o.tint = rgb(this.colour(t)); const u = (B - m.born) / FALL;
            if (u < 1 && t.by != null) { const f = u * u; o.y = S.top - 40 + (y - S.top + 40) * f; o.ky = 1.25; o.kx = 0.85; sh.k *= 0.3 + 0.7 * u; } else { if (!m.landed) { m.landed = true; if (t.by != null) this.splash(x, y, k, o.tint, l); } const s = B - m.born - FALL; if (s < 0.5 && t.by != null) { const j = Math.exp(-s * 9) * Math.cos(s * 26); o.ky = 1 - 0.45 * j; o.kx = 1 + 0.4 * j; } }
          }
          continue;
        }
        const u = B - m.hit; if (m.blown) {                                                                 // through it at full tilt: away it flies
          if (u > 1.1) continue; const o = D.add(nm[1], x + u * 330 * k, y - (330 * u - 300 * u * u) * k, p, 4, k, u * 6); o.al = al * clamp((1.1 - u) * 3, 0, 1); if (t.kind === 'poo') o.tint = rgb(this.colour(t)); sh.al *= Math.max(0, 1 - u * 2); continue;
        }
        const j = Math.exp(-u * 5) * Math.cos(u * 22), o = D.add(nm[1], x, y, p, l + 1, k, t.kind === 'poo' ? 0 : 0.10 * j); o.al = al; o.ky = 1 + 0.12 * j; o.kx = 1 - 0.1 * j; if (t.kind === 'poo') o.tint = rgb(this.colour(t));
      }
    }
    // the finish: it stands in front of the near lane, so they run through behind its posts
    const fx = S.x + end * bp - S.scroll; if (fx > S.x - 260 && fx < right) { const top = S.top + 20, y = S.laneY[2] + 14 * S.laneK[2], k = Math.min(1.5 * S.laneK[2], (y - top) / 520); D.add('finish.arch', fx, y, p, 4, k); }
  }
  colour(t) { const c = pooOf(this.ids[t.by === 0 || t.by === 1 ? t.by : 1 - this.p]); return c[0] + c[1] + c[2] > 540 ? [c[0] * 0.66, c[1] * 0.62, c[2] * 0.5] : c; }      // a very pale poo (the pigeon's) is darkened on the track, so it never reads as a toilet roll
  un(x) { const S = this.st.strips[this.p]; return x - S.x + S.scroll; }
  splash(x, y, k, tint, l) { const st = this.st; st.fx.burst(this.p, DROP, this.un(x), y - 8 * k, 9, 330, 0.5, 0.9, 0.3, tint, 1300, 0.4, 1, 130, k, l + 1, y); }
  crash(t, m, lane, S, blown) {
    const st = this.st, fx = st.fx, k = S.laneK[lane], x = t.beat * S.beatPx + S.laneX[lane], y = S.laneY[lane], p = this.p, R = st.R;
    if (t.kind === 'poo') { const c = this.colour(t); fx.burst(p, DROP, x, y - 10 * k, 14, 460, 0.6, 1.1, 0.4, rgb(c), 1300, 0.3, 1, 150, k, 4, y); for (let i = 1; i < 4; i++) this.mark(t.beat + i * 0.15, lane, shade(c, 0.08), 1.7 - i * 0.3); }
    if (t.kind === 'block') for (let i = 0; i < (blown ? 7 : 5); i++) { const q = fx.part(p, 'star', x, y - (30 + i * 26) * k, R.range(blown ? 200 : 40, blown ? 700 : 300) * k, -R.range(80, 480) * k, 1, 0.62 * k, 0.55 * k, 0, 1300 * k, 0.2, 1, 4); q.floor = y - 14 * k; }
    fx.burst(p, PUFF, x, y - 30 * k, blown ? 9 : 5, 260, 0.5, 0.5, 1.2, 0xf4eee0, 0, 3, 0.8, 0, k); if (blown) fx.burst(p, SPARK, x, y - 40 * k, 6, 420, 0.5, 0.8, 0.2, GOLD, 300, 1, 1, 60, k);
  }
}

