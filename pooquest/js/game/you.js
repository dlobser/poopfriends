// You: walking, the gut, jumping, being hit, suits and the pack (CONTRACT.md 3.2, 3.3).
import { PLAYER, GUT, POOPS, POOP_IDS, RECIPES, FRUIT, SUITS, UPGRADES, HOME, THINGS, AREAS } from '../core/catalog.js';
import { T } from './tune.js';
import { wet, keepDry, pushOut, clampTo, enter, solidOf, gap } from './world.js';
import { CREW } from '../core/catalog.js';
import { firePoop } from './shots.js';
import { strike } from './beasts.js';
import { fall } from './trip.js';

export const newPlayer = () => ({ x: 0, y: 0, vx: 0, vy: 0, dirX: 0, dirY: 1, face: 1, moving: false, z: 0, jumpT: -1, r: PLAYER.r,
  hp: PLAYER.hp, hpMax: PLAYER.hp, safe: 0, hurtT: 99, out: 0,
  gut: Object.fromEntries(POOP_IDS.map((id) => [id, 0])), gutN: 0, gutCap: UPGRADES.belly.cap[0], sel: POOP_IDS[0], cool: 0,
  hungry: true, fat: 0, swim: false, slowed: false, suit: null, blown: 0, suits: [], pack: [], packCap: 0, basket: {}, corn: 0, prompt: null, tip: null });

/* ---- the gut */
export function tally(p) { p.gutN = POOP_IDS.reduce((n, id) => n + p.gut[id], 0); p.hungry = p.gutN === 0; p.fat = Math.min(1, p.gutN / p.gutCap); }
export const nextKind = (p) => { const i = POOP_IDS.indexOf(p.sel); for (let k = 1; k <= POOP_IDS.length; k++) { const id = POOP_IDS[(i + k) % POOP_IDS.length]; if (p.gut[id] > 0) return id; } return p.sel; };
/** One load gone. The last of the selected kind: on to one you have. */
export function spend(g, id) {
  const p = g.game.player; p.gut[id]--; tally(p);
  if (!p.gut[p.sel]) p.sel = nextKind(p);
  if (p.hungry) g.emit('hungry', p.x, p.y);
}
const plainest = (p) => POOP_IDS.find((id) => p.gut[id] > 0);
/** n loads gone, the plainest first. */
export const burn = (g, n) => { for (let i = 0; i < n; i++) spend(g, plainest(g.game.player)); };
/** How many of a food (or fruit) fit. */
export const room = (p, F) => Math.floor((p.gutCap - p.gutN) / F.loads);
/** Eat up to n of a food or fruit; -> how many fitted. */
export function swallow(g, food, n) {
  const p = g.game.player, R = RECIPES[food] || FRUIT[food]; n = Math.max(0, Math.min(Math.floor(n), room(p, R)));
  if (n) {
    p.gut[R.poop] += n * R.loads; tally(p); if (!p.gut[p.sel]) p.sel = R.poop;
    g.count('eaten', n); g.count(`ate.${food}`, n); g.emit('eat', p.x, p.y, { food, n });
  } else g.nope('room');
  if (!n || p.gutN >= p.gutCap) g.emit('full', p.x, p.y);
  return n;
}

/* ---- being hit */
export function hurt(g, dmg, fromX, fromY, knock = PLAYER.knock) {
  const p = g.game.player; if (g.god || p.safe > 0 || p.out > 0) return false;
  const dx = p.x - fromX, dy = p.y - fromY, l = Math.hypot(dx, dy);
  g.kx = (l ? dx / l : 0) * knock; g.ky = (l ? dy / l : 1) * knock;
  p.hp = Math.max(0, p.hp - dmg); p.safe = PLAYER.safe; p.hurtT = 0;
  g.emit('hurt', p.x, p.y, { dmg });
  if (p.hp <= 0) { p.out = PLAYER.outSecs; p.jumpT = -1; p.z = 0; g.count('out'); g.emit('out', p.x, p.y); }
  return true;
}
function wakeAtHome(g) {
  const p = g.game.player, from = g.game.area;
  p.out = 0; p.hp = p.hpMax; p.basket = {}; p.suit = null; p.blown = 0; p.safe = PLAYER.safe;
  enter(g, HOME, null, from); g.emit('home', p.x, p.y);
}

/* ---- suits. A worn suit keeps its slot in the pack */
export function takeOff(g) {
  const p = g.game.player, suit = p.suit; if (!suit) return;
  p.suit = null; p.blown = 0; g.emit('strip', p.x, p.y, { suit });
  if (p.swim) { keepDry(g, p); p.swim = false; }
}
export function change(g, id) {
  const p = g.game.player, stuck = g.game.water.length && p.hungry && g.game.islands.some((E) => Math.hypot((p.x - E[0]) / E[2], (p.y - E[1]) / E[3]) < 1.1);      // an empty gut must not strand you on an island
  if (g.game.area !== HOME && !stuck) {
    if (p.gutN < GUT.suit) return g.nope('load');
    burn(g, GUT.suit);
  }
  if (p.suit === id) { takeOff(g); return true; }
  p.suit = id; p.blown = 0; g.emit('wear', p.x, p.y, { suit: id });
  if (p.swim && !SUITS[id].swim) { keepDry(g, p); p.swim = false; }
  return true;
}

/** The big one flicks its tail: a long way up, and down at its area's `over`. On the way nothing stops you. */
export function fling(g) {
  const p = g.game.player, [x, y] = AREAS[g.game.area].over; p.jumpT = 0; g.hop = 3; g.fly = { x: (x - p.x) / T.flingSecs, y: (y - p.y) / T.flingSecs }; g.emit('fling', p.x, p.y); return true;
}

