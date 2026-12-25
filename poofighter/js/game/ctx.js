// game.ctx: the only door through which abilities and the bot touch the game.
import * as catalog from '../core/catalog.js';
import { buttOf } from './butt.js';
import { makeLoad } from './moves.js';
import { clamp, num } from './util.js';

export function createCtx(G) {
  const { state, T } = G;

  /** End whatever the fighter was doing (its load stays inside, its ability goes on cooldown). */
  G.interrupt = (p) => { G.moves.end(p); G.abilities.stop(p); p.forcePose = ''; };

  G.stun = (o, s) => {
    if (!(s > 0) || state.phase !== 'play' || G.helpless(o) || o.invuln > 0 || o.int.stunImm > 0 || o.flags.armor || o.flags.unstoppable) return false;
    G.interrupt(o);
    o.stun = Math.min(1.5, s); o.int.stunPose = '';
    G.emit({ type: 'stun', p: o.i });
    G.fx('stars', o.x, o.y - o.h, { owner: o.i, life: o.stun });
    return true;
  };

  G.knock = (o, vx, vy, { stun = 0, pose = 'hit' } = {}) => {
    if (o.flags.armor || o.flags.unstoppable || o.int.isBuried || o.invuln > 0) return;
    const w = o.char.weight;
    vx = num(vx) / w; vy = num(vy) / w;
    o.vx = clamp(o.vx + vx, -1500, 1500);
    if (vy) o.vy = clamp((o.vy > 0 && vy < 0 ? 0 : o.vy) + vy, -1500, 1500);
    if (vy < 0) G.leaveGround(o);
    o.int.knockT = 0.22; o.int.jumping = false;
    if (pose === 'hit') o.int.hitT = T.hit.pose;
    if (stun > 0 && G.stun(o, stun)) o.int.stunPose = pose === 'slip' ? 'slip' : '';
    else if (o.move && o.move.id !== 'bomb') G.moves.end(o);
  };

  G.blast = (x, y, radius, strength, { by = null, players = true, boulders = true, lift = 0.6 } = {}) => {
    x = num(x); y = num(y); radius = num(radius); strength = num(strength); lift = num(lift);
    if (!(radius > 0)) return;
    G.app.sim.radial(x, y, radius, strength);
    const fall = (d) => 1 - 0.6 * Math.min(1, d / radius);
    if (players) for (const o of state.players) {
      if (o === by) continue;
      const dx = o.x - x, dy = o.y - o.h * 0.5 - y, d = Math.hypot(dx, dy) || 1;
      if (d > radius + o.w * 0.4) continue;
      const f = strength * fall(d);
      G.knock(o, dx / d * f, Math.min(0, dy / d * f * 0.5) - f * lift);
      if (by) o.lastHitBy = by.i;
    }
    if (boulders) for (const b of state.boulders) {
      const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy) || 1;
      if (d > radius + b.r) continue;
      const f = strength * fall(d) / G.boulders.mass(b);
      b.vx += dx / d * f; b.vy += Math.min(0, dy / d * f * 0.5) - f * lift;
      if (by) b.owner = by.i;
    }
  };

  return {
    app: G.app, state, rng: G.rng, catalog, TUNING: T,
    get sim() { return G.app.sim; },
    get gas() { return G.app.gas; },
    enemy: (p) => state.players[1 - p.i],
    canAct: (p) => state.phase === 'play' && !G.helpless(p),
    newShot: (p, o) => G.scoring.newShot(p, o),
    emit: (p, o) => G.poo.emit(p, o),
    boulder: (p, o) => G.boulders.add(p, o),
    cloud: (p, o) => G.clouds.add(p, o),
    blast: G.blast,
    knock: G.knock,
    stun: G.stun,
    dump(o) {
      const load = o.gut[0], R = catalog.POO.boulder.r;
      if (!load) return false;
      G.moves.end(o);
      G.emit({ type: 'poop', p: o.i, move: 'squat', kind: load.poo, on: true });
      if (load.poo === 'gas') G.clouds.add(null, { x: o.x, y: o.y - 40, color: load.color });
      else if (load.poo === 'boulder') G.boulders.add(null, { x: o.x - o.facing * (o.char.size[0] * 0.4 + R), y: o.y - R, r: R, color: load.color, fx: load.fx }).maker = o.i;
      else G.poo.spillLoad(load, { mode: 'dump', x: o.x, y: o.y, owner: -1, shot: 0, ignore: o.i, time: 0.2 });
      load.left = 0;
      G.moves.finishLoad(o);
      G.emit({ type: 'poop', p: o.i, move: 'squat', kind: load.poo, on: false });
      return true;
    },
    give(p, foodId) {
      const load = makeLoad(foodId);
      if (!load || p.gut.length >= p.char.gut) return false;
      p.gut.push(load);
      return true;
    },
    addScore: (p, points, o) => G.scoring.add(p, points, o),
    popup: G.popup, fx: G.fx, sound: G.sound, shake: G.shake,
    groundBelow(x, y) {
      let best = T.level.floorY;
      for (const s of state.level.platforms) if (x >= s.x && x <= s.x + s.w && s.y >= y - 1 && s.y < best) best = s.y;
      return best;
    },
    platformAt(x, y) {
      for (const s of state.level.platforms) if (x >= s.x && x <= s.x + s.w && y >= s.y - 8 && y <= s.y + s.h) return s;
      return null;
    },
    buttOf,
  };
}
