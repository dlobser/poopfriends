// The animals (CONTRACT.md 3.4): grazing, minding you, and what each `ai` does about it.
import { AREAS, BEASTS, SUITS, BLOWN } from '../core/catalog.js';
import { T } from './tune.js';
import { wet, keepDry, pushOut, clampTo, blocked, smash } from './world.js';
import { throwPie, squirt, trail, dropLoot } from './shots.js';
import { hurt } from './you.js';

export function placeHerds(g) {
  const { game } = g;
  for (const H of AREAS[game.area].herds) for (let i = 0; i < H.n; i++) {
    const B = BEASTS[H.kind], at = { x: H.x, y: H.y };
    for (let k = 0; k < 30 && !B.up; k++) {
      const a = g.rng() * 6.283, d = Math.sqrt(g.rng()) * H.r;
      at.x = H.x + Math.cos(a) * d; at.y = H.y + Math.sin(a) * d; clampTo(g, at, B.r);
      if (!blocked(g, at.x, at.y, B.r) && (B.swims || !wet(g, at.x, at.y, T.shore)) && !game.animals.some((b) => Math.hypot(b.x - at.x, b.y - at.y) < b.r + B.r)) break;
    }
    game.animals.push({ uid: ++g.uid, kind: H.kind, x: at.x, y: at.y, vx: 0, vy: 0, r: B.r, face: g.rng() < 0.5 ? -1 : 1, state: 'calm', stateT: 0, aim: 0,
      up: B.up || 0, hits: B.hits, hitT: 99, mad: 0, slowed: false, swim: wet(g, at.x, at.y), vis: null,
      home: at, herd: H, to: null, wait: g.rng() * 4, dropT: 2, rest: 0, biteT: 0, wx: 0, wy: 0 });      // the rules' own: where it grazes, its timers, where it wants to go
  }
}

const set = (a, state) => { a.state = state; a.stateT = 0; };
const go = (a, dx, dy, speed) => { const l = Math.hypot(dx, dy) || 1; a.wx = dx / l * speed; a.wy = dy / l * speed; };
const tell = (g, a, type) => g.emit(type, a.x, a.y, { animal: a.kind, uid: a.uid });

function minds(g, a, B, d) {
  const p = g.game.player;
  if (g.calm || p.out > 0) return false;
  if (a.mad > 0) return true;
  return d < B.see && !(p.suit && p.blown <= 0 && SUITS[p.suit].calm.includes(a.kind));
}
function graze(g, a, B, dt) {
  a.wait -= dt;
  if (!a.to && a.wait <= 0) { const q = g.rng() * 6.283, r = g.rng() * T.roam; a.to = { x: a.home.x + Math.cos(q) * r, y: a.home.y + Math.sin(q) * r }; a.wait = 8; }
  if (!a.to) return;
  const dx = a.to.x - a.x, dy = a.to.y - a.y, d = Math.hypot(dx, dy);
  if (d < 12 || (a.wait <= 0 && d < T.roam * 2)) { a.to = null; a.wait = 1.5 + g.rng() * 4; return; }      // there, or something is in the way
  go(a, dx, dy, B.speed * T.amble);
}

