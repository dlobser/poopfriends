// The body: running, jumping, ledges, standing on things, wading, slipping, being knocked about.
// What the fighter does with its bum is in moves.js.
import { WORLD } from '../core/catalog.js';
import { clamp, num, toward } from './util.js';

const EMPTY = { left: false, right: false, up: false, down: false, poop: false, a: false, b: false, pressed: {}, released: {}, axisX: 0 };

export function makePlayer(i, char) {
  const p = {
    i, char, cpu: false,
    x: 0, y: 0, vx: 0, vy: 0, w: 0, h: 0, facing: 1,
    onGround: true, groundKind: 'platform',
    pose: 'idle', poseT: 0, forcePose: '',
    butt: { x: 0, y: 0, dx: 0, dy: 0 },
    gut: [], move: null, aim: null, score: 0,
    slime: 0, stun: 0, gross: 0, slip: 0, stuck: 0, buried: 0, dig: 0, squash: 0, invuln: 0,
    cd: [0, 0], ability: null,
    flags: { noControl: false, noGravity: false, armor: false, low: false, unstoppable: false, noSlip: false },
    speedMul: 1, lastHitBy: -1, hitFlash: 0, combo: 0,
    int: {},   // private to the game module
  };
  resetPlayer(p, char, 0, 0, 1);
  return p;
}

export function resetPlayer(p, char, x, y, facing) {
  p.char = char;
  p.x = x; p.y = y; p.vx = p.vy = 0; p.facing = facing;
  p.w = char.size[0]; p.h = char.size[1];
  p.onGround = true; p.groundKind = 'platform';
  p.pose = 'idle'; p.poseT = 0; p.forcePose = '';
  p.gut.length = 0; p.move = null; p.aim = null; p.score = 0;
  p.slime = p.stun = p.gross = p.slip = p.stuck = p.buried = p.dig = p.squash = p.invuln = 0;
  p.cd[0] = p.cd[1] = 0; p.ability = null;
  for (const k in p.flags) p.flags[k] = false;
  p.speedMul = 1; p.lastHitBy = -1; p.hitFlash = 0; p.combo = 0;
  p.int = {
    coyote: 0, jumpBuf: 0, poopBuf: 0, aBuf: 0, bBuf: 0, jumping: false, airJumps: char.airJumps,
    dropT: 0, dropY: 0, ground: null, airT: 0, footSpeed: 0,
    slipT: 0, slipCd: 0, landT: 0, tootT: 0, eatT: 0, hitT: 0, fullT: 0, knockT: 0, moveCd: 0, coughT: 0,
    stunImm: 0, buryImm: 0, isBuried: false, buryBy: -1, buryPaid: 0, resist: 0,
    strand: 0, strandT: 0, stunPose: '', comboT: 0, comboShot: 0,
    pend: { pts: 0, fresh: 0, n: 0, head: false, x: 0, y: 0, kind: '', by: -1, wait: 0 },
    fill: { dens: 0, stiff: 0, slip: 0, own: 0 }, film: { dens: 0, stiff: 0, slip: 0, own: 0 },
  };
}

