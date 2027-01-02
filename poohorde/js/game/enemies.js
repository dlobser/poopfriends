// The cleaners: hitting them, beating them, and the ten ways they go about their work (CONTRACT 3.3).
import { T, X } from './tune.js';
import { PAD } from './world.js';
import { hurtFriend } from './players.js';
import { lob } from './weapons.js';
import { stepBoss, bossHurt, bossBeaten, worn } from './bosses.js';

const HEAVY = { soap: 1, roll: 0.8, sponge: 2, spray: 1.1, brush: 1.4, mop: 2.2, duck: 1, robovac: 3, freshener: 1.3, bleach: 2.4 };
const STAMPS = 32;      // after this many stamps in a step the cleaners wait with theirs
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const setState = (e, s, dur = 0) => { e.state = s; e.stateT = 0; e.dur = dur; };

export function addFighting(g) {
  const { run, rng } = g;
  g.shoveBy = (e, dx, dy, pow) => { if (e.boss || e.dead) return; const l = Math.hypot(dx, dy) || 1, q = pow / (HEAVY[e.type] || 1) / (e.k * e.k); e.kx += dx / l * q; e.ky += dy / l * q; const m = Math.hypot(e.kx, e.ky); if (m > 640) { e.kx *= 640 / m; e.ky *= 640 / m; } };
  g.shove = (e, x, y, pow) => { if (pow) g.shoveBy(e, e.x - x, e.y - y || 0.01, pow); };
  /** One hit on a cleaner, from friend `i` with `kind` (a weapon, or 'big'). Rolls the crit, takes off armour, keeps the books. */
  g.hit = (e, dmg, i, kind) => {
    if (e.dead || e.state === 'off') return; const p = run.players[i], crit = rng() < p.stats.crit; if (crit) dmg *= 2;
    const D = e.boss ? null : T.ENEMIES[e.type]; if (D && D.armor) dmg -= Math.min(D.armor, dmg / 2);
    if (e.boss) dmg = bossHurt(g, e, dmg);
    const real = Math.min(dmg, e.hp); e.hp -= dmg; e.hitT = 0; e.by = i; p.dealt += real;
    if (kind === 'big') run.tallyAll.big += real; else run.tallyAll.byWeapon[kind] = (run.tallyAll.byWeapon[kind] || 0) + real;
    g.noteHit(e.x, e.y, dmg, crit, kind); if (e.hp <= 0) g.beat(e, i);
  };
  g.beat = (e, i) => {
    if (e.dead) return; e.dead = true; e.hp = 0; if (i >= 0) run.players[i].kills++; run.tallyAll.kills++; g.waveKills++;
    if (e.boss) { bossBeaten(g, e, i); return; }
    const D = T.ENEMIES[e.type], v = g.emit('kill', e.x, e.y); v.enemy = e.type; v.boss = false;
    g.spill(worth(g, D.corn) + e.belly, e.x, e.y);
    if (D.ai === 'zigzag') { const U = D.suds, z = g.zone('suds', -1, e.x, e.y, U.r, U.secs); z.dps = U.dps; z.slow = true; z.armAt = 0.25; g.emit('suds', e.x, e.y).r = U.r; }
    const luck = 1 + 0.15 * (i >= 0 ? run.players[i].stats.luck : 0);
    let q = rng(); for (const k of LOOT) { const c = T.DROPS[k].chance * luck; if (q < c) { g.drop(k, e.x, e.y, 0); break; } q -= c; }
  };
}
/** What a cleaner drops in this wave (a part of a kernel: that often a whole one). */
const worth = (g, v) => { v *= T.WAVES[g.run.wave].corn || 1; const w = Math.floor(v); return w + (v > w && g.rng() < v - w ? 1 : 0); };
const LOOT = ['donut', 'magnet', 'beancan'];

export function addCleaner(g, type, x, y) {
  const D = T.ENEMIES[type], e = g.enemy(); e.type = type; e.x = x; e.y = y; e.r = D.r; e.hp = e.hpMax = D.hp * g.hpMul; e.think = g.rng(); e.cd = D.shot ? D.shot.every * (0.4 + g.rng() * 0.6) : D.lob ? D.lob.every * (0.3 + g.rng() * 0.6) : 0; return e;
}

