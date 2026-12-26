// The four things a bum can do. A move owns gut[0] while it runs; stopping early leaves the rest inside.
import { POO, FOOD_BY_ID } from '../core/catalog.js';
import { buttOf } from './butt.js';
import { clamp, DEG } from './util.js';

export function makeLoad(foodId) {
  const f = FOOD_BY_ID[foodId];
  if (!f || !f.poo) return null;
  // done, work, shot: private. particles out so far, straining done, the scoring budget
  return { food: f.id, poo: f.poo, color: f.color, fx: f.fx, mult: f.mult, left: 1, corn: !!f.corn, hot: !!f.hot, done: 0, work: 0, shot: 0 };
}

export function createMoves(G) {
  const { T, state } = G;
  const heavy = (load) => POO[load.poo].mat < 0;

  function newMove(p, id) {
    p.move = { id, t: 0, charge: 0, angle: T.lob.angle * DEG, firing: false, phase: '', done: false, acc: 0, strand: 0, burst: 0, after: 0, on: false, strain: false };
    p.int.tootT = 0;
    return p.move;
  }

  function strain(p, on) {
    if (p.move && p.move.strain !== on) { p.move.strain = on; G.emit({ type: 'strain', p: p.i, on }); }
  }
  function flow(p, on, kind) {
    const m = p.move;
    if (!m || m.on === on) return;
    m.on = on;
    if (kind) m.kind = kind;
    G.emit({ type: 'poop', p: p.i, move: m.id, kind: m.kind || '', on });
  }

  /** Start the load coming out: it gets its scoring budget the first time. */
  function open(p) {
    const load = p.gut[0], m = p.move;
    if (!load.shot) load.shot = G.scoring.newShot(p, { kind: load.poo, mult: load.mult, hot: load.hot, load: true });
    if (POO[load.poo].strand) m.strand = +G.app.sim.newStrand() || 0;
    m.firing = true; m.acc = 0.999;
    flow(p, true, load.poo);
  }

  function finishLoad(p) {
    p.gut.shift();
    state.stats[p.i].loads++;
  }

  function end(p) {
    if (!p.move) return;
    strain(p, false); flow(p, false);
    p.move = null; p.aim = null;
    p.int.moveCd = T.moveGap;
  }

  function toot(p) {
    p.int.tootT = T.tootTime; p.int.moveCd = T.tootTime * 0.6;
    G.emit({ type: 'toot', p: p.i });
    buttOf(p, p.butt);
    G.clouds.puff(p.butt.x, p.butt.y, p.butt.dx * 120, p.butt.dy * 60 - 20, 14, [0.62, 0.66, 0.35], 0.05);
  }

  /** Read the POOP key: start a move, wind it up, let it go. Runs only when the fighter can act. */
  function control(p, inp, dt) {
    const k = p.int, m = p.move;
    if (!m) {
      if (!(k.poopBuf > 0) || k.moveCd > 0 || p.ability) return;
      k.poopBuf = 0;
      const load = p.gut[0];
      if (!p.onGround && inp.down) {
        const s = newMove(p, 'slam');
        s.phase = 'hang'; p.vy = -90; p.vx *= T.slam.drift;
        if (!load) toot(p), k.tootT = 0;
        return;
      }
      if (!load) { toot(p); return; }
      if (p.onGround) {
        if (inp.down) {
          const o = k.ground;
          if (p.groundKind === 'fighter' && G.scoring.canHit(o)) { G.scoring.deposit(p, o); return; }
          newMove(p, 'squat');
          if (heavy(load)) strain(p, true); else open(p);
        } else {
          newMove(p, 'lob');
          strain(p, true);
        }
      } else {
        const b = newMove(p, 'bomb');
        if (p.vy > 0) p.vy *= T.bomb.catchFall;
        k.jumping = false;
        if (!heavy(load)) { b.burst = load.done + Math.ceil(POO[load.poo].count * T.bomb.burst); open(p); }
      }
      return;
    }
    m.t += dt;
    if (m.done) return;
    const load = p.gut[0];
    if (m.id === 'lob') {
      if (!m.firing) {
        const L = T.lob;
        m.charge = Math.min(1, m.t / L.chargeTime);
        const steer = (inp.up ? 1 : 0) - (inp.down ? 1 : 0);
        if (steer) m.manual = true;      // UP or DOWN: the swing stops and the arc is steered by hand
        if (m.manual) m.angle = clamp(m.angle + steer * L.angleRate * DEG * dt, L.angleMin * DEG, L.angleMax * DEG);
        else m.angle = (L.angleMin + (L.angleMax - L.angleMin) * (0.5 - 0.5 * Math.cos(Math.PI * m.t / L.sweep))) * DEG;   // flat, up to steep, and back
        if (!inp.poop || m.t > L.maxHold) {
          if (!load) { end(p); return; }
          strain(p, false); open(p);
        }
      } else if (inp.pressed.poop) { k.poopBuf = 0; end(p); }
    } else if (m.id === 'squat') {
      if (!inp.poop) end(p);
    } else if (m.id === 'bomb') {
      if (!inp.poop && load && !heavy(load) && load.done >= m.burst) end(p);
    }
  }

  /** After the body has moved and the bum is where it will be drawn: let it out. */
  function fire(p, dt) {
    const m = p.move;
    if (!m || !(dt > 0)) return;
    const load = p.gut[0];
    if (m.done) { if ((m.after -= dt) <= 0) end(p); return; }

    if (m.id === 'slam') {
      if (m.phase === 'hang') {
        if (m.t >= T.slam.hang) { m.phase = 'fall'; p.vy = T.slam.speed; }
      } else if (m.phase === 'fall' && p.onGround) landed(p, T.slam.speed); // something rose to meet the feet
      else if (m.phase === 'recover' && (m.after -= dt) <= 0) end(p);
      return;
    }
    if (!load) { end(p); return; }
    const kind = POO[load.poo], w = Math.pow(p.char.weight, T.recoilWeight);

    if (m.id === 'lob') {
      if (!p.onGround && p.int.airT > T.lob.airGrace) { end(p); return; }
      const L = T.lob, v = (L.speedMin + (L.speedMax - L.speedMin) * m.charge) * kind.speed;
      if (!m.firing) return;
      if (heavy(load)) { single(p, load, v); return; }
      const before = load.done;
      G.poo.pour(p, load, m, dt, kind.rate * L.rate, v, 0, 0);
      p.vx += p.facing * L.recoil * kind.recoil * (load.done - before) / kind.count / w;
      if (load.done >= kind.count) { flow(p, false); finishLoad(p); m.done = true; m.after = L.follow; p.aim = null; }
    } else if (m.id === 'squat') {
      if (!p.onGround) { end(p); return; }
      if (heavy(load)) {
        const need = load.poo === 'gas' ? T.squat.gasTime : T.squat.heavyTime;
        load.work += dt / need; load.left = Math.max(0, 1 - load.work);
        if (load.work >= 1) { strain(p, false); single(p, load, T.squat.speed); }
        return;
      }
      G.poo.pour(p, load, m, dt, kind.rate, T.squat.speed * kind.speed, 0, 0);
      if (load.done >= kind.count) { finishLoad(p); end(p); }
    } else if (m.id === 'bomb') {
      const B = T.bomb;
      if (heavy(load)) {
        load.work += dt / (load.poo === 'gas' ? 0.03 : B.heavyTime);
        if (load.work >= 1) single(p, load, B.speed * kind.speed);
        return;
      }
      const before = load.done, bursting = load.done < m.burst;
      const vy = Math.max(B.minDown - B.speed * kind.speed, p.vy); // never up through yourself
      G.poo.pour(p, load, m, dt, kind.rate * (bursting ? B.burstRate : 1), B.speed * kind.speed, p.vx, vy);
      kick(p, lift(p, kind) * (load.done - before) / kind.count);
      if (load.done >= kind.count) { finishLoad(p); end(p); }
    }
  }

  /** Upward push of a whole bombed load on this fighter. */
  const lift = (p, kind) => T.bomb.recoil * (T.bomb.recoilBase + (1 - T.bomb.recoilBase) * kind.recoil) / Math.pow(p.char.weight, T.recoilWeight);
  function kick(p, dv) {
    if (p.vy > -T.bomb.maxRise) p.vy = Math.max(-T.bomb.maxRise, p.vy - dv);
  }

  /** A boulder or a blast of gas: one thing, out in one go. */
  function single(p, load, v) {
    const m = p.move, b = p.butt, kind = POO[load.poo], w = Math.pow(p.char.weight, T.recoilWeight);
    if (!m.firing) open(p);
    if (load.hot) v *= T.hotSpeed;
    load.left = 0;
    if (load.poo === 'gas') {
      G.clouds.fart(p, b.x, b.y, b.dx, b.dy, load);
      if (m.id === 'lob') { p.vx += p.facing * T.gas.lobKick * (0.6 + 0.4 * m.charge) / w; p.vy = -220; G.leaveGround(p); }
      else { if (m.id === 'squat') G.leaveGround(p), p.vy = -T.gas.squatKick / w; else kick(p, lift(p, kind)); }
    } else {
      const r = kind.r, down = m.id !== 'lob';
      const x = m.id === 'squat' ? p.x - p.facing * (p.char.size[0] * 0.4 + r) : b.x;
      const y = m.id === 'squat' ? p.y - r : b.y + (down ? r * 0.6 : 0);
      G.boulders.add(p, { x, y, r, vx: down ? (m.id === 'bomb' ? p.vx : 0) : b.dx * v, vy: down ? (m.id === 'bomb' ? v + Math.max(0, p.vy) : 0) : b.dy * v, color: load.color, fx: load.fx, mult: load.mult });
      if (m.id === 'bomb') kick(p, lift(p, kind) * 0.7);
      if (m.id === 'lob') p.vx += p.facing * T.lob.recoil * kind.recoil / w;
    }
    flow(p, false); finishLoad(p);
    m.done = true; m.after = m.id === 'bomb' ? 0.12 : T.lob.follow;
  }

  /** The body touched down during a move. */
  function landed(p, v) {
    const m = p.move;
    if (m.id === 'bomb') { end(p); return; }
    if (m.id !== 'slam' || m.phase !== 'fall') return;
    m.phase = 'recover'; m.after = T.slam.recover;
    p.vx = 0;
    G.fx('slam', p.x, p.y, { r: 70, owner: p.i }); G.shake(T.shake.slam);
    G.app.sim.radial(p.x, p.y, 90, 420);
    const load = p.gut[0];
    if (!load) return;
    m.firing = true;
    if (!load.shot) load.shot = G.scoring.newShot(p, { kind: load.poo, mult: load.mult, hot: load.hot, load: true });
    flow(p, true, load.poo);
    if (load.poo === 'gas') G.clouds.fart(p, p.x, p.y - 10, 0, 1, load);
    else if (load.poo === 'boulder') G.boulders.add(p, { x: p.x - p.facing * (p.char.size[0] * 0.4 + POO.boulder.r), y: p.y - POO.boulder.r - 4, r: POO.boulder.r, vx: -p.facing * 420, vy: -260, color: load.color, fx: load.fx, mult: load.mult });
    else G.poo.spillLoad(load, { mode: 'splash', x: p.x, y: p.y, time: T.slam.splashTime, owner: p.i, shot: load.shot, ignore: p.i });
    load.left = 0;
    flow(p, false); finishLoad(p);
  }

  /** Bum meets head. true = handled (the slammer bounced off). */
  function slamHead(p, o) {
    if (o.int.isBuried) return false;
    G.shake(T.shake.slam);
    const hittable = G.scoring.canHit(o);
    if (hittable && p.gut[0]) G.scoring.deposit(p, o);
    else {
      if (hittable) { G.stun(o, T.slam.emptyStun); o.lastHitBy = p.i; }
      end(p);
    }
    p.vy = -T.slam.bounce; p.onGround = false; p.groundKind = ''; p.int.ground = null;
    p.int.airJumps = p.char.airJumps;
    return true;
  }

  function aim(p) {
    const m = p.move, load = p.gut[0];
    if (!m || m.id !== 'lob' || m.firing || m.done || !load) { p.aim = null; return; }
    const L = T.lob, v = (L.speedMin + (L.speedMax - L.speedMin) * m.charge) * POO[load.poo].speed * (load.hot ? T.hotSpeed : 1);
    if (!p.aim) p.aim = { x: 0, y: 0, vx: 0, vy: 0 };
    p.aim.x = p.butt.x; p.aim.y = p.butt.y; p.aim.vx = p.butt.dx * v; p.aim.vy = p.butt.dy * v;
  }

  return { control, fire, end, landed, slamHead, aim, finishLoad, toot };
}
