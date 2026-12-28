// One runner: what the rules say about them, turned into somebody alive. The figure module does the acting; this says which pose, how far into it, and where.
// Every position comes from the race's own numbers (pos, laneT, y, stateT): nothing is added up from frame to frame, so uneven steps cannot make it jitter.
import { RACE } from '../core/catalog.js';
import { across, JUMP } from './layout.js';
import { clamp, num, ease, mix, rgb, pooOf, PUFF, DROP, SPARK, TAU } from './parts.js';

export const LAP = 64;                   // added to the beat for poseT: whole laps of the cycle, so it is never negative in the count-in
const DUST = 0xe9ddc6, GAS = [0xb4bf58, 0xc9cf7a, 0x93a044], GOLD = 0xffd24a;
const HEAD = { rabbit: 110, wombat: 112, cow: 132, bird: 108, hippo: 128, penguin: 122, goose: 128, elephant: 150 };       // the middle of the head above the feet, about (js/figure/cast.js), for when nobody can be asked
const hump = (u) => (u > 0 && u < 1 ? Math.sin(u * Math.PI) : 0);

export class Runner {
  constructor(p, id, stage) {
    this.p = p; this.id = id; this.st = stage; this.poo = pooOf(id); this.state = ''; this.since = 0; this.vp = 0; this.lane = 1; this.dir = 0; this.movedAt = -99; this.bumpAt = -99; this.landAt = -99; this.boostFor = RACE.boost; this.full = 0; this.gas = 0; this.smoke = 0; this.last = 0; this.ahead = 0; this.at = { x: 0, y: 0 }; this.act = false;
    this.fig = { id, player: p, x: 0, y: 0, face: 1, pose: 'wait', poseT: 0, scale: 1, strip: p, layer: 2, lean: 0, air: 0, squash: 0, mood: 'calm', look: 0, lookY: 0, full: 0, gut: 0, streak: 0, smear: 0, pace: 1, tint: 0, glow: 0, al: 1 };
  }
  get S() { return this.st.strips[this.p]; }
  /** units along the track, for particles */
  W(q, lane = this.lane) { const S = this.S; return q * S.beatPx + across(S.laneX, lane); }
  X(q, lane = this.lane) { const S = this.S; return S.x + this.W(q, lane) - S.scroll; }
  Y(lane = this.lane) { return across(this.S.laneY, lane); }
  K(lane = this.lane) { return across(this.S.laneK, lane); }
  pose(name, t, mood) { const f = this.fig; f.pose = name; f.poseT = num(t); if (mood) f.mood = mood; }

  /** Before the cameras: which lane, how long in this state. */
  read(r) {
    const s = r.state || 'run', B = this.st.beat; this.fig.smear = clamp(num(r.smear), 0, 1); this.fig.pace = num(this.st.pace, 1); if (s !== this.state) { this.was = this.state; this.state = s; this.since = B; }
    this.t = Number.isFinite(r.stateT) ? r.stateT * this.st.bps : B - this.since;                      // beats in this state
    const lane = num(r.lane, 1), from = num(r.from, lane), to = num(r.to, lane), u = clamp(num(r.laneT, 1), 0, 1); this.u = u; this.lane = clamp(from === to ? lane : mix(from, to, ease(u)), 0, 2);
    if (from !== to && u < 1 && (this.key !== from * 4 + to || u < this.u0)) { this.dir = Math.sign(to - from); this.movedAt = B - u * RACE.switch; this.key = from * 4 + to; } if (u >= 1 || from === to) this.key = -1; this.u0 = u;
  }

