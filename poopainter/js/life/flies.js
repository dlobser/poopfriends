// Flies: who is here, what each one is up to, and how they move. Drawing is in flydraw.js.
//
// A fly is in the AIR, on the GROUND or DEAD. In the air it flies in short straight darts with abrupt
// turns between them (real flies turn in about 50 ms), and its goal says where the darts lead.
// On the ground it alternates short runs, pauses and grooming until something scares it.
import { MAT } from '../core/consts.js';
import { TAU, clamp, wrap, num } from './util.js';
import { ACT, initPose, updatePose } from './flypose.js';
import { drawFly, drawFlyShadow, KIND_COUNT } from './flydraw.js';

const AIR = 1, GROUND = 2, DEAD = 3;
const ARRIVE = 1, CIRCLE = 2, LAND = 3, FLEE = 4, LEAVE = 5;

export const MAX_FLIES = 40;
const MAX_NATURAL = 5;
/** the strongest smell must pass this before any fly notices, and fall below OFF before they give up */
const SMELL_ON = 0.15, SMELL_OFF = 0.06;
/** a pointer that has not moved for this long is furniture */
const POINTER_IDLE = 2.5;

export function createFlies(app, rng) {
  const list = [], pool = [];
  const R = rng.range;
  const chance = (p) => rng.next() < p;
  const g2 = [0, 0];
  const cand = { x: 0, y: 0 };

  let sitT = 0;                   // how long there has been something to smell
  let firstDelay = R(39, 44), nextT = 0;
  let owed = 0;                   // flies that were here when the painting was saved
  let scanT = 0, peak = 0, natural = 0, cap = 0;
  let flushing = false;

  const ptr = { x: 0, y: 0, speed: 0, idle: 99, on: false, down: false, seen: false };
  let buzz = null, buzzRetry = 0, buzzHush = 0, buzzbyT = R(4, 9);
  const buzzArgs = { intensity: 0, pitch: 1, x: 0, wet: 0 };
  const shotArgs = { x: 0, gain: 1, pitch: 1, wet: 0.3 };

  function shot(name, x, gain, pitch) {
    shotArgs.x = x; shotArgs.gain = gain; shotArgs.pitch = pitch;
    app.audio.oneShot(name, shotArgs);
  }

  /* ───────────── making and removing ───────────── */
  function spawn(x, y, hx, hy, summoned) {
    if (list.length >= MAX_FLIES + 12) return null; // the extra dozen is room for ones that are leaving or dying
    const f = pool.pop() || {};
    f.mode = AIR; f.goal = ARRIVE; f.air = true; f.dead = false; f.landing = false;
    f.x = x; f.y = y; f.z = R(35, 70); f.vx = 0; f.vy = 0; f.vz = 0;
    f.h = Math.atan2(hy - y, hx - x); f.dir = f.h; f.curl = 0;
    f.len = R(11.5, 14); f.fade = 1; f.age = R(0, 100);
    // mostly plain houseflies; now and then a shiny one
    f.kind = chance(0.12) ? 2 + rng.int(0, KIND_COUNT - 3) : rng.int(0, 1);
    f.nerve = R(0.55, 1.45);      // how close it lets things come
    f.zip = R(0.82, 1.2);         // how fast it does everything
    f.hx = hx; f.hy = hy;         // what it came for
    f.tx = hx; f.ty = hy;
    f.summoned = !!summoned; f.patience = summoned ? R(50, 120) : R(90, 260);
    f.calm = 0; f.turns = 0; f.dartT = 0; f.dspd = 400; f.zt = f.z; f.spin = chance(0.5) ? 1 : -1; f.orbit = R(45, 130);
    f.goalT = 0; f.act = ACT.IDLE; f.actT = 0; f.actAge = 0; f.groundT = 0; f.flick = 0;
    f.speed = 0; f.dspeed = 0; f.walkV = 0; f.turnV = 0; f.jumpT = -1; f.jumpA = 0; f.dodge = 0;
    initPose(f);
    list.push(f);
    return f;
  }
  function drop(i) {
    const f = list[i], last = list.pop();
    if (f !== last) list[i] = last;
    pool.push(f);
  }
  function edgePoint(out, far) {
    const w = app.doc.w, h = app.doc.h, k = rng.next() * (w + h) * 2;
    if (k < w) { out.x = k; out.y = -far; } else if (k < 2 * w) { out.x = k - w; out.y = h + far; }
    else if (k < 2 * w + h) { out.x = -far; out.y = k - 2 * w; } else { out.x = w + far; out.y = k - 2 * w - h; }
    return out;
  }
  function swat(f, vx, vy) {
    f.mode = DEAD; f.dead = true; f.air = false; f.landing = false; f.act = ACT.IDLE; f.actAge = 0;
    f.goalT = 0; f.vx = clamp(vx, -500, 500) * 0.5 + R(-40, 40); f.vy = clamp(vy, -500, 500) * 0.5 + R(-40, 40); f.vz = R(60, 160);
    f.turnV = R(8, 18) * (chance(0.5) ? 1 : -1); f.walkV = 0;
    shot('swat', f.x, 0.8, R(0.9, 1.2));
    nextT = Math.max(nextT, R(12, 25)); // word gets around
  }

  /* ───────────── picking places ───────────── */
  const smellAt = (x, y) => num(app.smell.at(x, y), 0, 0, 4);
  /** a good spot to sit: tries a few and keeps the best. near = max distance from (cx, cy), 0 = anywhere */
  function pickSpot(f, cx, cy, near) {
    const w = app.doc.w, h = app.doc.h;
    let best = -1;
    for (let i = 0; i < 14; i++) {
      let x, y;
      if (near) { const a = R(0, TAU), d = near * Math.sqrt(rng.next()); x = cx + Math.cos(a) * d; y = cy + Math.sin(a) * d; }
      else { x = R(14, w - 14); y = R(14, h - 14); }
      x = clamp(x, 14, w - 14); y = clamp(y, 14, h - 14);
      const paint = num(app.renderer.paintAt(x, y), 0, 0, 1);
      let v = (0.05 + Math.min(1.2, smellAt(x, y)) + paint * 0.5) * R(0.35, 1);
      if (ptr.on && ptr.idle < POINTER_IDLE && !baited() && Math.hypot(x - ptr.x, y - ptr.y) < 110) v *= 0.05;
      for (let j = 0; j < list.length; j++) {
        const o = list[j];
        if (o !== f && o.mode !== DEAD) {
          const dx = (o.mode === GROUND ? o.x : o.tx) - x, dy = (o.mode === GROUND ? o.y : o.ty) - y;
          if (dx * dx + dy * dy < 500) v *= 0.3;
        }
      }
      if (v > best) { best = v; cand.x = x; cand.y = y; }
    }
    return cand;
  }
  /** with the Flies tool the pointer is the bait, not a threat */
  const baited = () => app.store.state.tool === 'flies' && !app.store.state.museum;

  /* ───────────── goals ───────────── */
  function setGoal(f, goal) { f.goal = goal; f.goalT = 0; f.dartT = 0; f.landing = goal === LAND; }
  function goCircle(f, x, y) {
    f.hx = x; f.hy = y; f.turns = rng.int(4, 11); f.orbit = R(40, 120); f.spin = chance(0.5) ? 1 : -1;
    setGoal(f, CIRCLE);
  }
  function goLand(f, near) {
    const s = near ? pickSpot(f, f.x, f.y, near) : pickSpot(f, f.hx, f.hy, f.summoned ? 130 : 90);
    f.tx = s.x; f.ty = s.y;
    setGoal(f, LAND);
  }
  function takeOff(f, a, goal) {
    f.mode = AIR; f.air = true; f.jumpT = -1; f.act = ACT.IDLE;
    f.dir = a; f.vx = Math.cos(a) * 170; f.vy = Math.sin(a) * 170;
    f.z = Math.max(f.z, 1.5); f.vz = R(150, 260); f.zt = R(30, 60); f.walkV = 0;
    setGoal(f, goal);
    if (goal === FLEE) { f.turns = rng.int(3, 6); f.calm = R(1.5, 5) / clamp(2 - f.nerve, 0.5, 1.4); }
  }
  function leave(f) {
    const w = app.doc.w, h = app.doc.h;
    const l = f.x, r = w - f.x, t = f.y, b = h - f.y, m = Math.min(l, r, t, b);
    f.tx = m === l ? -200 : m === r ? w + 200 : f.x + R(-200, 200);
    f.ty = m === t ? -200 : m === b ? h + 200 : m === l || m === r ? f.y + R(-200, 200) : f.y;
    if (f.mode === GROUND) takeOff(f, Math.atan2(f.ty - f.y, f.tx - f.x), LEAVE); else setGoal(f, LEAVE);
  }
  /** something alarming at (x, y). Flies do not all react in the same instant. */
  function startle(f, x, y) {
    if (f.mode === GROUND) {
      if (f.jumpT >= 0) return;
      f.jumpT = R(0.015, 0.11); f.jumpA = Math.atan2(f.y - y, f.x - x) + R(-0.7, 0.7);
    } else if (f.mode === AIR && f.goal === LAND) {
      f.dir = Math.atan2(f.y - y, f.x - x) + R(-0.6, 0.6); f.turns = rng.int(2, 4); f.calm = R(1, 3);
      setGoal(f, FLEE);
    }
  }

  /* ───────────── flight ───────────── */
  function nextDart(f) {
    const w = app.doc.w, h = app.doc.h;
    f.curl = R(-1.6, 1.6);
    f.zt = R(22, 72);
    if (f.goal === ARRIVE || f.goal === LEAVE) {
      const tx = f.goal === ARRIVE ? f.hx : f.tx, ty = f.goal === ARRIVE ? f.hy : f.ty;
      f.dir = Math.atan2(ty - f.y, tx - f.x) + rng.gauss() * (f.goal === ARRIVE ? 0.5 : 0.28);
      f.dspd = R(300, 540) * f.zip * (f.goal === LEAVE ? 1.2 : 1);
      f.dartT = R(0.12, 0.42);
      if (f.goal === ARRIVE && Math.hypot(tx - f.x, ty - f.y) < 150) goCircle(f, f.hx, f.hy);
    } else if (f.goal === CIRCLE) {
      const dx = f.x - f.hx, dy = f.y - f.hy, d = Math.hypot(dx, dy);
      const off = clamp((d - f.orbit) / f.orbit, -1, 1.5);
      f.dir = Math.atan2(dy, dx) + f.spin * (Math.PI / 2 + off * 0.95) + rng.gauss() * 0.5;
      if (chance(0.16)) { f.dspd = R(25, 80); f.dartT = R(0.18, 0.5); } // hangs in the air for a moment
      else { f.dspd = R(190, 430) * f.zip; f.dartT = R(0.1, 0.3); }
      if (chance(0.12)) f.spin = -f.spin;
      if (--f.turns <= 0) {
        if (f.calm > 0) f.turns = 2;
        else {
          // a fly that came for one spot still prefers wherever it smells best
          if (chance(0.35) && !f.summoned && peak > SMELL_OFF) { const s = pickSpot(f, 0, 0, 0); f.hx = s.x; f.hy = s.y; }
          if (Math.hypot(f.hx - f.x, f.hy - f.y) > 260) { f.turns = 3; setGoal(f, ARRIVE); nextDart(f); return; }
          goLand(f, 0);
        }
      }
    } else if (f.goal === FLEE) {
      f.dir += rng.gauss() * 0.55; f.dspd = R(460, 720) * f.zip; f.dartT = R(0.12, 0.3); f.zt = R(45, 85);
      if (--f.turns <= 0) goCircle(f, f.hx, f.hy);
    }
    if (f.goal !== LEAVE && f.goal !== ARRIVE) {
      const m = 26;
      if (f.x < m || f.y < m || f.x > w - m || f.y > h - m) f.dir = Math.atan2(h / 2 - f.y, w / 2 - f.x) + R(-0.8, 0.8);
    }
  }

  /** boids: keep apart, stay loosely together, drift the same way */
  function flock(f, i, dt) {
    let sx = 0, sy = 0, cx = 0, cy = 0, avx = 0, avy = 0, n = 0;
    for (let j = 0; j < list.length; j++) {
      if (j === i) continue;
      const o = list[j];
      if (o.mode !== AIR) continue;
      const dx = f.x - o.x, dy = f.y - o.y, d2 = dx * dx + dy * dy;
      if (d2 > 24000) continue;
      if (d2 < 900) { const d = Math.sqrt(d2) + 0.5, k = (1 - Math.min(1, d / 30)) / d; sx += dx * k; sy += dy * k; }
      cx += o.x; cy += o.y; avx += o.vx; avy += o.vy; n++;
    }
    if (!n) return;
    f.vx += sx * 3200 * dt; f.vy += sy * 3200 * dt;
    if (f.goal === ARRIVE || f.goal === CIRCLE) {
      f.vx += ((cx / n - f.x) * 1.1 + (avx / n - f.vx) * 0.5) * dt;
      f.vy += ((cy / n - f.y) * 1.1 + (avy / n - f.vy) * 0.5) * dt;
    }
  }

  function fly(f, i, dt) {
    const w = app.doc.w, h = app.doc.h;
    f.goalT += dt; f.calm -= dt;
    let wantX, wantY, grip = 15, turn = 24; // high grip = angular darts, low = swoopy like a bird
    if (f.goal === LAND) {
      const dx = f.tx - f.x, dy = f.ty - f.y, d = Math.hypot(dx, dy);
      // brakes hard, then sets itself down
      const s = d < 6 ? d * 5 : clamp(d * 4.2, 45, 400);
      const wob = Math.sin(f.age * 11) * clamp(d / 120, 0, 0.7);
      const a = Math.atan2(dy, dx) + wob;
      wantX = Math.cos(a) * s; wantY = Math.sin(a) * s;
      f.dir = d > 7 ? a : f.h; f.zt = d < 5 ? -3 : 3 + d * 0.42; grip = 11;
      if ((d < 5 && f.z < 1.5) || f.goalT > 5) { touchDown(f); return; }
    } else {
      f.dartT -= dt;
      if (f.dartT <= 0) nextDart(f);
      f.dir += f.curl * dt;
      wantX = Math.cos(f.dir) * f.dspd; wantY = Math.sin(f.dir) * f.dspd;
    }
    const k = 1 - Math.exp(-dt * grip);
    f.vx += (wantX - f.vx) * k; f.vy += (wantY - f.vy) * k;
    if (f.goal !== FLEE && f.goal !== LEAVE) flock(f, i, dt);
    if (ptr.on && ptr.idle < POINTER_IDLE && !baited()) {
      const dx = f.x - ptr.x, dy = f.y - ptr.y, d = Math.hypot(dx, dy) + 0.5, r = 95 * f.nerve;
      if (d < r) {
        const p = (1 - d / r) * 4200 * dt / d; f.vx += dx * p; f.vy += dy * p;
        if (f.goal === LAND) startle(f, ptr.x, ptr.y);
      }
    }
    const sp = Math.hypot(f.vx, f.vy);
    if (sp > 850) { f.vx *= 850 / sp; f.vy *= 850 / sp; }
    f.x += f.vx * dt; f.y += f.vy * dt;
    // height: a soft spring, so shadow distance and size keep changing a little
    f.vz += ((f.zt - f.z) * 60 - f.vz * 13) * dt;
    f.z = Math.max(0, f.z + f.vz * dt);
    const dh = wrap(f.dir - f.h), step = clamp(dh, -turn * dt, turn * dt);
    f.h = wrap(f.h + step); f.turnV = 0;
    if (f.goal !== ARRIVE && f.goal !== LEAVE) {
      if (f.x < 4) { f.x = 4; f.vx = Math.abs(f.vx); f.dartT = 0; } else if (f.x > w - 4) { f.x = w - 4; f.vx = -Math.abs(f.vx); f.dartT = 0; }
      if (f.y < 4) { f.y = 4; f.vy = Math.abs(f.vy); f.dartT = 0; } else if (f.y > h - 4) { f.y = h - 4; f.vy = -Math.abs(f.vy); f.dartT = 0; }
    }
  }
  function touchDown(f) {
    f.mode = GROUND; f.air = false; f.landing = false; f.z = 0; f.vz = 0; f.vx = f.vy = 0;
    f.x = clamp(f.x, 8, app.doc.w - 8); f.y = clamp(f.y, 8, app.doc.h - 8);
    f.speed = f.dspeed = 0; f.groundT = R(6, 28); f.jumpT = -1;
    f.act = ACT.IDLE; f.actT = R(0.15, 0.7); f.actAge = 0; f.dir = f.h; f.flick = 0.16;
  }

  /* ───────────── on foot ───────────── */
  function startAct(f, act, t) { f.act = act; f.actT = t; f.actAge = 0; f.dspeed = 0; }
  function startWalk(f) {
    startAct(f, ACT.WALK, R(0.12, 0.75));
    app.smell.grad(f.x, f.y, g2);
    const gx = num(g2[0], 0), gy = num(g2[1], 0), m = Math.hypot(gx, gy);
    f.dir = m > 0.02 && chance(0.7) ? Math.atan2(gy, gx) + rng.gauss() * 0.7 : f.h + rng.gauss() * 0.9;
    if (f.x < 24 || f.y < 24 || f.x > app.doc.w - 24 || f.y > app.doc.h - 24) f.dir = Math.atan2(app.doc.h / 2 - f.y, app.doc.w / 2 - f.x);
    f.dspeed = R(38, 115) * f.zip;
  }
  function nextAct(f) {
    const was = f.act, r = rng.next();
    if (was === ACT.WALK) {
      // stop-start: most runs end in a short stop, some just change direction
      if (r < 0.25) startWalk(f); else startAct(f, ACT.IDLE, R(0.1, r < 0.8 ? 0.7 : 2.2));
      return;
    }
    // grooming goes in rounds: legs, face, legs again; or wings, then back legs
    if (was === ACT.RUB && r < 0.45) { startAct(f, ACT.EYES, R(0.5, 1.6)); return; }
    if (was === ACT.EYES && r < 0.7) { startAct(f, ACT.RUB, R(0.6, 1.8)); return; }
    if (was === ACT.WINGS && r < 0.6) { startAct(f, ACT.HIND, R(0.6, 1.5)); return; }
    if (was === ACT.HIND && r < 0.35) { startAct(f, ACT.WINGS, R(0.8, 1.8)); return; }
    if (was === ACT.IDLE && chance(0.25)) f.flick = 0.16;
    const s = smellAt(f.x, f.y);
    if (r < 0.52) startWalk(f);
    else if (r < 0.68) startAct(f, ACT.RUB, R(0.8, 2.6));
    else if (r < 0.75) startAct(f, ACT.EYES, R(0.6, 1.6));
    else if (r < 0.83) startAct(f, ACT.WINGS, R(0.9, 2.2));
    else if (r < 0.93 && s > 0.1) startAct(f, ACT.SIP, R(1, 3));
    else startAct(f, ACT.IDLE, R(0.3, 1.6));
  }
  function walk(f, i, dt) {
    f.groundT -= dt;
    if (f.jumpT >= 0 && (f.jumpT -= dt) < 0) {
      takeOff(f, f.jumpA, FLEE);
      for (let j = 0; j < list.length; j++) { // panic is catching
        const o = list[j], dx = o.x - f.x, dy = o.y - f.y;
        if (o.mode === GROUND && o.jumpT < 0 && dx * dx + dy * dy < 1700 && chance(0.45)) { o.jumpT = R(0.03, 0.14); o.jumpA = Math.atan2(dy, dx) + R(-0.6, 0.6); }
      }
      return;
    }
    if (f.groundT <= 0) { // bored: a short hop, or up and around again
      const a = R(-Math.PI, Math.PI);
      if (chance(0.6)) { takeOff(f, a, CIRCLE); goLand(f, R(70, 260)); f.dir = a; }
      else {
        if (!f.summoned && peak > SMELL_OFF) { const s = pickSpot(f, 0, 0, 0); f.hx = s.x; f.hy = s.y; }
        takeOff(f, a, CIRCLE); goCircle(f, f.hx, f.hy);
      }
      return;
    }
    f.actT -= dt;
    if (f.actT <= 0) nextAct(f);
    if (f.flick > 0) f.flick = Math.max(0, f.flick - dt);

    // elbow room
    for (let j = 0; j < list.length; j++) {
      if (j === i) continue;
      const o = list[j];
      if (o.mode !== GROUND) continue;
      const dx = f.x - o.x, dy = f.y - o.y, d2 = dx * dx + dy * dy, m = (f.len + o.len) * 0.62;
      if (d2 < m * m) {
        const d = Math.sqrt(d2) + 0.1, a = d2 < 0.01 ? f.h : Math.atan2(dy, dx);
        if (f.act !== ACT.WALK) startAct(f, ACT.WALK, R(0.15, 0.35));
        f.dir = a; f.dspeed = 70;
        if (d < m * 0.45 && f.jumpT < 0 && chance(dt * 5)) { f.jumpT = 0; f.jumpA = a; }
        break;
      }
    }

    const walking = f.act === ACT.WALK;
    f.speed += ((walking ? f.dspeed : 0) - f.speed) * (1 - Math.exp(-dt * (walking ? 16 : 26)));
    if (f.speed < 0.5 && !walking) f.speed = 0;
    let dh = 0;
    if (walking) { dh = clamp(wrap(f.dir - f.h), -9 * dt, 9 * dt); f.h = wrap(f.h + dh); }
    f.turnV = dt > 0 ? dh / dt : 0;
    // a sharp turn is made nearly on the spot
    const go = f.speed * clamp(1.25 - Math.abs(f.turnV) * 0.09, 0.3, 1);
    f.walkV = go / f.len;
    f.x += Math.cos(f.h) * go * dt; f.y += Math.sin(f.h) * go * dt;
    const w = app.doc.w, h = app.doc.h;
    if (f.x < 8 || f.y < 8 || f.x > w - 8 || f.y > h - 8) {
      f.x = clamp(f.x, 8, w - 8); f.y = clamp(f.y, 8, h - 8);
      f.dir = Math.atan2(h / 2 - f.y, w / 2 - f.x);
    }

    // a hand coming: speed frightens much more than closeness, so you can sneak up on one
    if (ptr.on && ptr.idle < POINTER_IDLE && !baited()) {
      const d = Math.hypot(f.x - ptr.x, f.y - ptr.y);
      const reach = 78 * f.nerve * clamp(0.3 + ptr.speed / 520, 0.3, 1.5) * (ptr.down ? 1.25 : 1);
      if (d < reach) startle(f, ptr.x, ptr.y);
    }
  }
  function tumble(f, dt) {
    f.goalT += dt;
    f.vz -= 900 * dt; f.z = Math.max(0, f.z + f.vz * dt);
    const k = Math.exp(-dt * (f.z > 0 ? 1.5 : 14));
    f.vx *= k; f.vy *= k; f.turnV *= k;
    f.x += f.vx * dt; f.y += f.vy * dt; f.h = wrap(f.h + f.turnV * dt);
    f.fade = clamp((1.5 - f.goalT) / 0.6, 0, 1);
  }

  /* ───────────── the outside world ───────────── */
  function readPointer(dt) {
    const p = app.tools && app.tools.pointer;
    const ok = p && typeof p.x === 'number' && Number.isFinite(p.x) && Number.isFinite(p.y) && !!p.inside;
    ptr.on = !!ok; ptr.idle += dt;
    if (!ok) { ptr.seen = false; ptr.speed = 0; return; }
    if (ptr.seen && dt > 0) {
      const d = Math.hypot(p.x - ptr.x, p.y - ptr.y);
      ptr.speed += (d / dt - ptr.speed) * (1 - Math.exp(-dt * 18));
      if (d > 0.4) ptr.idle = 0;
    } else { ptr.speed = 0; ptr.idle = 0; }
    if (p.down && !ptr.down) ptr.idle = 0;
    ptr.x = p.x; ptr.y = p.y; ptr.down = !!p.down; ptr.seen = true;
  }
  /** how much there is to smell: decides who comes, and how many */
  function scan() {
    const d = app.smell.data;
    let sum = 0, max = 0;
    if (d) for (let i = 0; i < d.length; i++) { const v = d[i]; sum += v; if (v > max) max = v; }
    peak = max;
    cap = max < SMELL_ON ? 0 : sum < 2.5 ? 1 : sum < 9 ? 2 : sum < 22 ? 3 : sum < 45 ? 4 : MAX_NATURAL;
  }
  function arrivals(dt) {
    if (flushing) return;
    if (peak > SMELL_ON) sitT += dt; else if (peak < SMELL_OFF) { sitT = 0; nextT = 0; }
    if (owed > 0) { // a reopened painting gets its flies back without the wait
      if ((nextT -= dt) <= 0) { owed--; arriveOne(); nextT = owed ? R(0.4, 2) : R(7, 16); }
      return;
    }
    if (sitT < firstDelay || natural >= cap || list.length >= MAX_FLIES) return;
    if ((nextT -= dt) <= 0) { arriveOne(); nextT = R(7, 17); }
  }
  function arriveOne() {
    const s = pickSpot(null, 0, 0, 0), hx = s.x, hy = s.y;
    edgePoint(cand, 30);
    spawn(cand.x, cand.y, hx, hy, false);
    firstDelay = R(39, 44);
  }

  /** drops in the air: a fast one kills, a near miss scares */
  function dodgeDroplets() {
    const sim = app.sim, n = sim.n | 0;
    if (!n || !sim.z || !sim.x) return;
    const { x, y, z, vx, vy, vz, r, mat } = sim;
    for (let i = 0; i < n; i++) {
      if (!(z[i] > 0)) continue;
      for (let j = 0; j < list.length; j++) {
        const f = list[j];
        if (f.mode === DEAD || f.dodge > 0) continue;
        const dx = x[i] - f.x, dy = y[i] - f.y, d2 = dx * dx + dy * dy;
        if (d2 > 1600) continue;
        const hit = r[i] + f.len * 0.38, dz = z[i] - f.z;
        const v2 = vx[i] * vx[i] + vy[i] * vy[i] + vz[i] * vz[i];
        if (d2 < hit * hit && dz < 12 && dz > -10 && v2 > 90000) {
          if (chance(mat[i] === MAT.WATER ? 0.35 : 0.6)) { swat(f, vx[i], vy[i]); continue; }
          f.dodge = 0.5;
        }
        if (dz < 60) startle(f, x[i], y[i]);
      }
    }
  }

  function sound(dt) {
    let sumW = 0, sx = 0, best = 0, spd = 0, dop = 0, up = 0;
    const cx = ptr.on ? ptr.x : app.doc.w / 2, cy = ptr.on ? ptr.y : app.doc.h / 2;
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      if (f.mode !== AIR || f.x < -60 || f.y < -60 || f.x > app.doc.w + 60 || f.y > app.doc.h + 60) continue;
      up++;
      const dx = cx - f.x, dy = cy - f.y, d = Math.hypot(dx, dy) + 1, v = Math.hypot(f.vx, f.vy);
      const near = 1 / (1 + (d / 260) * (d / 260));
      const w = 0.12 + near * 0.55 + v / 2600;
      sumW += w; sx += f.x * w; spd += v * w;
      if (w > best) { best = w; dop = (f.vx * dx + f.vy * dy) / d; }
    }
    if (!up) {
      if (buzz && (buzzHush += dt) > 0.12) { if (buzz.stop) buzz.stop(); buzz = null; }
      return;
    }
    buzzHush = 0;
    if (!buzz && (buzzRetry -= dt) <= 0) { buzz = app.audio.loop('buzz') || null; buzzRetry = 1; }
    if (buzz && buzz.set) {
      buzzArgs.intensity = clamp(best * 0.75 + 0.07 * Math.sqrt(up - 1), 0, 1);
      const t = performance.now() * 0.001;
      buzzArgs.pitch = clamp(1 + dop / 4200 + (spd / sumW - 300) / 3500 + Math.sin(t * 23) * 0.018 + Math.sin(t * 7.3) * 0.03, 0.7, 1.5);
      buzzArgs.x = clamp(sx / sumW, 0, app.doc.w);
      buzz.set(buzzArgs);
    }
    if ((buzzbyT -= dt) <= 0) {
      const f = list[(rng.next() * list.length) | 0];
      if (f.mode === AIR && Math.hypot(f.vx, f.vy) > 260 && f.x > 0 && f.x < app.doc.w) {
        shot('buzzby', f.x, clamp(0.35 + best * 0.4, 0, 0.8), R(0.9, 1.15)); buzzbyT = R(5, 14);
      } else buzzbyT = 0.4;
    }
  }

  const api = {
    list,
    alive() { let n = 0; for (let i = 0; i < list.length; i++) if (list[i].mode !== DEAD) n++; return n; },
    update(dt) {
      if ((scanT -= dt) <= 0) { scan(); scanT = 0.5; }
      readPointer(dt);
      arrivals(dt);
      natural = 0;
      if (!list.length) { if (buzz) sound(dt); return; }
      dodgeDroplets();
      const w = app.doc.w, h = app.doc.h;
      for (let i = list.length - 1; i >= 0; i--) {
        const f = list[i];
        f.age += dt; f.actAge += dt; f.dodge -= dt; f.patience -= dt;
        if (f.mode === DEAD) { tumble(f, dt); if (f.goalT > 1.5) { drop(i); continue; } }
        else {
          if (f.mode === AIR) fly(f, i, dt); else walk(f, i, dt);
          if (f.goal === LEAVE) {
            if (f.x < -45 || f.y < -45 || f.x > w + 45 || f.y > h + 45 || f.goalT > 20) { drop(i); continue; }
          } else {
            if (!f.summoned) natural++;
            // nothing left to smell: each one gives up in its own time. Summoned ones came for you and stay a while.
            if (!owed && !f.summoned && peak < SMELL_OFF) f.patience = Math.min(f.patience, R(1, 6));
            if (f.patience <= 0) leave(f);
          }
        }
        updatePose(f, dt);
      }
      sound(dt);
    },
    draw(ctx, px) {
      const w = app.doc.w + 40, h = app.doc.h + 40;
      for (let i = 0; i < list.length; i++) { const f = list[i]; if (f.x > -80 && f.y > -80 && f.x < w && f.y < h) drawFlyShadow(ctx, f); }
      for (let p = 0; p < 2; p++) for (let i = 0; i < list.length; i++) { // walkers under flyers
        const f = list[i];
        if ((f.mode === AIR) === (p === 1) && f.x > -40 && f.y > -40 && f.x < w && f.y < h) drawFly(ctx, f, px);
      }
    },
    summon(x, y, count) {
      const w = app.doc.w, h = app.doc.h;
      x = clamp(num(x, w / 2), 10, w - 10); y = clamp(num(y, h / 2), 10, h - 10);
      const n = Math.min(Math.round(num(count, 1, 0, MAX_FLIES)), MAX_FLIES - api.alive());
      if (n <= 0) return 0;
      const side = {};
      edgePoint(side, 0);
      for (let i = 0; i < n; i++) {
        // two streams from different edges, strung out so they do not appear all at once
        if (i === n >> 1) edgePoint(side, 0);
        const back = 30 + i * 22 + R(0, 60), a = Math.atan2(side.y - y, side.x - x) + R(-0.12, 0.12);
        spawn(side.x + Math.cos(a) * back + R(-30, 30), side.y + Math.sin(a) * back + R(-30, 30), x, y, true);
      }
      return n;
    },
    scare(x, y, radius) {
      for (let i = 0; i < list.length; i++) {
        const f = list[i], dx = f.x - x, dy = f.y - y;
        if (f.mode !== DEAD && dx * dx + dy * dy < radius * radius) startle(f, x, y);
      }
    },
    /** moving air or a hand: flying flies get carried along */
    gust(x, y, radius, dvx, dvy) {
      for (let i = 0; i < list.length; i++) {
        const f = list[i];
        if (f.mode !== AIR) continue;
        const d = Math.hypot(f.x - x, f.y - y);
        if (d < radius) { const k = 1 - d / radius; f.vx += dvx * k; f.vy += dvy * k; }
      }
    },
    scareAll() { for (let i = 0; i < list.length; i++) { const f = list[i]; startle(f, f.x + R(-9, 9), f.y + R(-9, 9)); } },
    removeAt(x, y, radius) {
      let n = 0;
      for (let i = 0; i < list.length; i++) {
        const f = list[i], r = radius + f.len * 0.3, dx = f.x - x, dy = f.y - y;
        if (f.mode !== DEAD && f.z < 14 && dx * dx + dy * dy < r * r) { swat(f, dx * 6, dy * 6); n++; }
      }
      return n;
    },
    fleeAll() {
      flushing = true; owed = 0; sitT = 0;
      for (let i = 0; i < list.length; i++) if (list[i].mode !== DEAD) { leave(list[i]); list[i].patience = -1; }
    },
    calmDown() { flushing = false; },
    /** a clean sheet: nobody stays */
    clear() {
      while (list.length) drop(list.length - 1);
      sitT = 0; nextT = 0; owed = 0; scanT = 0; peak = 0; natural = 0; flushing = false; firstDelay = R(39, 44);
      if (buzz) { if (buzz.stop) buzz.stop(); buzz = null; }
    },
    bringBack(n) { owed = Math.round(num(n, 0, 0, MAX_NATURAL + 3)); nextT = 1.2; if (owed) sitT = firstDelay; scanT = 0; },
  };
  return api;
}
