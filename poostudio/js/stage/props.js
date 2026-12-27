// The things on the stage: they pop in or fall in, get picked up, thrown, eaten and sat on.
import { PROPS, ANIMALS } from '../core/catalog.js';
import { clamp, num, ease, pop, PUFF, SPARK, TAU } from './parts.js';

// the toilet's bowl is not in the middle of the picture: its tank stands behind (js/art/things.js SEAT)
export const BOWL = 20;
const BIG = 1.1;      // from this size up they do not fit in the bowl: they sit on top of it and hide it
const SEATED = 0.62;                                                  // how much of a toilet's height its rim is, when the catalog gives no seat
const typeOf = (id) => { const t = String(id == null ? '' : id).toLowerCase().replace(/[^a-z]+$/, '').trim(); return Object.hasOwn(PROPS, t) ? t : null; };

export class Things {
  constructor(S) { this.S = S; this.list = []; }
  clear() { this.list.length = 0; }
  find(id) { if (id == null) return null; for (const p of this.list) if (p.id === id && p.on) return p; const t = typeOf(id); if (t) for (const p of this.list) if (p.type === t && p.on && typeOf(p.id) === p.id) return p; return null; }
  /** It is asked for: the one there is, or a new one where it is needed. null for a thing the studio has not got. */
  need(id, x) { const p = this.find(id); if (p) return p; const t = typeOf(id); return t ? this.appear(String(id), t, x, 'appear') : null; }
  appear(id, type, x, how, text) {
    const S = this.S, U = S.U, d = PROPS[type]; let p = this.list.find((q) => q.id === id);
    if (!p) { p = { id }; if (this.list.length >= 24) this.list.shift(); this.list.push(p); }
    Object.assign(p, { type, on: true, isFriend: false, x: clamp(x, d.w * 0.4 * U, S.W - d.w * 0.4 * U), y: 0, vx: 0, vy: 0, a: 0, av: 0, w: d.w * U, h: d.h * U, seat: num(d.sit, d.h * SEATED) * U, t: how === 'here' ? 9 : 0, how, out: 0, held: null, eaten: 0, wob: 0, wv: 0, state: 'rest', lie: 0, text: text == null ? '' : String(text), textT: 9, face: 1, fly: null, target: null, fromT: 0, from: null, big: !d.hold, sitter: null, catch: null, bonked: null, bite: 0 });
    if (type === 'fly') { p.fly = S.turds.fly(p.x, how === 'drop' ? -40 * U : S.floor - 200 * U, p); if (how !== 'here') S.emit('prop', p.x, { prop: type, do: how }); return p; }
    if (how === 'drop') { p.y = S.floor + p.h; p.state = 'fly'; p.vy = 0; p.t = 9; S.look(p, 1.2); S.emit('prop', p.x, { prop: type, do: how }); } else if (how !== 'here') { S.emit('prop', p.x, { prop: type, do: how }); S.fx.burst(PUFF, p.x, S.floor - p.h * 0.35, 8, 260, 0.5, 0.5, 1.1, 0xf4eee0, 0, 3, 0.8, 30); S.look(p, 1); }
    return p;
  }
  vanish(p) { if (!p.on || p.out > 0) return; p.out = 1e-6; if (p.fly) p.fly.dead = true; if (p.sitter) S_up(p); this.let(p); this.S.emit('prop', p.x, { prop: p.type, do: 'vanish' }); this.S.fx.burst(PUFF, p.x, this.S.floor - p.y - p.h * 0.4, 8, 240, 0.5, 0.5, 1.1, 0xf4eee0, 0, 3, 0.8, 30); }
  gone(p) { p.on = false; this.let(p); if (p.fly) { p.fly.dead = true; } }
  let(p) { if (p.held) { if (p.held.held === p) p.held.held = null; p.held = null; } }
  hold(p, who) { this.let(p); if (who.held && who.held !== p) this.putDown(who); p.held = who; who.held = p; p.state = 'held'; p.a = 0; p.av = 0; p.vx = p.vy = 0; p.lie = 0; }
  putDown(who) { const p = who.held; if (!p) return; const q = this.S.spot(who, 'hand'); this.let(p); p.x = q.x + who.face * 14 * this.S.U; p.y = Math.max(0, this.S.floor - q.y - p.h * 0.4); p.state = 'fly'; p.vx = who.face * 40 * this.S.U; p.vy = 60 * this.S.U; p.from = who; p.fromT = 0.6; }
  /** Along an arc that comes down at (x, y over the floor) after `time` seconds. */
  setDown(p, who, x) { const S = this.S; this.let(p); p.x = clamp(x, p.w * 0.4, S.W - p.w * 0.4); p.y = 5 * S.U; p.state = 'fly'; p.a = 0; p.av = 0; p.vx = 0; p.vy = 0; p.from = who; p.fromT = 0.6; p.lie = 0; }
  toss(p, x0, y0, x, y, time, target) { const S = this.S, g = 1750 * S.U; this.let(p); p.x = x0; p.y = y0; p.state = 'fly'; p.vx = (x - x0) / time; p.vy = (y - y0) / time + 0.5 * g * time; p.av = (p.vx < 0 ? -1 : 1) * TAU * (p.type === 'plunger' || p.type === 'flower' ? 1.5 : 1) / time; p.target = target; p.fromT = 0.25; p.lie = 0; }

