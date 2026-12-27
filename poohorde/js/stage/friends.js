// The friends: which pose, which way round, how full, how frightened. x, y are the run's own; what is drawn may hop above that (up) or still be walking in (away).
import { ANIMALS, PLAYER, PLAYER_COLORS } from '../core/catalog.js';
import { clamp, num, rgb, Spring, PUFF, SPLAT } from './parts.js';
import { tallOf } from './words.js';

const RINGS = PLAYER_COLORS.map(rgb), STILL = 0.22;

export class Friend {
  constructor(C, i) {
    const p = C.run.players[i]; this.C = C; this.i = i; this.id = ANIMALS[p.friend] ? p.friend : 'rabbit'; this.tall = tallOf(this.id); this.wide = this.tall / 92;
    // `squash` and `lean` are two more than the contract lists: the figure module has understood both since the studio
    this.fig = { id: this.id, x: num(p.x), y: num(p.y), face: 1, turn: 0.6, pose: 'idle', poseT: 0, scale: PLAYER.tall / 150, mood: 'happy', strain: 0, al: 1, player: i, squash: 0, lean: 0 };
    this.it = C.stand.take('fig'); this.it.fig = i; this.x = num(p.x); this.y = num(p.y); this.px = this.x; this.py = this.y; this.dx = 1; this.dy = 0; this.moving = false; this.up = 0; this.away = 0; this.awayT = 0;
    this.still = 0; this.sp = 0; this.walked = 0; this.foot = 0; this.wasDown = false; this.riseT = 9; this.eatT = 9; this.eatAs = 'eat'; this.bigAge = 9; this.full = new Spring(); this.sq = 0; this.sqv = 0; this.fearT = 0; this.at = { x: 0, y: 0 }; this.sweatT = 0; this.low = 0; this.puddle = 0; this.late = false;
  }
  /** a push on the body's own spring: + stretched, - squashed */
  kick(v) { this.sqv += v; }
  /** where it comes out */
  butt() {
    const b = this.C.point ? this.C.point(this.fig, 'butt') : null, f = this.fig; if (b && Number.isFinite(b.x) && Number.isFinite(b.y)) { this.at.x = b.x; this.at.y = b.y; } else { this.at.x = f.x - this.dx * 13 * this.wide; this.at.y = f.y - 26 * this.wide - this.dy * 3; } return this.at;
  }
  walkIn() { this.late = true; }
  /** The rules may walk them in themselves: then there is nothing to add. If they are simply there, they come from below the picture. */
  arrive(p) { this.late = false; const A = this.C.arena; if (this.y > A.h - 60 || p.moving) return; this.away = Math.min(620, A.h - this.y + 140); }
  eat(as) { this.eatT = 0; this.eatAs = as; }
  step(dt) {
    const C = this.C, p = C.run.players[this.i]; if (!p) return; const f = this.fig, fx = C.fx, R = C.R, scene = C.scene;
    const x = num(p.x, this.x), y = num(p.y, this.y), gone = Math.hypot(x - this.px, y - this.py), v = dt > 0 && gone < 120 ? Math.min(gone / dt, 700) : 0; this.px = x; this.py = y; this.x = x; this.y = y;
    let move = !!p.moving && !p.down && v > 12, speed = v; const q = 1 - Math.exp(-dt * 16);
    if (move) { let gx = num(p.dirX, 1), gy = num(p.dirY); const l = Math.hypot(gx, gy) || 1; this.dx += (gx / l - this.dx) * q; this.dy += (gy / l - this.dy) * q; }
    if (this.away > 0) { const s = Math.min(this.away, 290 * dt); this.away -= s; move = true; speed = 290; this.dx *= 0.8; this.dy = -1; }
    this.moving = move; this.sp += (speed - this.sp) * q; this.still = move ? 0 : this.still + dt;
    if (this.late && dt > 0) this.arrive(p);
    // the pose
    const down = !!p.down && !(scene === 'end' && !C.lost); if (down && !this.wasDown) { this.kick(-7); this.puddle = 0; } if (!down && this.wasDown) { this.riseT = 0; this.kick(5); } this.wasDown = down;
    this.riseT += dt; this.eatT += dt; this.bigAge = p.bigT >= 0 ? num(p.bigT) : 9; let pose, face = Math.abs(this.dx) > 0.14 ? (this.dx < 0 ? -1 : 1) : f.face, turn = Math.atan2(this.dy, Math.abs(this.dx)) / (Math.PI / 2), hop = 0;
    const hurt = num(p.hurtT, 9) < (move ? 0.16 : 0.32) && !down;
    if (down) { pose = 'down'; turn = 0.5; this.puddle = Math.min(1, this.puddle + dt * 0.25); }
    else if (this.riseT < 0.8 && !move) { pose = 'rise'; turn = 0.5; }
    else if (this.bigAge < 0.42 && scene !== 'break') { pose = 'push'; hop = 44 * Math.sin(Math.PI * clamp(this.bigAge / 0.42, 0, 1)); turn = clamp(turn, -0.4, 0.6); }
    else if (scene === 'end') { pose = C.lost ? 'down' : 'cheer'; turn = 0.8; }
    else if (scene === 'break') { const m = this.eatAs === 'eat' ? 1.6 : 1; pose = this.eatT < m ? this.eatAs : 'sit'; turn = 0.7; const o = C.friends[1 - this.i]; if (o && Math.abs(o.x - this.x) > 20) face = o.x > this.x ? 1 : -1; }
    else if (hurt) pose = 'hurt';
    else if (move) pose = 'waddle';
    else if (scene === 'sweep') { pose = 'cheer'; turn = 0.8; }
    else if (this.bigAge < 1.1) pose = 'relief';
    else { pose = this.still > STILL ? 'squat' : 'idle'; turn = clamp(turn, -0.5, 0.7); }
    if (pose !== f.pose) { f.pose = pose; f.poseT = pose === 'waddle' ? this.walked : 0; }
    if (pose === 'waddle') { this.walked += dt * this.sp / (C.stride * f.scale); f.poseT = this.walked; } else f.poseT += dt * C.slow;
    f.face = face; f.turn = clamp(turn, -1, 1);
    // how full, how low
    const gut = clamp(num(p.gut), 0, 1); f.strain = clamp(this.full.step(down ? 0 : clamp((gut - 0.55) / 0.45, 0, 1), 6, dt), 0, 1);
    const hp = num(p.hp, 1) / Math.max(1, num(p.hpMax, 100)); this.low = down || scene === 'break' || scene === 'end' ? 0 : clamp((0.34 - hp) / 0.3, 0, 1); this.fearT = hurt ? 0.7 : Math.max(0, this.fearT - dt);
    f.mood = down ? 'sad' : this.fearT > 0 || this.low > 0.3 ? 'scared' : gut >= 1 ? 'manic' : C.sinceKill < 0.5 && C.streak > 14 ? 'smug' : 'happy';
    const safe = num(p.safe) > 0 && !down && scene === 'wave'; f.al = safe && num(p.hurtT, 9) < num(p.bigT >= 0 ? p.bigT : 99) && Math.floor(C.time * 13) % 2 ? 0.55 : 1;
    // the body's own give
    this.sqv += (-this.sq * 260 - this.sqv * 15) * dt; this.sq = clamp(this.sq + this.sqv * dt, -0.6, 0.6); f.squash = this.sq; f.lean = move ? 0.05 * this.dx * clamp(this.sp / 235, 0, 1.4) : 0;
    this.up = hop - this.away; f.x = x; f.y = y - this.up; const it = this.it; it.x = x; it.y = f.y; it.sy = y + this.away; it.on = C.see(x, f.y, 140);
    // on the floor: a ring in the player's colour, a shadow
    const G = C.flat, z = Math.max(0, this.up), gy = y + this.away; if (!down) { const o = G.add('mark.ring', x, gy, 0.92 * this.wide * (1 + 0.04 * Math.sin(C.time * 4)), 0, C.friends.length > 1 ? 0.95 : 0.6, RINGS[this.i] || RINGS[0]); if (gut >= 1) { o.k *= 1.12 + 0.08 * Math.sin(C.time * 11); o.al = 1; } }
    G.add('shadow', x, gy, 0.5 * this.wide * (1 - z / 200), 0, 0.6);
    if (down) {
      const s = G.add('splat.1', x, gy + 4, 0.5 + 0.7 * this.puddle, this.i * 2, 0.4, 0x8fd0ea); s.ky = 0.6;
      const r = clamp(num(p.revive), 0, 1); G.add('ring', x, gy, PLAYER.reviveR / 100, 0, 0.35 + 0.15 * Math.sin(C.time * 5), RINGS[this.i]); if (r > 0) { G.add('ring', x, gy, PLAYER.reviveR / 100 * r, 0, 0.95, 0xffffff); if (R.next() < dt * 5) fx.part('heart', x + R.range(-30, 30), gy - 40, 0, -60, 0.8, 0.3, 0.5, 0, 0, 1, 1, 3).a = 0; }
      if (scene !== 'intro' && R.next() < dt * 5) { const s2 = R.next() < 0.5 ? -1 : 1, t = fx.part('tear', x + s2 * 14, gy - this.tall * 0.55, s2 * 70, -90, 0.6, 0.35, 0.3, 0, 420, 0, 0.95, 2); t.a = 0; t.av = 0; t.floor = gy; }
    }
    if (move && this.away <= 0 || this.away > 0) { this.foot += this.sp * dt; if (this.foot > 46) { this.foot %= 46; C.emit('step', x, gy, this.i); const wet = C.floor.dirt(x, gy) > 48; if (it.on && fx.q > 0.4) { if (wet) fx.burst(C.DROP, x - this.dx * 8, gy - 2, 1.6, 70, 0.3, 0.6, 0.3, C.floor.last, 480, 0, 0.9, 80, 2, gy + 3); else fx.part(PUFF[R.int(3)], x - this.dx * 10, gy - 4, -this.dx * 24, -12, 0.32, 0.14, 0.3, 0xffffff, 0, 2, 0.3, 2); } } }
    if (gut >= 1 && !down && scene === 'wave') { this.sweatT -= dt; if (this.sweatT <= 0) { this.sweatT = 0.34; const s = R.next() < 0.5 ? -1 : 1, d = fx.part('sweat', x + s * 18, y - this.tall * 0.8, s * 60, -70, 0.45, 0.3, 0.22, 0, 260, 0, 1, 2); d.a = 0; d.av = 0; } }
  }
  /** the Big One goes */
  big(color) {
    const C = this.C, fx = C.fx, R = C.R, x = this.x, y = this.y, b = PLAYER.big; this.kick(9); C.camera.jolt(1); C.camera.punch = 0.05; C.slowT = 0.22; C.propJolt(1); C.rings(x, y, b.r, 0.42, color, 1); C.rings(x, y, b.r * 0.75, 0.55, 0xffffff, 0.7);
    const q = fx.q; fx.q = 1; fx.burst(C.DROP, x, y - 34, 34, 620, 0.55, 1.6, 0.7, color, 900, 0.5, 1, 260, 3, y + 90); fx.burst(SPLAT, x, y - 30, 9, 420, 0.4, 0.3, 0.7, color, 300, 1, 0.9, 120, 3); fx.burst(PUFF, x, y - 20, 12, 330, 0.6, 0.6, 1.5, 0xd8d6a0, 0, 3, 0.4, 0, 3); fx.q = q; C.words.add('big', R.pick(C.BLORT), x, y - this.tall - 40, this.i);
  }
}
