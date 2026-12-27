// Poop that keeps its shape: piles, pellets, cubes, mountains, the smears they leave, and the flies that come for them.
// A turd is on the floor, on a thing (the cake), or on somebody's head, where it stays until something knocks it off.
import { clamp, num, ease, pop, rgb, shade, DROP, PUFF, TAU } from './parts.js';

export const TALL = { 'pile.0': 60, 'pile.1': 90, 'pile.2': 130, 'pile.huge': 420, pellet: 26, cube: 60 };
const HALF = { 'pile.0': 34, 'pile.1': 50, 'pile.2': 70, 'pile.huge': 190, pellet: 13, cube: 30 };
const MAXT = 70, MAXFLY = 5;

export class Turds {
  constructor(S) { this.S = S; this.list = []; this.smears = []; this.flies = []; this.pool = []; }
  clear() { while (this.list.length) this.pool.push(this.list.pop()); this.smears.length = 0; this.flies.length = 0; this.flyT = 0; this.id = 0; }

  add(s, x, y, vx, vy, color, from, o = {}) {
    if (this.list.length >= MAXT) { const i = Math.max(0, this.list.findIndex((t) => t.s === 'pellet')); this.pool.push(this.list.splice(i, 1)[0]); }
    const S = this.S, t = this.pool.pop() || {}; t.id = ++this.id; t.s = s; t.x = x; t.y = y; t.vx = vx; t.vy = vy; t.a = 0; t.av = 0; t.k = num(o.k, 1); t.color = color; t.tint = s === 'cube' ? shade(color, 0.05) : rgb(color); t.from = from; t.fromT = 0.7;
    t.wob = 0; t.wv = 0; t.state = 'fly'; t.on = null; t.ox = 0; t.oy = 0; t.t = 0; t.rest = 0; t.dz = num(o.dz, S.R.range(1, 9) * S.U); t.grow = num(o.grow, 1); t.hits = 0; t.face = S.R.next() < 0.5 ? -1 : 1; t.lean = 0; t.lv = 0; t.want = o.want || null; t.solid = true; t.sunk = 0; t.gone = false; t.pv = 0; t.sx = x; t.sy = y;
    this.list.push(t); return t;
  }
  tall(t) { return TALL[t.s] * t.k * t.grow * this.S.U; }
  wide(t) { return HALF[t.s] * t.k * t.grow * this.S.U; }
  isPile(t) { return t.s.startsWith('pile'); }
  /** The nearest thing somebody could slip on (or look down at): { x, t } or null */
  near(x, max = 1e9) { let b = null, d = max; for (const t of this.list) if (t.state === 'rest' && !t.on) { const q = Math.abs(t.x - x) - (this.isPile(t) ? 30 * this.S.U : 0); if (q < d) { d = q; b = t; } } return b; }
  knock(t, v) { t.wv += v; }
  /** Off a head, or off a thing that went away. */
  drop(t, vx, vy) { if (!t.on) return; t.x = num(t.sx, t.x); t.y = num(t.sy, t.y); t.on = null; t.state = 'fly'; t.vx = vx; t.vy = vy; t.av = clamp(vx * 0.01, -5, 5); t.from = null; }
  shed(who, vx, vy) { let any = false; for (const t of this.list) if (t.on === who) { this.drop(t, vx + this.S.R.range(-30, 30) * this.S.U, vy); any = true; } return any; }
  /** A pile meets a boot: it becomes a smear. */
  squash(t, dir) {
    const S = this.S; this.smear(t.x, t.color, 0.6 + 0.35 * this.wide(t) / (50 * S.U), dir); S.fx.burst(DROP, t.x, S.floor - 8 * S.U, 9, 330, 0.6, 0.9, 0.4, t.tint, 1500, 0.3, 1, 200, 3, S.floor + 6 * S.U); const i = this.list.indexOf(t); if (i >= 0) this.pool.push(this.list.splice(i, 1)[0]);
  }
  smear(x, color, k, dir = 1) { const S = this.S, R = S.R; if (this.smears.length > 14) this.smears.shift(); this.smears.push({ s: `splat.${R.int(4)}`, x, y: S.floor + R.range(5, 12) * S.U, k: k * S.U, a: R.range(-0.2, 0.2), fx: dir < 0 ? -1 : 1, tint: rgb(color), t: 0 }); }

