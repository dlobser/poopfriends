// The end (CONTRACT.md 1.6). Each floor ends in the same little cubicle. The winner runs under the arch and into his; the door slams on both floors and the red
// tab turns; the other one arrives, hammers on it, crosses his legs, and does not make it. Then the door opens and the winner steps out.
// In a fun run (stage.n is 1) nobody arrives after him: the door slams, a tune comes from behind it, and out he steps.
// All of it is worked out from clocks and the layout, so it can be skipped, and the sheet may change shape in the middle.
import { clamp, num, ease, rgb, shade, PUFF, DROP, SPARK, SPLAT } from './parts.js';
import { Puddle } from './puddle.js';
import { LAP } from './runner.js';

export const PAST = 2.6;                 // beats from the line to the middle of the cubicle
const STALL = [300, 420], DOOR = [140, 300];

export class Finale {
  constructor(stage) { this.st = stage; this.done = [null, null]; this.first = -1; this.shut = null; this.on = false; this.ended = false; this.t = 0; this.w = 0; this.B = null; this.puddle = new Puddle(); this.from = [0, 0]; this.seen = [false, false]; this.speed = [1, 1]; this.cue = {}; this.hits = 0; this.emit = 0; }
  winner() { const w = this.st.race.state && this.st.race.state.winner; return w === 0 || w === 1 ? w : this.first; }
  /** Somebody is over the line. */
  finish(p, place) { const st = this.st; if (this.done[p] == null) this.done[p] = st.beat; if (place === 1 || this.first < 0) this.first = p; if (place === 1) st.cheer(p); }
  /** How far along the track he is to be drawn, given what the rules say. */
  where(p, r) {
    const st = this.st, end = st.length, stop = this.stop(p); if ((r.finished || r.state === 'done') && this.done[p] == null) this.done[p] = st.beat;
    if (this.done[p] != null) {      // from where he was seen last: when his time is up the rules put him on the line from some way off
      if (!this.seen[p]) { this.seen[p] = true; const q = st.runners[p].vp; this.from[p] = end - q > 0.3 && end - q < 20 ? q : end; this.speed[p] = this.from[p] === end ? 1 : Math.max(1.6, (stop - q) / 2.3); }
      return Math.min(stop, this.from[p] + (st.beat - this.done[p]) * this.speed[p]);
    }
    if (this.on) return Math.min(stop, this.from[p] + (st.beat - this.at) * this.speed[p]);
    return Math.min(num(r.pos), stop);
  }
  stop(p) { const S = this.st.strips[p]; return this.st.length + PAST - (p === this.winner() ? 0 : 78 * S.laneK[1] / S.beatPx); }
  /** Nothing more will change in the rules: from here on it is ours. */
  start() {
    const st = this.st, bps = st.bps; this.on = true; this.t = 0; this.at = st.beat; this.w = this.winner() < 0 ? 0 : this.winner(); this.first = this.w; let arr = 0.2;
    for (let p = 0; p < st.n; p++) { const left = Math.max(0, this.stop(p) - st.runners[p].vp); if (this.done[p] == null) { this.from[p] = st.runners[p].vp; this.speed[p] = Math.max(1.6, left / 2.3); } if (p !== this.w) arr = Math.max(arr, left / this.speed[p] / bps); else if (this.done[p] == null) { this.done[p] = st.beat; this.seen[p] = true; } }
    if (st.n < 2) { const shut = (PAST + 0.4) / bps; this.B = { arr: 1e9, knock: 1e9, dance: 1e9, go: 1e9, open: shut + 1.7, end: shut + 3.3 }; return; }
    const knock = arr + 0.35, dance = knock + 2.5 / bps, go = dance + 0.8; this.B = { arr, knock, dance, go, open: go + 0.55, end: go + 1.65 };
  }
  once(name, t) { if (this.t >= t && !this.cue[name]) { this.cue[name] = 1; return true; } return false; }
  step(h) { if (this.on) { this.t += h; if (this.t >= this.B.end) this.ended = true; } }
  finishNow() { if (!this.on) return; this.t = this.B.end; this.ended = true; const st = this.st; this.at = st.beat - 99; for (let p = 0; p < 2; p++) if (this.done[p] != null) this.done[p] = Math.min(this.done[p], st.beat - 99); this.shut = st.beat - 99; this.puddle.grow(1); for (const k of ['look', 'go', 'open', 'out']) this.cue[k] = 1; }

