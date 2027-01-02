// The four bosses (CONTRACT 3.3). Each is a small round of attacks; every one is announced ('wind', and a zone or an aim) before it lands.
import { T, X } from './tune.js';
import { hurtFriend } from './players.js';
import { lob } from './weapons.js';
import { addCleaner, setState } from './enemies.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const B = {      // the bosses' own numbers, in seconds and units
  plunger: { gap: 2.0, wind: 0.8, air: 0.6, r: 150, stun: 1.2, rolls: 6, call: 12, soft: 1.5 },
  sponge:  { gap: 3.0, wind: 0.9, suck: 2.6, r: 330, heal: 0.05, tired: 0.65, ring: 11, volleys: 3, bubble: 170, mini: 0.6 },
  washer:  { gap: 1.5, wind: 0.9, arms: 3, spin: 0.43, spit: 0.17, secs: 4.5, bubble: 190, lunge: 590, lungeSecs: 0.8, stun: 1.2, flood: 270, floodSecs: 7, socks: 5 },
  vacuum:  { gap: 1.4, wind: 0.9, suck: 3.2, len: 900, cone: 0.5, drag: 185, fans: 3, bunnies: 7, dust: 260, dash: 720, dashSecs: 0.85, stun: 1.1, vacs: 2, vacMax: 4, call: 13 },
};

export function addBoss(g, type, x, y) {
  const D = T.BOSSES[type], e = g.enemy(); e.type = type; e.boss = true; e.x = x; e.y = y; e.r = D.r; e.hp = e.hpMax = D.hp * g.hpMul; e.k = 1; e.cd = 1.6; e.callT = type === 'sponge' ? 0 : 7; e.n = 0;
  g.boss = { type, hp: e.hp, hpMax: e.hpMax, rage: false }; g.bossMax = e.hpMax; g.bossLate = false; return e;
}
/** The bar across the top: all of them there are, together. */
export function bossBar(g) {
  const { run } = g; let hp = 0, n = 0, rage = false; for (let i = 0; i < run.enemyN; i++) { const e = run.enemies[i]; if (e.boss && !e.dead) { hp += e.hp; n++; rage = rage || e.rage; } }
  if (n && g.boss) { g.boss.hp = Math.min(hp, g.boss.hpMax); g.boss.rage = rage; run.state.boss = g.boss; } else run.state.boss = null; return n;
}
/** More when it is stuck to the floor or dizzy; and once a boss has lost patience it wears out, more every second, so that no build is stuck with it for ever. */
export function bossHurt(g, e, dmg) { return dmg * (e.state === 'stun' ? B.plunger.soft : 1) * worn(g); }
export function worn(g) { const over = g.run.state.left - T.WAVES[g.run.wave].secs; return g.boss && over > 0 ? 1 + over * X.wearOut + (over * X.wearOut) ** 2 : 1; }
export function bossBeaten(g, e, i) {
  const v = g.emit('kill', e.x, e.y); v.enemy = e.type; v.boss = true; if (e.zone) { e.zone.dead = true; e.zone = null; }
  for (let k = 0; k < g.run.enemyN; k++) { const o = g.run.enemies[k]; if (o !== e && o.boss && !o.dead) return; }      // the last piece of it
  g.emit('bossout', e.x, e.y).boss = e.type; g.spill(T.BOSSES[e.type].corn, e.x, e.y); if (g.run.wave < T.WAVES.length - 1) g.drop('lunchbox', e.x, e.y, 0); g.bossDone = true;
}
function rage(g, e) { e.rage = true; g.emit('bossrage', e.x, e.y).boss = e.type; }

