// What is thrown, dropped, laid down and stood about: shots, corn, zones, jets, furniture.
import { WEAPONS, ENEMIES } from '../core/catalog.js';
import { clamp, num, hash, known, TAU, PUFF } from './parts.js';

const TINTED = new Set(['shot.drop', 'shot.log', 'shot.cube', 'shot.pat', 'shot.curly', 'shot.blob', 'jet']), FOE = { bubble: 'shot.bubble', glob: 'shot.glob', dust: 'shot.dust', sock: 'shot.sock', suds: 'bubble.1' };
const SPR = {}; const sprite = (s) => { const f = SPR[s.sprite]; if (f !== undefined) return f || base(s); SPR[s.sprite] = known(s.sprite) ? s.sprite : ''; return SPR[s.sprite] || base(s); }, base = (s) => (WEAPONS[s.kind] ? WEAPONS[s.kind].sprite : FOE[s.kind] || 'shot.drop');
const DROPS = { corn1: 'drop.corn1', corn5: 'drop.corn5', corn25: 'drop.corn25', donut: 'drop.donut', magnet: 'drop.magnet', beancan: 'drop.beancan', lunchbox: 'drop.lunchbox' }, GOOD = new Set(['donut', 'magnet', 'beancan', 'lunchbox']);
const LOBBED = new Set(['log', 'rain', 'glob', 'sock']), CHEST = 20, HOP = 0.38, GAS = 0xc3cc6e, DANGER = 0xf0227a, { sin, cos, abs, min, max, PI } = Math;

