// The point of it all. Getting down, a beat of stillness, the strain, and then whatever it is.
//   floor: where they stand (sideways if a side is given).   side: at a friend or a thing next to them.
//   head: up onto a friend's head (or the top of a thing), and back down.   seat: on something with a seat.
import { ANIMALS, POOPS } from '../core/catalog.js';
import { clamp, num, mix, ease, easeOut, shade, DROP, PUFF } from './parts.js';
import { TALL } from './poo.js';
const at = (T, t) => T.p < t && T.t >= t;

// parts of the whole length: down by, strain from, out from..to, relief from
const TIMES = { pile: [0.12, 0.26, 0.46, 0.60, 0.70], liquid: [0.12, 0.24, 0.42, 0.82, 0.86], pellets: [0.12, 0.26, 0.42, 0.80, 0.84], cube: [0.12, 0.24, 0.52, 0.66, 0.74], flood: [0.08, 0.17, 0.30, 0.86, 0.89], huge: [0.08, 0.16, 0.30, 0.72, 0.80] };

function pileOf(id) { const s = num(ANIMALS[id].size, 1); return s < 0.93 ? ['pile.0', 1.12] : s < 1.06 ? ['pile.1', 0.88] : ['pile.2', 0.78]; }

export const POOP = {
  begin(f, c, D, t0, id, on, seated) {
    const S = f.S, U = S.U, kind = POOPS[id].kind; let dir = c.dir === 'left' ? -1 : c.dir === 'right' ? 1 : 0, mode = 'floor', w = 0;
    if (on && on.isFriend) { mode = kind === 'liquid' ? 'side' : 'head'; } else if (on) mode = on.fly || on.state !== 'rest' ? 'floor' : num(S.seatOf(on)) ? 'seat' : on.big ? (kind === 'liquid' ? 'side' : 'head') : 'side';
    if (seated) { mode = 'seat'; on = f.seat; }
    if (mode === 'head' || mode === 'seat') dir = 0;      // from on top it goes straight down, whatever side the script says they are on
    if (mode === 'side') { w = f.approach(f.beside(on, f.gapTo(on) + (kind === 'liquid' ? 95 : 30) * U), t0, D); } else if (mode === 'head' || (mode === 'seat' && !seated)) w = f.approach(f.beside(on, f.gapTo(on) + 8 * U), t0, D);
    f.start('poop', c, t0 + w, D - w, { id, stuff: kind, on: mode === 'floor' ? null : on, mode, dir, aimDir: dir, time: TIMES[kind] || TIMES.pile, seated, acc: 0, n: 0, x0: null, big: kind === 'huge' || kind === 'flood', mood: '', turd: null, spat: 0 });
  },
  step(f, T, S, dt) {
    const U = S.U, R = S.R, D = T.D, t = T.t, u = t / D, [down, strain, out, stop, relief] = T.time, on = T.on && T.on.on ? T.on : null, moving = !!f.motion; let pose = 'squat', hop = T.mode === 'head' || (T.mode === 'seat' && !T.seated);
    // hopping up takes the first part, hopping off the last; the rest is squeezed in between
    const a = hop ? 0.2 : 0, z = hop && T.mode === 'head' ? 0.86 : T.stuff === 'huge' ? 0.88 : 1, v = clamp((u - a) / (z - a), 0, 1), was = T.v == null ? -1 : T.v; T.v = v; const cross = (q) => was < q && v >= q;
    if (T.p < 0) {
      T.x0 = f.x; T.l0 = Math.max(0, f.lift); if (on && T.mode === 'side') { T.dir = on.x < f.x ? -1 : 1; } T.aimDir = T.dir; if (T.dir && !moving) f.face = -T.dir; else if (hop && on) f.faceTo(on.x); if (!moving) f.turnTo = null; S.look(f, D + 0.3); S.camera.push(f, T.big ? 1.22 : 1.14, D * 0.85);
    }
    T.turn = T.dir ? 0.02 : hop ? 0.75 : T.seated || T.mode === 'seat' ? 0.55 : 0.3;
    // ---- where they are
    const spot = !on ? f.x : T.mode === 'seat' ? S.seatX(on) : on.x - f.part('butt', 'push')[0] * f.face * 0.36;      // so that the end that matters is over the middle
    let top = 0; if (hop && on) {
      top = T.mode === 'seat' ? Math.max(0, S.seatOf(on) - f.part('butt', 'sit')[1]) : on.isFriend ? on.lift + on.tallNow * 0.93 : S.topOf(on); const k = clamp((u - 0.05) / (a - 0.05), 0, 1);
      if (k < 1) { f.ownLift = true; f.x = mix(T.x0, spot, ease(k)); f.lift = mix(T.l0, top, k) + 4 * k * (1 - k) * 70 * U; T.u01 = k > 0 ? 0.16 + 0.72 * k : 0.16 * u / 0.05; if (k > 0 && !T.hopped) { T.hopped = true; S.emit('boing', f.x, { who: f.id, size: 0.5 }); } T.lookX = f.face; f.layer = k > 0.15 ? 3 : 1; return 'jump'; }
      if (!T.perched) { T.perched = true; f.sv -= 4; if (on.isFriend) { on.sv -= 4; on.gaze = { x: 0, y: -1 }; T.eyes = true; on.feel('gasp', D * 0.28, 2, 'scared'); } else on.wv -= 3; S.emit('land', f.x, { who: f.id, size: 0.4 }); } T.u01 = null;
    }
    const hard = v >= strain && v < relief; f.shake = moving ? 0 : hard ? (v < out ? mix(0.6, 3, (v - strain) / (out - strain)) : 1.7) : 0; if (hard) pose = 'push'; else if (v >= relief) pose = 'relief'; T.mood = v < strain ? '' : v < relief ? 'angry' : 'smug'; T.lookX = 0; T.lookY = 0; if (v < down) T.lookX = -f.face * 0.7; else if (v > relief) { T.lookX = -f.face * 0.8; T.lookY = 0.6; }
    if (v < down) f.squash = Math.min(f.squash, -0.05 * v / down);
    if (cross(strain)) S.emit('strain', f.x, { who: f.id, big: T.big });
    if (!S.drawn && v >= strain && v < out && !moving && R.next() < dt * 9) { const e = R.next() < 0.5 ? -1 : 1, p = S.fx.part('sweat', f.hx + e * f.hr * 0.9, f.hy - f.hr * 0.4, e * R.range(60, 130), -R.range(60, 150), 0.55, 0.3, 0.34, 0, 700, 0.3); p.a = e * 0.6; p.av = 0; }
    if (hop && on) { f.ownLift = true; f.x += (spot - f.x) * 0.3; f.lift = top; f.layer = 3; }

    // ---- out it comes
    const low = T.mode === 'seat' ? 'sit' : 'push', bx = T.mode === 'seat' && on ? S.seatX(on) : f.x + f.part('butt', low)[0] * f.face * (1 - 0.75 * Math.abs(f.turn)), by = f.lift + f.part('butt', low)[1], k = clamp((v - out) / (stop - out), 0, 1), color = f.color, S1 = num(ANIMALS[f.id].size, 1);
    if (cross(out)) { S.emit('poop', f.x, { who: f.id, kind: T.id, size: S1 * (T.big ? 1.6 : 1), dur: (stop - out) * (z - a) * D }); f.sv += T.big ? 5 : 3; if (T.stuff === 'liquid' || T.stuff === 'flood') S.emit('squirt', f.x, { who: f.id, size: T.stuff === 'flood' ? 2 : 1, dur: (stop - out) * (z - a) * D }); if (T.big) S.camera.jolt(0.7); }
    const tx = T.mode === 'side' && on ? on.x : null;
    if (T.stuff === 'pile' || T.stuff === 'cube') {
      if (cross(out)) { const [s, q] = T.stuff === 'cube' ? ['cube', 0.92] : pileOf(f.id); T.turd = S.turds.add(s, bx, S.floor - by, 0, 0, color, f, { k: q, grow: 0.12, want: null }); T.turd.state = 'made'; }
      const p = T.turd; if (p && p.state === 'made') {
        p.grow = mix(0.12, 1, easeOut(k)); p.x = bx + (T.dir ? T.dir * 14 * U * k : 0); const tall = S.turds.tall(p); p.y = S.floor - by + tall * (T.dir ? 0.45 : 0.55) * k; if (p.y > S.floor) p.y = S.floor; if (on && T.mode !== 'side') { p.y = Math.min(p.y, (on.isFriend ? on.hy - on.hr * 0.75 : S.floor - S.topOf(on)) - 1); p.want = on.isFriend ? on : null; } f.squash = Math.min(f.squash, -0.05 * Math.sin(k * Math.PI));
        if (k >= 1) { p.state = 'fly'; p.fromT = 0.8; const h = Math.max(0, S.floor - p.y); if (T.dir) { p.vy = -(T.stuff === 'cube' ? 190 : 250) * U; const goal = tx != null ? tx : clamp(bx + T.dir * 120 * U, 30 * U, S.W - 30 * U), ft = (-p.vy + Math.sqrt(p.vy * p.vy + 2 * 1750 * U * h)) / (1750 * U); p.vx = (goal - p.x) / ft; } else p.vy = 60 * U; if (T.stuff === 'cube') p.av = (T.dir || f.face) * (T.dir ? 7 : 0.6); }
      }
    } else if (T.stuff === 'pellets') {
      const n = 9; if (v >= out && T.n < n && k * n >= T.n) { T.n++; const d = T.dir || -f.face; S.turds.add('pellet', bx, S.floor - by, d * (T.dir ? R.range(130, 330) : T.mode === 'seat' ? R.range(-40, 40) : R.range(-60, 120)) * U, -R.range(T.dir ? 150 : 40, T.dir ? 380 : 200) * U, color, f, { k: R.range(0.8, 1.15), want: null }).av = R.range(-9, 9); f.sv += 1.6; S.emit('plop', bx, { size: 0.35, n: T.n }); }
    } else if (T.stuff === 'liquid' || T.stuff === 'flood') this.pour(f, T, S, dt, v, k, bx, by, tx, on);
    else if (T.stuff === 'huge') {
      if (cross(out)) { T.turd = S.turds.add('pile.huge', clamp(on ? on.x : f.x, 60 * U, S.W - 60 * U), S.floor + 6 * U, 0, 0, color, f, { k: 0.78 * S1, grow: 0.04, dz: 6 * U }); T.turd.state = 'made'; }
      const p = T.turd; if (p) { const g = k + Math.sin(k * Math.PI * 6) * 0.035 * (1 - k); p.grow = clamp(mix(0.04, 1, ease(g)), 0.04, 1); if (k < 1) { p.wob = Math.sin(t * 17) * 0.03; if (R.next() < 0.3) S.fx.part(DROP[R.int(2)], f.x + R.range(-20, 20) * U, S.floor - f.lift, R.range(-260, 260), -R.range(40, 220), 0.7, 0.7, 0.3, shade(color, 0.08), 1400, 0.2, 1, 3).floor = S.floor + 6 * U; } else if (p.state === 'made') { p.state = 'rest'; p.wv = -4; S.emit('plop', p.x, { size: 3 }); S.camera.jolt(1); if (on && on.isFriend) { S.friend.pooped(on, color, 1, 1); } }
        const h = S.turds.tall(p) * 0.92 * (1 + p.wob); if (h > f.lift || T.ride) { if (!T.ride) { T.ride = true; f.leaveSeat(); T.seated = false; } f.ownLift = true; f.lift = Math.max(h, top); f.x += (p.x - f.x) * 0.2; f.layer = 3; } if (p.wob === 0 && !p.wv) p.wob = 0; }
    }
    // ---- and afterwards
    if (cross(relief)) { f.sv += 3; S.emit('relief', f.x, { who: f.id }); f.mood = 'smug'; f.moodT = 3; S.friend.judge(f, T.stuff, T.turd ? T.turd.x : on ? on.x : T.dir ? bx + T.dir * 160 * U : bx); if (!hop && !moving && !T.ride && T.stuff !== 'huge' && T.mode !== 'seat' && !T.dir) f.nudge(f.face * (T.stuff === 'pile' ? 46 : 34) * U); }
    if (z < 1 && u >= z && (T.mode === 'head' || T.ride)) {                // back down beside it
      const q = clamp((u - z) / (0.97 - z), 0, 1); if (T.y1 == null) { T.y1 = f.lift; T.x1 = f.x; const wide = (T.turd && T.stuff === 'huge' ? S.turds.wide(T.turd) : on ? (on.isFriend ? on.tall * 0.22 : on.w * 0.5) : 40 * U) + f.tall * 0.34; let x = f.x + f.face * wide; if (T.mode === 'head' && Math.abs(T.x0 - f.x) > wide * 0.8) x = f.x + Math.sign(T.x0 - f.x) * wide; if (x < f.tall * 0.3 || x > S.W - f.tall * 0.3) x = 2 * f.x - x; T.x2 = clamp(x, f.tall * 0.25, S.W - f.tall * 0.25); f.face = T.x2 < f.x ? -1 : 1; if (on && on.isFriend && on.gaze && T.eyes) on.gaze = null; }
      f.ownLift = true; f.x = mix(T.x1, T.x2, q); f.lift = T.y1 * (1 - q * q) + 4 * q * (1 - q) * 46 * U; f.shake = 0; T.u01 = 0.16 + 0.72 * q; f.layer = 3; T.over = true; if (q >= 1 && !T.off) { T.off = true; f.layer = 1; f.lift = 0; f.thump(0.5); } if (q >= 1) { T.u01 = null; f.layer = 1; return 'land'; } return 'jump';
    }
    T.u01 = null; return T.mode === 'seat' && !T.ride ? (hard ? 'strain' : 'sit') : pose;
  },
  pour(f, T, S, dt, v, k, bx, by, tx, on) {
    if (k <= 0 || k >= 1) return; const U = S.U, R = S.R, flood = T.stuff === 'flood', pool = S.goo.of(f.color), t = T.t;
    // it comes in gushes, with a gasp for breath between them
    const beat = flood ? 1.05 - 0.75 * Math.max(0, Math.sin(k * 15.7 + 2.6)) ** 8 : k < 0.42 ? 1 : k < 0.54 ? 0 : k < 0.86 ? 1.15 : k > 0.93 ? 0.6 : 0.05; T.acc += dt * (flood ? 100 : 92) * beat; f.lean = T.dir ? -T.dir * 0.1 * beat : 0; if (T.dir && !f.motion && !on) f.x += -T.dir * 9 * U * dt * beat;
    while (T.acc >= 1) {
      T.acc--; let vx, vy; const wob = Math.sin(t * 14) * 0.5 + Math.sin(t * 31) * 0.3;
      if (T.mode === 'side' && on) { const ht = on.isFriend ? S.floor - mix(on.by, on.hy - on.hr * 0.2, clamp(k * 1.6, 0, 1)) : on.h, ft = clamp(Math.abs(tx - bx) / (640 * U), 0.14, 0.5); vx = (tx - bx) / ft; vy = -((ht - by) + 0.5 * 1500 * U * ft * ft) / ft + wob * 40 * U; }
      else if (T.dir) { vx = T.dir * (flood ? 430 : 610 + wob * 90 - k * 170) * U; vy = -(flood ? 240 : 330 + wob * 60) * U; }
      else { vx = (-f.face * (T.mode === 'floor' ? 70 : 0) + wob * (flood ? 120 : 60)) * U; vy = (flood ? 260 : 330) * U; }
      const j = flood ? 60 : 24, r = (flood ? R.range(11, 16) : R.range(8, 11.5)) * U; pool.spit(bx + R.range(-4, 4) * U, S.floor - by, vx + R.range(-j, j) * U, vy + R.range(-j, j) * U, r, (flood ? 118 : 36) * U * U, f);
    }
    if (R.next() < 0.35 * beat) S.fx.part(DROP[R.int(2)], bx, S.floor - by, (T.dir || R.range(-1, 1)) * R.range(80, 420), -R.range(-60, 260), 0.55, 0.55, 0.2, shade(f.color, 0.08), 1400, 0.2, 1, 3).floor = S.floor + 8 * U;
  },
  end(f, T) {
    const S = f.S; f.layer = 1; f.shake = 0; f.lean = 0; const p = T.turd; if (p && p.state === 'made') { p.grow = Math.max(p.grow, 0.5); p.state = T.stuff === 'huge' ? 'rest' : 'fly'; p.vy = 0; p.vx = 0; }      // cut off in the middle
    if (T.on && T.on.isFriend && T.eyes && T.on.gaze) T.on.gaze = null;
    if (T.ride) return;      // there is no toilet to go back to
    if (T.mode === 'seat' && T.on && T.on.on && T.perched) { f.seat = T.on; T.on.sitter = f; f.stay = 'sit'; } else if (T.seated) f.stay = 'sit';
  },
};