  step(dt) {
    const S = this.S, U = S.U, C = S.catchers; C.length = 0;
    for (const p of this.list) {
      if (!p.on) continue; p.t += dt; p.textT += dt; if (p.fromT > 0) p.fromT -= dt;
      if (p.out > 0) { p.out += dt; if (p.out > 0.34) { p.on = false; p.out = 0; } continue; }
      if (p.wob || p.wv) { p.wv += (-300 * p.wob - 8 * p.wv) * dt; p.wob = clamp(p.wob + p.wv * dt, -0.35, 0.35); if (Math.abs(p.wob) < 0.001 && Math.abs(p.wv) < 0.02) p.wob = p.wv = 0; }
      if (p.fly) { p.x = p.fly.x; p.y = S.floor - p.fly.y; continue; }
      if (p.state === 'held') { p.x = p.held.x; p.vx = p.held.vx; continue; }
      if (p.state === 'fly') this.fall(p, dt); else p.vx = 0;
      if (p.state === 'rest' && p.big && p.type !== 'sign') { const k = p.type === 'toilet' ? 0.36 : 0.44; let c = p.catch; if (!c) c = p.catch = { prop: p, x0: 0, x1: 0, top: 0, hole: p.type === 'toilet' }; const mid = S.seatX(p); c.x0 = mid - p.w * k; c.x1 = mid + p.w * k; c.top = S.floor - S.topOf(p); C.push(c); }
    }
  }
  fall(p, dt) {
    const S = this.S, U = S.U, py = p.y; p.vy -= 1750 * U * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.av * dt; const v = -p.vy / U;
    if (!p.big && (p.x < p.w * 0.3 || p.x > S.W - p.w * 0.3)) { p.x = clamp(p.x, p.w * 0.3, S.W - p.w * 0.3); p.vx *= -0.4; }
    const t = p.target;
    if (t && t.on && t !== p) {                                     // thrown at somebody or something
      const y = S.floor - p.y - p.h * 0.5, hit = t.isFriend ? Math.hypot(p.x - t.hx, y - t.hy) < t.hr + 24 * U || (Math.abs(p.x - t.x) < 40 * U && y > t.hy && v > 0) : Math.abs(p.x - t.x) < t.w * 0.5 + 12 * U && p.y < t.y + t.h && v > -200;
      if (hit) { p.target = null; const dir = p.vx < 0 ? -1 : 1; p.vx *= -0.28; p.vy = 330 * U; p.av *= -0.7; S.emit('bonk', p.x, { size: 1, with: p.type }); S.fx.burst(SPARK, p.x, y, 7, 380, 0.4, 0.9, 0.3, 0xfabc34, 0, 2, 1); if (t.isFriend) S.friend.struck(t, dir, 1); else { t.wv += 4.5; if (!t.big && t.state === 'rest') { t.state = 'fly'; t.vx = dir * 140 * U; t.vy = 260 * U; t.av = dir * 5; } } return; }
    } else if (p.vy < 0 && py > 60 * U) for (const b of S.bodies) {  // it falls on a head
      if (b === p.from && p.fromT > 0) continue; if (b === p.bonked || Math.abs(p.x - b.hx) > b.hr + p.w * 0.32 || p.y > S.floor - b.hy + b.hr * 0.7 || py < S.floor - b.hy) continue;
      p.bonked = b; S.emit('bonk', p.x, { size: p.big ? 1.6 : 0.9, with: p.type }); S.fx.burst(['star'], p.x, b.hy - b.hr, 5, 330, 0.7, 0.7, 0.4, 0, 900, 0.5, 1, 160); S.friend.struck(b, p.x < b.hx ? 1 : -1, p.big ? 2 : 1); p.vy = 260 * U; if (p.big) { b.nudge((b.x < p.x ? -1 : 1) * (p.w * 0.5 + b.hr)); } else p.vx = (p.x < b.hx ? -1 : 1) * 110 * U; return;
    }
    if (p.y > 0) return; p.y = 0;
    if (v > 260) { p.vy = v * (p.type === 'duck' || p.type === 'roll' ? 0.5 : p.big ? 0.14 : 0.32) * U; p.vx *= 0.6; p.av *= -0.5; p.wv -= clamp(v * 0.004, 1, p.big ? 5 : 7); S.emit('land', p.x, { prop: p.type, size: p.big ? 1.4 : 0.6 }); S.dust(p.x, p.big ? 10 : 4, p.w * 0.4); if (p.big && v > 700) { S.camera.jolt(0.8); S.friend.startle(p.x, 420 * U, null); } if (p.type === 'duck') S.emit('prop', p.x, { prop: 'duck', do: 'squeak' }); return; }
    p.vy = p.vx = p.av = 0; p.state = 'rest'; p.bonked = null; p.target = null; p.from = null;
    const n = Math.round(p.a / (Math.PI / 2)), tip = p.h > p.w * 1.3 ? ((n % 4) + 4) % 4 : 0; p.a = 0; p.lie = p.type === 'roll' || p.type === 'donut' || p.big ? 0 : tip === 1 ? 1 : tip === 3 ? -1 : 0;
  }
  /** the near rim of a toilet: in front of whoever is on it and of what is in it, but not of somebody who only stands there. After the turds. */
  drawRims(D) {
    for (const p of this.list) { const o = p.front; if (!o || !p.on) continue; p.front = null; let on = false; for (const b of this.S.cast) if (b.lift > 4 * this.S.U && (b.seat === p || (b.task && b.task.on === p)) && ANIMALS[b.id].size < BIG) on = true; const f = D.add('prop.toilet.front', o.x, o.y, o.a, on ? 2 : 1, o.k, o.fx); f.kx = o.kx; f.ky = o.ky; f.al = o.al; }
  }
  draw(D) {
    const S = this.S, U = S.U;
    for (const p of this.list) {
      if (!p.on || p.fly) continue; let k = 1, a = p.a, x = p.x, y = S.floor - p.y, layer = p.type === 'toilet' || p.big ? 0 : 1, fx = p.face;
      if (p.t < 0.45) k = Math.max(0.03, pop(p.t / 0.45)); if (p.out > 0) { k = Math.max(0.02, 1 - ease(p.out / 0.34)); a += p.out * 9; }
      if (p.eaten) k *= 1 - p.eaten * 0.8;
      if (p.state === 'held') {
        const b = p.held, q = S.live(b, p.bite > 0 ? 'mouth' : 'hand'); layer = b.fig.layer === 3 ? 3 : 2; fx = b.face; a = num(b.swing) * b.face; const grip = (p.type === 'plunger' || p.type === 'flower' ? 0.3 : 0.45) * p.h; x = q.x - Math.sin(a) * grip; y = q.y + Math.cos(a) * grip;
        if (p.bite > 0) y += 6 * U;
      } else if (p.state === 'fly') { const c = p.h * 0.5; layer = p.big ? 1 : 3; x -= Math.sin(a) * c; y -= c - Math.cos(a) * c; } else if (p.lie) { a = p.lie * Math.PI / 2; x -= p.lie * p.h * 0.5; y -= p.w * 0.42; } else y += 3 * U;
      const o = D.add(`prop.${p.type}`, x, y, a, layer, k * U, fx); o.kx = 1 - p.wob * 0.5; o.ky = 1 + p.wob; if (p.out > 0) o.al = 1 - p.out / 0.36; if (p.state === 'held' && p.held.clip) o.al = clamp((p.held.clip - y) / (30 * U), 0, 1);      // down through the floor with him
      if (p.type === 'toilet') p.front = { x, y, a, k: k * U, fx, kx: o.kx, ky: o.ky, al: o.al };
      if (p.state !== 'held' && k > 0.2) { const s = D.add('shadow', p.x, S.floor + 4 * U, 0, 0, (p.lie ? p.h : p.w) / 130 * k); s.al = clamp(1 - p.y / (500 * U), 0.15, 0.85); s.ky = 0.8; }
    }
  }
}
function S_up(p) { const b = p.sitter; p.sitter = null; if (b && b.seat === p) b.seat = null; }
