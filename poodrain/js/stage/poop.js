// A poop on the screen: the body in its friend's colour, a face that looks where it leans, a ring and an arrow in its player's colour. What the rules say is where it
// is; everything here only softens how it gets there (put back after a hit) and makes it look alive.
import { TUNE } from '../core/catalog.js';
import { Spring, BUB, DROP, PUFF, SKID, clamp, num, rgb, shade, short, pooOf, playerTint } from './util.js';

const BODY = 0.86, TRAIL = 30, BLINK = 0.11, ARC = TUNE.speed / TUNE.turn;      // BODY: 64 x 44 at 0.86 is a little bigger than the circle that hits things, so a near miss looks like one

export class Poop {
  constructor(st, p) {
    this.st = st; this.p = p; const c = pooOf(((st.race.poops || [])[p] || {}).friend); this.tint = rgb(c); this.dark = shade(c, -0.3); this.mark = shade(c, -0.12); this.ring = playerTint(p);
    this.x = this.y = this.a = 0; this.ox = new Spring(); this.oy = new Spring(); this.oa = new Spring(); this.lean = new Spring(1); this.size = new Spring(1); this.squash = 0; this.flip = 0; this.first = true; this.lx = this.ly = this.la = 0; this.gone = 0; this.acc = 0; this.puff = 0; this.rub = 0; this.up = false; this.free = null; this.happy = 0;
  }
  hit() { this.squash = 1; }
  turned() { this.flip = 1; }
  step(dt, q) {
    const st = this.st, fx = st.fx, R = fx.R, T = st.time; const x = num(q.x, this.lx), y = num(q.y, this.ly), a = num(q.a, this.la);
    if (this.first) { this.lx = x; this.ly = y; this.la = a; this.size.set(num(q.r, TUNE.r) / TUNE.r); this.lean.set(Math.sign(num(q.steer))); this.first = false; }
    const dx = x - this.lx, dy = y - this.ly, d = Math.hypot(dx, dy);
    if (d > 400) { this.ox.set(0); this.oy.set(0); this.oa.set(0); } else if (q.state !== 'bowl' && d > num(q.v) * dt * 2 + 14) { this.ox.x -= dx; this.oy.x -= dy; this.oa.x -= short(a - this.la); }
    this.lx = x; this.ly = y; this.la = a; this.ox.step(0, 14, dt); this.oy.step(0, 14, dt); this.oa.step(0, 12, dt);
    this.x = x + this.ox.x; this.y = y + this.oy.x; this.a = a + this.oa.x; this.up = q.state !== 'bowl' && st.path.up(q.seg | 0, num(q.i));
    this.lean.step(Math.sign(num(q.steer)), 22, dt); this.size.step(num(q.r, TUNE.r) / TUNE.r, 10, dt); this.squash *= Math.exp(-dt * (q.state === 'stall' ? 2.2 : 7)); this.flip *= Math.exp(-dt * 9);
    if (q.state === 'out') this.gone = Math.min(1, this.gone + dt / 0.5);
    if (this.free) return;
    // what it leaves behind
    if (dt > 0 && (q.state === 'swim' || q.state === 'flush') && st.seen(this.x, this.y, 80)) {
      this.acc += num(q.v) * dt; const c = Math.cos(this.a), s = Math.sin(this.a), k = this.size.x;
      if (this.acc > TRAIL) { this.acc %= TRAIL; const o = fx.part(SKID[R.int(2)], this.x - c * 20 * k, this.y - s * 20 * k, 0, 0, 1.5, 0.42 * k, 0.5 * k, 0.42, this.dark, 0, this.up); o.a = this.a; }
      const rub = num(q.rub); this.rub = rub > 0.4 && num(q.w) - Math.abs(num(q.side)) < num(q.r, TUNE.r) + 3 ? this.rub + dt * 22 * rub : 0;      // dragging along a wall: muck comes off on it, which says why it is slow
      while (this.rub > 1) { this.rub -= 1; const w = (q.side < 0 ? -1 : 1), o = fx.part(DROP[R.int(2)], this.x - s * w * -14 * k - c * 8, this.y + c * w * -14 * k - s * 8, -c * R.range(60, 150) + s * w * -50, -s * R.range(60, 150) - c * w * -50, 0.4, 0.9, 0.35, 0.85, this.tint, 3, this.up); o.drag = 2; }
      const hot = q.boost > 0, wave = q.flush > 0 || q.state === 'flush'; this.puff += dt * (hot ? 26 : wave ? 34 : 5);
      while (this.puff > 1) {
        this.puff -= 1; const side = R.range(-14, 14) * k;
        if (hot) { const o = fx.part(PUFF[R.int(2)], this.x - c * 26 - s * side, this.y - s * 26 + c * side, -c * 90, -s * 90, 0.45, 0.35, 1.0, 0.7, R.next() < 0.5 ? 0xffb03a : 0xc9d66a, 1, this.up); o.drag = 2; o.a = R.range(0, 6); }
        else if (wave) { const w = (R.next() < 0.5 ? -1 : 1) * 30; const o = fx.part(DROP[R.int(2)], this.x + c * 18 - s * w * 0.6, this.y + s * 18 + c * w * 0.6, -s * w * 4 + c * 120, c * w * 4 + s * 120, 0.5, 1.4, 0.5, 0.8, 0xe6f7fa, 3, this.up); o.drag = 3; }
        else fx.part(BUB[R.int(2)], this.x - c * 24 - s * side, this.y - s * 24 + c * side, -c * 20, -s * 20, 0.8, 0.35, 0.7, 0.5, 0, 1, this.up);
      }
    } else if (dt > 0 && q.state === 'out' && st.seen(this.x, this.y, 60) && R.next() < dt * 2.5) fx.part(BUB[R.int(2)], this.x + R.range(-16, 16), this.y + R.range(-16, 16), 0, 0, 0.9, 0.3, 1.2, 0.7, 0, 3, this.up);
  }
  draw(D, q, v, own) { const F = this.free; if (this.st.seenIn(v, F ? F.x : this.x, F ? F.y : this.y, 90)) this.put(D, q, v, own); }
  put(D, q, v, own) {
    const T = this.st.time, F = this.free, up = this.up, sk = this.size.x * (F ? F.k : 1), out = q.state === 'out', swim = q.state === 'swim', L = this.lean.x, sq = this.squash, fade = own ? 1 : 0.82;
    const turn = clamp(num(q.turn) / TUNE.turn, -1.6, 1.6), a = F ? F.a : this.a + (swim ? turn * 0.16 : 0), x = F ? F.x : this.x, y = F ? F.y : this.y, big = F ? 0 : own ? 1.35 : 0.7;
    const wob = Math.sin(T * 9 + this.p * 2) * 0.03, kx = 1 + 0.05 * (1 - Math.abs(turn)) + wob - 0.3 * sq + (q.boost > 0 ? 0.14 : 0), ky = 1 - 0.05 * (1 - Math.abs(turn)) - wob + 0.34 * sq - (q.boost > 0 ? 0.08 : 0);
    if (!F || F.ring) { const r = D.add('ring', x, y, 0, (0.98 + 0.16 * this.flip) * Math.max(0.75, sk), 2, up, v); r.tint = this.ring; r.al = (out ? 0.35 : 0.9) * fade; }
    const body = D.add(out && !this.happy ? 'poop.out' : sq > 0.35 ? 'poop.hit' : 'poop', x, y, a, BODY * sk * (out ? 1 - 0.08 * this.gone : 1), 2, up, v); body.tint = this.tint; body.kx = kx; body.ky = ky;
    const blink = q.safe > 0 && swim && (T % (BLINK * 2)) < BLINK; body.al = (blink ? 0.6 : 1) * fade;
    const face = D.add(this.happy ? 'face.win' : out ? 'face.out' : sq > 0.2 || q.state === 'stall' ? 'face.ouch' : q.boost > 0 || q.flush > 0 ? 'face.zoom' : q.state === 'bowl' || !q.steer ? 'face.swim' : L < 0 ? 'face.left' : 'face.right', x, y, a, body.k, 2, up, v);
    face.kx = kx; face.ky = ky; face.al = body.al;
    if (q.shield && !F) { const b = D.add('shield', x, y, Math.sin(T * 1.6) * 0.4, 0.95 + 0.04 * Math.sin(T * 5), 3, up, v); b.al = 0.85; }
    // Which way it is turning: arrows in the player's colour along the circle it is swimming, the nearest the biggest. They jump to the other side the moment the button goes
    // down (one button: 2027-01-01). Nobody has pressed yet: they point dead ahead, and a faint one shows the side the first press goes to
    if (big && (swim || q.state === 'stall') && !(q.flush > 0)) {
      const to = Math.sign(num(q.steer)), pop = this.flip;
      for (let i = own ? 2 : 0; i >= 0; i--) { const d = 50 + i * 27 + 5 * pop, c = -to * d / ARC, side = -to * ARC * (1 - Math.cos(c)) - to * (10 - 3 * i), on = to ? ARC * Math.abs(Math.sin(c)) : d; this.arrow(D, v, up, x, y, on, side, c, big * (1.05 - 0.24 * i) * (1 + 0.4 * pop), fade * (1 - 0.22 * i), 0.4 * pop); }
      if (!to && own) { const n = num(q.next, -1); this.arrow(D, v, up, x, y, 22, -n * 46, -n * 1.1, big * 0.8, 0.45, 0); }
    }
  }
  /** an arrow `on` units ahead of the poop and `side` units across (towards +90 degrees), turned by `turn` from its heading */
  arrow(D, v, up, x, y, on, side, turn, k, al, glow) { const c = Math.cos(this.a), s = Math.sin(this.a), o = D.add('arrow', x + c * on - s * side, y + s * on + c * side, this.a + turn, k, 3, up, v); o.tint = this.ring; o.al = al; o.glow = glow; }
}