const fresh = []; let freshN = 0;
export function stepEnemies(g, dt) {
  const { run, rng } = g, E = run.enemies, P = run.players, A = run.arena, m = run.mess, live = run.state.phase === 'wave', DIRTY = T.MESS.dirty;
  freshN = 0; for (let i = 0; i < run.enemyN; i++) if (E[i].type === 'freshener' && !E[i].dead && E[i].state === 'go') fresh[freshN++] = E[i];
  const n0 = run.enemyN;
  for (let i = 0; i < n0; i++) {
    const e = E[i]; if (e.dead) continue; e.hitT += dt; e.stateT += dt;
    /* the nearest friend still up */
    let t = null, td = 1e9, tx = 0, ty = 0, ti = -1; for (let j = 0; j < P.length; j++) { const p = P[j]; if (p.down) continue; const dx = p.x - e.x, dy = p.y - e.y, d = Math.sqrt(dx * dx + dy * dy); if (d < td) { td = d; t = p; tx = dx; ty = dy; ti = j; } }
    const ux = t ? tx / (td || 1) : 0, uy = t ? ty / (td || 1) : 0;
    if (e.state === 'off') {      // knocking off: away from everybody, and gone
      e.offT -= dt; const sp = 190; e.vx = -ux * sp; e.vy = -uy * sp; e.x = clamp(e.x + e.vx * dt, 0, A.w); e.y = clamp(e.y + e.vy * dt, 0, A.h); if (Math.abs(e.vx) > 5) e.face = e.vx < 0 ? -1 : 1;
      if (e.offT <= 0) { e.dead = true; const v = g.emit('kill', e.x, e.y); v.enemy = e.type; v.boss = e.boss; v.off = true; if (!e.boss) g.spill(Math.max(1, worth(g, T.ENEMIES[e.type].corn) * X.offCorn) + e.belly, e.x, e.y); }
      continue;
    }
    const dirt = m.at(e.x, e.y);
    if (e.boss) {
      const over = live ? run.state.left - T.WAVES[run.wave].secs - X.giveUp : 0; if (over > 0 && e.state !== 'in') { e.hp -= e.hpMax * dt / X.giveUpSecs; if (e.hp <= 0) { g.beat(e, e.by >= 0 ? e.by : 0); continue; } }      // worn out: its health goes by itself, so every boss fight ends
      if (dirt >= DIRTY && live && e.state !== 'in') { burn(g, e, g.messDps * 0.5 * worn(g) * dt); if (e.dead) continue; } e.slowed = false; stepBoss(g, e, t, td, ux, uy, dt); if (!e.dead && t && live && td < e.r * 0.86 + T.PLAYER.r && e.state !== 'in' && e.state !== 'stun' && e.pat !== 'air') hurtFriend(g, ti, T.BOSSES[e.type].dmg * (e.mini ? 0.7 : 1), false, e.type); continue; }
    const D = T.ENEMIES[e.type];
    if (e.state === 'in') { e.x += e.wx * dt; e.y += e.wy * dt; e.vx = e.wx; e.vy = e.wy; if (Math.abs(e.vx) > 5) e.face = e.vx < 0 ? -1 : 1; if (e.stateT >= e.dur) setState(e, 'go'); continue; }
    /* the mess under it */
    e.haste = false; for (let j = 0; j < freshN; j++) { const f = fresh[j]; if (f !== e && (f.x - e.x) ** 2 + (f.y - e.y) ** 2 < D_AURA2()) { e.haste = true; break; } }
    let sp = D.speed * g.speedMul; e.slowed = false;
    if (dirt >= DIRTY && D.mess > 0) { if (!e.haste && e.state !== 'act') { e.slowed = true; sp *= 1 - g.slow * D.mess; } if (live) { burn(g, e, g.messDps * D.mess * dt); if (e.dead) continue; } }
    if (e.haste) sp *= T.ENEMIES.freshener.haste;
    let wx = 0, wy = 0;      // which way it wants to go, at what share of its speed
    switch (D.ai) {
      case 'chase': wx = ux; wy = uy; break;
      case 'swarm': { const a = Math.sin(e.stateT * 4.2 + e.ph) * (td < 140 ? 0.25 : 0.75), c = Math.cos(a), s = Math.sin(a); wx = ux * c - uy * s; wy = ux * s + uy * c; break; }
      case 'soak': {
        e.think -= dt; if (e.think <= 0) { e.think = 0.5; e.gx = 0; let best = 60; for (let k = 0; k < 7; k++) { const a = Math.atan2(uy, ux) + (k - 3) * 0.33, d = 60 + rng() * 130, x = e.x + Math.cos(a) * d, y = e.y + Math.sin(a) * d, v = m.at(x, y) - Math.abs(k - 3) * 12; if (v > best) { best = v; e.gx = x; e.gy = y; } } }
        if (e.gx && td > 110) { const dx = e.gx - e.x, dy = e.gy - e.y, d = Math.hypot(dx, dy) || 1; if (d < 16) e.think = 0; wx = dx / d; wy = dy / d; } else { wx = ux; wy = uy; }
        break; }
      case 'shoot': {
        e.cd -= dt; const B = D.shot;
        if (e.state === 'wind') { e.aim = Math.atan2(uy, ux); if (e.stateT >= e.dur) { setState(e, 'act', 0.25); if (t && live) { const s = g.shot('bubble', B.sprite, -1, e.x + Math.cos(e.aim) * 24, e.y + Math.sin(e.aim) * 16); s.a = e.aim; s.vx = Math.cos(e.aim) * B.speed; s.vy = Math.sin(e.aim) * B.speed; s.life = 3; s.dmg = B.dmg; s.r = B.r; s.cleans = B.cleans; g.emit('squirt', e.x, e.y).enemy = e.type; } } break; }
        if (e.state === 'act') { if (e.stateT >= e.dur) setState(e, 'go'); break; }
        if (td < D.keep[0]) { wx = -ux; wy = -uy; } else if (td > D.keep[1]) { wx = ux; wy = uy; } else { wx = -uy * e.side * 0.6; wy = ux * e.side * 0.6; if (e.x < 60 || e.y < 60 || e.x > A.w - 60 || e.y > A.h - 60) { e.think -= dt; if (e.think <= 0) { e.side = -e.side; e.think = 1.5; } } }
        if (e.cd <= 0 && t && live && td < 560) { e.cd = B.every * (0.85 + rng() * 0.3); setState(e, 'wind', 0.5); e.aim = Math.atan2(uy, ux); g.emit('wind', e.x, e.y).enemy = e.type; }
        break; }
      case 'charge': {
        e.cd -= dt;
        if (e.state === 'wind') { if (e.stateT < e.dur - 0.25 && t) e.aim = Math.atan2(uy, ux); if (e.stateT >= e.dur) { setState(e, 'act', D.dashSecs); g.emit('dash', e.x, e.y).enemy = e.type; } break; }
        if (e.state === 'act') { sp = D.dash; wx = Math.cos(e.aim); wy = Math.sin(e.aim); e.vx = wx * sp; e.vy = wy * sp; if (e.stateT >= e.dur || e.x < e.r + 2 || e.y < e.r + 2 || e.x > A.w - e.r - 2 || e.y > A.h - e.r - 2) setState(e, 'stun', D.stun); break; }
        if (e.state === 'stun') { if (e.stateT >= e.dur) { setState(e, 'go'); e.cd = 0.8 + rng(); } break; }
        wx = ux; wy = uy; if (td < D.see && e.cd <= 0 && t && live) { setState(e, 'wind', D.wind); e.reach = D.dash * D.dashSecs; e.aim = Math.atan2(uy, ux); g.emit('wind', e.x, e.y).enemy = e.type; }
        break; }
      case 'wipe': {
        e.think -= dt; if (td < 170 && t) { if (e.state === 'act') setState(e, 'go'); wx = ux; wy = uy; break; }
        if (e.think <= 0) { e.think = 0.9; let best = 0; for (let k = 0; k < 14; k++) { const a = rng() * 6.283, d = 40 + rng() * 480, x = clamp(e.x + Math.cos(a) * d, 40, A.w - 40), y = clamp(e.y + Math.sin(a) * d, 40, A.h - 40), v = (m.at(x, y) + m.at(x + 40, y) + m.at(x - 40, y) + m.at(x, y + 40) + m.at(x, y - 40)) * (1 - d / 900); if (v > best) { best = v; e.gx = x; e.gy = y; } } if (best > 90) { if (e.state !== 'act') setState(e, 'act'); } else if (e.state === 'act') setState(e, 'go'); }
        if (e.state === 'act') { const dx = e.gx - e.x, dy = e.gy - e.y, d = Math.hypot(dx, dy) || 1; if (d < 24) e.think = 0; wx = dx / d; wy = dy / d; } else { wx = ux; wy = uy; }
        break; }
      case 'zigzag': { e.think -= dt; if (e.think <= 0) { e.think = 0.3 + rng() * 0.45; e.turn = (rng() - 0.5) * 2.7; } const c = Math.cos(e.turn), s = Math.sin(e.turn); wx = ux * c - uy * s; wy = ux * s + uy * c; break; }
      case 'vacuum': {      // lanes: across, a step toward the friend, back
        if (!e.n) { e.n = 1; e.side = ux < 0 ? -1 : 1; e.gy = e.y; }
        const past = e.side > 0 ? e.x - (t ? t.x : A.w) : (t ? t.x : 0) - e.x;
        if (Math.abs(e.y - e.gy) > 6) { wy = Math.sign(e.gy - e.y); } else { wx = e.side; if (past > 360 || (e.side > 0 ? e.x > A.w - 70 : e.x < 70)) { e.side = -e.side; e.gy = clamp(e.y + Math.sign(ty || 1) * Math.min(90, Math.max(40, Math.abs(ty))), 50, A.h - 50); } }
        for (let j = 0; j < run.dropN; j++) { const d = run.drops[j]; if (d.v > 0 && !d.dead && d.to < 0 && (d.x - e.x) ** 2 + (d.y - e.y) ** 2 < (e.r + 14) ** 2) { d.dead = true; e.belly += d.v; } }
        break; }
      case 'aura': { const k = td < 380 ? -1 : td > 520 ? 1 : 0; if (k) { wx = ux * k; wy = uy * k; } else { wx = -uy * e.side * 0.5; wy = ux * e.side * 0.5; } break; }
      case 'lob': {
        e.cd -= dt; const L = D.lob;
        if (e.state === 'wind') { if (e.stateT >= e.dur) { setState(e, 'act', 0.4); if (t && live) { const s = g.shot('glob', L.sprite, -1, e.x, e.y); lob(g, s, t.x + t.vx * 0.5 + (rng() - 0.5) * 60, t.y + t.vy * 0.5 + (rng() - 0.5) * 60, L.flight, 230); s.r = 20; s.blast = L.r; g.emit('lob', e.x, e.y).enemy = e.type; } } break; }
        if (e.state === 'act') { if (e.stateT >= e.dur) setState(e, 'go'); break; }
        if (td > 430) { wx = ux; wy = uy; } else if (td < 280) { wx = -ux * 0.8; wy = -uy * 0.8; } else { wx = -uy * e.side * 0.4; wy = ux * e.side * 0.4; }
        if (e.cd <= 0 && t && live && td < 620) { e.cd = L.every * (0.85 + rng() * 0.3); setState(e, 'wind', 0.6); e.aim = Math.atan2(uy, ux); g.emit('wind', e.x, e.y).enemy = e.type; }
        break; }
    }
    if (e.state !== 'act' || D.ai !== 'charge') { const q = Math.min(1, dt * (e.state === 'wind' || e.state === 'stun' ? 12 : 6)); e.vx += (wx * sp - e.vx) * q; e.vy += (wy * sp - e.vy) * q; }
    if (e.kx || e.ky) { const q = Math.max(0, 1 - dt * 4.5); e.kx *= q; e.ky *= q; if (Math.abs(e.kx) + Math.abs(e.ky) < 3) e.kx = e.ky = 0; }
    const ox = e.x, oy = e.y; e.x += (e.vx + e.kx) * dt; e.y += (e.vy + e.ky) * dt; g.block(e, e.r * 0.8, 60 * dt);
    e.x = clamp(e.x, e.r * 0.6, A.w - e.r * 0.6); e.y = clamp(e.y, e.r * 0.6, A.h - e.r * 0.6);
    if (e.state === 'wind') { const c = Math.cos(e.aim); if (Math.abs(c) > 0.1) e.face = c < 0 ? -1 : 1; } else if (Math.abs(e.vx) > 8) e.face = e.vx < 0 ? -1 : 1;
    if (D.cleans > 0) wipe(g, e, D, ox, oy);
    if (t && live && e.state !== 'stun') { const rr = e.r * 0.85 + T.PLAYER.r * 0.85; if (td < rr) hurtFriend(g, ti, D.dmg, false, e.type); }
  }
  apart(g);
}
const D_AURA2 = () => T.ENEMIES.freshener.aura ** 2;
/** What the mess itself does to a cleaner: no flash and no number, only their health going. */
function burn(g, e, d) { const i = g.burnBy, real = Math.min(d, e.hp); e.hp -= d; g.run.players[i].dealt += real; g.run.tallyAll.mess += real; if (e.hp <= 0) g.beat(e, e.by >= 0 ? e.by : i); }

