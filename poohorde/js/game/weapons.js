// The ten weapons (CONTRACT 3.2) and everything that flies, whoever let it go.
import { T, X } from './tune.js';
import { FOREVER } from './world.js';
import { paint, hurtFriend } from './players.js';

const at = (v, l) => (Array.isArray(v) ? v[l] : v);
const LIFT = 26;      // how high a level shot flies above the floor

/** The nearest cleaner to a point within `range`, or null. */
function nearest(g, x, y, range) {
  const E = g.run.enemies; let b = null, bd = range * range;
  for (let i = 0; i < g.run.enemyN; i++) { const e = E[i]; if (e.dead || e.state === 'off' || (e.boss && e.state === 'in')) continue; let dx = e.x - x, dy = e.y - y, d = dx * dx + dy * dy; if (e.boss) { d = Math.max(0, Math.sqrt(d) - e.r); d *= d; } if (d < bd) { bd = d; b = e; } }
  return b;
}
/** Some cleaner in range, chosen evenly; `skip` counts how many of the last ones not to repeat. */
const pickList = [];
function gather(g, x, y, range) {
  const E = g.run.enemies; let n = 0; for (let i = 0; i < g.run.enemyN; i++) { const e = E[i]; if (e.dead || e.state === 'off' || (e.boss && e.state === 'in')) continue; const dx = e.x - x, dy = e.y - y, rr = range + (e.boss ? e.r : 0); if (dx * dx + dy * dy < rr * rr) pickList[n++] = e; }
  return n;
}
/** The middle of the thickest crowd: try a dozen cleaners and count who stands near each. */
let cx = 0, cy = 0;
function crowd(g, x, y, range, R, notX, notY) {
  const n = gather(g, x, y, range); if (!n) return false; let best = -1;
  for (let k = 0; k < Math.min(n, 12); k++) {
    const e = pickList[n <= 12 ? k : (g.rng() * n) | 0]; if (notX > -1e5 && (e.x - notX) ** 2 + (e.y - notY) ** 2 < R * R) continue;
    let s = g.near(e.x, e.y, R, g.list) + (e.boss ? 6 : 0) + g.rng() * 0.5; if (s > best) { best = s; cx = e.x + e.vx * 0.45; cy = e.y + e.vy * 0.45; }
  }
  return best >= 0;
}

/** Everything in a circle is hit; the floor gets its splat. */
export function blast(g, owner, x, y, r, dmg, splat, kind, push) {
  const n = g.near(x, y, r, g.list2); for (let i = 0; i < n; i++) { const e = g.list2[i]; g.shove(e, x, y, push); g.hit(e, dmg, owner, kind); }
  g.zone('blast', owner, x, y, r, 0.35); const v = g.emit('blast', x, y); v.r = r; v.p = owner;
  if (splat > 0) splatAt(g, owner, x, y, splat, 0.8);
}
function splatAt(g, i, x, y, r, am) { paint(g, i, g.run.mess.stamp(r < 18 ? 'drip' : 'splat', x, y, r, g.rng() * 6.283, 0, am, g.run.players[i].color, i)); g.emit('splat', x, y).r = r; }

