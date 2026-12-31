// The poop friends: you, and the lost ones. Each is a live figure (an entry of stage.figures), always PLAYER.tall units tall, whatever the suit.
import { PLAYER, HERO, SUITS, CREW } from '../core/catalog.js';
import { clamp, num, hash, Give, PUFF } from './parts.js';
import { flight } from './things.js';

const SCALE = PLAYER.tall / 150, STRIDE = 380, SINK = 50 * SCALE;      // both from figure/poses.js: the ground a second of `waddle` covers at scale 1 (STRIDE.waddle); how deep a swimmer sits in the water (SWIM.deep)
const HOME = { cook: 'eat', navigator: 'sit', mechanic: 'squat', doctor: 'idle', driver: 'sit' };                // what a found friend does in the kitchen
const entry = (id, x, y, player) => ({ id, x, y, face: 1, turn: 0.6, pose: 'idle', poseT: 0, scale: SCALE, mood: 'happy', strain: 0, fat: 0, al: 1, player, squash: 0, lean: 0, look: undefined, clip: 0 });
/** turn: -1 back to us .. 1 facing us, from the way somebody faces */
const turnOf = (dx, dy) => clamp(Math.atan2(dy, Math.abs(dx)) / (Math.PI / 2), -1, 1);
/** the way home: where everybody is in the bus, from the middle of its near side: [x, y, drawn above this]. You and the Cook sit on the roof; the rest look out of the windows */
const SEAT = { you: [-60, -205, 0], cook: [40, -205, 0], navigator: [-128, -134, -168], mechanic: [-46, -118, -152], doctor: [36, -102, -136], driver: [118, -85, -119] }, RIDE = 0.62;
/** puts figure f in its seat. -> false: this one is not aboard */
function ride(C, f, it, id) {
  const S = C.game.scene, bus = (C.game.things || []).find((t) => t && t.kind === 'bus'), at = SEAT[id]; if (!bus || !S || S.kind !== 'home' || !at) return false;
  const F = flight(C.game), k = F.k, c = Math.cos(F.a), s = Math.sin(F.a), put = (x, y) => [num(bus.x) + F.x + (x * c - y * s) * k, num(bus.y) + F.y + (x * s + y * c) * k], [x, y] = put(at[0], at[1]);
  f.x = x; f.y = y; f.scale = SCALE * RIDE * k; f.clip = at[2] ? put(at[0], at[2])[1] : 0; f.turn = 0.9; f.mood = 'happy'; f.al = 1; it.x = x; it.y = y; it.sy = num(bus.y) + 1; it.on = true; return true;
}
const strike = (f, pose, dt, t0 = 0) => { if (pose !== f.pose) { f.pose = pose; f.poseT = t0; } else f.poseT += dt; };
const figureOf = (p) => (SUITS[p.suit] || HERO).figure;