/** Cleaning, a stamp every so many units walked and only where there is something to take off. */
function wipe(g, e, D, ox, oy) {
  const m = g.run.mess, r = D.cleans * e.k; e.cleanD += Math.hypot(e.x - ox, e.y - oy); const mop = D.ai === 'wipe'; if (!e.sx && !e.sy) { e.sx = ox; e.sy = oy; }
  if (e.cleanD < Math.max(14, mop ? r : r * 0.9) || m.stampN >= STAMPS) return; e.cleanD = 0;
  const x0 = e.sx, y0 = e.sy; e.sx = e.x; e.sy = e.y;
  if (m.at(e.x, e.y) < 8 && m.at(e.x + r * 0.7, e.y) < 8 && m.at(e.x - r * 0.7, e.y) < 8 && m.at(e.x, e.y + r * 0.7) < 8 && m.at(e.x, e.y - r * 0.7) < 8) return;
  let off;
  if (mop) { const dx = e.x - x0, dy = e.y - y0, l = Math.min(120, Math.hypot(dx, dy)); off = m.stamp('wipe', (e.x + x0) / 2, (e.y + y0) / 2, r, Math.atan2(dy, dx), l, 0.85, 0, -1); if (off > 2) g.emit('clean', e.x, e.y).r = r; }
  else off = m.stamp('clean', e.x, e.y, r, 0, 0, D.ai === 'soak' ? 0.6 : 0.8, 0, -1);
  if (D.ai === 'soak' && off > 0.2) { e.soak += off; e.k = 1 + Math.min(0.5, e.soak / 40); e.r = D.r * e.k; e.hp = Math.min(e.hpMax * 1.5, e.hp + D.soakHeal * g.hpMul); if (e.hp > e.hpMax) e.hpMax = e.hp; }
}