export class Things {
  constructor(C) { this.C = C; this.drops = []; this.props = []; this.from = null; this.room = ''; this.jolt = 0; this.joltV = 0; this.rings = []; this.ringPool = []; }
  /* ---- furniture ---- */
  furnish() { const C = this.C, S = C.run.props || []; for (const o of this.props) C.stand.give(o); this.props.length = 0; this.from = C.run.props; this.count = S.length; this.room = C.run.room; for (const p of S) { if (!p || !known(p.s)) continue; const o = C.stand.take(p.s), r = num(p.r, 30); o.x = num(p.x); o.y = o.sy = num(p.y) + r * 0.3; o.wide = p.size ? p.size[0] : r * 2.4; o.t = p.size ? p.size[1] : 160; this.props.push(o); } }
  furniture(dt) {
    const C = this.C, S = C.run.props; if (S !== this.from || (S ? S.length : 0) !== this.count || C.run.room !== this.room) this.furnish(); this.joltV += (-this.jolt * 500 - this.joltV * 12) * dt; this.jolt = clamp(this.jolt + this.joltV * dt, -0.12, 0.12);
    for (const o of this.props) { if (!(o.on = C.see(o.x, o.y, o.t + 40))) continue; o.ky = 1 + this.jolt; o.kx = 1 - this.jolt * 0.5; o.al += ((C.hides(o.x, o.y, o.wide, o.t) ? 0.5 : 1) - o.al) * min(1, dt * 9); C.flat.add('shadow', o.x, o.y - 2, o.wide * 1.12 / 160, 0, 0.6).ky = o.wide > 120 ? 0.72 : 1; }
  }
  /* ---- zones ---- */
  zones(dt) {
    const C = this.C, r = C.run, Z = r.zones, N = Z ? min(num(r.zoneN), Z.length) : 0, G = C.flat, t = C.time, fx = C.fx, R = C.R; C.bands.length = 0;
    for (let i = 0; i < N; i++) {
      const z = Z[i]; if (!z || z.dead) continue; const x = num(z.x), y = num(z.y), rad = num(z.r, 60), zt = num(z.t), life = num(z.life, 0), left = life > 0 ? life - zt : 9, col = num(z.color); if (!C.see(x, y, rad + 80)) continue;
      switch (z.kind) {
        case 'cloud': {      // a weather system: eight slow puffs going round, and a ring that breathes with every tick
          const c = G.add('puff.1', x, y, rad / 34, t * 0.3, 0.16, GAS); c.ky = 0.92; for (let j = 0; j < 8; j++) { const a = j * TAU / 8 + t * (j % 2 ? 0.55 : -0.4), d = rad * (0.66 + 0.16 * sin(t * 1.3 + j * 2)); G.add(PUFF[j % 3], x + cos(a) * d, y + sin(a) * d, rad / 74 * (1 + 0.15 * sin(t * 2 + j)), a, 0.26, GAS); }
          const u = (t * 2) % 1; G.add('ring', x, y, rad / 100 * (0.72 + 0.28 * u), t, 0.3 * (1 - u), GAS); break; }
        case 'pat': { const arm = z.armed ? 1 : 0.8, o = G.add('shot.pat', x, y, num(rad > 90 ? 26 : rad, 26) / 26 * arm * min(1, 0.4 + zt * 5), 0, 1, col); o.ky = 1 + (z.armed ? 0.07 * sin(t * 5 + hash(z.uid) * 6) : 0); if (z.armed && fx.q > 0.6 && R.next() < dt * 0.5) { const q = fx.part('stink', x, y - 16, 0, -26, 0.9, 0.3, 0.45, 0, 0, 0, 0.6, 2); q.a = 0; q.av = 0; } break; }
        case 'bleach': { const o = G.add('zone.bleach', x, y, rad / 110 * min(1, 0.5 + zt * 3), hash(z.uid) * TAU, 0.92 * clamp(left * 1.5, 0, 1)); o.kx = 1 + 0.02 * sin(t * 2); if (fx.q > 0.5 && R.next() < dt * 2) fx.part('bubble.0', x + R.range(-0.7, 0.7) * rad, y + R.range(-0.7, 0.7) * rad, 0, -14, 0.5, 0.2, 0.5, 0, 0, 0, 0.8, 2); break; }
        case 'suds': { const ready = z.armed || !(z.armAt > 0.4), u = ready ? 1 : clamp(zt / z.armAt, 0, 1); if (!ready) { G.add('ring', x, y, rad / 100, 0, 0.9, DANGER); G.add('zone.suds', x, y, rad / 80 * (0.2 + 0.8 * u), hash(z.uid) * TAU, 0.4); break; }      // a flood on its way: the ring says where
          G.add('zone.suds', x, y, rad / 80 * min(1, 0.4 + zt * 4) * (1 + 0.02 * sin(t * 4)), hash(z.uid) * TAU, 0.9 * clamp(left * 1.5, 0, 1)); break; }
        case 'slam': { const u = life > 0 ? clamp(zt / (z.armAt > 0 ? z.armAt : life), 0, 1) : 0.5; G.add('zone.mark', x, y, rad / 60, 0, 0.85, DANGER); G.add('ring', x, y, rad / 100 * (1.7 - 0.7 * u), 0, 0.3 + 0.7 * u, DANGER); G.add('shadow', x, y, rad / 80 * (0.4 + 0.7 * u), 0, 0.7 * u); break; }
        case 'suck': this.suck(z, x, y, rad, dt); break;
        case 'blast': { const u = life > 0 ? clamp(zt / life, 0, 1) : 0.5, k = 1 - (1 - u) * (1 - u); G.add('ring', x, y, rad / 100 * (0.35 + 0.65 * k), 0, (1 - u) * (z.owner < 0 ? 1 : 0.8), z.owner < 0 ? DANGER : col || 0xffffff); break; }
        case 'revive': break;      // drawn with the friend who is down
        default: G.add('ring', x, y, rad / 100, 0, 0.5, col);
      }
    }
    const L = this.rings; let k = 0; for (let i = 0; i < L.length; i++) { const o = L[i]; o.t += dt * C.slow; if (o.t >= o.life) { this.ringPool.push(o); continue; } L[k++] = o; const u = o.t / o.life, e = 1 - (1 - u) * (1 - u) * (1 - u); G.add('ring', o.x, o.y, o.r / 100 * (0.12 + 0.88 * e), 0, o.al * (1 - u), o.tint); } L.length = k;
  }
  ring(x, y, r, life, tint, al) { if (this.rings.length > 24) return; const o = this.ringPool.pop() || { x: 0, y: 0, r: 0, life: 1, tint: 0, al: 1, t: 0 }; o.x = x; o.y = y; o.r = r; o.life = life; o.tint = tint; o.al = al; o.t = 0; this.rings.push(o); }
  /** what is sucked in: a circle for the sponge, a cone along `a` for the vacuum */
  suck(z, x, y, rad, dt) {
    const C = this.C, G = C.flat, t = C.time, cone = z.cone > 0 || (C.boss && C.boss.K.id === 'vacuum'), a = num(z.a), half = z.cone > 0 ? z.cone : 0.5;
    if (cone) for (let s = -1; s <= 1; s += 2) { const b = this['b' + s] || (this['b' + s] = { x0: 0, y0: 0, x1: 0, y1: 0, w: 5, color: 0xffffff, al: 0.4 }); b.x0 = x + cos(a + s * half) * 60; b.y0 = y + sin(a + s * half) * 60; b.x1 = x + cos(a + s * half) * rad; b.y1 = y + sin(a + s * half) * rad; b.al = 0.35 + 0.15 * sin(t * 9); C.bands.push(b); }
    else for (let j = 0; j < 3; j++) { const u = 1 - (t * 0.8 + j / 3) % 1; G.add('ring', x, y, max(0.05, rad / 100 * u), 0, 0.5 * min(1, (1 - u) * 4), 0xffffff); }
    if (z.armed === false && num(z.t) < 1.2) return;      // only winding up yet
    this.suckN = num(this.suckN) + dt * 46 * max(0.4, C.fx.q); while (this.suckN > 1) { this.suckN--; const R = C.R, b = cone ? a + R.range(-half, half) : R.range(0, TAU), d = rad * R.range(0.5, 1), v = 620, px = x + cos(b) * d, py = y + sin(b) * d, wet = C.floor.dirt(px, py) > 48; C.fx.part(wet ? 'drop.1' : 'puff.0', px, py, -cos(b) * v * 0.5, -sin(b) * v * 0.5, d / v / 0.75, wet ? 0.8 : 0.2, wet ? 0.5 : 0.1, wet ? C.floor.last : 0xffffff, 0, -1, wet ? 0.9 : 0.4, 2); }
  }
  /* ---- shots ---- */
  shots() {
    const C = this.C, r = C.run, S = r.shots, N = S ? min(num(r.shotN), S.length) : 0, A = C.air, G = C.flat, t = C.time;
    for (let i = 0; i < N; i++) {
      const s = S[i]; if (!s || s.dead) continue; const x = num(s.x), y = num(s.y), z = max(0, num(s.z)), lob = LOBBED.has(s.kind); let up = z > 0 || lob ? z : CHEST; const st = num(s.t), kind = s.kind, foe = num(s.owner, -1) < 0, name = sprite(s);
      // where it will land
      if (lob && num(s.life) > 0 && Number.isFinite(s.tx) && Number.isFinite(s.ty) && (s.tx || s.ty) && C.see(s.tx, s.ty, 120)) { const u = clamp(st / s.life, 0, 1), rr = s.blast > 0 ? s.blast : kind === 'glob' ? ENEMIES.bleach.lob.r : kind === 'log' ? 90 : kind === 'rain' ? 60 : 70; G.add('zone.mark', s.tx, s.ty, rr / 60 * (foe ? 1 : 0.8 - 0.2 * u), 0, foe ? 0.5 + 0.5 * u : 0.16 + 0.24 * u, foe ? DANGER : 0xffffff); }
      if (!C.see(x, y - up, 60) && !C.see(x, y, 60)) continue;
      let a = num(s.a), k = num(s.k, 1) || 1, kx = 1, ky = 1, fx = 1;
      switch (kind) {
        case 'flies': fx = num(s.vx) < 0 ? -1 : 1; a = 0.2 * sin(t * 9 + i); up += 8 + 4 * sin(t * 12 + s.uid * 2); break;
                case 'corn': a = st * 20 + s.uid; break;
        case 'rain': a = 0; ky = 1.25; kx = 0.86; up = z + 6; break;
        case 'bubble': case 'suds': a = 0; kx = 1 + 0.07 * sin(t * 9 + s.uid); ky = 2 - kx; break;
        case 'glob': a = st * 3; kx = 1 + 0.12 * sin(t * 17); ky = 2 - kx; break;
        case 'dust': a = 0.25 * sin(t * 11 + s.uid); fx = num(s.vx) < 0 ? -1 : 1; up += 10 * abs(sin(st * 9)); break;
        case 'sock': break;
        default: if (name === 'shot.drop') { kx = 1.12; ky = 0.92; }
      }
      if (foe || lob || kind === 'curly' || kind === 'flies') { const g = G.next('shadow'); g.x = x; g.y = y; g.k = (kind === 'flies' ? 0.14 : 0.24) * k * max(0.5, 1 - z / 600); g.a = 0; g.al = 0.42 * max(0.4, 1 - z / 700); g.kx = 1; g.ky = 1; }
      const o = A.next(name); o.x = x; o.y = y - up; o.k = k; o.a = a; o.al = 1; if (TINTED.has(name)) o.tint = s.color >>> 0; o.kx = kx; o.ky = ky; o.fx = fx;
    }
  }
  /** A jet: a run of puffs from the friend's back to its end, each standing at its own depth so it goes behind him when he walks toward us. */
  jets() {
    const C = this.C, J = C.run.jets, L = this.puffs || (this.puffs = []), t = C.time; let n = 0;
    for (let j = 0; j < (J ? J.length : 0); j++) {
      const z = J[j]; if (!z) continue; const len = num(z.len, 200), w = num(z.width, 40), a = num(z.a), c = cos(a), s = sin(a), f = C.friends[z.owner], b = f ? f.butt() : null, m = clamp(Math.ceil(len / 17), 6, 24), hx = b ? b.x : num(z.x), hz = b ? max(6, num(z.y) - b.y) : 26;
      for (let i = 0; i < m; i++) {
        const u = (i + (t * 9) % 1) / m, d = u * len, o = L[n] || (L[n] = C.stand.take('jet')); n++; const wob = sin(t * 23 - u * 15) * w * 0.12 * u; o.x = num(z.x) + c * d - s * wob + (hx - num(z.x)) * (1 - u) * 0.7; const y = num(z.y) + s * d + c * wob; o.sy = y - 1; o.y = y - hz * (1 - u * u) - 4; o.k = w / 60 * (0.5 + 0.75 * u); o.a = i * 2.4 + t * 5; o.al = u > 0.86 ? (1 - u) * 7 : 1; o.tint = num(z.color); o.on = C.see(o.x, o.y, 60);
      }
      if (C.fx.q > 0.3 && C.R.next() < 0.5) C.fx.burst(C.DROP, num(z.x) + c * len, num(z.y) + s * len, 1.4, 150, 0.35, 0.8, 0.4, num(z.color), 600, 0, 1, 120, 2, num(z.y) + s * len + 14);
    }
    while (L.length > n) C.stand.give(L.pop());
  }
  /* ---- corn and what else is left behind ---- */
  corn(dt) {
    const C = this.C, r = C.run, D = r.drops, N = D ? min(num(r.dropN), D.length) : 0, L = this.drops, frame = C.frame, t = C.time, few = N < 90;
    for (let i = 0; i < N; i++) {
      const d = D[i]; if (!d || d.dead) continue; let o = d.vis; if (!o || o.uid !== d.uid || o.gone) { o = d.vis = C.stand.take(DROPS[d.kind] || 'drop.corn1'); o.uid = d.uid; o.h = hash(d.uid); o.t = 0; o.a = 0; L.push(o); } o.seen = frame;
      const x = num(d.x), y = num(d.y), to = num(d.to, -1); o.sy = y; o.x = x; if (!(o.on = C.see(x, y, 60))) { o.t = to >= 0 ? o.t + dt : 0; o.y = y; continue; } const h = o.h, good = GOOD.has(d.kind), age = num(d.t, 9); let up = 8;
      if (to >= 0) { o.t += dt; const u = min(1, o.t * 5); up += 26 * u; o.a += dt * 12; o.k = 1 - 0.25 * u; o.kx = 1.15; o.ky = 0.9; } else {
        o.t = 0; o.k = 1; o.a = (h - 0.5) * 1.3; if (age < HOP) { const u = age / HOP; up += 50 * (0.6 + h * 0.6) * 4 * u * (1 - u); o.a += (1 - u) * 7; } if (good) { o.a = 0; up += 6 + 5 * sin(t * 4 + h * 6); o.kx = 1 + 0.05 * sin(t * 4 + h * 6); o.ky = 2 - o.kx; } else { const g = (t * 0.6 + h) % 1; o.glow = g < 0.06 ? 0.35 : 0; o.kx = o.ky = 1; } }
      o.y = y - up; if (few || good || d.kind === 'corn25') C.flat.add('shadow', x, y, good ? 0.3 : 0.14, 0, 0.4); if (good) C.flat.add('ring', x, y, 0.3 + 0.05 * sin(t * 5), t, 0.7, d.kind === 'lunchbox' ? 0xf6c434 : 0xffffff);
    }
    let k = 0; for (let i = 0; i < L.length; i++) { const o = L[i]; if (o.seen === frame) { L[k++] = o; continue; } if (o.on && o.t > 0 && C.fx.q > 0.4 && !C.quiet) { const p = C.fx.part('spark.0', o.x, o.y, 0, -20, 0.16, 0.3, 0.55, 0xffe48a, 0, 0, 0.9, 2); p.av = 0; } C.stand.give(o); } L.length = k;
  }
}
