// The two set pieces. The bowl: water going round and down while the count runs, the poops on the rules' own rails. The end: about 3 seconds, worked out from a clock so
// it can be skipped. Out of the outfall: the winner flies out, lands in the open water and floats. Both stuck: the one who got further is the winner where it lies.
import { ANIMALS } from '../core/catalog.js';
import { TAU, HALF, BUB, DROP, clamp, ease, num } from './util.js';

const SPRITE_H = 190, END = 3.0, FLY = 0.62;      // from the hole to the middle of the bowl's picture; seconds; seconds in the air

export class Bowl {
  constructor(st) {
    this.st = st; const d = st.drain, s = d.segs[0], tx = s.tx[0], ty = s.ty[0], b = d.bowl || {}, k = clamp(num(b.r, 330) / 330, 0.4, 1.6);
    this.x = s.x[0]; this.y = s.y[0]; this.dx = tx; this.dy = ty; this.k = k; this.cx = this.x - tx * SPRITE_H * k; this.cy = this.y - ty * SPRITE_H * k; this.a = Math.atan2(ty, tx) - HALF; this.bx = num(b.x, this.cx); this.by = num(b.y, this.cy); this.r = num(b.r, 330);
  }
  draw(D, time) {
    if (time > 0.5) return; const T = this.st.time, u = clamp((time + 0.12) / 0.6, 0, 1), al = 1 - ease(u); if (al <= 0) return;      // at GO the bowl lifts away and the pipe is there
    const o = D.add('bowl', this.x, this.y, this.a, this.k * (1 + 0.35 * u * u), 0, false); o.al = al;
    for (let i = 0; i < 26; i++) {      // the water: bubbles on one long spiral into the hole, quicker the nearer they are
      const f = (T * 0.22 + i / 26) % 1, r = this.r * 0.62 * (1 - f) ** 1.2, w = i * 2.4 + 9 * f * f + 2.2 * f, cx = this.bx + (this.x - this.bx) * f, cy = this.by + (this.y - this.by) * f;
      const p = D.add(i % 3 ? BUB[i & 1] : DROP[i & 1], cx - Math.cos(w) * r, cy - Math.sin(w) * r, w, 0.9 - 0.5 * f, 0, false); p.al = al * Math.min(1, f * 6) * 0.8; p.tint = 0xe8f6f8;
    }
  }
}

export class End {
  constructor(st) { this.st = st; this.on = false; this.done = false; this.t = 0; this.w = -1; this.out = false; this.free = { x: 0, y: 0, a: 0, k: 1, ring: false }; this.hit = false; this.emit = 0; const s = st.drain.segs[st.drain.segs.length - 1], e = st.drain.end || {}; this.at = { x: num(e.x, s.x[s.n - 1]), y: num(e.y, s.y[s.n - 1]), a: num(e.a, Math.atan2(s.ty[s.n - 1], s.tx[s.n - 1])) }; }
  start() {
    const st = this.st, S = st.race.state; this.on = true; this.w = S.winner === 1 ? 1 : 0; this.out = S.why !== 'further' && S.why !== 'stuck'; const stuck = S.why === 'stuck'; this.quick = stuck; const P = st.poops[this.w]; P.happy = 1; if (this.out) P.free = this.free;
    const q = st.race.poops[this.w], name = (ANIMALS[q.friend] || {}).name || '';
    for (let v = 0; v < st.views.length; v++) { const mine = st.views[v].player === this.w; st.say(v, 'out', mine ? (this.out ? 'Down the drain first!' : stuck ? 'Still swimming!' : 'Got further!') : stuck ? `Stuck! ${name} wins` : `${name} ${this.out ? 'is out first' : 'got further'}`, 0.5, mine ? 0.86 : 0.4, mine ? 52 : 40, END, this.w); }
    if (!this.out) st.fx.burst(BUB, P.x, P.y, 14, 200, 0.7, 0.8, 0.2, 0.9, 0, 3, P.up);
    this.place(); if (this.out) st.fx.burst(DROP, this.at.x, this.at.y, 16, 380, 0.6, 1.4, 0.4, 0.9, 0xe6f7fa, 3, false);
  }
  /** Where the winner is t seconds after the mouth. */
  place() {
    const A = this.at, F = this.free, t = this.t, c = Math.cos(A.a), s = Math.sin(A.a), air = clamp(t / FLY, 0, 1), far = 300 * air + 46 * (1 - Math.exp(-Math.max(0, t - FLY) * 1.5)), bob = Math.max(0, t - FLY);
    F.x = A.x + c * far - s * 14 * Math.sin(bob * 1.6); F.y = A.y + s * far + c * 14 * Math.sin(bob * 1.6); F.k = 1.5 + 1.1 * Math.sin(air * Math.PI); F.ring = t > FLY; F.a = air < 1 ? A.a + air * TAU : A.a + 0.12 * Math.sin(bob * 2.4);
  }
  step(dt) {
    if (!this.on || this.done) return; const st = this.st, fx = st.fx, R = fx.R; this.t += dt; if (this.out) this.place();
    if (this.out && !this.hit && this.t >= FLY) { this.splash(); st.events.push({ type: 'splash', p: this.w }); }
    if (this.out && this.hit) { this.emit += dt; if (this.emit > 0.55) { this.emit = 0; fx.part('ring', this.free.x, this.free.y, 0, 0, 1.4, 0.8, 2.6, 0.35, 0xe6f7fa, 0, false); } }
    const P = st.poops[this.w]; if (this.t < 2.2 && R.next() < dt * 9) { const a = R.range(0, TAU), F = this.out ? this.free : P, o = fx.part('star', F.x + Math.cos(a) * 62, F.y + Math.sin(a) * 62, Math.cos(a) * 190, Math.sin(a) * 190, 1, 0.3, 0.7, 1, 0, 3, P.up && !this.out); o.drag = 1.4; o.av = R.range(-3, 3); }
    if (this.t >= (this.quick ? 1.1 : END)) this.done = true;      // stuck against the computer: no waiting about (the owner, 2026-12-29)
  }
  splash() { this.hit = true; const f = this.free, fx = this.st.fx; fx.burst(DROP, f.x, f.y, 44, 520, 0.8, 2, 0.5, 1, 0xe6f7fa, 3, false, 2.4); for (let i = 0; i < 3; i++) fx.part('ring', f.x, f.y, 0, 0, 0.6 + i * 0.25, 0.7 + i * 0.2, 2.4 + i * 0.8, 0.6, 0xffffff, 0, false); }
  finish() { this.t = END; this.hit = true; this.done = true; if (this.out) this.place(); }
}
