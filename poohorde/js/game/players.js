// The friends: how they walk, what they leave, what hurts them, the Big One, getting each other up. And corn.
import { T, X } from './tune.js';

const ADD = { hp: 1, armor: 1, crit: 1, luck: 1, turfRegen: 1, revives: 1 };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function makePlayer(friend) {
  const A = T.ANIMALS[friend] || T.ANIMALS.rabbit, c = A.poo.color;
  const p = {
    friend: T.ANIMALS[friend] ? friend : 'rabbit', x: 0, y: 0, vx: 0, vy: 0, dirX: 1, dirY: 0, face: 1, moving: false, hp: 1, hpMax: 1, down: false, revive: 0, safe: 0, hurtT: 9, gut: 0, bigT: -1,
    weapons: [], foods: {}, stats: { ...T.STATS }, kills: 0, dealt: 0, painted: 0, color: (c[0] << 16) | (c[1] << 8) | c[2],
    mx: 0, my: 0, wantBig: false, plopD: 0, plopT: 0, usedRevives: 0, boost: 1, soaped: false, tickT: 0, zone: 0, ring: null, cornN: 0, bot: null, rerolls: T.GROW.rerolls,
  };
  restat(p); p.hp = p.hpMax; return p;
}
export const newWeapon = (id, level = 1) => ({ id, level, cool: 0, on: false, t: 0, phase: 0, ang: 0, tickT: 0, zone: null, jet: null, flies: [] });

export function restat(p) {
  const s = p.stats, perk = T.ANIMALS[p.friend].perk; Object.assign(s, T.STATS);
  for (const k in perk) if (ADD[k]) s[k] += perk[k]; else s[k] *= perk[k];
  for (const id in p.foods) { const f = T.FOODS[id], n = p.foods[id]; if (f) for (let i = 0; i < n; i++) { for (const k in f.add) s[k] += f.add[k]; for (const k in f.mul) s[k] *= f.mul[k]; } }
  p.hpMax = Math.round(s.hp); if (p.hp > p.hpMax) p.hp = p.hpMax;
}
export const heal = (p, n) => { if (!p.down) p.hp = Math.min(p.hpMax, p.hp + n); };

/** Stand the friends at the bottom of a new room, or tidy them up where they are. */
export function placeFriends(g, newRoom) {
  const { w, h } = g.run.arena, P = g.run.players;
  for (let i = 0; i < P.length; i++) {
    const p = P[i]; p.plopD = 0; p.plopT = 0; p.boost = 1; p.safe = 0; p.bigT = -1; p.hurtT = 9; p.wantBig = false; p.soaped = false; p.tickT = 0; p.revive = 0; p.ring = null; p.vx = p.vy = 0;
    if (newRoom) { p.x = w / 2 + (P.length > 1 ? (i ? 70 : -70) : 0); p.y = h - T.PLAYER.r; p.dirX = 0; p.dirY = -1; p.face = i ? -1 : 1; }
    for (const q of p.weapons) { q.t = q.id === 'flies' || q.id === 'cloud' ? 0 : 0.35; q.cool = 0; q.on = false; q.phase = 0; q.ang = 0; q.tickT = 0; q.zone = null; q.flies.length = 0; }
  }
}

/** Hurt a friend. `tick`: from standing in something (gives no moment of safety). */
export function hurtFriend(g, i, dmg, tick, by) {
  const p = g.run.players[i]; if (p.down || p.safe > 0 || g.run.state.phase !== 'wave') return false;
  const d = Math.max(1, dmg * g.dmgMul - p.stats.armor);
  p.hp -= d; p.hurtT = 0; if (!tick) p.safe = T.PLAYER.safe;
  const e = g.emit('hurt', p.x, p.y); e.p = i; e.dmg = Math.round(d); e.enemy = by;
  if (p.hp > 0) return true;
  if (p.usedRevives < p.stats.revives) {
    p.usedRevives++; p.hp = p.hpMax * 0.5; p.safe = 2; g.emit('revive', p.x, p.y).p = i;
    const n = g.near(p.x, p.y, 200, g.list); for (let j = 0; j < n; j++) g.shove(g.list[j], p.x, p.y, 420);
    return true;
  }
  p.hp = 0; p.down = true; p.revive = 0; p.moving = false; p.vx = p.vy = 0; p.safe = 0; dropGear(p);
  g.emit('down', p.x, p.y).p = i; return true;
}
function dropGear(p) { for (const w of p.weapons) { for (const f of w.flies) f.dead = true; w.flies.length = 0; if (w.zone) w.zone.dead = true; w.zone = null; w.on = false; w.cool = 0; } }
export function getUp(g, i, share) {
  const p = g.run.players[i]; if (!p.down) return; p.down = false; p.hp = Math.max(1, p.hpMax * share); p.safe = 1.5; p.revive = 0; if (p.ring) { p.ring.dead = true; p.ring = null; }
  g.emit('revive', p.x, p.y).p = i;
}