export class You {
  constructor(C) {
    const p = C.game.player; this.C = C; this.x = this.px = num(p.x); this.y = this.py = num(p.y); this.dx = 1; this.dy = 0; this.moving = false; this.sp = 0; this.walked = 0; this.foot = 0; this.sweatT = 0;
    this.pushT = this.eatT = this.cheerT = 9; this.bx = 1; this.by = 0; this.give = new Give(); this.fig = entry(figureOf(p), this.x, this.y, 0); this.it = C.stand.take('fig'); this.it.fig = 0;
  }
  /** A poop has left: hold the pose with your back to where it is going. */
  fire() {
    const p = this.C.game.player, S = this.C.game.shots || []; let s = null; for (const o of S) if (o && o.mine && (!s || num(o.t) < num(s.t))) s = o;
    let x = -num(p.dirX, 1), y = -num(p.dirY); if (s && Number.isFinite(s.tx) && s.life > 0 && s.sprite !== 'shot.drop') { x = s.tx - this.x; y = s.ty - this.y; }
    const l = Math.hypot(x, y) || 1; this.bx = -x / l; this.by = -y / l; this.pushT = 0; this.give.kick(-4);
  }
  puff(n = 7) { this.C.fx.burst(PUFF, this.x, this.y - 40, n, 120, 0.5, 0.5, 1, 20, { drag: 2, al: 0.7 }); }
  step(dt) {
    if (this.C.game.scene) { const f = this.fig; strike(f, 'cheer', dt); f.id = figureOf(this.C.game.player); this.it.on = ride(this.C, f, this.it, 'you'); this.moving = false; this.away = true; return; }
    if (this.away) { this.away = false; this.fig.scale = SCALE; this.it.on = true; }
    const C = this.C, p = C.game.player, f = this.fig, x = num(p.x, this.x), y = num(p.y, this.y), gone = Math.hypot(x - this.px, y - this.py), v = dt > 0 && gone < 120 ? gone / dt : 0, q = 1 - Math.exp(-dt * 16); this.px = this.x = x; this.py = this.y = y; if (gone > 400) C.camera.fresh = true;
    const out = num(p.out) > 0, swim = !!p.swim && !out, up = Math.max(0, num(p.z)), move = this.moving = !!p.moving && !out && v > 12; this.sp += (Math.min(v, 500) - this.sp) * q; this.pushT += dt; this.eatT += dt; this.cheerT += dt;
    // which way: as the game says, except for the moment a poop leaves
    const push = this.pushT < 0.42 && !out && !swim, gx = push ? this.bx : num(p.dirX, 1), gy = push ? this.by : num(p.dirY); this.dx += (gx - this.dx) * q; this.dy += (gy - this.dy) * q; if (C.fresh) { this.dx = gx; this.dy = gy; }
    if (Math.abs(gx) > 0.14) f.face = gx < 0 ? -1 : 1; let turn = turnOf(gx, gy);
    if (out) { strike(f, 'down', dt); turn = 0.5; }
    else if (num(p.hurtT, 9) < 0.32) strike(f, 'hurt', dt);
    else if (up > 0 || num(p.jumpT, -1) >= 0) { strike(f, 'jump', dt); f.poseT = Math.max(0, num(p.jumpT)); }
    else if (swim) strike(f, 'swim', dt * (move ? 1.3 : 0.7));
    else if (push) strike(f, this.pushT < 0.26 ? 'push' : 'squat', dt);
    else if (this.cheerT < 1.8) { strike(f, 'cheer', dt); turn = 0.8; }
    else if (move) { this.walked += dt * this.sp / (STRIDE * SCALE); strike(f, 'waddle', 0); f.poseT = this.walked; }
    else if (this.eatT < 1.1) { strike(f, 'eat', dt); turn = 0.7; }
    else strike(f, 'idle', dt * (p.hungry ? 0.6 : 1));
    f.id = figureOf(p); f.turn = turn; f.fat = clamp(num(p.fat), 0, 1); f.strain = num(p.fat) >= 1 && !out ? 0.45 : 0;
    f.mood = out || p.hungry ? 'sad' : num(p.hurtT, 9) < 0.8 || num(p.blown) > 0 ? 'scared' : 'happy'; f.al = num(p.safe) > 0 && !out && Math.floor(C.time * 13) % 2 ? 0.55 : 1;
    f.squash = this.give.step(dt); f.lean = move ? 0.05 * this.dx * Math.min(1.4, this.sp / PLAYER.speed) : 0;
    // on the ground, or in the water
    f.x = x; f.y = y - up + (swim ? SINK : 0); f.clip = swim ? y : 0; const it = this.it; it.x = x; it.y = f.y; it.sy = y;
    if (swim) C.ripples(x, y, 62); else C.flat.add('shadow', x, y, 0.55 * (1 + 0.25 * f.fat) * (1 - up / 200), 0, 0.6);
    if (move && !swim && up <= 0) { this.foot += this.sp * dt; if (this.foot > 46) { this.foot %= 46; C.emit('step', x, y); } }
    if (p.hungry && !out) { this.sweatT -= dt; if (this.sweatT <= 0) { this.sweatT = 0.8; const s = C.fx.R.next() < 0.5 ? -1 : 1; C.fx.part('sweat', x + s * 18, y - up - 72, s * 50, -60, 0.5, 0.35, 0.25, { g: 260, still: true }); } }
  }
}

/** The others in this area. figures[0] is you, so theirs start at 1. */
export class Friends {
  constructor(C) { this.C = C; this.l = []; }
  clear() { for (const o of this.l) o.it.gone = true; this.l.length = 0; }
  step(dt) {
    const C = this.C, S = C.game.scene, G = S && S.kind === 'home' ? Object.keys(CREW).map((id) => ({ id, state: 'ride', x: 0, y: 0 })) : C.game.friends || [], L = this.l, fx = C.fx; let k = 0;
    for (const o of L) { if (G.some((g) => g && g.id === o.id)) { L[k++] = o; continue; } fx.burst(PUFF, o.fig.x, o.fig.y - 45, 9, 130, 0.6, 0.5, 1.1, 30, { drag: 2, al: 0.8 }); o.it.gone = true; } L.length = k;      // gone home, in a puff
    for (const g of G) {
      if (!g || !CREW[g.id]) continue; let o = L.find((e) => e.id === g.id); if (!o) { o = { id: g.id, fig: entry(g.figure || CREW[g.id].figure || HERO.figure, 0, 0, 1), it: C.stand.take('fig'), h: hash(g.id.length * 7 + 3) * 6 }; o.it.s = 'fig'; L.push(o); }
      const f = o.fig, t = C.time + o.h; f.x = num(g.x); f.y = num(g.y); f.look = undefined;
      if (g.state === 'ride') { strike(f, 'cheer', dt); f.poseT = t; o.it.on = ride(C, f, o.it, g.id); continue; }
      if (g.state === 'found') { strike(f, 'cheer', dt); f.turn = 0.9; f.mood = 'happy'; }
      else if (g.state === 'home') { const as = HOME[g.id] || 'idle'; strike(f, as === 'eat' && t % 7 > 2 ? 'idle' : as, dt); f.turn = 0.7; }
      else { strike(f, 'idle', dt); f.face = Math.sin(t * 0.7) < 0 ? -1 : 1; f.turn = 0.5; f.look = Math.sin(t * 2.1); f.mood = 'scared'; }      // hiding: glancing about
      o.it.x = f.x; o.it.y = o.it.sy = f.y; o.it.on = C.see(f.x, f.y, 140); C.flat.add('shadow', f.x, f.y, 0.55, 0, 0.6);
    }
    C.figures.length = 1; for (const o of L) { o.it.fig = C.figures.length; C.figures.push(o.fig); }
  }
}