/** Cleaners push each other apart, softly: every pair in neighbouring cells of the grid once. */
function apart(g) {
  const E = g.run.enemies, A = g.run.arena, { head, next, cols, rows } = g;
  for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
    const c = cy * cols + cx; if (head[c] < 0) continue;
    for (let i = head[c]; i >= 0; i = next[i]) {
      const a = E[i]; if (a.dead || a.state === 'off') continue;
      for (let q = 0; q < 5; q++) {
        let j; if (q === 0) j = next[i]; else { const nx = cx + (q === 1 ? 1 : q - 3), ny = q === 1 ? cy : cy + 1; if (nx < 0 || nx >= cols || ny >= rows) continue; j = head[ny * cols + nx]; }
        for (; j >= 0; j = next[j]) {
          const b = E[j]; const dx = b.x - a.x, rr = (a.r + b.r) * 0.92; if (dx > rr || dx < -rr) continue; const dy = b.y - a.y, d2 = dx * dx + dy * dy; if (d2 >= rr * rr || b.dead || b.state === 'off') continue;
          const d = Math.sqrt(d2) || 1, f = (rr - d) * 0.16, nx = d2 ? dx / d : 1, ny = d2 ? dy / d : 0, wa = b.r / (a.r + b.r); a.x -= nx * f * wa * 2; a.y -= ny * f * wa * 2; b.x += nx * f * (1 - wa) * 2; b.y += ny * f * (1 - wa) * 2;
        }
      }
    }
  }
  for (let i = 0; i < g.run.enemyN; i++) { const e = E[i]; if (e.state === 'in' || e.boss) continue; if (e.x < 0) e.x = 0; else if (e.x > A.w) e.x = A.w; if (e.y < 0) e.y = 0; else if (e.y > A.h) e.y = A.h; }      // nobody is pushed off the floor
}