const AI = {
  shy(g, a, B, d, dx, dy, mind, dt) {
    if (a.state !== 'flee') { if (mind) { set(a, 'flee'); tell(g, a, 'flee'); } else return graze(g, a, B, dt); }
    if (d > B.see * T.fleeTo || (!mind && a.stateT > 1 && d > B.see)) { set(a, 'calm'); a.to = null; a.wait = 1; return; }
    const hx = a.herd.x - a.x, hy = a.herd.y - a.y, h = Math.hypot(hx, hy) || 1, back = (h / B.leash) ** 2 * 1.2;      // the further out, the more it curves back
    go(a, -dx / (d || 1) + hx / h * back, -dy / (d || 1) + hy / h * back, B.speed);
  },
  lob(g, a, B, d, dx, dy, mind, dt) {
    if (a.state === 'calm') { if (!mind) return graze(g, a, B, dt); set(a, 'alert'); a.wait = T.alert; tell(g, a, 'alert'); }
    if (!mind && a.state !== 'act') { set(a, 'calm'); a.to = null; a.wait = 1; return; }
    a.aim = Math.atan2(dy, dx);
    if (a.state === 'alert') {
      a.face = dx < 0 ? -1 : 1; a.wait -= dt;
      if (a.wait <= 0) { set(a, 'wind'); tell(g, a, 'wind'); }
    }
    if (a.state === 'wind') {
      a.face = dx < 0 ? 1 : -1;      // her rear to you
      if (a.stateT >= B.lob.wind) { set(a, 'act'); throwPie(g, a, B.lob); tell(g, a, 'lob'); }
    } else if (a.state === 'act' && a.stateT >= T.act) { set(a, 'alert'); a.wait = B.lob.every; }
  },
  chase(g, a, B, d, dx, dy, mind, dt) {
    if (a.state === 'calm') { if (!mind || a.rest > 0) return graze(g, a, B, dt); set(a, 'alert'); a.wait = B.squirt.every; tell(g, a, 'alert'); }
    if (!mind || Math.hypot(a.x - a.herd.x, a.y - a.herd.y) > B.leash) { set(a, 'calm'); a.rest = T.rest; a.to = { ...a.home }; a.wait = 8; return; }
    if (a.state !== 'act') { a.aim = Math.atan2(dy, dx); a.face = dx < 0 ? -1 : 1; }
    if (a.state === 'alert') { if (a.stateT >= T.alert) set(a, 'chase'); return; }
    if (a.state === 'wind') { if (a.stateT >= B.squirt.wind) { set(a, 'act'); squirt(g, a, B.squirt); tell(g, a, 'squirt'); } return; }
    if (a.state === 'act') { if (a.stateT >= T.act) { set(a, 'chase'); a.wait = B.squirt.every; } return; }
    const p = g.game.player, reach = a.r + p.r;
    if (d < reach + 10 && a.biteT <= 0 && p.z < T.duck && hurt(g, B.bite.dmg, a.x, a.y)) { a.biteT = B.bite.every; tell(g, a, 'bite'); return; }
    if (d > reach) go(a, dx, dy, B.speed);
    a.wait -= dt;
    if (a.wait <= 0 && d < B.squirt.range) { set(a, 'wind'); a.wx = a.wy = 0; tell(g, a, 'wind'); }
  },
  charge(g, a, B, d, dx, dy, mind, dt) {
    const Q = B.charge, p = g.game.player, far = Math.hypot(a.x - a.herd.x, a.y - a.herd.y) > B.leash;
    if (a.state === 'calm') { if (!mind || a.rest > 0 || far) return graze(g, a, B, dt); set(a, 'alert'); a.wait = T.alert; tell(g, a, 'alert'); }
    if (!mind && a.state !== 'chase') { set(a, 'calm'); a.to = { ...a.home }; a.wait = 8; return; }
    if (a.state === 'alert') { a.face = dx < 0 ? -1 : 1; if ((a.wait -= dt) <= 0) { set(a, 'wind'); tell(g, a, 'wind'); } return; }
    if (a.state === 'wind') { if (a.stateT < Q.wind * 0.75) { a.aim = Math.atan2(dy, dx); a.face = dx < 0 ? -1 : 1; } if (a.stateT >= Q.wind) { set(a, 'chase'); a.ran = 0; } return; }      // (the last moment it no longer follows you)
    if (a.state === 'act') { if (a.stateT >= T.act) { if (far) { set(a, 'calm'); a.rest = T.rest; a.to = { ...a.home }; a.wait = 8; } else { set(a, 'alert'); a.wait = Q.every; } } return; }
    // running: it cannot turn
    a.wx = Math.cos(a.aim) * Q.speed; a.wy = Math.sin(a.aim) * Q.speed;
    if (a.biteT <= 0 && d < a.r + p.r + 8 && p.z < T.duck && hurt(g, Q.dmg, a.x, a.y, Q.knock)) { a.biteT = 1; tell(g, a, 'bite'); }
    if (a.stateT > 0.25 && a.ran < Q.speed * T.crash) { const x = a.x + Math.cos(a.aim) * a.r, y = a.y + Math.sin(a.aim) * a.r; smash(g, x, y, 40, 'charge'); daze(g, a); return; }
    if (a.stateT >= Q.secs) { a.wx = a.wy = 0; set(a, 'act'); if (mind) { a.aim = Math.atan2(dy, dx); a.face = dx < 0 ? 1 : -1; squirt(g, a, B.squirt); tell(g, a, 'squirt'); } }      // past you: its rear is toward you
  },
  perch(g, a, B, d, dx, dy, mind, dt) {
    const p = g.game.player; if (d < a.r + p.r + 26 && p.moving) { daze(g, a); return; }      // you bumped its tree
    if (!mind) { if (a.state !== 'calm') set(a, 'calm'); return; }
    if (a.state === 'calm') { set(a, 'alert'); a.wait = T.alert; tell(g, a, 'alert'); }
    a.aim = Math.atan2(dy, dx); a.face = dx < 0 ? -1 : 1;
    if (a.state === 'alert') { if ((a.wait -= dt) <= 0) { set(a, 'wind'); tell(g, a, 'wind'); } }
    else if (a.state === 'wind') { if (a.stateT >= B.lob.wind) { set(a, 'act'); throwPie(g, a, B.lob); tell(g, a, 'lob'); } }
    else if (a.stateT >= T.act) { set(a, 'alert'); a.wait = B.lob.every; }
  },
  roll(g, a, B, d, dx, dy, mind, dt) {
    if (a.state === 'calm') { if (!mind) return graze(g, a, B, dt); set(a, 'alert'); a.wait = T.alert; tell(g, a, 'alert'); }
    if (!mind && a.state !== 'act') { set(a, 'calm'); a.to = { ...a.home }; a.wait = 8; return; }
    const p = g.game.player;
    if (a.state === 'alert' || a.state === 'chase') {
      a.face = dx < 0 ? -1 : 1; a.wait -= dt; const near = d < 170 && a.biteT <= 0 && Math.hypot(a.x - a.herd.x, a.y - a.herd.y) < B.leash;
      if (near !== (a.state === 'chase')) set(a, near ? 'chase' : 'alert');
      if (near) { go(a, dx, dy, B.speed * 2.6); if (d < a.r + p.r + 12 && p.z < T.duck && hurt(g, B.bite.dmg, a.x, a.y, B.bite.knock)) { a.biteT = B.bite.every; tell(g, a, 'bite'); } return; }      // too close: head down
      if (a.wait <= 0) { set(a, 'wind'); tell(g, a, 'wind'); } return;
    }
    if (a.state === 'wind') { a.aim = Math.atan2(dy, dx); a.face = dx < 0 ? 1 : -1; if (a.stateT >= B.squirt.wind) { set(a, 'act'); squirt(g, a, B.squirt); tell(g, a, 'squirt'); } }
    else if (a.stateT >= T.act) { set(a, 'alert'); a.wait = B.squirt.every; }
  },
  flock(g, a, B, d, dx, dy, mind, dt) {
    const p = g.game.player;
    if (a.state === 'calm') {
      if (!mind || a.rest > 0) return graze(g, a, { ...B, speed: 120 }, dt);
      for (const b of g.game.animals) if (b.herd === a.herd && b.state === 'calm' && Math.hypot(b.x - a.x, b.y - a.y) < T.flockCall) { set(b, 'alert'); b.rest = 0; b.wait = 0.5 + g.rng() * 0.15; }      // one sees you: they all know
      tell(g, a, 'alert');
    }
    if (a.state === 'alert') {
      a.face = dx < 0 ? -1 : 1; if ((a.wait -= dt) > 0) return; const hx = a.herd.x - p.x, hy = a.herd.y - p.y, h = Math.hypot(hx, hy);
      const q = h > B.leash ? Math.atan2(hy, hx) : Math.atan2(dy, dx); a.to = { x: p.x + Math.cos(q) * T.flockPast + (g.rng() - 0.5) * 160, y: p.y + Math.sin(q) * T.flockPast + (g.rng() - 0.5) * 160 }; clampTo(g, a.to, 60); a.wait = 0.3 + g.rng() * 0.5; set(a, 'chase'); return;      // through you and past; far from home, back that way
    }
    if (a.state === 'chase') {
      if (B.bite && d < a.r + p.r + 10 && a.biteT <= 0 && p.z < T.duck && mind && hurt(g, B.bite.dmg, a.x, a.y)) { a.biteT = B.bite.every; tell(g, a, 'bite'); }
      const x = a.to.x - a.x, y = a.to.y - a.y, was = a.wait; a.wait -= dt; if (was > 0 && a.wait <= 0) trail(g, a, B.trail);
      if (Math.hypot(x, y) < 30 || a.stateT > 2.4) { set(a, 'wind'); a.to = null; if (mind) tell(g, a, 'wind'); } else go(a, x, y, B.speed); return;
    }
    if (a.state === 'wind') { a.aim = Math.atan2(dy, dx); a.face = dx < 0 ? 1 : -1; if (a.stateT >= B.squirt.wind) { set(a, 'act'); if (mind) { squirt(g, a, B.squirt); tell(g, a, 'squirt'); } } return; }
    if (a.stateT >= T.act) { set(a, 'calm'); a.rest = B.squirt.every; a.to = null; a.wait = 0.5; }
  },
  /** walks about and does not care. Now and then one falls: on you if you are close, unless you are dressed as somebody it likes; else behind it */
  drop(g, a, B, d, dx, dy, mind, dt) {
    if (a.state === 'calm') { graze(g, a, B, dt); if (mind && (a.dropT -= dt) <= 0) { set(a, 'wind'); tell(g, a, 'wind'); } return; }
    if (a.state === 'wind') { if (a.stateT < B.lob.wind) return; const p = g.game.player, you = d < a.r + 200 && !(p.suit && SUITS[p.suit].rides === a.kind); set(a, 'act'); a.aim = a.face < 0 ? 0 : Math.PI; throwPie(g, a, B.lob, you ? p.x : a.x - a.face * (a.r + 110), you ? p.y : a.y + 30); tell(g, a, 'lob'); return; }
    if (a.stateT >= T.act) { set(a, 'calm'); a.to = null; a.wait = 1; a.dropT = B.lob.every; }
  },
};
/** the cloud of gas an animal stands in (or is about to), or for one that shuns it a light */
const smells = (g, a, B) => !B.tough && g.game.zones.find((z) => (z.kind === 'gas' || (z.kind === 'glow' && B.shuns === 'light')) && Math.hypot(z.x - a.x, z.y - a.y) < z.r + a.r * 0.5 + (a.state === 'flee' ? T.gasEdge : 0));