/** A cleaner the boss calls in, at the edge nearest to it. */
function call(g, type, n) { for (let i = 0; i < n; i++) if (g.run.enemyN < 240) g.arrive(type, -1, -1); const v = g.emit('spawn', g.run.players[0].x, g.run.players[0].y); v.enemy = type; v.n = n; }
function walk(g, e, wx, wy, sp, dt, sharp = 5) {
  const A = g.run.arena, q = Math.min(1, dt * sharp); e.vx += (wx * sp - e.vx) * q; e.vy += (wy * sp - e.vy) * q; e.x += e.vx * dt; e.y += e.vy * dt; g.block(e, e.r * 0.5, 80 * dt);
  const x = clamp(e.x, e.r * 0.7, A.w - e.r * 0.7), y = clamp(e.y, e.r * 0.6, A.h - e.r * 0.5), hit = x !== e.x || y !== e.y; e.x = x; e.y = y; if (Math.abs(e.vx) > 12) e.face = e.vx < 0 ? -1 : 1; return hit;
}
function wind(g, e, pat, secs) { e.pat = pat; setState(e, 'wind', secs); g.emit('wind', e.x, e.y).enemy = e.type; }
function rest(e, cd) { e.pat = ''; e.cd = cd; setState(e, 'go'); if (e.zone) { e.zone.dead = true; e.zone = null; } }
function bullet(g, e, kind, sprite, a, sp, dmg, r, life) { const s = g.shot(kind, sprite, -1, e.x + Math.cos(a) * e.r * 0.6, e.y + Math.sin(a) * e.r * 0.5); s.a = a; s.vx = Math.cos(a) * sp; s.vy = Math.sin(a) * sp; s.dmg = dmg; s.r = r; s.life = life; return s; }

export function stepBoss(g, e, t, td, ux, uy, dt) {
  const { run } = g;
  if (e.state === 'in') { e.y += e.wy * dt; e.vy = e.wy; if (e.stateT >= e.dur) { rest(e, 1.2); e.vy = 0; } return; }
  if (!t || run.state.phase !== 'wave') { if (e.zone) { e.zone.dead = true; e.zone = null; } if (e.state !== 'go') rest(e, 1); walk(g, e, 0, 0, 0, dt); return; }
  const D = T.BOSSES[e.type], late = run.state.left > T.WAVES[run.wave].secs; if (!e.rage && !e.mini && e.type !== 'sponge' && e.hp < e.hpMax / 3) rage(g, e);
  if (late && !g.bossLate) { g.bossLate = true; g.emit('bossrage', e.x, e.y).boss = e.type; }
  const pace = (e.rage ? 0.72 : 1) * (late ? 0.75 : 1), sp = D.speed * (e.rage ? 1.3 : 1) * (late ? 1.4 : 1); e.cd -= dt; if (e.type !== 'sponge') e.callT -= dt;      // (the sponge counts its drinks there: each one heals it less than the last)
 
  if (e.type === 'plunger') plunger(g, e, t, ux, uy, dt, pace, sp); else if (e.type === 'sponge') sponge(g, e, t, td, ux, uy, dt, pace, sp); else if (e.type === 'washer') washer(g, e, t, td, ux, uy, dt, pace, sp); else suck(g, e, t, td, ux, uy, dt, pace, sp);
}