  land(t, y, what) {
    const S = this.S, U = S.U, pile = this.isPile(t), v = t.vy / U; t.y = y; t.hits++;
    if (t.s === 'pellet') {
      if (v > 130 && t.hits < 6) { t.vy = -t.vy * S.R.range(0.34, 0.5); t.vx *= 0.72; t.av = S.R.range(-12, 12); if (t.hits < 4) S.emit('plop', t.x, { size: 0.3, bounce: t.hits }); return; }
    } else if (t.s === 'cube') {
      if (v > 130 && t.hits < 4) { t.vy = -t.vy * 0.3; t.vx *= 0.6; t.av = (t.hits & 1 ? 1 : -1) * 2.4 / t.hits; S.emit('clack', t.x, { size: 1 / t.hits }); S.fx.burst(PUFF, t.x, y, 3, 120, 0.4, 0.3, 0.6, 0xe9ddc6, 0, 3, 0.6, 20); return; }
      t.a = Math.round(t.a / (Math.PI / 2)) * (Math.PI / 2);
    }
    t.state = 'rest'; t.rest = 0; t.vx = t.vy = t.av = 0; if (what) { t.on = what; t.ox = t.x - what.x; }
    if (pile) { t.a = 0; t.wv = -clamp(v * 0.012, 2.5, 9); S.emit(what ? 'splat' : 'plop', t.x, { size: TALL[t.s] / 90 }); S.fx.burst(DROP, t.x, y - 6 * U, 5 + Math.round(v * 0.006), 230, 0.5, 0.7, 0.3, t.tint, 1500, 0.3, 1, 150, 3, S.floor + 6 * U); }
  }
  step(dt) {
    const S = this.S, U = S.U, L = this.list;
    for (let i = 0; i < L.length; i++) {
      const t = L[i]; t.t += dt; if (t.fromT > 0) t.fromT -= dt;
      if (t.wob !== 0 || t.wv !== 0) { t.wv += (-230 * t.wob - 7.5 * t.wv) * dt; t.wob = clamp(t.wob + t.wv * dt, -0.4, 0.4); if (Math.abs(t.wob) < 0.0008 && Math.abs(t.wv) < 0.01) t.wob = t.wv = 0; }
      if (t.on) {                                                    // worn, or lying on something: it leans against the way it is carried
        const o = t.on; if (!o.on) { if (o.isFriend) t.gone = true; else this.drop(t, 0, 0); continue; }
        const vx = num(o.vx) / U; t.lv += (-160 * t.lean - 9 * t.lv - clamp(vx - num(t.pv), -400, 400) * 0.35) * dt; t.pv = vx; t.lean = clamp(t.lean + t.lv * dt, -0.5, 0.5); t.x = o.x + t.ox; t.sx = t.x; t.sy = o.isFriend ? S.floor - o.lift - o.tallNow * 0.95 : S.floor - S.topOf(o); t.y = t.sy; continue;
      }
      if (t.state === 'rest') { t.rest += dt; continue; }
      if (t.state === 'made') continue;                              // still on its way out: whoever makes it moves it
      t.vy += 1750 * U * dt; const py = t.y; t.x += t.vx * dt; t.y += t.vy * dt; t.a += t.av * dt; const r = this.wide(t);
      if (t.x < r * 0.6) { t.x = r * 0.6; t.vx = Math.abs(t.vx) * 0.4; } else if (t.x > S.W - r * 0.6) { t.x = S.W - r * 0.6; t.vx = -Math.abs(t.vx) * 0.4; }
      let done = false;
      if (t.vy > 0) for (const b of S.bodies) {
        if ((b === t.from && t.fromT > 0) || (t.want && t.want !== b)) continue; const top = b.hy - b.hr * 0.75; if (Math.abs(t.x - b.hx) > b.hr * 0.95 + (t.want ? 40 * U : r * 0.3) || py > top + 30 * U || t.y < top) continue;
        if (this.isPile(t) && t.s !== 'pile.huge' && !L.some((q) => q !== t && q.on === b)) { t.x = b.x + (b.hx - b.x) * 0.9; this.land(t, top, b); S.friend.pooped(b, t.color, 0.34, 0); } else { t.vy = -t.vy * 0.28; t.vx = (t.x < b.hx ? -1 : 1) * S.R.range(60, 150) * U; t.av = S.R.range(-9, 9); t.from = b; t.fromT = 0.5; t.want = null; S.friend.pooped(b, t.color, t.s === 'pellet' ? 0.05 : 0.1, 1); if (t.s === 'cube') S.emit('bonk', t.x, { size: 0.7 }); else S.emit('plop', t.x, { size: 0.3 }); }
        done = true; break;
      }
      if (done) continue;
      if (t.vy > 0) for (const p of S.catchers) {
        if (t.x < p.x0 || t.x > p.x1 || py > p.top + 20 * U || t.y < p.top) continue;
        if (p.hole) { S.emit('plop', t.x, { size: 1.2, water: true }); S.fx.burst(DROP, t.x, p.top, 7, 260, 0.5, 0.7, 0.3, 0xbfe6ea, 1500, 0.2, 1, 240, 3); if (this.isPile(t)) { t.k = Math.min(t.k, 60 / TALL[t.s]); t.x = S.seatX(p.prop); this.land(t, p.top, p.prop); t.sunk = 1; } else t.gone = true; } else this.land(t, p.top, p.prop);
        done = true; break;
      }
      if (!done && t.y >= S.floor + t.dz) this.land(t, S.floor + t.dz, null);
    }
    let k = 0; for (let i = 0; i < L.length; i++) { const t = L[i]; if (t.gone) { t.gone = false; this.pool.push(t); } else L[k++] = t; } L.length = k;
    for (const m of this.smears) m.t += dt;
    this.buzz(dt);
  }
  /** Flies come after a few seconds, one at a time, to the biggest thing there is. */
  buzz(dt) {
    const S = this.S, U = S.U; this.flyT += dt; let want = 0; for (const t of this.list) if (this.isPile(t) && t.t > 2.6) want += t.s === 'pile.huge' ? 3 : 1; for (const b of S.bodies) if (b.mess > 0.6 && b.messT > 4) want += 0.5;
    want = Math.min(MAXFLY, Math.ceil(want)); let own = 0; for (const f of this.flies) if (!f.prop) own++;
    if (own < want && this.flyT > 1.3) { this.flyT = 0; const e = S.R.next() < 0.5 ? -1 : 1; this.fly(e < 0 ? -30 * U : S.W + 30 * U, S.floor - S.R.range(200, 420) * U, null); }
    for (const f of this.flies) {
      f.t += dt; f.think -= dt; if (f.think <= 0) { f.think = S.R.range(1.2, 3); f.goal = this.pick(f); }
      let tx = f.homeX, ty = S.floor - 210 * U; const g = f.goal; if (g && (g.isFriend ? g.on : !g.gone && g.k)) { if (g.isFriend) { tx = g.x; ty = S.floor - g.lift - g.tallNow * 1.1; } else { tx = g.x; ty = g.y - this.tall(g) * 0.95 - 14 * U; } }
      const w = f.t * f.sp, r = 1 + 0.6 * Math.sin(f.t * 0.7 + f.ph); tx += (Math.sin(w * 2.3 + f.ph) * 44 + Math.sin(w * 5.1) * 14) * r * U; ty += (Math.sin(w * 3.1 + f.ph * 2) * 24 + Math.cos(w * 6.3) * 9) * r * U;
      f.vx += ((tx - f.x) * 14 - f.vx * 5) * dt; f.vy += ((ty - f.y) * 14 - f.vy * 5) * dt; const m = 520 * U, q = Math.hypot(f.vx, f.vy); if (q > m) { f.vx *= m / q; f.vy *= m / q; } f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.out > 0) f.out -= dt;
    }
    if (this.flies.some((f) => f.prop && f.out <= 0 && f.dead)) this.flies = this.flies.filter((f) => !(f.prop && f.dead));
  }
  pick(f) { const S = this.S, c = []; for (const t of this.list) if (this.isPile(t) && t.state === 'rest') c.push(t); for (const b of S.bodies) if (b.mess > 0.5) c.push(b); return c.length ? c[(S.R.int(c.length) + f.n) % c.length] : null; }
  fly(x, y, prop) { const S = this.S, f = { x, y, vx: 0, vy: 0, t: 0, ph: S.R.range(0, TAU), sp: S.R.range(1.5, 2.3), think: 0, goal: null, homeX: prop ? x : S.W / 2, prop, n: this.flies.length, out: 0, dead: false }; this.flies.push(f); if (!prop) S.emit('fly', x); return f; }

  draw(D) {
    const S = this.S, U = S.U;
    for (const m of this.smears) { const o = D.add(m.s, m.x, m.y, m.a, 0, m.k * (0.5 + 0.5 * pop(m.t * 5)), m.fx); o.ky = 0.32; o.tint = m.tint; }
    for (const t of this.list) {
      const pile = this.isPile(t), foot = pile, g = Math.max(0.02, t.grow); let x = t.x, y = t.y, a = t.a, layer = 2;
      if (t.on) { const o = t.on; if (o.isFriend) { const q = S.live(o, 'top'); x = q.x; y = q.y + 0.12 * o.tall; a = t.lean + num(q.tilt); layer = o.fig.layer === 3 ? 3 : 2; } else { layer = t.sunk ? 1 : 2; y = S.floor - S.topOf(o); if (t.sunk) y += 14 * U; } }
      if (!foot) y -= (t.s === 'pellet' ? 11 : 29) * t.k * U;
      if (t.s === 'pile.huge') layer = 2;
      const o = D.add(t.s, x, y, a, layer, t.k * g * U, t.face); o.kx = 1 - t.wob * 0.55; o.ky = 1 + t.wob; o.tint = t.tint; if (t.on && t.on.isFriend && t.on.clip) o.al = clamp((t.on.clip - y) / (30 * U), 0, 1);
      if (!t.on && t.state === 'rest') { const s = D.add('shadow', x, S.floor + t.dz + 2 * U, 0, 0, this.wide(t) / 62); s.ky = 0.7; s.al = 0.7; }
    }
    for (const f of this.flies) { const o = D.add('prop.fly', f.x, f.y, clamp(f.vx / (900 * U), -0.4, 0.4), 4, U * (0.78 + 0.05 * Math.sin(f.t * 60)), f.vx < 0 ? -1 : 1); o.kx = 1 + 0.12 * Math.sin(f.t * 97); }
  }
}