export function stepFriends(g, dt) {
  const { run } = g, P = run.players, A = run.arena, PL = T.PLAYER, help = run.mode === 'keep' ? X.keep : PL, r = PL.r, ph = run.state.phase, walkIn = ph === 'intro' && run.state.newRoom && run.state.t < 1.5;
  for (let i = 0; i < P.length; i++) {
    const p = P[i]; p.hurtT += dt; if (p.safe > 0) p.safe = Math.max(0, p.safe - dt); if (p.bigT >= 0) { p.bigT += dt; if (p.bigT > 60) p.bigT = -1; }
    if (p.down) {
      p.moving = false; let by = false;
      for (let j = 0; j < P.length; j++) if (j !== i && !P[j].down && (P[j].x - p.x) ** 2 + (P[j].y - p.y) ** 2 < PL.reviveR ** 2) by = true;
      if (ph === 'wave' && P.length > 1) { if (!p.ring) p.ring = g.zone('revive', i, p.x, p.y, PL.reviveR, 1e6); p.ring.a = p.revive; p.ring.armed = by; }
      p.revive = by ? p.revive + dt / help.reviveSecs : Math.max(0, p.revive - dt / 4);
      if (p.revive >= 1) getUp(g, i, help.reviveHp);
      continue;
    }
    let mx = p.mx, my = p.my; if (walkIn) { mx = 0; my = -1; }
    const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
    const turf = run.mess.at(p.x, p.y) >= T.MESS.dirty;
    const sp = PL.speed * p.stats.speed * (turf ? 1 + T.MESS.turf : 1) * p.boost * (p.soaped ? X.sudsSlow : 1), q = Math.min(1, dt * 14);
    p.vx += (mx * sp - p.vx) * q; p.vy += (my * sp - p.vy) * q; p.moving = l > 0.12; p.soaped = false;
    if (p.moving) { p.dirX = mx / Math.hypot(mx, my); p.dirY = my / Math.hypot(mx, my); if (Math.abs(p.dirX) > 0.15) p.face = p.dirX < 0 ? -1 : 1; }
    const ox = p.x, oy = p.y;
    p.x += p.vx * dt; p.y += p.vy * dt; g.block(p, r, 0);
    p.x = clamp(p.x, r, A.w - r); p.y = clamp(p.y, r, A.h - r);
    if (P.length > 1) { const o = P[1 - i], mdy = run.leashY; if (Math.abs(p.y - o.y) > mdy) p.y = oy; if (Math.abs(p.x - o.x) > run.leashX) p.x = ox; }
    if (turf && p.stats.turfRegen > 0) heal(p, p.stats.turfRegen * dt);
    /* the trail */
    const R = PL.plopR * p.stats.flow, am = Math.min(1, PL.plopAmount * (0.6 + 0.4 * p.stats.flow));
    if (p.moving) { p.plopD += Math.hypot(p.x - ox, p.y - oy); p.plopT = 0; if (p.plopD >= PL.plopEvery) { p.plopD = 0; plop(g, i, p.x - p.dirX * 16 + (g.rng() - 0.5) * 8, p.y - p.dirY * 10 + (g.rng() - 0.5) * 8, R * (0.9 + g.rng() * 0.25), am); } }
    else { p.plopT += dt; if (p.plopT >= PL.plopStill) { p.plopT = 0; plop(g, i, p.x - p.face * 14 + (g.rng() - 0.5) * 18, p.y + (g.rng() - 0.5) * 12, R * 0.7, am * 0.8); } }
    if (p.wantBig) { p.wantBig = false; if (p.gut >= 1 && ph === 'wave') bigOne(g, i); }
  }
}
function plop(g, i, x, y, r, am) { const p = g.run.players[i]; paint(g, i, g.run.mess.stamp('plop', x, y, r, g.rng() * 6.283, 0, am, p.color, i)); g.emit('plop', x, y).p = i; }
export function paint(g, i, made) { g.run.players[i].painted += made; g.run.tallyAll.painted += made; }