/* ---- The Plunger: hop, hop, and a great leap; then it is stuck for a moment ---- */
function plunger(g, e, t, ux, uy, dt, pace, sp) {
  const N = B.plunger, A = g.run.arena;
  if (e.state === 'go') {
    const hop = Math.abs(Math.sin(e.stateT * 5)); walk(g, e, ux, uy, sp * (0.3 + 1.5 * hop), dt, 9);
    if (e.callT <= 0) { e.callT = N.call * pace; call(g, 'roll', N.rolls + (e.rage ? 3 : 0)); }
    if (e.cd <= 0) {
      wind(g, e, 'leap', N.wind * pace); e.tx = clamp(t.x + t.vx * 0.45, 80, A.w - 80); e.ty = clamp(t.y + t.vy * 0.45, 80, A.h - 60); e.aim = Math.atan2(e.ty - e.y, e.tx - e.x); e.face = e.tx < e.x ? -1 : 1;
      const z = g.zone('slam', -1, e.tx, e.ty, N.r, e.dur + N.air + 0.15); z.armAt = e.dur + N.air; e.zone = z;
    }
  } else if (e.state === 'wind') { walk(g, e, 0, 0, 0, dt, 10); if (e.stateT >= e.dur) { setState(e, 'act', N.air); e.pat = 'air'; e.sx = e.x; e.sy = e.y; e.vx = (e.tx - e.x) / N.air; e.vy = (e.ty - e.y) / N.air; } }
  else if (e.state === 'act') {
    const u = Math.min(1, e.stateT / e.dur); e.x = e.sx + (e.tx - e.sx) * u; e.y = e.sy + (e.ty - e.sy) * u; if (u < 1) return;
    if (e.zone) e.zone.armed = true; e.zone = null; e.pat = 'stuck'; e.vx = e.vy = 0; slam(g, e.x, e.y, N.r, T.BOSSES.plunger.dmg * 1.2); e.n++;
    setState(e, 'stun', e.rage && e.n % 3 ? 0.45 : N.stun);
  } else if (e.stateT >= e.dur) rest(e, e.rage && e.n % 3 ? 0.05 : N.gap * pace);
}
function slam(g, x, y, r, dmg) {
  const P = g.run.players; g.emit('slam', x, y).r = r; if (g.run.mess.at(x, y) > 0) g.run.mess.stamp('clean', x, y, r * 0.7, 0, 0, 0.6, 0, -1);
  for (let i = 0; i < P.length; i++) if (!P[i].down && (P[i].x - x) ** 2 + (P[i].y - y) ** 2 < (r + 8) ** 2) hurtFriend(g, i, dmg, false, 'slam');
}

/* ---- The Big Sponge: drinks the floor round it and heals on it, then wrings itself out; at a third it is three ---- */
function sponge(g, e, t, td, ux, uy, dt, pace, sp) {
  const N = B.sponge, m = g.run.mess, small = e.mini;
  if (!small && e.hp < e.hpMax / 3) {
    e.dead = true; if (e.zone) { e.zone.dead = true; e.zone = null; } g.emit('bossrage', e.x, e.y).boss = 'sponge';
    for (let i = 0; i < 3; i++) { const q = g.enemy(), a = i * 2.094 + 0.5; q.type = 'sponge'; q.boss = q.mini = q.rage = true; q.k = N.mini; q.r = e.r * N.mini; q.x = clamp(e.x + Math.cos(a) * 80, 60, g.run.arena.w - 60); q.y = clamp(e.y + Math.sin(a) * 80, 60, g.run.arena.h - 60); q.hp = e.hp / 3; q.hpMax = e.hpMax / 9; q.cd = 1.5 + i * 1.3; setState(q, 'stun', 0.7); }
    return;
  }
  if (e.state === 'go') {
    walk(g, e, ux, uy, sp * (small ? 1.7 : 1) * (0.75 + 0.35 * Math.sin(e.stateT * 6)), dt);
    if (e.cd <= 0) { e.n++; if (small) wind(g, e, 'ring', 0.6); else { wind(g, e, 'suck', N.wind * pace); e.zone = g.zone('suck', -1, e.x, e.y, N.r, 1e6); } }
  } else if (e.state === 'wind') {
    walk(g, e, 0, 0, 0, dt, 8); if (e.zone) { e.zone.x = e.x; e.zone.y = e.y; }
    if (e.stateT >= e.dur) { if (e.pat === 'suck') { setState(e, 'act', N.suck); if (e.zone) e.zone.armed = true; e.soak = 0; e.think = 0; g.emit('suck', e.x, e.y).on = true; } else { setState(e, 'act', small ? 0.3 : N.volleys * 0.45); e.think = 0; e.turn = g.rng() * 6.283; } }
  } else if (e.state === 'act' && e.pat === 'suck') {
    walk(g, e, ux, uy, sp * 0.35, dt); if (e.zone) { e.zone.x = e.x; e.zone.y = e.y; }
    e.think -= dt; if (e.think <= 0) { e.think = 0.1; const a = g.rng() * 6.283, d = Math.sqrt(g.rng()) * (N.r - 60), off = m.at(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d) > 0 ? m.stamp('clean', e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, 105, 0, 0, 0.5, 0, -1) : 0; e.soak += off; const h = worn(g) > 1 ? 0 : Math.min(off * 0.012, 0.1) * e.hpMax * N.heal * Math.pow(N.tired, e.callT); e.hp = Math.min(e.hpMax, e.hp + h); }
    e.k = 1 + Math.min(0.25, e.soak / 260); e.r = T.BOSSES.sponge.r * e.k;
    if (e.stateT >= e.dur) { e.callT++; if (e.zone) { e.zone.dead = true; e.zone = null; } g.emit('suck', e.x, e.y).on = false; wind(g, e, 'ring', 0.55); }
  } else if (e.state === 'act') {
    walk(g, e, 0, 0, 0, dt, 8); if (!small) { e.k = Math.max(1, e.k - dt * 0.3); e.r = T.BOSSES.sponge.r * e.k; } e.think -= dt;
    if (e.think <= 0) { e.think = 0.45; const n = small ? 7 : N.ring; for (let i = 0; i < n; i++) { const s = bullet(g, e, 'bubble', 'shot.bubble', e.turn + i * 6.2832 / n, N.bubble, 11, 15, 5); s.color = 0xA98A5E; } e.turn += 3.1416 / n; g.emit('squirt', e.x, e.y).enemy = 'sponge'; }
    if (e.stateT >= e.dur) rest(e, small ? 3.4 : N.gap * pace);
  } else if (e.stateT >= e.dur) rest(e, small ? e.cd : 1);
}