export function stepWeapons(g, dt) {
  const { run } = g, P = run.players, live = run.state.phase === 'wave'; run.jets.length = 0;
  for (let i = 0; i < P.length; i++) {
    const p = P[i]; p.boost = 1; if (p.down) continue; const S = p.stats;
    for (let q = 0; q < p.weapons.length; q++) {
      const w = p.weapons[q], W = T.WEAPONS[w.id], l = w.level - 1; if (!W) continue; const dmg = W.dmg ? W.dmg[l] * S.dmg : 0;
      switch (W.kind) {
        case 'aura': {
          const R = W.radius[l] * S.area; if (!w.zone || w.zone.dead) w.zone = g.zone('cloud', i, p.x, p.y, R, FOREVER);
          const z = w.zone; z.x = p.x; z.y = p.y; z.r = R; z.armed = true; z.lv = w.level; w.on = true; const tick = W.tick / S.rate; w.tickT -= dt; w.cool = Math.max(0, w.tickT / tick);
          if (w.tickT > 0 || !live) break; w.tickT += tick; if (w.tickT < 0) w.tickT = 0; const n = g.near(p.x, p.y, R, g.list2);
          for (let k = 0; k < n; k++) { const e = g.list2[k]; if (W.push[l]) g.shove(e, p.x, p.y, W.push[l]); g.hit(e, dmg, i, w.id); }
          break; }
        case 'orbit': {
          const n = W.n[l], R = W.radius[l] * S.area; w.on = true; w.ang += W.turns * 6.2832 * Math.min(1.8, S.rate) * dt;
          while (w.flies.length < n) { const f = g.shot('flies', W.sprite, i, p.x, p.y); f.r = W.r; f.life = FOREVER; f.color = 0; w.flies.push(f); }
          for (let k = 0; k < n; k++) {
            const f = w.flies[k], a = w.ang + k * 6.2832 / n, x = p.x + Math.cos(a) * R, y = p.y + Math.sin(a) * R; f.vx = (x - f.x) / dt; f.vy = (y - f.y) / dt; f.x = x; f.y = y; f.z = 30 + Math.sin(a * 3) * 8; f.a = a + 1.5708; f.t += dt;
            if (!live) continue; const m = g.near(x, y, W.r, g.list2), b = i * 5 + k;
            for (let j = 0; j < m; j++) { const e = g.list2[j]; if (e.bite[b] > run.time) continue; e.bite[b] = run.time + W.again / S.rate; g.shove(e, p.x, p.y, 60); g.hit(e, dmg, i, w.id); }
          }
          break; }
        case 'jet': {
          w.t -= dt; if (w.t <= 0) { w.on = !w.on && live; w.t = w.on ? W.on[l] : W.off[l] / S.rate; w.tickT = 0; if (w.on) fire(g, i, w.id); }
          if (!w.on) { w.cool = Math.max(0, w.t / (W.off[l] / S.rate)); break; }
          w.cool = 1; p.boost = Math.max(p.boost, W.boost[l]); const J = w.jet || (w.jet = { owner: i, x: 0, y: 0, a: 0, len: 0, width: 0, color: p.color }); const wd = W.width[l] * S.area, a = Math.atan2(-p.dirY, -p.dirX), c = Math.cos(a), s = Math.sin(a), len = W.len[l];
          J.x = p.x + c * 14; J.y = p.y + s * 10; J.a = a; J.len = len; J.width = wd; J.color = p.color; run.jets.push(J);
          w.tickT -= dt; if (w.tickT > 0) break; w.tickT += 0.15; const mx = J.x + c * len / 2, my = J.y + s * len / 2, n = g.near(mx, my, len / 2 + wd / 2, g.list2);
          for (let k = 0; k < n; k++) { const e = g.list2[k], dx = e.x - J.x, dy = e.y - J.y, u = Math.max(0, Math.min(len, dx * c + dy * s)), o = Math.hypot(dx - c * u, dy - s * u); if (o < wd / 2 + e.r) { g.shove(e, p.x, p.y, 40); g.hit(e, W.dps[l] * S.dmg * 0.15, i, w.id); } }
          paint(g, i, run.mess.stamp('streak', mx, my, wd * W.splat * Math.sqrt(S.flow), a, len, 0.3, p.color, i));
          break; }
        default: {
          const cd = at(W.cd, l) / S.rate; w.t -= dt; w.cool = Math.max(0, Math.min(1, w.t / cd)); if (w.t > 0 || !live) break;
          if (shoot(g, i, p, w, W, l, dmg)) { w.t = cd; w.cool = 1; fire(g, i, w.id); } else w.t = 0.08;
        }
      }
    }
  }
}
function fire(g, i, id) { const p = g.run.players[i], e = g.emit('fire', p.x, p.y); e.p = i; e.weapon = id; }