  /** After the cameras. h: seconds, foot: a footfall just now */
  step(r, h, foot) {
    const st = this.st, f = this.fig, S = this.S, fx = st.fx, R = st.R, B = st.beat, k = this.K(), y0 = this.Y(), t = this.t, s = this.state, wx = this.W(this.vp), gut = clamp(num(r.gut), 0, 1), ahead = this.ahead;
    f.scale = k * S.man; f.x = S.x + wx - S.scroll; f.y = y0; f.layer = 1 + Math.round(this.lane); f.air = 0; f.squash = 0; f.look = 0; f.lookY = 0; f.al = 1; f.tint = 0; f.streak = num(r.streak); f.gut = gut;
    const lt = (B - this.movedAt) / 0.44; f.lean = this.dir * hump(lt) + 0.35 * this.dir * hump((B - this.bumpAt) / 0.5) * Math.sin((B - this.bumpAt) * 40);
    this.full += ((gut >= 0.999 ? 1 : 0.5 * ease((gut - 0.6) / 0.4)) - this.full) * (1 - Math.exp(-h * 7)); f.full = this.full; f.glow = gut >= 0.999 ? 0.16 + 0.24 * st.pulse : 0;
    const mood = ahead >= 0.9 ? 'smug' : ahead <= -0.9 ? 'scared' : gut >= 0.999 ? 'manic' : 'happy'; f.mood = mood;
    if (ahead >= 1.6 && Math.floor(B / 2) % 4 === 1) f.look = -1;                                        // a look over the shoulder, two beats in eight
    let grounded = true;
    if (s === 'wait') this.pose('wait', B + LAP);
    else if (s === 'jump') {
      const u = clamp(t / RACE.jump, 0, 1), y = clamp(num(r.y, 4 * u * (1 - u)), 0, 1.3); this.pose('jump', u, mood === 'happy' ? 'happy' : mood); f.air = y; f.y -= y * JUMP * k; grounded = false; f.squash = u < 0.12 ? -0.8 * (1 - u / 0.12) : u < 0.4 ? 0.35 : u > 0.9 ? -0.5 * (u - 0.9) / 0.1 : 0;
    } else if (s === 'trip') {                                                                          // over they go, a bounce, stars, up again: all inside the stop
      const n = t / RACE.trip; grounded = n > 0.42; f.mood = 'sad';
      if (n < 0.42) { const u = n / 0.42; this.pose('trip', u, 'scared'); f.y -= hump(u) * 46 * k; f.air = hump(u) * 0.4; } else if (n < 0.64) { this.pose('down', (n - 0.42) * RACE.trip / st.bps); f.squash = -0.5 * Math.exp(-(n - 0.42) * 30); this.stars(k); } else this.pose('getup', clamp((n - 0.64) / 0.34, 0, 1), 'angry');
      f.x += 34 * k * ease(n / 0.42) * (1 - ease((n - 0.6) / 0.4));
    } else if (s === 'slip') {
      const n = t / RACE.slip; f.mood = 'scared'; grounded = n > 0.24;
      if (n < 0.24) { const u = n / 0.24; this.pose('slip', u * 0.6); f.y -= hump(u) * 58 * k; f.air = hump(u) * 0.5; } else if (n < 0.36) this.pose('slip', 0.6 + 0.4 * (n - 0.24) / 0.12); else if (n < 0.76) { this.pose('down', (n - 0.36) * RACE.slip / st.bps, 'sad'); this.stars(k); } else this.pose('getup', clamp((n - 0.76) / 0.22, 0, 1), 'angry');
      f.x += 95 * k * ease(n / 0.36) * (1 - ease((n - 0.7) / 0.3));
    } else if (s === 'splat') {                                                                         // feet from under them, flat in it, up again, all inside the stop
      const down = Math.max(0.4, num(r.down) || RACE.splat), n = clamp(t / down, 0, 1); f.mood = 'scared'; grounded = n > 0.24; if (n < 0.24) { const u = n / 0.24; this.pose('slip', u * 0.6); f.y -= hump(u) * 50 * k; f.air = hump(u) * 0.45; f.squash = -0.5 * (1 - u); } else if (n < 0.36) this.pose('slip', 0.6 + 0.4 * (n - 0.24) / 0.12); else if (n < 0.72) { this.pose('down', (n - 0.36) * down / st.bps, 'sad'); this.stars(k); } else this.pose('getup', clamp((n - 0.72) / 0.26, 0, 1), 'angry');
    } else if (s === 'boost') {
      const e = Math.min(ease(t * 7), ease((num(r.boostBeats, 0) || this.boostFor) * 6 - t * 6)); this.pose('boost', t / st.bps, 'manic'); f.air = 0.35 * e; f.y -= (38 + 7 * Math.sin(B * TAU * 2)) * k * e; f.glow = 0.35; grounded = false; f.squash = 0.25 * e;
    } else {
      this.pose('run', B + LAP); if (this.u < 1) f.y -= hump(this.u) * 15 * k; const l = (B - this.landAt) / 0.22; if (l >= 0 && l < 1) f.squash = -0.6 * (1 - l);
      if (r.carried) this.hurry(h, k, wx, y0); else if (num(r.safe) > 0) f.al = Math.floor(B * 8) & 1 ? 0.55 : 1;                                     // nothing can hurt them just now
    }
    if (gut >= 0.999 && s !== 'boost') f.x += Math.sin(st.time * 47) * 1.6 * k;                          // about to burst
    this.fx(h, foot, grounded, k, wx, y0, ahead, gut);
    const o = st.D.add('shadow', f.x, y0 + 3 * k, this.p, 0, k * (0.8 - 0.3 * Math.min(1, f.air))); o.al = 0.62 - 0.3 * Math.min(1, f.air);
  }

