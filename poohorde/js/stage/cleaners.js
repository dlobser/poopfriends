// The cleaners and the bosses: every kind moves its own way, worked out from its state, its real speed and time alone. What is remembered of each (e.vis) is a phase, a spring and two items.
// Rotation is about the middle of the foot, in the picture (clockwise +), and the mirror (fx) comes first.
import { ENEMIES, BOSSES } from '../core/catalog.js';
import { clamp, num, hash, TAU, BUBBLE, PUFF, SPARK, STAR } from './parts.js';

const FOOT = 0.3, KIND = {};
for (const id in ENEMIES) KIND['e' + id] = { a: 'e.' + id, b: `e.${id}.b`, c: `e.${id}.b`, w: ENEMIES[id].size[0], h: ENEMIES[id].size[1], r: ENEMIES[id].r, id, boss: false };
for (const id in BOSSES) KIND['b' + id] = { a: 'b.' + id, b: `b.${id}.b`, c: `b.${id}.c`, w: BOSSES[id].size[0], h: BOSSES[id].size[1], r: BOSSES[id].r, id, boss: true };
const LOST = KIND.esoap, DYING = 0.13, OUT = 2.3, FALLS = 0.5;
const { sin, cos, abs, min, max, sqrt, PI } = Math;

// (made with fractions in it on purpose: the engine then keeps these as plain doubles in the object and a step makes no garbage)
const fresh = () => ({ it: null, K: LOST, uid: 0, x: 0.5, y: 0.5, px: 0.5, py: 0.5, vx: 0.5, vy: 0.5, sp: 0.5, ph: 0.5, q: 0.5, qv: 0.5, face: 1, flip: 0.5, age: 0.5, hit: 0.5, roll: 0.5, dead: -0.5, off: false, em: 0.5, h: 0.5, k: 0.5, tall: 0.5, z: 0.5, state: '', seen: 0, air: false, dig: 0.5, next: 0.5, grand: false, big: false, met: false, flash: 0.5, al: 0.5 });