function shoot(g, i, p, w, W, l, dmg) {
  const { rng } = g, S = p.stats, area = S.area, sp = area * S.flow;
  switch (W.kind) {
    case 'aim': {
      const e = nearest(g, p.x, p.y, W.range); if (!e) return false; const t = Math.hypot(e.x - p.x, e.y - p.y) / W.speed, a0 = Math.atan2(e.y + e.vy * t - p.y, e.x + e.vx * t - p.x), n = W.n[l];
      for (let k = 0; k < n; k++) { const s = straight(g, w.id, W.sprite, i, p.x, p.y, a0 + (k - (n - 1) / 2) * 0.13, W.speed, W.range * 1.15 / W.speed); s.r = W.r; s.dmg = dmg; s.pierce = W.pierce[l]; s.splat = W.splat * sp; }
      return true; }
    case 'ring': {
      if (!nearest(g, p.x, p.y, W.range[l] + 260)) return false; const n = W.n[l]; w.ang += 0.37;
      for (let k = 0; k < n; k++) { const s = straight(g, w.id, W.sprite, i, p.x, p.y, w.ang + k * 6.2832 / n, W.speed, W.range[l] / W.speed * (0.9 + rng() * 0.15)); s.r = W.r; s.dmg = dmg; s.splat = W.splat * sp; s.go = 1; }
      return true; }
    case 'cone': {
      const near = nearest(g, p.x, p.y, W.range * 1.05); if (!near) return false; const n = W.n[l]; let a0 = Math.atan2(p.dirY, p.dirX);
      const want = Math.atan2(near.y - p.y, near.x - p.x); let d = want - a0; d = Math.atan2(Math.sin(d), Math.cos(d)); a0 += Math.max(-X.coneLean, Math.min(X.coneLean, d));      // the fan leans a little toward somebody it can nearly reach
      for (let k = 0; k < n; k++) { const s = straight(g, w.id, W.sprite, i, p.x, p.y, a0 + ((k + 0.5) / n - 0.5) * W.spread + (rng() - 0.5) * 0.05, W.speed * (0.92 + rng() * 0.16), W.range / W.speed); s.r = W.r; s.dmg = dmg; s.pierce = W.pierce[l]; s.color = 0; }
      return true; }
    case 'lob': {
      const n = W.n[l], R = W.blast[l] * area; let px = -1e6, py = -1e6, any = false;
      for (let k = 0; k < n; k++) {
        if (!crowd(g, p.x, p.y, W.range, R, px, py)) { if (!any) return false; cx = px + (rng() - 0.5) * R * 2; cy = py + (rng() - 0.5) * R * 2; } any = true; px = cx; py = cy;
        const s = g.shot(w.id, p.friend === 'wombat' ? 'shot.cube' : W.sprite, i, p.x, p.y); lob(g, s, cx, cy, W.flight * (1 + k * 0.15), 230); s.r = W.r; s.dmg = dmg; s.blast = R; s.splat = R * W.splat * Math.sqrt(S.flow);
      }
      return true; }
    case 'boomerang': {
      const e = nearest(g, p.x, p.y, W.reach[l] * 1.15); if (!e) return false; const a0 = Math.atan2(e.y - p.y, e.x - p.x), n = W.n[l];
      for (let k = 0; k < n; k++) { const s = straight(g, w.id, W.sprite, i, p.x, p.y, a0 + (n > 1 ? k * 6.2832 / n * (n === 2 ? 1 : 0.5) : 0), W.speed, 6); s.r = W.r; s.dmg = dmg; s.go = W.reach[l]; s.splat = W.splat * sp; }
      return true; }
    case 'rain': {
      let m = gather(g, p.x, p.y, W.range); if (!m) return false; const n = W.n[l];
      for (let k = 0; k < n; k++) {
        let x, y; if (m > 0) { const j = (rng() * m) | 0, e = pickList[j]; x = e.x + e.vx * W.fall * 0.8; y = e.y + e.vy * W.fall * 0.8; if (!e.boss) pickList[j] = pickList[--m]; else { x += (rng() - 0.5) * e.r; y += (rng() - 0.5) * e.r; } } else { x = p.x + (rng() - 0.5) * 500; y = p.y + (rng() - 0.5) * 500; }
        const s = g.shot(w.id, W.sprite, i, x, y); s.z = 700; s.high = 700; s.r = 17; s.life = W.fall + k * 0.05; s.dmg = dmg; s.blast = W.blast[l] * area; s.splat = s.blast * W.splat * 0.75 * Math.sqrt(S.flow); s.a = 1.5708; s.go = 2;
      }
      return true; }
    case 'mine': {
      const { zones } = g.run; let n = 0, old = null; for (let k = 0; k < g.run.zoneN; k++) { const z = zones[k]; if (z.kind === 'pat' && z.owner === i && !z.dead) { n++; if (!old || z.t > old.t) old = z; } }
      if (n >= W.live[l] && old) burst(g, old);      // no more than so many lie about: the oldest goes off by itself
      const z = g.zone('pat', i, p.x - p.dirX * 26, p.y - p.dirY * 26, W.r, FOREVER); z.dmg = dmg; z.blast = W.blast[l] * area; z.armAt = W.arm; z.lv = w.level; return true; }
  }
  return false;
}
function straight(g, kind, sprite, i, x, y, a, sp, life) { const s = g.shot(kind, sprite, i, x, y); s.a = a; s.vx = Math.cos(a) * sp; s.vy = Math.sin(a) * sp; s.life = life; return s; }
/** Send a shot up and over to (tx, ty). */
export function lob(g, s, tx, ty, flight, high) { const A = g.run.arena; s.tx = Math.max(10, Math.min(A.w - 10, tx)); s.ty = Math.max(10, Math.min(A.h - 10, ty)); s.life = flight; s.high = high; s.vx = (s.tx - s.x) / flight; s.vy = (s.ty - s.y) / flight; s.a = Math.atan2(s.vy, s.vx); s.go = 3; }
function burst(g, z) { if (z.dead) return; z.dead = true; const S = g.run.players[z.owner].stats; blast(g, z.owner, z.x, z.y, z.blast, z.dmg, z.blast * T.WEAPONS.pats.splat * Math.sqrt(S.flow), 'pats', 160); }