export function stepBeasts(g, dt) {
  const { game } = g, p = game.player, L = game.animals;
  for (const a of L) {
    const B = BEASTS[a.kind], x0 = a.x, y0 = a.y; let stink = null;
    a.stateT += dt; a.hitT += dt; a.mad = Math.max(0, a.mad - dt); a.rest = Math.max(0, a.rest - dt); a.biteT = Math.max(0, a.biteT - dt);
    a.wx = a.wy = 0;
    if (a.state === 'dazed') { if (a.stateT >= B.daze) { set(a, 'calm'); a.hits = B.hits; a.to = null; a.wait = 1; if (B.up) { a.up = B.up; a.x = a.home.x; a.y = a.home.y; } tell(g, a, 'wake'); } }
    else if ((stink = smells(g, a, B))) {      // nobody stands in that
      if (a.up) daze(g, a); else { if (a.state !== 'flee') { set(a, 'flee'); tell(g, a, 'flee'); } a.gassed = true; go(a, a.x - stink.x, a.y - stink.y, Math.max(B.speed, 170)); }
    } else if (a.gassed && B.ai !== 'shy') { a.gassed = false; set(a, 'calm'); a.to = null; a.wait = 1; a.rest = 1; }
    else { a.gassed = false; const dx = p.x - a.x, dy = p.y - a.y, d = Math.hypot(dx, dy); AI[B.ai](g, a, B, d, dx, dy, minds(g, a, B, d), dt); }
    let slow = 1;
    for (const z of game.zones) if (z.kind === 'pat' && z.mine && Math.hypot(z.x - a.x, z.y - a.y) < z.r) slow = Math.min(slow, z.slow);
    a.slowed = slow < 1;
    if (a.up) { a.vx = a.vy = 0; a.swim = false; continue; }      // up in its tree
    const k = Math.min(1, dt * 8);
    a.vx += (a.wx * slow - a.vx) * k; a.vy += (a.wy * slow - a.vy) * k;
    a.x += a.vx * dt; a.y += a.vy * dt;
    for (const b of L) {      // each shoves the other half way
      if (b === a || b.up) continue;
      const dx = a.x - b.x, dy = a.y - b.y, R = a.r + b.r, d2 = dx * dx + dy * dy;
      if (d2 < R * R) { const d = Math.sqrt(d2) || 1, q = (R - d) * 0.5 * Math.min(1, dt * 10) / d; a.x += dx * q; a.y += dy * q; b.x -= dx * q; b.y -= dy * q; }
    }
    for (const f of game.friends) { const dx = a.x - f.x, dy = a.y - f.y, R = a.r + p.r, d = Math.hypot(dx, dy) || 1; if (d < R) { a.x += dx / d * (R - d); a.y += dy / d * (R - d); } }      // nobody stands on a friend
    pushOut(g, a, a.r); if (!B.swims) keepDry(g, a); clampTo(g, a, a.r); if (a.state === 'chase') { const v = Math.hypot(a.x - x0, a.y - y0) / dt; a.ran = a.stateT < 0.2 ? 1e4 : v; }
    a.swim = wet(g, a.x, a.y);
    if ((a.state === 'calm' || a.state === 'flee' || a.state === 'chase') && Math.abs(a.x - x0) > 6 * dt && Math.abs(a.wx) > 6) a.face = a.wx < 0 ? -1 : 1;
  }
}