function bigOne(g, i) {
  const p = g.run.players[i], B = T.PLAYER.big, S = p.stats, R = B.r * S.area; p.gut = 0; p.bigT = 0; p.safe = Math.max(p.safe, B.safe);
  g.emit('big', p.x, p.y).p = i; const e = g.emit('blast', p.x, p.y); e.r = R; e.p = i;
  g.zone('blast', i, p.x, p.y, R, 0.5);
  const n = g.near(p.x, p.y, R, g.list); for (let j = 0; j < n; j++) { const c = g.list[j]; g.shove(c, p.x, p.y, B.push); g.hit(c, B.dmg * S.dmg, i, 'big'); }
  for (let j = 0; j < g.run.shotN; j++) { const s = g.run.shots[j]; if (s.owner < 0 && (s.x - p.x) ** 2 + (s.y - p.y) ** 2 < R * R) s.dead = true; }
  const sr = B.splat * Math.sqrt(S.area * S.flow); paint(g, i, g.run.mess.stamp('splat', p.x, p.y, sr, g.rng() * 6.283, 0, 0.9, p.color, i)); g.emit('splat', p.x, p.y).r = sr;
}

/* ------------------------------------------------------------------ corn, and what else lies about */
export function gainCorn(g, v) {
  const S = g.run.state; g.corn += v;
  while (g.corn >= S.need) { g.corn -= S.need; S.level++; S.need = T.GROW.need(S.level); S.banked++; g.run.tallyAll.levels++; g.waveLevels++; for (const p of g.run.players) heal(p, T.GROW.levelHeal); const p = g.run.players[0]; g.emit('levelup', p.x, p.y).level = S.level; }
  S.corn = Math.floor(g.corn);
}
export function stepDrops(g, dt) {
  const { run } = g, D = run.drops, P = run.players, sweep = run.state.phase === 'sweep', A = run.arena;
  for (let i = 0; i < run.dropN; i++) {
    const d = D[i]; if (d.dead) continue; d.t += dt;
    if (d.to < 0) {
      if (d.vx || d.vy) { d.x = clamp(d.x + d.vx * dt, 12, A.w - 12); d.y = clamp(d.y + d.vy * dt, 12, A.h - 12); const q = Math.max(0, 1 - dt * 7); d.vx *= q; d.vy *= q; if (Math.abs(d.vx) + Math.abs(d.vy) < 4) d.vx = d.vy = 0; }
      if (d.t < 0.25) continue;
      if (sweep) d.to = g.nearestFriend(d.x, d.y);
      else for (let j = 0; j < P.length; j++) { const p = P[j]; if (p.down) continue; const R = d.v > 0 ? T.PLAYER.pickup * p.stats.pickup : 60, dd = (p.x - d.x) ** 2 + (p.y - d.y) ** 2; if (dd < R * R) { d.to = j; break; } }
      continue;
    }
    let p = P[d.to]; if (p.down) { d.to = g.nearestFriend(d.x, d.y); d.sp = 0; if (d.to < 0) continue; p = P[d.to]; }
    d.sp += 1500 * dt; const dx = p.x - d.x, dy = p.y - 20 - d.y, l = Math.hypot(dx, dy) || 1, s = Math.max(d.sp, sweep ? 700 : 260) * dt;
    if (l > s + 22) { d.x += dx / l * s; d.y += dy / l * s; continue; }
    d.dead = true; take(g, d, d.to);
  }
  for (let j = 0; j < P.length; j++) { const p = P[j]; if (p.cornN > 0) { const e = g.emit('corn', p.x, p.y); e.p = j; e.n = p.cornN; p.cornN = 0; } }
}
export function fillGut(g, j, v) { const p = g.run.players[j], was = p.gut; p.gut = Math.min(1, was + v); if (was < 1 && p.gut >= 1) g.emit('gutfull', p.x, p.y).p = j; }
function take(g, d, j) {
  const p = g.run.players[j];
  if (d.v > 0) { p.cornN += d.v; fillGut(g, j, d.v * T.PLAYER.gutPerCorn); gainCorn(g, d.v * p.stats.corn); return; }
  const e = g.emit('pickup', p.x, p.y); e.p = j; e.kind = d.kind;
  if (d.kind === 'donut') heal(p, T.DROPS.donut.heal);
  else if (d.kind === 'magnet') { for (let i = 0; i < g.run.dropN; i++) { const q = g.run.drops[i]; if (q.v > 0 && !q.dead) q.to = j; } }
  else if (d.kind === 'beancan') fillGut(g, j, 1);
  else if (d.kind === 'lunchbox') { g.run.state.banked++; for (const q of g.run.players) q.rerolls++; }
}