/* ------------------------------------------------------------------ what flies */
export function stepShots(g, dt) {
  const { run } = g, S = run.shots, A = run.arena, P = run.players;
  for (let i = 0; i < run.shotN; i++) {
    const s = S[i]; if (s.dead || s.kind === 'flies') continue; s.t += dt; const u = s.t / s.life;
    if (s.go === 3) {      // over the top
      if (u < 1) { s.x += s.vx * dt; s.y += s.vy * dt; s.z = LIFT * (1 - u) + 4 * s.high * u * (1 - u); s.a += (s.owner >= 0 ? 7 : 4) * dt; continue; }
      s.dead = true; s.x = s.tx; s.y = s.ty; s.z = 0; if (s.owner >= 0) { blast(g, s.owner, s.x, s.y, s.blast, s.dmg, s.splat, s.kind, 170); } else land(g, s); continue;
    }
    if (s.go === 2) { if (u < 1) { s.z = s.high * (1 - u * u); continue; } s.dead = true; s.z = 0; blast(g, s.owner, s.x, s.y, s.blast, s.dmg, s.splat, s.kind, 60); continue; }
    if (s.kind === 'curly') {
      const p = P[s.owner], W = T.WEAPONS.curly;
      if (!s.back) { const far = Math.hypot(s.x - s.sx, s.y - s.sy) / s.go; const v = W.speed * Math.max(0.25, 1.15 - far * 0.9), l = Math.hypot(s.vx, s.vy) || 1; s.vx *= v / l; s.vy *= v / l; if (far >= 0.97 || s.t > 1.6) { s.back = true; s.hitN = 0; s.hits.fill(0); splatAt(g, s.owner, s.x, s.y, s.splat, 0.6); } }
      else { const dx = p.x - s.x, dy = p.y - s.y, l = Math.hypot(dx, dy) || 1, v = W.speed * Math.min(1.2, 0.35 + (s.w += dt) * 2.2); s.vx = dx / l * v; s.vy = dy / l * v; if (l < 26 || s.t > s.life || p.down) { s.dead = true; continue; } }
      s.a += 14 * dt;
    } else if (u >= 1) { s.dead = true; s.z = 0; if (s.splat > 0) splatAt(g, s.owner, s.x, s.y, s.splat, 0.55); else if (s.owner < 0) pop(g, s); continue; }
    else if (s.go === 1) s.z = LIFT * (1 - u * u) + 14 * u * (1 - u);
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.x < 0 || s.y < 0 || s.x > A.w || s.y > A.h) { if (s.kind === 'curly') { s.x = Math.max(0, Math.min(A.w, s.x)); s.y = Math.max(0, Math.min(A.h, s.y)); if (!s.back) s.t = 9; } else { s.dead = true; continue; } }
    if (s.owner < 0) {
      for (let j = 0; j < P.length; j++) { const p = P[j], rr = s.r + T.PLAYER.r * 0.8; if (!p.down && (p.x - s.x) ** 2 + (p.y - s.y) ** 2 < rr * rr) { hurtFriend(g, j, s.dmg, false, s.kind); pop(g, s); s.dead = true; break; } }
      continue;
    }
    const n = g.near(s.x, s.y, s.r, g.list2);
    for (let j = 0; j < n; j++) {
      const e = g.list2[j]; let seen = false; const m = Math.min(s.hitN, 32); for (let k = 0; k < m; k++) if (s.hits[k] === e.uid) { seen = true; break; } if (seen) continue;
      s.hits[s.hitN++ % 32] = e.uid; g.shoveBy(e, s.vx, s.vy, 90); g.hit(e, s.dmg, s.owner, s.kind);
      if (s.kind !== 'curly' && s.pierce-- <= 0) { s.dead = true; if (s.splat > 0) splatAt(g, s.owner, s.x, s.y, s.splat, 0.6); break; }
    }
  }
}
/** One of theirs bursts: a bubble cleans where it does. */
function pop(g, s) { if (s.cleans > 0 && g.run.mess.at(s.x, s.y) > 0) g.run.mess.stamp('clean', s.x, s.y, s.cleans, 0, 0, 0.8, 0, -1); }
/** One of theirs comes down: bleach spreads, a sock slaps. */
function land(g, s) {
  const P = g.run.players, r = s.blast;
  if (s.kind === 'glob') { const L = T.ENEMIES.bleach.lob, z = g.zone('bleach', -1, s.x, s.y, L.r, L.secs); z.dps = L.dps; z.armed = true; z.cleanT = 1; g.run.mess.stamp('bleach', s.x, s.y, L.r, 0, 0, 1, 0, -1); g.emit('clean', s.x, s.y).r = L.r; return; }
  for (let j = 0; j < P.length; j++) { const p = P[j]; if (!p.down && (p.x - s.x) ** 2 + (p.y - s.y) ** 2 < (r + 10) ** 2) hurtFriend(g, j, s.dmg, false, s.kind); }
  if (g.run.mess.at(s.x, s.y) > 0) g.run.mess.stamp('clean', s.x, s.y, r * 0.7, 0, 0, 0.7, 0, -1);
}