/* ---- a step */
export function stepYou(g, dt) {
  const { game } = g, p = game.player, want = g.want;
  p.safe = Math.max(0, p.safe - dt); p.cool = Math.max(0, p.cool - dt); p.blown = Math.max(0, p.blown - dt); p.hurtT += dt;
  g.want = { poop: false, jump: false };
  const fade = Math.exp(-dt * T.knockFade * g.gravity ** 0.5); g.kx *= fade; g.ky *= fade;
  if (p.out > 0) { p.out -= dt; p.vx = p.vy = 0; p.moving = false; if (p.out <= 0) wakeAtHome(g); return; }

  const air = p.jumpT >= 0, flung = air && g.hop === 3; if (flung) { g.mx = g.fly.x / 1e3; g.my = g.fly.y / 1e3; } const m = Math.hypot(g.mx, g.my);
  p.moving = m > 0.05;
  if (p.moving) { p.dirX = g.mx / m; p.dirY = g.my / m; if (Math.abs(p.dirX) > 0.2) p.face = p.dirX < 0 ? -1 : 1; }
  let slow = 1;
  if (!air) for (const z of game.zones) if (z.kind === 'pat' && !z.mine && Math.hypot(z.x - p.x, z.y - p.y) < z.r) slow = Math.min(slow, z.slow);
  p.slowed = slow < 1;
  const speed = PLAYER.speed * (p.hungry ? PLAYER.hungry : 1) * (p.swim ? PLAYER.swim : 1) * UPGRADES.boots.speed[game.up.boots] * ((p.suit && SUITS[p.suit].speed) || 1) * slow, x0 = p.x, y0 = p.y;
  p.x += (g.mx * speed + g.kx) * dt; p.y += (g.my * speed + g.ky) * dt;
  if (flung) { p.x = x0 + g.fly.x * dt; p.y = y0 + g.fly.y * dt; g.mx = g.my = 0; }
  if (!air) for (const a of game.animals) {      // soft: you squeeze past, they give a little
    const dx = p.x - a.x, dy = p.y - a.y, R = p.r + a.r, d = Math.hypot(dx, dy) || 1; if (d >= R) continue;
    const q = (R - d) / d; p.x += dx * q * Math.min(1, dt * 14); p.y += dy * q * Math.min(1, dt * 14); a.x -= dx * q * Math.min(1, dt * 3); a.y -= dy * q * Math.min(1, dt * 3);
  }
  if (!flung) pushOut(g, p, p.r); clampTo(g, p, p.r); if (!g.suitSwims()) keepDry(g, p);
  p.swim = wet(g, p.x, p.y);
  p.vx = (p.x - x0) / dt; p.vy = (p.y - y0) / dt;

  if (game.area !== HOME && !g.god && !p.hungry && p.moving) {      // walking it off
    g.walked += Math.min(Math.hypot(p.x - x0, p.y - y0), m * speed * dt);
    const far = GUT.walk * g.bonus('walk');
    if (g.walked >= far) { g.walked -= far; const id = plainest(p); g.emit('burn', p.x, p.y, { poop: id }); spend(g, id); }
  }

  const heal = game.crew.doctor && CREW.doctor.heal;      // the Doctor's plasters
  if (heal && p.hp < p.hpMax) { g.healT += dt; if (g.healT >= heal) { g.healT = 0; p.hp++; g.emit('heal', p.x, p.y); } } else g.healT = 0;

  if (want.poop && p.cool <= 0) {
    if (p.gut[p.sel] > 0) { const id = p.sel; p.cool = POOPS[id].cd; firePoop(g, id); g.count('pooped'); spend(g, id); } else g.nope('load');
  }
  if (want.jump && !air && !p.swim) { p.jumpT = 0; g.hop = 1; g.emit('jump', p.x, p.y); }
  else if (air) {
    const J = PLAYER.jump, up = g.gravity ** -T.hang, secs = flung ? T.flingSecs : J.secs * up * (g.hop === 1 ? 1 : T.fatHop); p.jumpT += dt;      // less pull: longer in the air, higher, and so further
    const u = p.jumpT / secs; p.z = u < 1 ? 4 * (flung ? T.flingHigh : J.high * up * (g.hop === 1 ? 1 : J.bounce)) * u * (1 - u) : 0;
    if (u >= 1) {
      p.jumpT = -1;
      let hit = null, best = Infinity;
      if (g.hop === 1) for (const a of game.animals) { const d = Math.hypot(a.x - p.x, a.y - p.y) - a.r; if (a.state !== 'dazed' && d < J.stompR && d < best) { best = d; hit = a; } }
      if (hit) { hit.biteT = 1; g.emit('stomp', hit.x, hit.y, { animal: hit.kind, uid: hit.uid }); strike(g, hit, 1, 'stomp', true); g.hop = 2; p.jumpT = 0; } else g.emit('land', p.x, p.y);
    }
  }

  if (p.jumpT < 0 && p.out <= 0 && g.pits.length) { fall(g, hurt); if (p.out > 0) return; }

  p.prompt = null;
  for (const t of game.things) { const K = THINGS[t.kind]; if (K.prompt && gap(solidOf(t), p.x, p.y) <= T.prompt) p.prompt = K.prompt; }
  const rides = p.suit && SUITS[p.suit].rides, over = AREAS[game.area].over;
  if (rides && over && p.jumpT < 0 && Math.hypot(p.x - over[0], p.y - over[1]) > T.inRing && game.animals.some((a) => a.kind === rides && Math.hypot(a.x - p.x, a.y - p.y) < a.r + p.r + T.prompt)) p.prompt = 'ride';
  const e = game.exits.find((q) => p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h);
  if (e) enter(g, e.to, e.at, game.area);
}
