// Poop that keeps its shape: piles, pellets, cubes, the mountain, the smears they leave, and a fly or two. From the Studio
// (poostudio/js/stage/poo.js); its thrown and carried turds, toilets and boxes are gone. New here: everything has a depth `z` of its own, old
// piles sink into the floor when there are too many, and the mop.
// Caps: 12 piles and cubes, 36 pellets, 10 smears, 1 mountain, 3 flies.
import { solid } from '../core/look.js';
import { clamp, num, ease, pop, rgb, shade, DROP, PUFF, TAU } from './parts.js';

export const TALL = { 'pile.0': 60, 'pile.1': 90, 'pile.2': 130, 'pile.huge': 420, pellet: 26, cube: 60 };
const HALF = { 'pile.0': 34, 'pile.1': 50, 'pile.2': 70, 'pile.huge': 190, pellet: 13, cube: 30 };
export const CAPS = { piles: 12, pellets: 36, smears: 10, flies: 3 };

export class Turds {
  constructor(S) { this.S = S; this.list = []; this.smears = []; this.flies = []; this.pool = []; this.flyT = 0; this.id = 0; }

  /** z: how far back it lies (units); it lands on the floor there */
  add(s, x, y, vx, vy, color, o = {}) {
    const S = this.S, pellet = s === 'pellet'; let n = 0; for (const t of this.list) if (!t.sinks && (t.s === 'pellet') === pellet) n++;
    if (n >= (pellet ? CAPS.pellets : CAPS.piles)) { const old = this.list.find((t) => !t.sinks && (t.s === 'pellet') === pellet && t.state === 'rest'); if (old) old.sinks = 1; }
    if (this.list.length >= CAPS.piles + CAPS.pellets + 12) { const i = Math.max(0, this.list.findIndex((t) => t.sinks)); this.pool.push(this.list.splice(i, 1)[0]); }
    const t = this.pool.pop() || {}; t.id = ++this.id; t.s = s; t.x = x; t.y = y; t.vx = vx; t.vy = vy; t.a = 0; t.av = num(o.av); t.color = color; t.tint = s === 'cube' ? shade(solid(color), 0.05) : rgb(solid(color));
    t.z = num(o.z, S.R.range(0, 26)); t.p = S.near(t.z); t.k = num(o.k, 1) * t.p; t.dy = S.line(t.z);
    t.wob = 0; t.wv = 0; t.state = o.made ? 'made' : 'fly'; t.on = null; t.ox = 0; t.t = 0; t.rest = 0; t.grow = num(o.grow, 1); t.hits = 0; t.face = S.R.next() < 0.5 ? -1 : 1; t.lean = 0; t.lv = 0; t.pv = 0; t.gone = false; t.sinks = 0; t.sink = 0; t.from = o.from || null;
    this.list.push(t); return t;
  }
  tall(t) { return TALL[t.s] * t.k * t.grow * this.S.U; }
  wide(t) { return HALF[t.s] * t.k * t.grow * this.S.U; }
  isPile(t) { return t.s.startsWith('pile'); }
  get count() { let n = 0; for (const t of this.list) if (!t.sinks) n++; return n; }
  /** the nearest pile lying within d of x */
  near(x, d) { let b = null; for (const t of this.list) if (t.state === 'rest' && !t.on && this.isPile(t) && !t.sinks) { const q = Math.abs(t.x - x); if (q < d) { d = q; b = t; } } return b; }
  drop(t, vx, vy) { if (!t.on) return; t.on = null; t.state = 'fly'; t.vx = vx; t.vy = vy; t.av = clamp(vx * 0.01, -5, 5); }
  shed(who, vx, vy) { for (const t of this.list) if (t.on === who) this.drop(t, vx + this.S.R.range(-30, 30) * this.S.U, vy); }
  smear(x, color, k, z = 20) { const S = this.S, R = S.R; if (this.smears.length >= CAPS.smears) this.smears.shift(); this.smears.push({ s: `splat.${R.int(4)}`, x, y: S.line(z) + R.range(0, 6) * S.U, k: k * S.U, a: R.range(-0.2, 0.2), fx: R.next() < 0.5 ? -1 : 1, tint: rgb(color), t: 0 }); }