export function createFighters(G) {
  const { T, state } = G;
  const M = T.move, R = T.terrain;

  const overFeet = (p, x0, x1) => p.x + p.w * M.footW > x0 && p.x - p.w * M.footW < x1;
  const other = (p) => state.players[1 - p.i];
  const helpless = (p) => p.stun > 0 || p.squash > 0 || p.int.isBuried || p.int.slipT > 0;
  G.helpless = helpless;

  /** y of a boulder's surface at x (cubes are flat on top), or Infinity beside it */
  function boulderTop(b, p) {
    const dx = Math.abs(p.x - b.x);
    if (b.kind === 'cube') return dx < b.r + p.w * M.footW ? b.y - b.r : Infinity;
    return dx < b.r * 0.85 ? b.y - Math.sqrt(b.r * b.r - dx * dx) : Infinity;
  }
  const headTop = (p, o) => (Math.abs(p.x - o.x) < (p.w + o.w) * T.body.headW && !G.passThrough(o) ? o.y - o.h : Infinity);

  function pile(p, from, to) {
    const hw = p.w * M.footW, y = G.app.sim.pileTop(p.x - hw, p.x + hw, from, to, R.pileDens, R.pileStiff);
    return typeof y === 'number' && y - y === 0 ? y : Infinity;
  }

  const hit = { y: Infinity, kind: '', ref: null };
  const take = (y, kind, ref) => { if (y < hit.y) { hit.y = y; hit.kind = kind; hit.ref = ref; } };

  /** What holds p up if its feet are at y (grounded: a little above or below still counts). */
  function supportAt(p, y) {
    hit.y = Infinity; hit.kind = ''; hit.ref = null;
    const drop = p.int.dropT > 0;
    for (const s of state.level.platforms) {
      if (Math.abs(s.y - y) < 6 && overFeet(p, s.x, s.x + s.w) && !(drop && s.oneWay && s.y === p.int.dropY)) take(s.y, 'platform', s);
    }
    for (const b of state.boulders) {
      const t = boulderTop(b, p);
      if (Math.abs(t - y) < 14 && !G.boulders.ghost(b, p.i)) take(t, 'boulder', b);
    }
    const o = other(p), ht = headTop(p, o);
    if (Math.abs(ht - y) < 12 && o.int.ground !== p) take(ht, 'fighter', o);
    if (!drop) {
      const t = pile(p, y - R.stepUp - 20, y + R.stepDown);
      if (t >= y - R.stepUp) take(t, 'pile', null);   // higher than that is a wall, not a step
    }
    return hit;
  }

  /** What the feet land on going down from y0 to y1. */
  function landing(p, y0, y1) {
    hit.y = Infinity; hit.kind = ''; hit.ref = null;
    const drop = p.int.dropT > 0;
    for (const s of state.level.platforms) {
      if (y0 <= s.y + 0.5 && y1 >= s.y && overFeet(p, s.x, s.x + s.w) && !(drop && s.oneWay && s.y === p.int.dropY)) take(s.y, 'platform', s);
    }
    for (const b of state.boulders) {
      const t = boulderTop(b, p);
      if (y0 <= t + 12 && y1 >= t && !G.boulders.ghost(b, p.i)) take(t, 'boulder', b);
    }
    const o = other(p), t = headTop(p, o);
    if (y0 <= t + 14 && y1 >= t && o.int.ground !== p) take(t, 'fighter', o);
    if (!drop) {
      const q = pile(p, y0 - 20, y1 + 1);
      if (q >= y0 - 14 && q <= y1) take(q, 'pile', null);
    }
    return hit;
  }

  function leaveGround(p) { p.onGround = false; p.groundKind = ''; p.int.ground = null; }
  G.leaveGround = leaveGround;

  function jump(p, air) {
    const k = p.int;
    p.vy = -p.char.jump * (air ? M.airJump : 1 - (p.flags.noSlip ? 0 : R.stuckJump * p.stuck));
    leaveGround(p);
    k.jumping = true; k.coyote = 0; k.jumpBuf = 0; k.airT = 0;
    G.emit({ type: 'jump', p: p.i, air });
    G.fx('dust', p.x, p.y, { r: air ? 18 : 26, owner: p.i });
  }

  function topSpeed(p) {
    const S = T.status, stuck = p.flags.noSlip || p.flags.unstoppable ? 0 : p.stuck;
    const k = (1 - S.slimeSlow * p.slime) * (p.gross > 0 ? 1 - S.grossSlow : 1) * (1 - R.stuckSlow * stuck);
    return p.char.speed * p.speedMul * Math.max(S.minSpeed, k) * (1 + (p.onGround && !p.flags.noSlip ? R.slipSpeed * p.slip : 0));
  }

  function timers(p, dt) {
    const k = p.int, S = T.status, dec = (v) => (v > dt ? v - dt : 0);
    const wasStun = p.stun > 0, wasFlat = p.squash > 0;
    p.stun = dec(p.stun); p.squash = dec(p.squash); p.invuln = dec(p.invuln); p.hitFlash = dec(p.hitFlash);
    if ((wasStun || wasFlat) && !(p.stun > 0) && !(p.squash > 0)) k.stunImm = S.stunImmune;
    p.gross = dec(p.gross);
    p.slime = Math.max(0, p.slime - dt / S.slimeTime);
    p.cd[0] = dec(p.cd[0]); p.cd[1] = dec(p.cd[1]);
    k.coyote = dec(k.coyote); k.jumpBuf = dec(k.jumpBuf); k.poopBuf = dec(k.poopBuf);
    k.aBuf = dec(k.aBuf); k.bBuf = dec(k.bBuf); k.dropT = dec(k.dropT);
    k.slipT = dec(k.slipT); k.slipCd = dec(k.slipCd); k.landT = dec(k.landT); k.tootT = dec(k.tootT);
    k.eatT = dec(k.eatT); k.hitT = dec(k.hitT); k.fullT = dec(k.fullT); k.knockT = dec(k.knockT);
    k.moveCd = dec(k.moveCd); k.stunImm = dec(k.stunImm); k.buryImm = dec(k.buryImm);
    k.comboT = dec(k.comboT); if (!(k.comboT > 0)) p.combo = 0;
    k.coughT = dec(k.coughT); k.strandT = dec(k.strandT);
    if (p.gross > 0 && !(k.coughT > 0)) { k.coughT = S.coughGap; G.emit({ type: 'cough', p: p.i }); }
  }

  /** What the poo under and around the legs does. */
  function terrain(p, dt) {
    const k = p.int, sim = G.app.sim, hw = p.w * 0.3;
    const own = (v) => (v * (p.i ? 1 : -1) > 0.3 ? R.ownStuck : 1);
    let stuck = 0, slip = 0;
    k.fill.dens = k.film.dens = 0;
    sim.boxFill(p.x - hw, p.y - p.char.size[1] * 0.3, p.x + hw, p.y - 1, k.fill);
    const f = k.fill, fd = num(f.dens);
    if (fd > R.stuckMin) stuck = clamp((fd - R.stuckMin) * R.stuckGain * (1 - num(f.stiff)) * (1 - num(f.slip)), 0, 1) * own(num(f.own));
    if (p.onGround && p.groundKind !== 'fighter') {
      sim.boxFill(p.x - hw, p.y - 16, p.x + hw, p.y - 1, k.film);
      slip = clamp(num(k.film.dens) / R.slipFull, 0, 1) * clamp(num(k.film.slip), 0, 1);
    }
    const e = Math.min(1, R.slipEase * dt);
    p.stuck = clamp(p.stuck + (stuck - p.stuck) * e, 0, 1);
    p.slip = clamp(p.slip + (slip - p.slip) * e, 0, 1);
  }

  function step(p, inp, dt) {
    const k = p.int, st = state.phase;
    timers(p, dt);
    terrain(p, dt);
    if (st !== 'play') inp = EMPTY;
    const P = inp.pressed;

    if (k.isBuried) G.burial.dig(p, P, dt);

    // an ability may own the body: a speed it wrote this step is left alone
    let vx0 = p.vx, driven = false;
    if (!helpless(p)) {
      if (P.a) k.aBuf = M.actionBuffer;
      if (P.b) k.bBuf = M.actionBuffer;
    }
    G.abilities.step(p, dt);
    driven = !!p.ability && p.vx !== vx0;

    const free = st === 'play' && !helpless(p) && !p.flags.noControl;
    const moveId = p.move ? p.move.id : '';
    if (free) {
      if (P.poop) k.poopBuf = M.actionBuffer;
      G.moves.control(p, inp, dt);
    }
    const m = p.move;
    const rooted = !!m && (m.id === 'lob' || m.id === 'squat');
    let axis = free ? inp.axisX : 0;

    // jump, drop, air jump
    if (free && P.up && !(m && m.id === 'lob' && !m.firing) && !(m && m.id === 'slam')) k.jumpBuf = M.jumpBuffer;
    if (free && k.jumpBuf > 0 && !(m && m.id === 'slam')) {
      if (p.onGround || k.coyote > 0) {
        const plat = inp.down && p.onGround ? dropThrough(p) : null;
        if (plat) {
          k.dropY = plat.y; k.dropT = M.dropTime; k.jumpBuf = 0; k.coyote = 0;
          leaveGround(p); p.vy = M.dropSpeed; k.jumping = false;
        } else if (!(m && m.id === 'squat' && inp.down)) {
          if (rooted) G.moves.end(p);
          jump(p, false);
        }
      } else if (k.airJumps > 0 && P.up) { k.airJumps--; jump(p, true); }
    }
    if (k.jumping && p.vy < 0 && !inp.up && free) { p.vy *= M.jumpCut; k.jumping = false; }
    if (p.vy >= 0) k.jumping = false;

    // sideways
    const max = topSpeed(p), slip = p.flags.noSlip ? 0 : p.slip;
    if (rooted && p.move) {
      if (axis && m.id === 'lob' && !m.firing) p.facing = axis;
      axis = 0;
    } else if (m && m.id === 'slam') axis = 0;
    else if (axis && free) {
      if (p.onGround && slip > R.fallSlip && axis * p.vx < 0 && Math.abs(p.vx) > R.fallSpeed * p.char.speed && !(k.slipCd > 0) && !p.ability) {
        k.slipT = R.fallTime; k.slipCd = R.fallAgain;
        G.moves.end(p);
        state.stats[p.i].slips++;
        G.emit({ type: 'slip', p: p.i });
        axis = 0;
      } else p.facing = axis;
    }
    if (!driven) {
      const loose = k.knockT > 0 ? 0.25 : 1;
      if (p.onGround) {
        const grip = 1 - R.slipAccel * slip, brake = 1 - R.slipFriction * slip;
        if (axis && Math.abs(p.vx) > max && axis * p.vx > 0) p.vx = toward(p.vx, axis * max, M.friction * 0.6 * brake * loose * dt);
        else if (axis) p.vx = toward(p.vx, axis * max, M.accel * grip * (axis * p.vx < 0 ? M.turn : 1) * loose * dt);
        else p.vx = toward(p.vx, 0, M.friction * brake * loose * dt);
      } else if (!(m && m.id === 'slam')) {
        if (axis && !(Math.abs(p.vx) > max && axis * p.vx > 0)) p.vx = toward(p.vx, axis * max, M.airAccel * loose * dt);
        else p.vx = toward(p.vx, 0, M.airFriction * loose * dt);
      }
    }
    // ploughing through poo costs speed: a wall of logs stops you
    if (k.resist > 0 && !p.flags.unstoppable) {
      p.vx *= 1 - R.resistMax * k.resist / (k.resist + R.resist * p.char.weight);
    }
    if (k.isBuried) p.vx = 0;

    // up and down
    if (!p.onGround && !p.flags.noGravity) {
      let g = M.gravity;
      if (k.jumping && p.vy < 0) g = M.riseGravity;
      else if (free && inp.down && p.vy > 0) g *= M.fastFall;
      if (m && m.id === 'bomb') g *= T.bomb.gravity;
      if (m && m.id === 'slam' && m.phase !== 'recover') g = 0;
      const lim = m && m.id === 'slam' ? T.slam.speed : M.maxFall;
      p.vy = Math.min(lim, p.vy + g * dt);
    }

    // sideways first, then down: walking off an edge starts the fall in the same step
    const carry = p.onGround && k.ground ? num(k.ground.vx) : 0;
    p.x += (p.vx + (p.groundKind === 'fighter' || p.groundKind === 'boulder' ? carry : 0)) * dt;
    const half = p.char.size[0] / 2;
    if (p.x < half) { p.x = half; if (p.vx < 0) p.vx = 0; }
    if (p.x > WORLD.w - half) { p.x = WORLD.w - half; if (p.vx > 0) p.vx = 0; }

    if (p.vy < 0 && p.onGround) leaveGround(p);
    if (p.onGround) {
      const s = supportAt(p, p.y);
      if (s.y === Infinity) {
        leaveGround(p); p.vy = Math.max(0, p.vy); k.coyote = M.coyote;
      } else {
        if (s.kind === 'pile') p.y = toward(p.y, s.y, (s.y < p.y ? R.climb : R.sink) * dt);
        else p.y = s.y;
        p.vy = 0; p.groundKind = s.kind; k.ground = s.ref;
      }
    }
    if (!p.onGround) {
      k.airT += dt;
      const y0 = p.y, y1 = p.y + p.vy * dt;
      p.y = y1;
      if (p.vy >= 0) {
        const s = landing(p, y0, y1);
        if (s.y < Infinity) land(p, s, y0);
      } else if (p.y - p.h < M.headroom) { p.y = M.headroom + p.h; p.vy = 0; }
    }
    if (p.onGround) { k.airT = 0; k.airJumps = p.char.airJumps; }

    // a NaN from anywhere must not live on
    if (!(p.x - p.x === 0 && p.y - p.y === 0 && p.vx - p.vx === 0 && p.vy - p.vy === 0) || p.y > WORLD.h + 200) {
      const s = state.level.spawns[p.i];
      p.x = s.x; p.y = s.y; p.vx = p.vy = 0;
    }
  }

  function land(p, s, y0) {
    const k = p.int, v = p.vy, kind = s.kind, ref = s.ref;
    if (p.move && p.move.id === 'slam' && p.move.phase === 'fall') {
      if (kind === 'fighter' && G.moves.slamHead(p, ref)) { p.y = ref.y - ref.h; return; }
    }
    p.y = kind === 'pile' ? Math.max(s.y, Math.min(y0, p.y)) : s.y;
    p.vy = 0; p.onGround = true; p.groundKind = kind; k.ground = ref; k.jumping = false;
    if (v > 200) G.emit({ type: 'land', p: p.i, speed: v });
    if (v > M.landDust) { k.landT = M.landPose; G.fx('dust', p.x, p.y, { r: 20 + v * 0.015, owner: p.i }); }
    if (p.move) G.moves.landed(p, v);
  }

  /** The one-way ledge under p (through a pile on it), or null on the floor. */
  function dropThrough(p) {
    if (p.groundKind !== 'platform' && p.groundKind !== 'pile') return null;
    let best = null;
    for (const s of state.level.platforms) {
      if (s.y >= p.y - 2 && s.y < p.y + 90 && overFeet(p, s.x, s.x + s.w) && (!best || s.y < best.y)) best = s;
    }
    return best && best.oneWay ? best : null;
  }

  /** Two fighters cannot stand in the same place, but nobody gets trapped. */
  function separate(dt) {
    const [a, b] = state.players;
    if (a.int.ground === b || b.int.ground === a) return;
    if (a.y - a.h > b.y || b.y - b.h > a.y) return;
    const need = (a.w + b.w) * 0.4, dx = b.x - a.x, over = need - Math.abs(dx);
    if (over <= 0) return;
    const dir = dx !== 0 ? Math.sign(dx) : 1, d = Math.min(over, over * T.body.pushApart * dt + 0.2);
    const wa = a.char.weight * (a.flags.unstoppable ? 8 : 1), wb = b.char.weight * (b.flags.unstoppable ? 8 : 1), s = wa + wb;
    const ha = a.char.size[0] / 2, hb = b.char.size[0] / 2;
    a.x = clamp(a.x - dir * d * wb / s, ha, WORLD.w - ha);
    b.x = clamp(b.x + dir * d * wa / s, hb, WORLD.w - hb);
  }

  function setPose(p) {
    const k = p.int, m = p.move, ph = state.phase;
    let s = 'idle';
    if (p.squash > 0) s = 'squashed';
    else if (k.isBuried) s = 'buried';
    else if (p.stun > 0) s = k.stunPose || 'stun';
    else if (k.slipT > 0) s = 'slip';
    else if (ph === 'over' && p.onGround && state.winner >= 0) s = state.winner === p.i ? 'win' : 'lose';
    else if (p.forcePose) s = p.forcePose;
    else if (m) s = m.id === 'lob' ? (m.firing || m.done ? 'lob' : 'strain') : m.id;
    else if (k.tootT > 0) s = 'toot';
    else if (k.hitT > 0) s = 'hit';
    else if (k.eatT > 0) s = 'eat';
    else if (!p.onGround) s = p.vy < 0 ? 'jump' : 'fall';
    else if (k.landT > 0) s = 'land';
    else if (Math.abs(p.vx) > 45) s = 'run';
    if (s !== p.pose) { p.pose = s; p.poseT = 0; }
    const B = T.body, f = p.flags.low || s === 'slide' ? B.slideH : s === 'squat' ? B.squatH : s === 'squashed' ? B.squashH : s === 'slip' ? B.slipH : 1;
    p.w = p.char.size[0]; p.h = p.char.size[1] * f;
  }

  return { step, separate, setPose, overFeet };
}
