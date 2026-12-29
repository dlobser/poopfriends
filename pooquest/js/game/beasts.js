// The animals (CONTRACT.md 3.4): grazing, minding you, and what each `ai` does about it.
import { AREAS, BEASTS, SUITS, BLOWN } from '../core/catalog.js';
import { T } from './tune.js';
import { wet, keepDry, pushOut, clampTo, blocked } from './world.js';
import { throwPie, squirt, dropLoot } from './shots.js';
import { hurt } from './you.js';

export function placeHerds(g) {
  const { game } = g;
  for (const H of AREAS[game.area].herds) for (let i = 0; i < H.n; i++) {
    const B = BEASTS[H.kind], at = { x: H.x, y: H.y };
    for (let k = 0; k < 30; k++) {
      const a = g.rng() * 6.283, d = Math.sqrt(g.rng()) * H.r;
      at.x = H.x + Math.cos(a) * d; at.y = H.y + Math.sin(a) * d; clampTo(g, at, B.r);
      if (!blocked(g, at.x, at.y, B.r) && (B.swims || !wet(g, at.x, at.y, T.shore)) && !game.animals.some((b) => Math.hypot(b.x - at.x, b.y - at.y) < b.r + B.r)) break;
    }
    game.animals.push({ uid: ++g.uid, kind: H.kind, x: at.x, y: at.y, vx: 0, vy: 0, r: B.r, face: g.rng() < 0.5 ? -1 : 1, state: 'calm', stateT: 0, aim: 0,
      hits: B.hits, hitT: 99, mad: 0, slowed: false, swim: wet(g, at.x, at.y), vis: null,
      home: at, herd: H, to: null, wait: g.rng() * 4, rest: 0, biteT: 0, wx: 0, wy: 0 });      // the rules' own: where it grazes, its timers, where it wants to go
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
};

export function stepBeasts(g, dt) {
  const { game } = g, p = game.player, L = game.animals;
  for (const a of L) {
    const B = BEASTS[a.kind], x0 = a.x, y0 = a.y;
    a.stateT += dt; a.hitT += dt; a.mad = Math.max(0, a.mad - dt); a.rest = Math.max(0, a.rest - dt); a.biteT = Math.max(0, a.biteT - dt);
    a.wx = a.wy = 0;
    if (a.state === 'dazed') { if (a.stateT >= B.daze) { set(a, 'calm'); a.hits = B.hits; a.to = null; a.wait = 1; tell(g, a, 'wake'); } }
    else { const dx = p.x - a.x, dy = p.y - a.y, d = Math.hypot(dx, dy); AI[B.ai](g, a, B, d, dx, dy, minds(g, a, B, d), dt); }
    let slow = 1;
    for (const z of game.zones) if (z.kind === 'pat' && z.mine && Math.hypot(z.x - a.x, z.y - a.y) < z.r) slow = Math.min(slow, z.slow);
    a.slowed = slow < 1;
    const k = Math.min(1, dt * 8);
    a.vx += (a.wx * slow - a.vx) * k; a.vy += (a.wy * slow - a.vy) * k;
    a.x += a.vx * dt; a.y += a.vy * dt;
    for (const b of L) {      // each shoves the other half way
      if (b === a) continue;
      const dx = a.x - b.x, dy = a.y - b.y, R = a.r + b.r, d2 = dx * dx + dy * dy;
      if (d2 < R * R) { const d = Math.sqrt(d2) || 1, q = (R - d) * 0.5 * Math.min(1, dt * 10) / d; a.x += dx * q; a.y += dy * q; b.x -= dx * q; b.y -= dy * q; }
    }
    for (const f of game.friends) { const dx = a.x - f.x, dy = a.y - f.y, R = a.r + p.r, d = Math.hypot(dx, dy) || 1; if (d < R) { a.x += dx / d * (R - d); a.y += dy / d * (R - d); } }      // nobody stands on a friend
    pushOut(g, a, a.r); if (!B.swims) keepDry(g, a); clampTo(g, a, a.r);
    a.swim = wet(g, a.x, a.y);
    if ((a.state === 'calm' || a.state === 'flee' || a.state === 'chase') && Math.abs(a.x - x0) > 6 * dt && Math.abs(a.wx) > 6) a.face = a.wx < 0 ? -1 : 1;
  }
}

/** Something hit an animal. kind: a poop, 'stomp' or 'cowpie'. yours: it was you, and they notice who did it. */
export function strike(g, a, dmg, kind, yours) {
  if (a.state === 'dazed') return;
  const p = g.game.player;
  a.hits -= dmg; a.hitT = 0;
  g.emit('hit', a.x, a.y, { animal: a.kind, uid: a.uid, kind, dmg });
  if (yours && p.suit && SUITS[p.suit].calm.includes(a.kind)) {
    if (p.blown <= 0) g.emit('blown', p.x, p.y);
    p.blown = BLOWN.secs;
    for (const b of g.game.animals) if (b.kind === a.kind && b.state !== 'dazed' && Math.hypot(b.x - a.x, b.y - a.y) <= BLOWN.r) { b.mad = BLOWN.secs; b.rest = 0; }
  }
  if (a.hits <= 0) daze(g, a);
}
export function daze(g, a) {
  if (a.state === 'dazed') return;
  set(a, 'dazed'); a.hits = 0; a.mad = 0; a.vx = a.vy = 0;
  g.count('dazed'); tell(g, a, 'daze'); dropLoot(g, a, BEASTS[a.kind]);
}