  /** What he is doing past the line. true: his pose has been taken care of. */
  act(p, R, r) {
    const st = this.st, f = R.fig, S = R.S, B = st.beat; if (this.done[p] == null && !this.on) return false;
    const over = this.done[p] != null ? B - this.done[p] : B - this.at, wins = p === this.winner(), stop = this.stop(p), there = R.vp >= stop - 1e-4, to = ease(over / 1.2);
    R.lane += (1 - R.lane) * to; const k = R.K(); f.scale = k * S.man; f.x = R.X(R.vp); f.y = R.Y(); f.layer = 2; f.air = 0; f.squash = 0; f.lean = 0; f.al = 1; f.full = wins ? R.full : Math.max(R.full, 0.75); f.gut = num(r.gut); f.glow = 0; f.tint = 0; f.look = 0; f.lookY = 0; f.streak = 0; R.act = !wins; R.state = 'run';
    if (!there) { R.pose('run', R.vp + LAP, wins ? 'manic' : 'scared'); return true; }
    if (wins) {
      const out = this.on ? this.t - this.B.open : -1; if (out < 0.22) { R.pose('squat', (B - this.done[p] - PAST) / st.bps, 'happy'); f.y -= 14 * k; f.scale *= 0.92; f.layer = 1; f.full = 0; } else { const u = ease((out - 0.22) / 0.4); R.pose('win', out - 0.22, 'smug'); f.x -= 96 * k * u; f.y += 26 * k * u; f.scale *= 0.92 + 0.08 * u; f.full = 0; }
      return true;
    }
    if (!this.on) { R.pose('wait', B + LAP, 'scared'); return true; }
    const T = this.B, t = this.t; f.look = 0.8;
    if (t < T.knock) { R.pose('wait', B + LAP, 'scared'); f.lookY = -0.6; }
    else if (t < T.dance) { R.pose('knock', (t - T.knock) * st.bps, 'scared'); f.x += 6 * k * Math.exp(-((t - T.knock) * st.bps * 2 % 1) * 5); }
    else { const u = t < T.go ? 0.45 * (t - T.dance) / (T.go - T.dance) : 0.45 + 0.55 * clamp((t - T.go) / 1.2, 0, 1); R.pose('accident', u, t < T.go ? 'scared' : 'sad'); if (t < T.go) f.x += Math.sin(t * 23) * 5 * k; f.full = Math.max(0, 1 - Math.max(0, t - T.go) * 1.2); f.look = t < T.go ? 0.8 : -0.2; }
    return true;
  }

