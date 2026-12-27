// The point of the whole game (CONTRACT.md 1.9): the winner hops onto the loser's box, turns round, squats, and goes on the loser's head.
// A list of beats on one clock. Every position is worked out from the layout each step, so the sheet may change shape in the middle of it.
import { clamp, ease, rgb, shade, DROP, PUFF } from './parts.js';
import { BRIM } from './goo.js';

/* when each beat starts, in seconds. gush: [from, to, how hard] */
const SHORT = { hop: 0.55, land: 1.15, turn: 1.4, push: 1.62, gush: [[2.0, 2.5, 0.9], [2.6, 3.35, 1.2], [3.62, 3.68, 0.7]], relief: 3.72, back: 4.1, home: 4.65, end: 5.1 };
const LONG = { hop: 0.6, land: 1.2, turn: 1.5, push: 1.75, gush: [[2.2, 2.8, 0.9], [2.9, 3.5, 1.1], [4.15, 5.3, 1.5]], again: 3.72, relief: 5.4, back: 5.75, home: 6.3, end: 7.1 };
const RATE = 62;

export class Ceremony {
  constructor(stage) { this.st = stage; this.on = false; this.t = 0; this.w = 0; this.l = 1; this.last = false; this.B = SHORT; this.done = 0; this.emit = 0; this.butt = { x: 0, y: 0 }; this.blink = 0; }
  start(winner, last, fill) {
    const S = this.st; this.on = true; this.t = 0; this.w = winner; this.l = 1 - winner; this.last = last; this.B = last ? LONG : SHORT; this.done = 0; this.emit = 0; this.hits = 0; let n = 0; for (const g of this.B.gush) n += (g[1] - g[0]) * RATE * Math.min(1.35, g[2]);
    this.target = fill; const goo = S.goo[this.l]; goo.start(fill, Math.floor(n * 0.86)); S.friends[0].still(); S.friends[1].still();
    goo.onHit = (x, y) => this.hit(x, y); goo.onDrip = (x, y) => { if (S.R.next() < 0.3) this.say('drip', x, y); };
    S.emit('ceremony', this.l, this.cx(), S.layout.portraits[this.l].y, { winner, loser: this.l, last, time: this.B.end });
  }
  cx() { return this.st.layout.portraits[this.l].cx; }
  say(type, x, y, more) { const b = this.st.layout.portraits[this.l]; this.st.emit(type, this.l, b.cx + (x || 0) * b.k, b.floor - (y || 0) * b.k, more); }
  /** true once, when the clock passes t */
  at(t, dt) { return this.t >= t && this.t - dt < t; }
  hit(x, y) {
    const S = this.st, b = S.layout.portraits[this.l], f = S.fx, R = S.R, c = rgb(S.pooOf(this.w)); if (this.hits++ === 0) { this.say('splat', x, y, { size: this.last ? 1.4 : 1 }); f.burst(DROP, b.cx + x * b.k, b.floor - y * b.k, 16, 420, 0.7, 1, 0.3, c, 1500, 0.3, 1, 170, b.k); S.boxShake[this.l] = 8; }
    if (R.next() < 0.3) f.part(DROP[R.int(2)], b.cx + x * b.k, b.floor - y * b.k, R.range(-260, 260) * b.k, -R.range(40, 330) * b.k, R.range(0.35, 0.7), R.range(0.4, 0.95) * b.k, 0.25 * b.k, c, 1500 * b.k, 0.2);
  }
  step(dt) {
    const S = this.st, B = this.B, W = S.friends[this.w], L = S.friends[this.l], w = W.fig, l = L.fig, bw = S.layout.portraits[this.w], bl = S.layout.portraits[this.l], goo = S.goo[this.l], fx = S.fx, was = this.t; this.t += dt; const t = this.t;
    W.home(); L.home(); w.poseT += dt; l.poseT += dt; w.scale *= 1 - 0.08 * ease((t - B.hop) / 0.5) * (1 - ease((t - B.back) / 0.5)); const hx = w.x, hy = w.y, px = bl.cx, py = bl.top + 7 * bl.k, dir = bl.cx > bw.cx ? 1 : -1, high = Math.min(170 * bl.k, Math.max(40, py - 175 * bl.k)); l.face = -dir; l.look = -dir;
    // ---- the winner
    if (t < B.hop) { W.pose('cheer', 'happy'); w.face = dir; w.look = dir; }
    else if (t < B.land) { const u = (t - B.hop) / (B.land - B.hop); W.fly(hx, hy, px, py, high, clamp(u, 0, 1)); w.layer = 3; if (was < B.hop) { this.cue('hop', bw, W); const g = S.goo[this.w]; if (g.curlTo > 0) { fx.burst(DROP, bw.cx + g.head.x * bw.k, bw.floor - (g.head.y + g.head.r) * bw.k, 14, 380, 0.6, 1, 0.3, rgb(g.fluid.color), 1400, 0.3, 1, 200, bw.k); g.curlTo = g.curl = 0; } } }      // what he wore on his own head flies off
    else if (t < B.back) {
      w.x = px; w.y = py; w.layer = 3; w.face = dir; w.look = 0; if (was < B.land) { this.cue('perch', bl, W); S.boxShake[this.l] = 10; fx.burst(PUFF, px, py, 6, 200, 0.4, 0.4, 0.9, 0xe9ddc6, 0, 3, 0.7, 0, bl.k); }
      if (t > B.turn && t < B.push) w.x += Math.sin((t - B.turn) * 32) * 5 * bl.k;                                        // getting comfortable
      let hard = 0; for (const g of B.gush) if (t > g[0] - 0.38 && t < g[1]) hard = 1; if (B.again && t > B.gush[1][1] && t < B.again) hard = 0; W.pose(t >= B.push && hard ? 'push' : 'perch', t > B.relief ? 'happy' : 'manic');
      if (hard) { w.x += Math.sin(t * 90) * 1.6 * bl.k; }
      if (this.at(B.push, dt)) this.cue('strain', bl, W); if (B.again && this.at(B.again, dt)) this.cue('strain', bl, W); if (this.at(B.relief, dt)) this.cue('relief', bl, W);
      if (t > B.push && t < B.gush[0][0] && S.R.next() < dt * 16) { const q = W.point('butt', this.butt); fx.part(PUFF[S.R.int(3)], q.x, q.y, S.R.range(-60, 60) * bl.k, S.R.range(10, 90) * bl.k, 0.6, 0.25 * bl.k, 0.9 * bl.k, 0xc3c676, -60, 2, 0.6); }
      this.gush(dt, W, bl, goo);
    } else if (t < B.home) { const u = (t - B.back) / (B.home - B.back); W.fly(px, py, hx, hy, high, clamp(u, 0, 1)); w.layer = 3; if (was < B.back) this.cue('hop', bl, W); }
    else { if (was < B.home) { this.cue('home', bw, W); S.boxShake[this.w] = 6; } W.pose(this.last ? 'win' : 'cheer', 'happy'); w.look = dir; w.face = dir; }
    // ---- the loser
    const first = B.gush[0][0], over = t > B.relief; l.lookY = t > B.hop && t < first ? -ease((t - B.hop) * 2) : t < B.hop ? 0.3 : 0.4;
    if (t < B.hop) L.pose('lose', 'sad'); else if (t < first + 0.18) L.pose('worry', 'scared'); else if (this.last && (goo.fill > 0.86 || over)) L.pose('sunk', 'sad');
    else if (this.last && t > B.gush[1][1] + 0.25 && t < B.gush[2][0]) { L.pose('worry', 'happy'); l.lookY = -0.7; } else L.pose('dunked', 'sad');                              // is that all? It is not
    goo.brace = t > B.land ? 0.45 * (1 - clamp(goo.got / goo.need * 3, 0, 1)) : 0;
    if (this.last) goo.mound = clamp((goo.fill - 0.8) * 5, 0, 1);
    const n = Math.floor(goo.fill * 12); if (n !== this.lastN) { if (this.lastN !== undefined && n > this.lastN && goo.wet) this.say('glug', 0, goo.level, { level: goo.fill }); this.lastN = n; }
    if (t > B.relief && t - dt <= B.relief && !this.last) for (let i = 0; i < 3; i++) this.say('drip', S.R.range(-60, 60), 90);
    if (t >= B.end) this.finish();
  }
  cue(type, b, W) { this.st.emit(type, this.w, b.cx, W.fig.y, { friend: W.id }); }
  gush(dt, W, b, goo) {
    const S = this.st, R = S.R, q = W.point('butt', this.butt); let flow = 0; for (const g of this.B.gush) { if (this.at(g[0], dt)) { S.emit('poo', this.w, q.x, q.y, { friend: W.id, time: g[1] - g[0], power: g[2], last: g[1] - g[0] < 0.1 }); if (g[1] - g[0] > 0.1) { S.boxShake[this.l] = 5; } } if (this.t > g[0] && this.t < g[1]) flow = g[2]; }
    if (!flow) return; this.emit += RATE * Math.min(1.35, flow) * dt; const x = (q.x - b.cx) / b.k, y = (b.floor - q.y) / b.k, top = 368;
    while (this.emit > 1) { this.emit--; goo.drop(x + R.range(-5, 5) * flow + Math.sin(this.t * 13) * 5, Math.min(top, y) - this.emit * 8, R.range(-22, 22), -R.range(260, 340) * flow, R.range(10, 14.5) * (0.75 + 0.25 * flow)); }
    if (R.next() < 0.35) S.fx.part(DROP[R.int(2)], q.x, q.y, R.range(-110, 110) * b.k, R.range(20, 200) * b.k, 0.5, 0.6 * b.k, 0.2 * b.k, shade(S.pooOf(this.w), 0.08), 1300 * b.k, 0.2, 1, 3);
  }
  /** The end state, whether we got there by watching or by skipping. */
  finish() {
    if (!this.on) return; const S = this.st, g = S.goo[this.l]; this.on = false; g.wet = 1; g.to = this.target; g.curlTo = 1; if (this.t >= this.B.end) { g.fill = g.to; g.wet = 0; g.curlTo = 1; } else g.finish(); if (this.last) g.mound = 1;
    S.goo[this.w].curlTo = S.goo[this.w].curl = 0; S.friends[this.w].home(); S.friends[this.l].home(); S.friends[this.w].still(); S.friends[this.l].still(); S.emit('ceremonyend', this.l, this.cx(), S.layout.portraits[this.l].y, { fill: this.target });
  }
}
export { BRIM };