  land(t, y, who) {
    const S = this.S, U = S.U, pile = this.isPile(t), v = t.vy / U; t.y = y; t.hits++;
    if (t.s === 'pellet') { if (v > 130 && t.hits < 6) { t.vy = -t.vy * S.R.range(0.34, 0.5); t.vx *= 0.72; t.av = S.R.range(-12, 12); if (t.hits < 3) S.emit('plop', t.x, { size: 0.3, bounce: t.hits }); return; } }
    else if (t.s === 'cube') { if (v > 130 && t.hits < 4) { t.vy = -t.vy * 0.3; t.vx *= 0.6; t.av = (t.hits & 1 ? 1 : -1) * 2.4 / t.hits; S.emit('plop', t.x, { size: 0.8 / t.hits }); S.fx.burst(PUFF, t.x, y, 3, 120, 0.4, 0.3, 0.6, 0xe9ddc6, 0, 3, 0.6, 20); return; } t.a = Math.round(t.a / (Math.PI / 2)) * (Math.PI / 2); }
    t.state = 'rest'; t.rest = 0; t.vx = t.vy = t.av = 0; if (who) { t.on = who; t.ox = t.x - who.x; t.rest = 0; }
    if (pile && S.goo.clods && !who) { const p = S.goo.of(t.color), k = TALL[t.s] / 90; p.pour(t.x, 420 * k * U * U, 0.3); p.pour(t.x + 34 * k * U, 120 * k * U * U, 0.5); p.pour(t.x - 38 * k * U, 90 * k * U * U, 0.5); S.goo.clods.burst(t.x, y, Math.round(7 + 5 * k), 250, p, 0.8 + 0.3 * k, t.dy); }      // it does not come alone: lumps, crumbs and some of the thin stuff
    if (pile) { t.a = 0; t.wv = -clamp(v * 0.012, 2.5, 9); S.emit(who ? 'splat' : 'plop', t.x, { size: TALL[t.s] / 90 }); S.fx.burst(DROP, t.x, y - 6 * U, 5 + Math.round(v * 0.006), 230, 0.5, 0.7, 0.3, t.tint, 1500, 0.3, 1, 150, 3, S.gooY + 6 * U); }
  }
  step(dt) {
    const S = this.S, U = S.U, L = this.list; let k = 0;
    for (let i = 0; i < L.length; i++) {
      const t = L[i]; this.one(t, dt, S, U); if (t.gone) { t.gone = false; t.on = t.from = null; this.pool.push(t); } else L[k++] = t;
    }
    L.length = k; for (const m of this.smears) m.t += dt; this.buzz(dt);
  }
  one(t, dt, S, U) {
    t.t += dt;
    if (t.wob !== 0 || t.wv !== 0) { t.wv += (-230 * t.wob - 7.5 * t.wv) * dt; t.wob = clamp(t.wob + t.wv * dt, -0.4, 0.4); if (Math.abs(t.wob) < 0.0008 && Math.abs(t.wv) < 0.01) t.wob = t.wv = 0; }
    if (t.sinks) { t.sink += dt / 2.2; if (t.sink >= 1) { t.gone = true; if (this.isPile(t) && t.s !== 'pile.huge') S.goo.of(t.color).pour(t.x, 260 * U * U); } }
    if (t.on) {                                                      // worn on a head: it leans against the way it is carried, and does not stay for ever
      const o = t.on; if (!o.on) { t.gone = true; return; } const vx = num(o.vx) / U; t.lv += (-160 * t.lean - 9 * t.lv - clamp(vx - t.pv, -400, 400) * 0.35) * dt; t.pv = vx; t.lean = clamp(t.lean + t.lv * dt, -0.5, 0.5); t.rest += dt; t.x = o.x + t.ox; t.y = o.hy - o.hr * 0.8;
      if (t.rest > 7) this.drop(t, (S.R.next() < 0.5 ? -1 : 1) * 130 * U, -260 * U); return;
    }
    if (t.state !== 'fly') { t.rest += dt; if (t.s === 'pile.huge' && t.rest > 26) t.sinks = 1; return; }
    t.vy += 1750 * U * dt; const py = t.y; t.x += t.vx * dt; t.y += t.vy * dt; t.a += t.av * dt; const r = this.wide(t);
    if (t.x < r) { t.x = r; t.vx = Math.abs(t.vx) * 0.4; } else if (t.x > S.W - r) { t.x = S.W - r; t.vx = -Math.abs(t.vx) * 0.4; }
    if (t.vy > 0) for (const b of S.bodies) {                        // on somebody's head
      if (b === t.from && t.t < 1.1) continue; const top = b.hy - b.hr * 0.75; if (Math.abs(t.x - b.hx) > b.hr * 0.95 || py > top + 30 * U || t.y < top) continue;
      if (this.isPile(t) && !this.list.some((q) => q !== t && q.on === b)) { t.x = b.x + (b.hx - b.x) * 0.9; this.land(t, top, b); S.pooped(b, t.color, 0.3, 0); } else { t.vy = -t.vy * 0.28; t.vx = (t.x < b.hx ? -1 : 1) * S.R.range(60, 150) * U; t.av = S.R.range(-9, 9); t.from = b; t.t = 0.6; S.pooped(b, t.color, 0.04, 1); S.emit('plop', t.x, { size: 0.3 }); }
      return;
    }
    if (t.y >= t.dy) this.land(t, t.dy, null);
  }
  /** the mop: whatever lies between x0 and x1 goes along, or away */
  wipe(x0, x1, v) {
    const S = this.S, a = Math.min(x0, x1), b = Math.max(x0, x1);
    for (const t of this.list) if (!t.on && t.state !== 'made' && t.x > a && t.x < b && t.y > S.gooY - 90 * S.U && !t.sinks) { if (t.s === 'pile.huge') { t.sinks = 1; t.wv += 6; continue; } if (S.R.next() < 0.5) { t.sinks = 1; t.sink = 0.75; } else { t.state = 'fly'; t.vx = v * S.R.range(0.9, 1.3); t.vy = -S.R.range(120, 330) * S.U; t.av = S.R.range(-9, 9); t.hits = 3; } }
    for (let i = this.smears.length - 1; i >= 0; i--) if (this.smears[i].x > a && this.smears[i].x < b) this.smears.splice(i, 1);
  }
  /** Flies come to the biggest things after a while. */
  buzz(dt) {
    const S = this.S, U = S.U; this.flyT += dt; let want = 0; for (const t of this.list) if (this.isPile(t) && t.t > 5 && !t.sinks) want += t.s === 'pile.huge' ? 2 : 0.4; want = Math.min(CAPS.flies, Math.floor(want));
    if (this.flies.length < want && this.flyT > 2.5) { this.flyT = 0; const e = S.R.next() < 0.5 ? -1 : 1; this.flies.push({ x: S.W / 2 + e * (S.W / 2 + 30 * U), y: S.floor - S.R.range(150, 260) * U, vx: 0, vy: 0, t: 0, ph: S.R.range(0, TAU), sp: S.R.range(1.5, 2.3), think: 0, goal: null, e }); }
    for (let i = this.flies.length - 1; i >= 0; i--) {
      const f = this.flies[i], out = i >= want; f.t += dt; f.think -= dt; if (f.think <= 0) { f.think = S.R.range(1.6, 3.6); const c = this.list.filter((t) => this.isPile(t) && t.state === 'rest' && !t.sinks); f.goal = c.length ? c[S.R.int(c.length)] : null; }
      const g = f.goal && !f.goal.gone ? f.goal : null, w = f.t * f.sp, r = 1 + 0.6 * Math.sin(f.t * 0.7 + f.ph); let tx = out ? S.W / 2 + f.e * S.W : g ? g.x : f.x, ty = g ? g.y - this.tall(g) * 0.95 - 14 * U : S.floor - 190 * U;
      tx += (Math.sin(w * 2.3 + f.ph) * 40 + Math.sin(w * 5.1) * 12) * r * U; ty += (Math.sin(w * 3.1 + f.ph * 2) * 22 + Math.cos(w * 6.3) * 8) * r * U;
      f.vx += ((tx - f.x) * 14 - f.vx * 5) * dt; f.vy += ((ty - f.y) * 14 - f.vy * 5) * dt; const m = 460 * U, q = Math.hypot(f.vx, f.vy); if (q > m) { f.vx *= m / q; f.vy *= m / q; } f.x += f.vx * dt; f.y += f.vy * dt; if (out && (f.x < -20 * U || f.x > S.W + 20 * U)) this.flies.splice(i, 1);
    }
  }
  /** Before or behind the friends: behind if somebody nearer to us stands over the same place. */
  layerOf(t) { const S = this.S, w = this.wide(t) + 26 * S.U; if (t.s === 'pile.huge') return 1; for (const b of S.bodies) if (b.z < t.z && Math.abs(b.x - t.x) < w + b.tall * 0.14) return 1; return 2; }