  fx(h, foot, grounded, k, wx, y0, ahead, gut) {
    const st = this.st, f = this.fig, fx = st.fx, R = st.R, p = this.p, ly = f.layer, s = this.state;
    if (foot && s === 'run' && grounded) {
      st.emit('step', p); fx.part(p, PUFF[R.int(3)], wx - 14 * k, y0 - 4 * k, -50 * k, -26 * k, 0.32, 0.22 * k, 0.55 * k, DUST, 0, 3, 0.55, ly);
      if (f.streak >= RACE.streak) fx.part(p, SPARK[R.int(2)], wx - R.range(0, 40) * k, y0 - R.range(10, 90) * k, -40 * k, -90 * k, 0.55, 0.5 * k, 0.1 * k, GOLD, 120, 1, 1, 4);
      if (ahead <= -1.6 || (this.act && s === 'run')) { const q = this.point('top'); fx.part(p, 'sweat', this.un(q.x) - 12 * k, q.y + 14 * k, -150 * k, -120 * k, 0.5, 0.5 * k, 0.35 * k, 0, 600 * k, 0, 1, 4); }
      if (gut >= 0.999) { const q = this.point('butt'); fx.part(p, PUFF[R.int(3)], this.un(q.x), q.y, -90 * k, -20 * k, 0.6, 0.2 * k, 0.75 * k, GAS[R.int(3)], -30, 2, 0.6, ly); }
    }
    if (foot && f.smear > 0 && R.next() < 0.1 + 0.4 * f.smear) { const q = this.point('top'); fx.part(p, 'stink', this.un(q.x) - R.range(0, 30) * k, q.y + 20 * k, -30 * k, -70 * k, 0.9, 0.45 * k, 0.85 * k, 0, 0, 0, 0.8, 4).av = 0; }      // they smell of it for the rest of the race
    if (s === 'boost') {
      const q = this.point('butt'), x = this.un(q.x); this.gas += h * 62; let n = 0;
      while (this.gas >= 1 && n++ < 8) { this.gas--; fx.part(p, PUFF[R.int(3)], x - R.range(0, 26) * k, q.y + R.range(-9, 9) * k, -R.range(60, 330) * k, R.range(-50, 40) * k, R.range(0.45, 0.95), 0.36 * k, 1.35 * k, GAS[R.int(3)], -40, 2.2, 0.72, ly); if (R.next() < 0.5) fx.part(p, DROP[R.int(2)], x, q.y, -R.range(100, 520) * k, -R.range(20, 260) * k, 0.65, 1.3 * k, 0.6 * k, rgb(this.poo), 1300 * k, 0.4, 1, ly).floor = y0; }
    } else this.gas = 0;
  }
  /** Carried along behind a leader who is too far ahead: no rocket, only legs. The cycle goes by the track instead of the beat: twice as fast, and in step again at the end, because it is a whole number of beats. */
  hurry(h, k, wx, y0) {
    const st = this.st, f = this.fig, fx = st.fx, R = st.R, p = this.p, ly = f.layer; f.poseT = this.vp + LAP; f.mood = 'scared'; f.look = 0; f.squash = 0.18 + 0.12 * Math.sin(this.vp * TAU * 2);
    for (let i = 0; i < 4; i++) { const u = (this.vp * 1.7 + i * 0.27) % 1, o = st.D.add(PUFF[i % 3], f.x - (62 + 90 * u) * k, y0 - (18 + 27 * i) * k, p, ly, k); o.kx = 1.7 + 1.6 * u; o.ky = 0.26; o.al = 0.95 * (1 - u); }      // the blur he leaves
    this.gas2 = (this.gas2 || 0) + h; if (this.gas2 < 0.045) return; this.gas2 = 0;
    fx.part(p, PUFF[R.int(3)], wx - 16 * k, y0 - 4 * k, -R.range(60, 200) * k, -R.range(20, 80) * k, 0.4, 0.25 * k, 0.8 * k, DUST, 0, 3, 0.7, ly);
    if (R.next() < 0.6) { const q = this.point('top'); fx.part(p, 'sweat', this.un(q.x) - 10 * k, q.y + R.range(10, 34) * k, -R.range(80, 260) * k, -R.range(60, 200) * k, 0.55, 0.6 * k, 0.4 * k, 0, 650 * k, 0, 1, 4); }
  }
  un(x) { const S = this.S; return x - S.x + S.scroll; }
  stars(k) { const q = this.point('head'), B = this.st.beat; for (let i = 0; i < 3; i++) { const a = B * TAU * 0.9 + i * TAU / 3, o = this.st.D.add('spark.0', q.x + Math.cos(a) * 40 * k, q.y - 30 * k + Math.sin(a) * 12 * k, this.p, 4, k * (0.62 + 0.16 * Math.sin(a)), a); o.tint = GOLD; } }