/* ---- The Spin Cycle: arms of suds to walk round with, a lunge, a flood, socks ---- */
const WASH = ['arms', 'lunge', 'flood', 'socks', 'lunge'];
function washer(g, e, t, td, ux, uy, dt, pace, sp) {
  const N = B.washer;
  if (e.state === 'go') { walk(g, e, ux, uy, sp, dt); if (e.cd <= 0) { const pat = WASH[e.n++ % WASH.length]; wind(g, e, pat, (pat === 'arms' ? 1.1 : N.wind) * pace); if (pat === 'lunge') { e.aim = Math.atan2(uy, ux); e.reach = N.lunge * N.lungeSecs; } if (pat === 'flood') { const z = g.zone('suds', -1, clamp(t.x, 60, g.run.arena.w - 60), clamp(t.y, 60, g.run.arena.h - 60), N.flood, 1.5 + N.floodSecs); z.armAt = 1.5; z.dps = 8; z.slow = true; } } return; }
  if (e.state === 'wind') {
    walk(g, e, 0, 0, 0, dt, 8); if (e.pat === 'lunge') { if (e.stateT < e.dur - 0.3) e.aim = Math.atan2(uy, ux); e.face = Math.cos(e.aim) < 0 ? -1 : 1; } if (e.stateT < e.dur) return;
    if (e.pat === 'arms') { setState(e, 'act', N.secs); e.turn = Math.atan2(uy, ux) + 1; e.side = g.rng() < 0.5 ? -1 : 1; e.think = 0; } else if (e.pat === 'lunge') { setState(e, 'act', N.lungeSecs); g.emit('dash', e.x, e.y).enemy = 'washer'; }
    else if (e.pat === 'flood') { setState(e, 'act', 0.6); g.emit('suds', e.x, e.y).r = N.flood; }
    else { setState(e, 'act', 0.6); const n = N.socks + (e.rage ? 3 : 0); for (let i = 0; i < n; i++) { const s = g.shot('sock', 'shot.sock', -1, e.x, e.y - 40), a = i * 2.4, d = i ? 60 + i * 38 : 0; lob(g, s, t.x + t.vx * 0.4 + Math.cos(a) * d, t.y + t.vy * 0.4 + Math.sin(a) * d, 1.05 + i * 0.09, 260); s.dmg = 16; s.blast = 58; s.r = 16; } g.emit('lob', e.x, e.y).enemy = 'washer'; }
    return;
  }
  if (e.state === 'act') {
    if (e.pat === 'arms') {
      walk(g, e, 0, 0, 0, dt, 8); e.turn += N.spin * e.side * (e.rage ? 1.25 : 1) * dt; e.think -= dt;
      if (e.think <= 0) { e.think += N.spit; const n = N.arms + (e.rage ? 1 : 0); for (let i = 0; i < n; i++) bullet(g, e, 'suds', 'shot.bubble', e.turn + i * 6.2832 / n, N.bubble, 12, 14, 4.2); if ((e.wx = (e.wx + 1) % 4) === 1) g.emit('squirt', e.x, e.y).enemy = 'washer'; }
      if (e.stateT >= e.dur) rest(e, N.gap * pace); return;
    }
    if (e.pat === 'lunge') { e.vx = Math.cos(e.aim) * N.lunge; e.vy = Math.sin(e.aim) * N.lunge; const hit = walk(g, e, Math.cos(e.aim), Math.sin(e.aim), N.lunge, dt); if (e.stateT >= e.dur || (hit && e.stateT > 0.15)) { if (hit) g.emit('slam', e.x, e.y).r = 90; setState(e, 'stun', N.stun * pace); } return; }
    walk(g, e, 0, 0, 0, dt, 8); if (e.stateT >= e.dur) rest(e, N.gap * pace); return;
  }
  walk(g, e, 0, 0, 0, dt, 8); if (e.stateT >= e.dur) rest(e, N.gap * pace);
}