  draw(h) {
    const st = this.st, w = this.winner(), B = st.beat, fx = st.fx, D = st.D, Rn = st.R;
    if (w >= 0 && this.shut == null && this.done[w] != null && st.runners[w].vp >= this.stop(w) - 1e-4 && B >= this.done[w] + PAST / this.speed[w] + 0.2) { this.shut = B; st.emit('door', w, { shut: true }); for (let p = 0; p < st.n; p++) st.jolt(p); }
    const slam = this.shut == null ? 0 : clamp((B - this.shut) / 0.2, 0, 1), since = this.shut == null ? 9 : B - this.shut - 0.2, open = this.on ? clamp((this.t - this.B.open) / 0.22, 0, 1) : 0;
    if (this.on && !this.ended) this.cues(h);
    for (let p = 0; p < st.n; p++) {
      const S = st.strips[p], cx = S.x + (st.length + PAST) * S.beatPx - S.scroll; if (cx < S.x - 300 || cx > S.x + S.w + 300) continue;
      const base = S.laneY[1] - 16 * S.laneK[1], k = Math.min(1.35 * S.laneK[1], (base - S.top - 14) / STALL[1]), mine = p === w; let a = since < 1 ? 0.03 * Math.exp(-since * 6) * Math.sin(since * 40) : 0, bump = 0;
      if (this.on && !mine && this.t > this.B.knock && this.t < this.B.dance) { const u = (this.t - this.B.knock) * st.bps * 2 % 1; bump = Math.exp(-u * 6); a += 0.012 * bump; } if (mine && slam >= 1 && open <= 0) a += 0.008 * st.pulse;
      const o = D.add('shadow', cx, base + 4, p, 0, k * 2.1); o.al = 0.6; D.add('finish.mat', cx - 40 * k, S.laneY[1] + 20 * S.laneK[1], p, 0, k);                 // the mat
      D.add('finish.stall', cx, base, p, 1, k, a);
      const e = mine ? slam * (1 - ease(open)) : slam, c = 0.13 + 0.87 * e * e, hx = cx - DOOR[0] / 2 * k, dy = base - (DOOR[1] / 2 + 22) * k, d = D.add('finish.door', hx + bump * 3, dy, p, 2, k, a); d.kx = c; d.ky = 1 + 0.03 * (1 - e);
      if (slam >= 1 && c > 0.3) { const u = clamp(since / 0.25, 0, 1), s = D.add('finish.sign', hx + DOOR[0] / 2 * k * c + Math.sin(st.time * 30) * bump * 2, base - 262 * k, p, 3, k * 1.25 * (1 + 0.5 * Math.sin(u * Math.PI)), Math.sin(since * 9) * 0.22 * Math.exp(-since * 1.6)); s.ky = 0.2 + 0.8 * u; s.kx = c; s.glow = 0.25 * st.pulse; }
      if (mine && slam >= 1 && open <= 0 && Rn.next() < h * 5) fx.part(p, Rn.next() < 0.4 ? 'note' : PUFF[Rn.int(3)], cx - S.x + S.scroll + Rn.range(-70, 70) * k, base - 400 * k, Rn.range(-30, 30), -60 * k, 0.9, 0.35 * k, 0.9 * k, 0xc9cf7a, -30, 1, 0.75, 4);
    }
    const L = 1 - w, F = this.puddle.fluid; if (this.on && st.n > 1 && L >= 0 && L < 2) { const S = st.strips[L], f = st.runners[L].fig, k = S.laneK[1]; F.strip = L; F.w = 250 * k; F.h = 72 * k; F.x = f.x - 8 * k - F.w / 2; F.y = S.laneY[1] + 4 * k - F.h / 2; this.puddle.grow(clamp((this.t - this.B.go - 0.12) / 1.15, 0, 1), st.time);
      const z = this.puddle.size; if (z > 0) for (let i = 0; i < 4; i++) { const o = D.add(SPLAT[i], f.x + (-8 + [-74, 62, -20, 104][i] * z) * k, S.laneY[1] + (4 + [6, 12, -4, -3][i] * z) * k, L, 0, k * z * [1.5, 1.6, 2, 0.8][i], 0); o.ky = 0.4; o.tint = shade(F.color, -0.25); } }      // darker smears under it: the fluid is a little see-through, and its edge too even by itself
  }
  cues(h) {
    const st = this.st, T = this.B; if (st.n > 1) this.late(h);
    if (this.once('open', T.open)) { st.emit('door', this.w, { shut: false }); st.emit('finale', this.w, { winner: this.w }); }
    if (this.once('out', T.open + 0.3)) st.cheer(this.w, true);
  }
  /** the one who came second */
  late(h) {
    const st = this.st, T = this.B, L = 1 - this.w, R = st.runners[L], f = R.fig, k = R.K(), fx = st.fx, t = this.t, S = R.S, Rn = st.R, tx = clamp(f.x - 120 * k, 170, S.w - 170), ty = Math.max(S.top + 56, S.laneY[1] - 200 * k);
    if (t >= T.arr && this.once('look', T.arr)) { st.emit('skid', L); fx.text(tx, ty, 'Occupied?!', 'finish', L, 58 * k + 12, 0.9, L); fx.burst(L, PUFF, R.W(R.vp), R.Y(), 5, 180, 0.4, 0.3, 0.8, 0xe9ddc6, 0, 3, 0.7, 0, k, 2); }
    if (t >= T.knock && t < T.dance) { const n = Math.floor((t - T.knock) * st.bps * 2) + 1; if (n > this.hits) { this.hits = n; st.emit('knock', L, { n }); fx.burst(L, SPARK, R.W(R.vp) + 48 * k, R.Y() - 85 * k, 3, 220, 0.3, 0.7, 0.2, 0xffffff, 0, 2, 1, 0, k); } }
    if (t > T.knock && t < T.go && Rn.next() < h * 12) { const q = R.point('top'); fx.part(L, 'sweat', R.un(q.x), q.y + 12 * k, Rn.range(-160, 160) * k, -170 * k, 0.5, 0.5 * k, 0.3 * k, 0, 700 * k, 0, 1, 4); }
    if (this.once('go', T.go)) { st.emit('accident', L, { friend: R.id, time: 1.2 }); fx.text(tx, ty, 'Oh no.', 'finish', L, 62 * k + 12, 1.4, L); }
    if (t > T.go && t < T.go + 1.0) { this.emit += h * 34; const q = R.point('butt'); while (this.emit > 1) { this.emit--; fx.part(L, DROP[Rn.int(2)], R.un(q.x) + Rn.range(-9, 9) * k, q.y, Rn.range(-60, 60) * k, 40 * k, 0.6, 1.2 * k, 0.8 * k, rgb(R.poo), 1300 * k, 0, 1, 2).floor = S.laneY[1] + Rn.range(-4, 10) * k; } }
    if (t > T.go + 0.5 && Rn.next() < h * 5) fx.part(L, 'stink', R.W(R.vp) + (Rn.next() < 0.5 ? -1 : 1) * Rn.range(80, 120) * k, S.laneY[1] - 10 * k, 0, -70 * k, 0.9, 0.5 * k, 0.9 * k, 0, 0, 0, 0.8, 4).av = 0;
  }
}