/** Something hit an animal. kind: a poop, 'stomp' or 'cowpie'. yours: it was you, and they notice who did it. */
export function strike(g, a, dmg, kind, yours) {
  if (a.state === 'dazed') return;
  const p = g.game.player;
  if (!BEASTS[a.kind].tough) a.hits -= dmg; a.hitT = 0;
  g.emit('hit', a.x, a.y, { animal: a.kind, uid: a.uid, kind, dmg });
  if (yours && p.suit && SUITS[p.suit].calm.includes(a.kind)) {
    if (p.blown <= 0) g.emit('blown', p.x, p.y);
    p.blown = BLOWN.secs;
    for (const b of g.game.animals) if (b.kind === a.kind && b.state !== 'dazed' && Math.hypot(b.x - a.x, b.y - a.y) <= BLOWN.r) { b.mad = BLOWN.secs; b.rest = 0; }
  }
  if (a.hits <= 0) daze(g, a);
}
export function daze(g, a) {
  if (a.state === 'dazed' || BEASTS[a.kind].tough) return;
  set(a, 'dazed'); if (a.up) { a.up = 0; a.y += 62; } a.hits = 0; a.mad = 0; a.vx = a.vy = 0;
  g.count('dazed'); tell(g, a, 'daze'); dropLoot(g, a, BEASTS[a.kind]);
}