  /** Something in the rules happened to them. */
  handle(e) {
    const st = this.st, fx = st.fx, p = this.p, k = this.K(), S = this.S, wx = this.W(this.vp), y = this.Y(), f = this.fig, R = st.R, ly = f.layer, up = y - (HEAD[this.id] || 120) * f.scale - 46 * k, bx = Math.max(S.x + 120, f.x - 105 * k), tx = Math.max(S.x + 120, f.x + 20);
    if (e.judge === 'clean') { if (e.type !== 'boost') fx.text(Math.max(S.x + 96, f.x - 100 * k - 12), Math.max(S.top + 96, up + 50 * k), 'clean!', 'clean', p, 40 * k + 8, 0.55, p); fx.part(p, 'note', wx + 26 * k, up + 40 * k, 60 * k, -120 * k, 0.6, 0.7 * k, 0.5 * k, GOLD, 0, 1.5, 1, 4); fx.part(p, 'spark.1', wx, y - 6 * k, 0, 0, 0.3, 0.5 * k, 2.1 * k, GOLD, 0, 0, 0.8, 0); }
    switch (e.type) {
      case 'move': this.dir = Math.sign(num(e.to) - num(e.from)) || this.dir; this.movedAt = st.beat; st.emit('skid', p); for (let i = 0; i < 4; i++) fx.part(p, PUFF[R.int(3)], wx + R.range(-16, 16) * k, y - 4 * k, R.range(10, 90) * k, -this.dir * R.range(20, 70) * k - 20 * k, 0.36, 0.26 * k, 0.8 * k, DUST, 0, 3, 0.7, ly); break;
      case 'bump': this.bumpAt = st.beat; this.dir = this.lane > 1 ? 1 : -1; fx.burst(p, PUFF, wx, y, 3, 90, 0.3, 0.2, 0.6, DUST, 0, 3, 0.6, 0, k, ly); break;
      case 'jump': fx.burst(p, PUFF, wx, y - 4 * k, 6, 170, 0.36, 0.3, 0.85, DUST, 0, 4, 0.75, 0, k, ly); break;
      case 'land': this.landAt = st.beat; fx.burst(p, PUFF, wx, y - 3 * k, 7, 210, 0.38, 0.3, 0.9, DUST, 0, 4, 0.8, 0, k, ly); break;
      case 'boostend': this.landAt = st.beat; fx.burst(p, PUFF, wx, y - 3 * k, 6, 190, 0.38, 0.3, 0.9, DUST, 0, 4, 0.8, 0, k, ly); break;
      case 'trip': fx.text(bx, Math.max(S.top + 60, up), 'Oof!', 'trip', p, 60 * k + 10, 0.9, p); fx.burst(p, SPARK, wx + 20 * k, y - 50 * k, 7, 330, 0.5, 0.9, 0.3, GOLD, 500, 1, 1, 120, k); fx.burst(p, PUFF, wx, y - 10 * k, 8, 240, 0.5, 0.4, 1.2, DUST, 0, 3, 0.8, 0, k); st.emit('tumble', p, { kind: e.kind }); break;
      case 'slip': fx.text(bx, Math.max(S.top + 60, up), 'Splat!', 'trip', p, 60 * k + 10, 1.1, p); st.emit('skid', p, { long: true }); st.emit('tumble', p, { kind: 'poo' }); break;
      case 'splat': fx.text(bx, Math.max(S.top + 60, up), e.lob ? 'SPLAT!' : 'Sprayed!', 'trip', p, 66 * k + 10, 1.1, p); st.emit('skid', p, { long: true }); st.emit('tumble', p, { kind: e.lob ? 'lob' : 'jet' }); break;
      case 'miss': fx.text(tx, Math.max(S.top + 60, up), 'Missed!', 'streak', p, 44 * k + 10, 0.8, p); break;
      case 'boost': this.boostFor = Math.max(0.25, num(e.beats, RACE.boost)); fx.text(bx + 30 * k, Math.max(S.top + 56, up - 24 * k), e.judge === 'clean' ? 'PFFFFFT!' : 'Pfft!', 'boost', p, 70 * k + 10, 0.9, p); fx.burst(p, PUFF, wx - 30 * k, y - 45 * k, 14, 420, 0.7, 0.6, 1.9, GAS[0], 0, 3, 0.8, 0, k, ly); break;
      case 'snack': fx.burst(p, SPARK, wx + 20 * k, y - 60 * k, 5, 200, 0.4, 0.6, 0.2, GOLD, 0, 2, 1, 40, k); break;
      case 'gut': if (e.full) { fx.burst(p, SPARK, wx, y - 70 * k, 10, 300, 0.6, 0.8, 0.2, 0xff7ab8, 0, 2, 1, 40, k); fx.burst(p, PUFF, wx - 20 * k, y - 50 * k, 5, 150, 0.6, 0.3, 1, GAS[1], 0, 3, 0.7, 0, k, ly); } break;
      case 'streak': { const n = num(e.n); if (n === RACE.streak || (n > RACE.streak && n % 4 === 0)) { fx.text(tx, Math.max(S.top + 60, up) - 34 * k, `${n} in a row!`, 'streak', p, 46 * k + 10, 1, p); fx.burst(p, ['spark.0'], wx, y - 80 * k, 9, 320, 0.6, 0.9, 0.2, GOLD, 200, 1.5, 1, 100, k); } break; }
      case 'drop': { const q = this.point('butt'), x = this.un(q.x); fx.burst(p, DROP, x, q.y, 6, 200, 0.5, 0.9, 0.3, rgb(this.poo), 1200, 0.4, 1, 40, k, ly, y); fx.burst(p, PUFF, x, q.y, 5, 140, 0.5, 0.3, 1, GAS[0], 0, 3, 0.7, 0, k, ly); break; }
    }
  }
  /** What they threw came down on the other one. */
  gotThem() { const f = this.fig, k = this.K(), S = this.S, y = this.Y(); this.st.fx.text(Math.max(S.x + 150, f.x + 20), Math.max(S.top + 60, y - (HEAD[this.id] || 120) * f.scale - 80 * k), 'Direct hit!', 'streak', this.p, 54 * k + 10, 1.1, this.p); this.st.fx.burst(this.p, SPARK, this.W(this.vp), y - 80 * k, 8, 320, 0.6, 0.9, 0.2, GOLD, 200, 1.5, 1, 100, k); }
  /** Where a part of him is on the sheet: asked of the figure module, or guessed. */
  point(name, out = this.at) {
    const f = this.fig, s = f.scale, h = HEAD[this.id] || 120; let q = null; try { q = this.st.ask ? this.st.ask(f, name) : null; } catch { q = null; }
    if (q && Number.isFinite(q.x) && Number.isFinite(q.y) && Math.abs(q.x - f.x) < 240 * s && Math.abs(q.y - f.y) < 330 * s) { out.x = q.x; out.y = q.y; return out; }
    const flat = f.pose === 'down' || f.pose === 'slip';
    if (name === 'butt') { out.x = f.x - (flat ? 5 : 26) * s; out.y = f.y - (flat ? 18 : 48) * s; } else if (name === 'feet') { out.x = f.x; out.y = f.y; } else { out.x = f.x + (flat ? (f.pose === 'slip' ? -55 : 58) : 8) * s; out.y = f.y - (flat ? 26 : h + (name === 'top' ? 34 : 0)) * s; } return out;
  }
}