  draw(D) {
    const S = this.S, U = S.U;
    for (const m of this.smears) { const o = D.add(m.s, m.x, m.y, m.a, 0, m.k * (0.5 + 0.5 * pop(m.t * 5)), m.fx); o.ky = 0.32; o.tint = m.tint; }
    for (const t of this.list) {
      const pile = this.isPile(t); let x = t.x, y = t.y, a = t.a, layer = this.layerOf(t), g = Math.max(0.02, t.grow), al = 1;
      if (t.on) { const q = S.live(t.on, 'top'); x = q.x; y = q.y + 0.1 * t.on.tall; a = t.lean + num(t.on.lean); layer = 2; }
      if (!pile) y -= (t.s === 'pellet' ? 11 : 29) * t.k * U; if (t.sinks) { const e = ease(t.sink); g *= 1 - 0.85 * e; al = 1 - e * e * e; }
      const o = D.add(t.s, x, y, a, layer, t.k * g * U, t.face); o.kx = (1 - t.wob * 0.55) * (t.sinks ? 1 + 0.5 * t.sink : 1); o.ky = 1 + t.wob; o.tint = t.tint; o.al = al;
      if (!t.on && t.state === 'rest' && t.s !== 'pellet') { const s = D.add('shadow', x, t.dy + 2 * U, 0, 0, this.wide(t) / 62); s.ky = 0.7; s.al = 0.7 * al; }
    }
    for (const f of this.flies) { const o = D.add('prop.fly', f.x, f.y, clamp(f.vx / (900 * U), -0.4, 0.4), 4, U * (0.7 + 0.05 * Math.sin(f.t * 60)), f.vx < 0 ? -1 : 1); o.kx = 1 + 0.12 * Math.sin(f.t * 97); }
  }
}