/* ------------------------------------------------------------------ what lies on the floor */
export function stepZones(g, dt) {
  const { run } = g, Z = run.zones, P = run.players;
  for (let i = 0; i < run.zoneN; i++) {
    const z = Z[i]; if (z.dead) continue; z.t += dt; if (z.t >= z.life) { z.dead = true; continue; }
    if (z.kind === 'pat') { if (!z.armed) { z.armed = z.t >= z.armAt; continue; } if (g.near(z.x, z.y, T.WEAPONS.pats.trigger - 22, g.list) > 0) burst(g, z); continue; }
    if (z.kind !== 'bleach' && z.kind !== 'suds') continue;
    if (!z.armed) { if (z.t >= z.armAt) { z.armed = true; z.cleanT = 0; } else continue; }
    z.cleanT -= dt; if (z.cleanT <= 0) { z.cleanT = 0.8; if (dirtyIn(run.mess, z)) run.mess.stamp(z.kind === 'bleach' ? 'bleach' : 'clean', z.x, z.y, z.r * 0.95, 0, 0, 0.9, 0, -1); }
    if (z.life - z.t < 0.4) continue;      // drying up: it no longer hurts
    for (let j = 0; j < P.length; j++) { const p = P[j]; if (p.down) continue; const rr = z.r * 0.92; if ((p.x - z.x) ** 2 + (p.y - z.y) ** 2 > rr * rr) continue; if (z.slow) p.soaped = true; if (z.dps > p.zone) p.zone = z.dps; }
  }
  for (let j = 0; j < P.length; j++) { const p = P[j]; if (p.zone > 0) { p.tickT -= dt; if (p.tickT <= 0) { p.tickT = 0.5; hurtFriend(g, j, p.zone * 0.5, true, 'floor'); } } else if (p.tickT > 0) p.tickT -= dt; p.zone = 0; }
}
function dirtyIn(m, z) { const r = z.r * 0.55; return m.at(z.x, z.y) > 20 || m.at(z.x + r, z.y) > 20 || m.at(z.x - r, z.y) > 20 || m.at(z.x, z.y + r) > 20 || m.at(z.x, z.y - r) > 20; }