/* ---- The Big Suck: pulls everything in front of it in, blows dust bunnies, charges; when cross, all of it faster and with company ---- */
const SUCK = ['fan', 'suck', 'charge', 'fan', 'charge', 'suck'];
function suck(g, e, t, td, ux, uy, dt, pace, sp) {
  const N = B.vacuum, { run } = g, m = run.mess;
  if (e.rage && e.callT <= 0) { e.callT = N.call; let k = 0; for (let i = 0; i < run.enemyN; i++) if (run.enemies[i].type === 'robovac' && !run.enemies[i].dead) k++; if (k < N.vacMax) call(g, 'robovac', Math.min(N.vacs, N.vacMax - k)); }
  if (e.state === 'go') {
    walk(g, e, ux, uy, sp, dt);
    if (e.cd <= 0) { const pat = SUCK[e.n++ % SUCK.length]; wind(g, e, pat, N.wind * pace); e.aim = Math.atan2(uy, ux); e.reach = N.dash * N.dashSecs; if (pat === 'charge') e.turn = e.rage ? 3 : 2; if (pat === 'suck') { const z = g.zone('suck', -1, e.x, e.y, N.len, 1e6); z.cone = N.cone; z.a = e.aim; e.zone = z; } }
    return;
  }
  if (e.state === 'wind') {
    walk(g, e, 0, 0, 0, dt, 8); if (e.stateT < e.dur - 0.3) { const d = Math.atan2(uy, ux) - e.aim; e.aim += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 8); } e.face = Math.cos(e.aim) < 0 ? -1 : 1; if (e.zone) { e.zone.x = e.x; e.zone.y = e.y; e.zone.a = e.aim; } if (e.stateT < e.dur) return;
    if (e.pat === 'suck') { setState(e, 'act', N.suck); if (e.zone) e.zone.armed = true; e.think = 0; g.emit('suck', e.x, e.y).on = true; }
    else if (e.pat === 'charge') { setState(e, 'act', N.dashSecs); g.emit('dash', e.x, e.y).enemy = 'vacuum'; }
    else { setState(e, 'act', N.fans * 0.5 * pace); e.think = 0; e.side = 0; }
    return;
  }
  if (e.state === 'act') {
    if (e.pat === 'suck') {
      walk(g, e, 0, 0, 0, dt, 8); const d = Math.atan2(uy, ux) - e.aim; e.aim += clamp(Math.atan2(Math.sin(d), Math.cos(d)), -0.35 * dt, 0.35 * dt); if (e.zone) { e.zone.x = e.x; e.zone.y = e.y; e.zone.a = e.aim; }      // it turns after you, slowly: walking out sideways works
      for (let i = 0; i < run.players.length; i++) { const p = run.players[i]; if (p.down || !inCone(e, p.x, p.y, N)) continue; const dx = e.x - p.x, dy = e.y - p.y, l = Math.hypot(dx, dy) || 1; p.x += dx / l * N.drag * dt; p.y += dy / l * N.drag * dt; g.block(p, T.PLAYER.r, 0); }
      for (let i = 0; i < run.dropN; i++) { const q = run.drops[i]; if (q.dead || q.to >= 0 || !inCone(e, q.x, q.y, N)) continue; const dx = e.x - q.x, dy = e.y - q.y, l = Math.hypot(dx, dy) || 1; if (l < e.r * 0.7) { if (q.v > 0) { q.dead = true; e.belly += q.v; } } else { q.x += dx / l * 240 * dt; q.y += dy / l * 240 * dt; } }
      e.think -= dt; if (e.think <= 0) { e.think = 0.12; const a = e.aim + (g.rng() - 0.5) * 2 * N.cone, q = e.r + Math.sqrt(g.rng()) * (N.len - e.r - 60), x = e.x + Math.cos(a) * q, y = e.y + Math.sin(a) * q; if (m.at(x, y) > 0) m.stamp('clean', x, y, 80, 0, 0, 0.6, 0, -1); }
      if (e.stateT >= e.dur) { g.emit('suck', e.x, e.y).on = false; if (e.belly > 0) { g.spill(e.belly, e.x, e.y); e.belly = 0; } rest(e, N.gap * pace); } return;
    }
    if (e.pat === 'charge') {
      e.vx = Math.cos(e.aim) * N.dash; e.vy = Math.sin(e.aim) * N.dash; const hit = walk(g, e, Math.cos(e.aim), Math.sin(e.aim), N.dash, dt); if (e.stateT < e.dur && !(hit && e.stateT > 0.15)) return;
      if (hit) g.emit('slam', e.x, e.y).r = 100; if (--e.turn > 0) { wind(g, e, 'charge', 0.65 * pace); e.aim = Math.atan2(uy, ux); } else setState(e, 'stun', N.stun * pace); return;
    }
    walk(g, e, 0, 0, 0, dt, 8); e.think -= dt;
    if (e.think <= 0 && e.side < N.fans) { e.think = 0.5 * pace; const n = N.bunnies + (e.side % 2), a = Math.atan2(uy, ux); for (let i = 0; i < n; i++) bullet(g, e, 'dust', 'shot.dust', a + (i - (n - 1) / 2) * 0.21, N.dust, 15, 15, 4.5); e.side++; e.face = ux < 0 ? -1 : 1; g.emit('squirt', e.x, e.y).enemy = 'vacuum'; }
    if (e.stateT >= e.dur) rest(e, N.gap * pace); return;
  }
  walk(g, e, 0, 0, 0, dt, 8); if (e.stateT >= e.dur) rest(e, N.gap * pace);
}
function inCone(e, x, y, N) { const dx = x - e.x, dy = y - e.y, d2 = dx * dx + dy * dy; if (d2 > N.len * N.len) return false; const d = Math.atan2(dy, dx) - e.aim; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < N.cone; }