export class Cleaners {
  constructor(C) { this.C = C; this.live = []; this.pool = []; this.arrive = 0; this.frame = 0; this.pops = 0; this.out = 0; }
  take(e) {
    const V = this.pool.pop() || fresh(), C = this.C, K = KIND[(e.boss ? 'b' : 'e') + e.type] || (BOSSES[e.type] ? KIND['b' + e.type] : LOST);
    V.uid = e.uid; V.K = K; V.x = V.px = num(e.x); V.y = V.py = num(e.y); V.vx = V.vy = 0; V.sp = 0; V.ph = hash(e.uid) * TAU; V.q = 0; V.qv = 0; V.face = e.face < 0 ? -1 : 1; V.flip = 0; V.age = 0; V.hit = 9; V.roll = hash(e.uid) * TAU; V.dead = -1; V.off = false; V.h = hash(e.uid); V.em = hash(e.uid + 7); V.k = 1; V.tall = K.h; V.z = 0; V.state = ''; V.seen = 0; V.air = false; V.dig = 0; V.next = 0;
    V.met = false; V.flash = -1; V.al = 1; V.grand = K.boss && this.arrive > 0; if (V.grand) this.arrive = 0; V.it = C.stand.take(K.a); V.it.on = false; this.live.push(V); return V;
  }
  step(dt) {
    const C = this.C, r = C.run, E = r.enemies, N = E ? min(num(r.enemyN), E.length) : 0, frame = ++this.frame; this.pops = 0; if (this.arrive > 0) this.arrive -= dt; if (this.out > 0) this.out -= dt; C.boss = null;
    for (let i = 0; i < N; i++) { const e = E[i]; if (!e || e.dead) continue; let V = e.vis; if (!V || V.uid !== e.uid || V.dead >= 0) V = e.vis = this.take(e); V.seen = frame; this.one(e, V, dt); }
    const L = this.live; let k = 0;
    for (let i = 0; i < L.length; i++) {
      const V = L[i]; if (V.seen === frame) { L[k++] = V; continue; }
      if (V.dead < 0) { V.dead = 0; if (C.quiet) V.dead = 9; else this.beaten(V); } else V.dead += dt * C.slow;
      const over = V.K.boss && V.big ? OUT : DYING; if (V.dead >= over) { if (V.K.boss && V.big && V.dead < 9) this.bits(V); C.stand.give(V.it); V.it = null; if (C.exit === V) C.exit = null; this.pool.push(V); continue; }
      L[k++] = V; if (V.K.boss && V.big) this.leaving(V, dt); else { const u = V.dead / DYING, o = V.it; o.s = V.K.b; o.glow = 1; o.kx = 1 + 0.5 * u; o.ky = max(0.15, 1 - 0.85 * u); o.al = 1 - u * 0.4; }
    }
    L.length = k;
  }
  /** beaten (or clocked off): it goes to bubbles */
  beaten(V) {
    const C = this.C, fx = C.fx, K = V.K, y = V.y - V.tall * 0.4; V.big = false;
    if (K.boss) { const b = C.run.state && C.run.state.boss; V.big = this.out > 0 || (!(b && b.hp > 0) && V.grand); this.out = 0; if (V.big) { C.exit = V; V.next = 0; V.dead = 0.0001; C.camera.jolt(0.8); C.slowT = 0.3; return; } this.bits(V); return; }
    if (this.pops < 6) { this.pops++; C.emit('pop', V.x, V.y, -1); } if (!V.it.on) return;
    const s = clamp(K.r / 24, 0.7, 1.6), n = V.off ? 3 : 6; fx.burst(BUBBLE, V.x, y, n * s, 130 * s, 0.6, 0.55, 0.95, 0, -90, 2.4, 0.95, 20, 2); fx.burst(PUFF, V.x, y, 2, 60, 0.32, 0.35 * s, 0.85 * s, 0xf4fbff, 0, 2, 0.5, 0, 2);
  }
  /** the last of a boss: everything at once */
  bits(V) {
    const C = this.C, fx = C.fx, y = V.y - V.tall * 0.4, q = fx.q; fx.q = 1; fx.burst(BUBBLE, V.x, y, 46, 520, 1.3, 0.8, 1.7, 0, -120, 1.6, 1, 60, 3); fx.burst(PUFF, V.x, y, 14, 300, 0.7, 0.9, 2.4, 0xf4fbff, 0, 2, 0.6, 0, 3); fx.burst(STAR, V.x, y, 10, 460, 1, 0.6, 0.3, 0, 300, 0.8, 1, 200, 3); fx.q = q;
    C.camera.jolt(1); C.rings(V.x, V.y, 330, 0.5, 0xffffff, 1); C.propJolt(1); C.emit('pop', V.x, V.y, -1);
  }
  /** a boss going to pieces: it shudders, swells, leaks bubbles, sags, and bursts */
  leaving(V, dt) {
    const C = this.C, o = V.it, u = V.dead / OUT, w = sin(V.dead * 52) * (0.03 + 0.07 * u); o.s = V.K.c; V.next -= dt; if (V.next <= 0) { V.next = 0.26 - 0.18 * u; const a = C.R.range(-0.5, 0.5) * V.K.w, b = C.R.range(0.1, 0.9) * V.K.h; C.fx.burst(BUBBLE, V.x + a, V.y - b, 5, 240, 0.8, 0.5, 1.1, 0, -120, 2, 1, 40, 3); C.fx.burst(PUFF, V.x + a, V.y - b, 2, 80, 0.4, 0.5, 1.2, 0xf4fbff, 0, 2, 0.6, 0, 3); C.camera.jolt(0.35 + 0.2 * u); C.emit('pop', V.x + a, V.y - b, -1); }
    o.x = V.x + sin(V.dead * 67) * 5 * u; o.y = V.y + V.K.r * FOOT; o.sy = o.y; o.a = w; const s = sin(V.dead * 9) * 0.06; o.kx = 1 + 0.18 * u + s; o.ky = 1 - 0.12 * u - s; o.k = V.k; o.fx = V.face; o.glow = max(0, u - 0.6) * 2.2 + (sin(V.dead * 40) > 0.6 ? 0.4 : 0); o.glow = min(1, o.glow); o.al = 1; o.on = true; C.flat.add('shadow', V.x, o.y, V.K.w * 1.1 / 160, 0, 0.6);
  }
  one(e, V, dt) {
    const C = this.C, K = V.K, o = V.it, fx = C.fx, t = C.time, x = num(e.x, V.x), y = num(e.y, V.y), st = e.state, sT = num(e.stateT);
    // how it is really moving
    if (dt > 0) { const dx = x - V.px, dy = y - V.py; if (dx * dx + dy * dy < 14400) { const q = min(1, dt * 11); V.vx += (dx / dt - V.vx) * q; V.vy += (dy / dt - V.vy) * q; V.sp = min(900, sqrt(V.vx * V.vx + V.vy * V.vy)); } }
    V.px = V.x = x; V.py = V.y = y; V.age += dt; const k = clamp(num(e.k, 1), 0.2, 4); V.k += (k - V.k) * min(1, dt * 10); V.tall = K.h * V.k; V.off = st === 'off'; const changed = V.state !== st; V.state = st; if (K.boss && (!C.boss || V.k > C.boss.k)) C.boss = V;
    const foot = y + K.r * V.k * FOOT; o.sy = foot; V.dig -= dt;
    // a hit: flash and squash
    const h = num(e.hitT, 9); V.flash -= dt; if (h < V.hit && h < 0.1) { if (!K.boss) V.qv -= 5; else if (V.flash < -0.14) V.qv -= 1.6; if (!K.boss || V.flash < -0.14) V.flash = 0.1; } V.hit = h;      // a boss under steady fire blinks, it does not stay white
    if (!(o.on = C.see(x, foot, V.tall + 80))) { V.z = 0; return; }
    V.qv += (-V.q * 420 - V.qv * 17) * dt; V.q = clamp(V.q + V.qv * dt, -0.4, 0.4);
    const face = e.face < 0 ? -1 : 1; if (face !== V.face) { V.face = face; V.flip = 0.14; } if (V.flip > 0) V.flip -= dt;
    const go = clamp(V.sp / 90, 0, 1.6), wade = e.slowed ? 0.55 : 1, act = st === 'act', wind = st === 'wind', stun = st === 'stun', R = C.R, busy = fx.q > 0.3; V.ph += dt * (K.boss ? 3.4 : 5 + V.sp * 0.05) * wade; V.em -= dt * fx.q;
    let a = 0, kx = 1, ky = 1, up = 0, glow = 0, shift = 0, pic = act || wind || e.rage ? K.b : K.a; const p = V.ph, s = sin(p), out = V.em <= 0, aim = num(e.aim), fwd = cos(aim) >= 0 ? 1 : -1;
    if (K.boss) {
      const hurt = e.rage || num(e.hp, 1) < num(e.hpMax, 1) / 3; pic = hurt ? K.c : act || wind ? K.b : K.a; if (hurt) s && (shift = sin(t * 47) * 1.6);
      switch (K.id) {
        case 'plunger': {      // hops; crouches; leaps (as long as the state lasts); sticks
          if (act) { const u = clamp(sT / (e.dur > 0 ? e.dur : 0.6), 0, 1); up = 380 * 4 * u * (1 - u); a = 0.3 * V.face * (u - 0.5); ky = 1.12; kx = 0.93; if (up > 40) V.air = true; }
          else if (wind) { const u = clamp(sT / (e.dur > 0 ? e.dur : 0.6), 0, 1); ky = 1 - 0.3 * u; kx = 1 + 0.18 * u; shift = sin(t * 60) * 3 * u; } else if (stun) { a = sin(sT * 15) * 0.13 * Math.exp(-sT * 1.2); ky = 1 + 0.08 * sin(sT * 24); kx = 1 - 0.05 * sin(sT * 24); }
          else { const b = abs(sin(sT * 5)); up = b * 34 * min(1, go * 1.4 + 0.15); ky = 0.92 + 0.13 * b; kx = 1.05 - 0.08 * b; a = 0.05 * sin(p * 0.5); } break; }
        case 'sponge': if (act || wind) { const b = sin(t * 13); kx = 1.05 + 0.05 * b; ky = 1.0 - 0.07 * b; } else { up = abs(s) * 12 * go; ky = 1 + 0.1 * s; kx = 1 - 0.08 * s; a = 0.04 * cos(p * 0.5); } break;
        case 'washer': { const j = wind ? 1.4 : act ? 1 : 0.45; shift += sin(t * 58) * 3.4 * j; up = abs(sin(t * 31)) * 5 * j; a = sin(t * 17) * 0.028 * j + (act && V.sp > 160 ? 0.12 * clamp(V.vx / 200, -1, 1) : 0); ky = 1 + 0.025 * sin(t * 44) * j; if (out && busy) { V.em = 0.14; fx.part(BUBBLE[R.int(2)], x + R.range(-90, 90), foot - R.range(60, 250), R.range(-30, 30), -70, 1, 0.5, 0.9, 0, -20, 0.5, 0.8, 2); } break; }
        case 'vacuum': { const fast = V.sp > 190; a = fast ? 0.12 * clamp(V.vx / 200, -1, 1) : act ? -0.05 * V.face : wind ? -0.09 * V.face * min(1, sT * 3) : 0.025 * s; if (act || wind) shift += sin(t * 63) * 2.6; ky = 1 + (act ? 0.05 * sin(t * 21) : 0.018 * sin(t * 6)); if (out && busy) { V.em = 0.2; fx.part(PUFF[R.int(3)], x - V.face * 90, foot - 40, -V.face * 80, -50, 0.7, 0.3, 0.9, 0xb9b2b6, 0, 1.4, 0.35, 2); } break; }
      }
      if (wind && e.reach > 0 && (!e.pat || e.pat === 'lunge' || e.pat === 'charge')) this.arrows(x, y, aim, sT, 0xf0227a, 2, e.reach);
      if (V.grand && st === 'in') { const D = e.dur > 0 ? e.dur : 0.75, u = clamp((sT - D) / FALLS + 1, 0, 1); up = 1000 * (1 - u * u) + 4; ky = 1.12; kx = 0.94; V.air = true; }      // it comes down out of the ceiling as its way in ends
      if (V.air && up < 3) { V.air = false; this.thump(V, foot, st === 'go' && V.grand && !V.met); V.met = true; }
    } else switch (K.id) {
      case 'soap': a = 0.15 * s * go; kx = 1 + 0.07 * go * cos(p); ky = 1 - 0.05 * go * cos(p); shift = 3 * cos(p) * go; if (out && busy && go > 0.5) { V.em = 1.6; fx.part('bubble.0', x - V.vx * 0.12, foot - 8, 0, -24, 0.7, 0.35, 0.6, 0, -10, 0, 0.7, 2); } break;
      case 'roll': V.roll += dt * V.sp / 24 * (abs(V.vx) > 14 ? Math.sign(V.vx) : V.face); a = V.roll; up = abs(sin(V.roll * 0.5)) * 5; break;
      case 'sponge': ky = 1 + 0.16 * s * min(1, 0.4 + go); kx = 1 - 0.12 * s * min(1, 0.4 + go); up = max(0, s) * 7 * go; if (act) { ky = 0.86 + 0.05 * sin(t * 18); kx = 1.12; } break;
      case 'spray': if (wind) { const u = min(1, sT * 3.5); a = -0.34 * fwd * u; ky = 1 - 0.1 * u; kx = 1 + 0.06 * u; } else if (act) { const u = Math.exp(-sT * 9); a = 0.3 * fwd * u; kx = 1 + 0.16 * u; ky = 1 - 0.12 * u; } else { up = abs(s) * 7 * go; a = 0.07 * cos(p) * go; ky = 1 + 0.05 * s; } break;
      case 'brush': if (wind) { const u = min(1, sT * 3); a = -0.26 * fwd * u; shift = sin(t * 75) * 3.2 * u; ky = 1 - 0.1 * u; this.arrows(x, y, aim, sT, 0xf0227a, 1, e.reach > 0 ? e.reach : 340); } else if (act) { a = 0.8 * fwd * (0.45 + 0.55 * abs(cos(aim))); ky = 1.06; shift = sin(t * 60) * 1.4; if (V.dig <= 0) { V.dig = 0.06; if (busy) fx.part(PUFF[R.int(3)], x, foot - 4, -cos(aim) * 60, -20, 0.35, 0.2, 0.6, 0xffffff, 0, 2, 0.4, 2); if (C.floor.dirt(x - cos(aim) * 34, y - sin(aim) * 34) > 60) C.floor.extra('streak', x - cos(aim) * 40, y - sin(aim) * 40, 6, 0.22, C.floor.last, -1, aim, 34); } }
        else if (stun) { a = 0.24 * sin(sT * 9) * Math.exp(-sT); if (busy && out) { V.em = 0.4; const q = fx.part('star', x + R.range(-14, 14), foot - V.tall - 4, R.range(-30, 30), -20, 0.5, 0.35, 0.3, 0, 0, 0, 1, 2); q.a = 0; } } else { a = 0.1 * s * go; up = abs(cos(p)) * 6 * go; } break;
      case 'mop': a = 0.2 * sin(p * 0.55); kx = 1 + 0.05 * cos(p * 1.1); shift = 9 * sin(p * 0.55 + 0.7) * go; ky = 1 + 0.03 * cos(p * 1.1); if (act) a *= 1.5; break;
      case 'duck': up = (0.5 + 0.5 * s) * 9 * min(1, 0.3 + go); a = 0.17 * cos(p * 0.7); ky = 1 + 0.06 * cos(p); if (e.rage) shift = sin(t * 50) * 2; break;
      case 'robovac': glow = (t * 0.9 + V.h) % 1 < 0.09 ? 0.42 : 0; shift = act ? sin(t * 70) * 1 : 0; a = 0.02 * sin(t * 2 + p); break;
      case 'freshener': { const u = (t * 0.7 + V.h) % 1; a = 0.05 * s; up = abs(s) * 3 * go; if (u < 0.2) { ky = 1 - 0.13 * sin(u * 5 * PI); kx = 1 + 0.07 * sin(u * 5 * PI); if (out) { V.em = 0.5; for (let i = 0; i < 2; i++) fx.part(PUFF[R.int(3)], x, foot - V.tall, R.range(-50, 50), -50, 0.8, 0.25, 0.9, 0xcdb7f0, 0, 1.6, 0.5, 2); } } const g = C.flat.add('ring', x, y, (ENEMIES.freshener.aura || 220) / 100 * (0.94 + 0.05 * sin(t * 2.4)), t * 0.2, 0.2, 0xb48cf0); g.glow = 0; break; }
      case 'bleach': { const q = sin(p * 0.7), l = sin(p * 0.7 - 1.1); a = 0.09 * q; kx = 1 + 0.05 * l; ky = 1 - 0.05 * l; if (wind) { a = -0.26 * fwd * min(1, sT * 3); shift = sin(t * 44) * 1.6; } else if (act) a = 0.3 * fwd * Math.exp(-sT * 7); break; }
      default: up = abs(s) * 6 * go;
    }
    if (st === 'in' && !K.boss) { const u = clamp(V.age / 0.45, 0, 1); up += 46 * 4 * u * (1 - u); const q = 0.4 + 0.6 * u; kx *= q; ky *= q; }
    if (V.off) { up += abs(sin(t * 14 + p)) * 10; a += 0.16 * sin(t * 19 + p); }
    if (C.lost && !K.boss) up += abs(sin(t * 8 + V.h * 6)) * 16;      // they won: they jump for joy
    if (e.slowed && !K.boss) { up *= 0.35; ky *= 0.93; kx *= 1.03; if (out && busy && go > 0.2) { V.em = 0.55; fx.burst(C.DROP, x, foot - 3, 2, 60, 0.32, 0.6, 0.35, C.floor.last, 420, 0, 0.9, 70, 2, foot + 3); } }
    kx *= 1 - V.q * 0.7; ky *= 1 + V.q; if (V.flip > 0) kx *= 1 - 0.55 * sin(PI * V.flip / 0.14); if (V.flash > 0) glow = max(glow, V.flash * 10 * (K.boss ? 0.5 : 1)); V.z = up;
    if (changed && act && busy && !K.boss && K.id !== 'sponge' && K.id !== 'mop') C.emit('whoosh', x, y, -1);
    o.s = pic; o.k = V.k; o.kx = max(0.1, kx); o.ky = max(0.1, ky); o.fx = V.face; o.glow = min(1, glow); V.al += ((C.hides(x, foot - up, K.w * V.k, V.tall) ? 0.5 : 1) - V.al) * min(1, dt * 9); o.al = V.al; o.a = a; o.x = x + shift; o.y = foot - up;
    if (K.id === 'roll' && !K.boss) { const c = K.h * V.k * 0.5; o.x = x - sin(a) * c; o.y = foot - up - c + cos(a) * c; }      // it turns about its middle, not its foot
    const g = C.flat.add('shadow', x, foot, K.w * V.k * 1.08 / 160 * max(0.35, 1 - up / 700), 0, 0.55 * max(0.3, 1 - up / 500)); if (K.boss) g.ky = 1.15;
  }
  /** where a charge is going: arrows on the floor, running along it */
  arrows(x, y, a, t, tint, k, far = 340) { const n = k > 1 ? 5 : 4, G = this.C.flat; for (let i = 0; i < n; i++) { const u = (i + (t * 3) % 1) / n, d = 40 * k + u * (far - 40 * k); G.add('mark.arrow', x + cos(a) * d, y + sin(a) * d, 0.8 * k, a, 0.75 * sin(PI * clamp(u, 0, 1)), tint); } }
  thump(V, foot, first) {
    const C = this.C; V.qv -= 7; C.camera.jolt(first ? 1 : 0.75); C.propJolt(0.8); C.rings(V.x, foot, V.K.r * 2.2, 0.35, 0xffffff, 0.8); if (first) C.emit('bossland', V.x, foot, -1); const q = C.fx.q; C.fx.q = 1; C.fx.burst(PUFF, V.x, foot - 6, 12, 330, 0.55, 0.5, 1.4, 0xffffff, 0, 3, 0.5, 0, 2); C.fx.q = q;
  }
}
export const sparks = (C, x, y, crit) => { const p = C.fx.part(SPARK[crit ? 1 : 0], x + C.R.range(-6, 6), y - 24 + C.R.range(-8, 8), 0, 0, crit ? 0.2 : 0.13, crit ? 0.8 : 0.45, crit ? 1.3 : 0.8, 0, 0, 0, 1, 3); p.av = 0; };
