// Everything in the air: poops in flight, bursts, green clouds, the golden wave, and the puffs and splashes you see where they end.
import { TAU, clamp, lerp } from '../core/util.js';
import { trace, sight, sectorAt } from '../map/index.js';
import { meets } from './bodies.js';
import { cover } from './friends.js';
import { soil } from './player.js';
import { popPotty } from './pickups.js';

const LIFE = 6, RAYS = 16, RINGS = 6, MOST_CLOUDS = 4, SELF = 0.5;      // SELF: how much of his own burst Kengo gets

export function createShots(g) {
  /** a picture that plays once where something happened: what 'splash' | 'puff' */
  g.puff = (what, x, y, z, scale = 1, tint = 0) => { if (g.puffs.length > 60) g.puffs.shift(); g.puffs.push({ id: g.newId(), what: what === 'splash' && (tint === 3 || tint === 4) ? (tint === 3 ? 'splash_green' : 'splash_gold') : what, n: what === 'puff' ? 3 : 4, x, y, z, t: 0, life: what === 'puff' ? 0.36 : 0.26, scale }); };
}

/** puts a poop in the air. `first`: how far it goes at once, so that it starts from the hand and not from the eyes */
export function throwShot(g, s, first = 0) {
  const shot = { id: g.newId(), type: 'shot', mine: false, arc: 0, damage: [0, 0], size: 24, tint: 0, sprite: 'shot_blob', scale: 1, fat: 4, push: 0, t: 0, bounce: 0, fuse: 0, burst: null, wave: null, rolling: false, left: 0, dead: false, angle: 0, ...s };
  shot.angle = Math.atan2(shot.vy, shot.vx); g.shots.push(shot);
  const v = Math.hypot(shot.vx, shot.vy); if (first && v > 1) fly(g, shot, first / v);
  return shot;
}

export function stepShots(g, dt) {
  for (const s of g.shots) if (!s.dead) { s.t += dt; if (s.fuse && s.t >= s.fuse) { s.dead = true; burst(g, s); } else if (s.t > LIFE) s.dead = true; else fly(g, s, dt); }
  if (g.shots.some((s) => s.dead)) g.shots = g.shots.filter((s) => !s.dead);
  stepClouds(g, dt); stepWaves(g, dt);
  for (const p of g.puffs) p.t += dt; if (g.puffs.length && g.puffs[0].t > g.puffs[0].life) g.puffs = g.puffs.filter((p) => p.t <= p.life);
}

function fly(g, s, dt) {
  const map = g.map; s.px = s.x; s.py = s.y; s.pz = s.z;
  if (s.rolling) { const on = sectorAt(map, s.x, s.y); if (on && s.z > on.floor + 9) s.rolling = false; else if (on) s.z = Math.max(s.z, on.floor + 8); const k = Math.exp(-dt * 0.8); s.vx *= k; s.vy *= k; s.vz = 0; }
  const dx = s.vx * dt, dy = s.vy * dt, dz = s.rolling ? 0 : s.vz * dt - s.arc * dt * dt / 2; if (!s.rolling) s.vz -= s.arc * dt;
  const hit = trace(map, s.x, s.y, s.z, s.x + dx, s.y + dy, s.z + dz); let t = hit ? hit.t : 1, who = null, pot = null;
  for (const f of g.friends) { if (f.out || f === s.owner) continue; const q = meets(f, s.x, s.y, s.z, dx, dy, dz, s.fat); if (q < t) { t = q; who = f; pot = null; } }
  for (const p of g.solids) { if (!(p.clean > 0)) continue; const q = meets(p, s.x, s.y, s.z, dx, dy, dz, s.fat); if (q < t) { t = q; who = null; pot = p; } }
  if (!s.mine && !g.player.flopped) { const q = meets(g.player, s.x, s.y, s.z, dx, dy, dz, s.fat); if (q < t) { t = q; who = g.player; pot = null; } }
  const x = s.x + dx * t, y = s.y + dy * t, z = s.z + dz * t;
  if (who || pot) { s.x = x; s.y = y; s.z = z; s.dead = true; strike(g, s, who || pot); return; }
  if (!hit) { s.x = x; s.y = y; s.z = z; return; }
  if (hit.sky) { s.dead = true; s.x = x; s.y = y; s.z = z; return; }
  if (s.bounce) {
    s.x = hit.x + hit.nx * 1.5; s.y = hit.y + hit.ny * 1.5; s.z = hit.z + hit.nz * 8; if (hit.kind === 'floor') { s.x = hit.x; s.y = hit.y; }
    if (g.time - s.left > 0.12) { land(g, hit, 30, s.tint); s.left = g.time; }
    const n = s.vx * hit.nx + s.vy * hit.ny + s.vz * hit.nz; s.vx -= (1 + s.bounce) * n * hit.nx; s.vy -= (1 + s.bounce) * n * hit.ny; s.vz -= (1 + s.bounce) * n * hit.nz; s.angle = Math.atan2(s.vy, s.vx);
    if (hit.kind === 'floor') { s.vx *= 0.86; s.vy *= 0.86; if (s.vz < 70) { s.vz = 0; s.rolling = true; } } return;
  }
  s.x = hit.x; s.y = hit.y; s.z = hit.z; s.dead = true;
  if (s.burst || s.wave) { burst(g, s, hit); return; }
  land(g, hit, s.size * g.r.range(0.85, 1.2), s.tint); g.puff('splash', hit.x + hit.nx * 4, hit.y + hit.ny * 4, hit.z + hit.nz * 4, clamp(s.size / 46, 0.45, 1.4), s.tint);
}

/** tells the painters. hit: what trace gave */
function land(g, hit, size, tint) { g.emit('land', hit.x, hit.y, hit.z, { nx: hit.nx, ny: hit.ny, nz: hit.nz, size, tint, kind: hit.kind, line: hit.line, side: hit.side, part: hit.part, sector: hit.sector }); }
/** a poop on somebody: the splash, and drops thrown back and to the sides */
export function splat(g, b, x, y, z, dx, dy, amount, size, tint, kind) {
  const n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n, side = g.r.range(-1, 1);
  g.emit('land', x, y, z, { nx: -ux, ny: -uy, nz: 0, size, tint, kind, line: null, side: 0, part: null, sector: sectorAt(g.map, x, y), who: b.type, id: b.id });
  g.emit('spray', x, y, z, { vx: -ux * 130 - uy * side * 110, vy: -uy * 130 + ux * side * 110, vz: 130, amount: Math.round(clamp(3 + amount * 0.35, 3, 40)), tint });
  g.puff('splash', x - ux * 6, y - uy * 6, z, clamp(size / 40, 0.5, 1.8), tint);
}
const rolled = (g, [a, b]) => g.r.range(a, b);
function strike(g, s, b) {
  if (b.clean !== undefined && b.pot) { const n = Math.hypot(s.vx, s.vy) || 1; splat(g, b, s.x, s.y, s.z, s.vx, s.vy, 10, s.size, s.tint, 'friend'); b.clean -= Math.max(5, rolled(g, s.damage)); if (b.clean <= 0) popPotty(g, b, 0.12); if (s.burst || s.wave) burst(g, s); return n; }
  const amount = rolled(g, s.damage);
  if (b === g.player && !g.duel) { splat(g, b, s.x, s.y, s.z, s.vx, s.vy, amount, s.size, s.tint, 'player'); soil(g, amount * g.SK.hurt, s.owner || s, { tint: s.tint }); }
  else { splat(g, b, s.x, s.y, s.z, s.vx, s.vy, amount, s.size, s.tint, 'friend'); cover(g, b, amount, { by: s.owner, tint: s.tint, dx: s.vx, dy: s.vy, push: s.push, quiet: true }); }
  if (s.burst || s.wave) burst(g, s);
}

/** something goes off: damage round about where it can see, splats on what is near, drops everywhere */
export function burst(g, s, hit = null) {
  const b = s.burst || { radius: 90, damage: 0, drops: 20 }, map = g.map, home = sectorAt(map, s.x, s.y); let z = s.z; if (home) z = clamp(z, home.floor + 6, Math.max(home.floor + 6, home.ceil - 6));
  const x = hit ? s.x + hit.nx * 6 : s.x, y = hit ? s.y + hit.ny * 6 : s.y;
  g.emit('boom', x, y, z, { radius: s.wave ? s.wave.radius : b.radius, tint: s.tint }); g.puff('splash', x, y, z + 14, clamp(b.radius / 55, 1.4, 3), s.tint); g.puff('puff', x, y, z + 30, 2.2);
  // the big splat under it and smaller ones round about
  const size = s.size || 90, lay = (dx, dy, dz, how) => { const h = trace(map, x, y, z, x + dx, y + dy, z + dz); if (h && !h.sky) land(g, h, how, s.tint); };
  if (hit && !hit.sky) land(g, hit, size, s.tint); if (!hit || hit.kind !== 'floor') lay(0, 0, -160, size);
  for (let i = 0; i < 6; i++) { const a = (i + g.r() * 0.7) / 6 * TAU, d = b.radius * 0.75; lay(Math.cos(a) * d, Math.sin(a) * d, i & 1 ? 20 : -z + (home ? home.floor : 0) - 1, size * g.r.range(0.35, 0.6)); }
  g.emit('spray', x, y, z + 8, { vx: 0, vy: 0, vz: 260, amount: b.drops || Math.round(b.radius / 4), tint: s.tint, all: true });
  if (b.damage) {
    const feel = (o) => { const d = Math.max(0, Math.hypot(o.x - x, o.y - y) - o.r), up = Math.max(0, o.z - z, z - o.z - o.h), q = Math.hypot(d, up); if (q >= b.radius) return 0; return sight(map, x, y, z, o.x, o.y, o.z + o.h * 0.5, { shots: true }) ? b.damage * (1 - q / b.radius) : 0; };
    for (const f of g.friends) { if (f.out || (f === s.owner)) continue; const n = feel(f); if (n > 1) { splat(g, f, f.x, f.y, f.z + f.h * 0.5, f.x - x, f.y - y, n, size * 0.5, s.tint, 'friend'); cover(g, f, n, { by: s.owner, tint: s.tint, dx: f.x - x, dy: f.y - y, push: 160, quiet: true }); } }
    const p = g.duel ? s.owner : g.player; if (p && !p.flopped) { const n = feel(p) * (!s.owner || s.owner === p ? SELF / (p.power.sauce && s.owner ? 2 : 1) : g.SK.hurt); if (n > 1) { const d = Math.hypot(p.x - x, p.y - y) || 1; p.kx += (p.x - x) / d * 260; p.ky += (p.y - y) / d * 260; if (g.duel) g.duel.hurt(p, n, { by: p, from: { x, y }, tint: s.tint }); else soil(g, n, { x, y }, { tint: s.tint }); } }
    for (const q of g.solids) if (q.clean > 0 && feel(q) > 8) { q.clean = 0; popPotty(g, q, 0.1 + g.r() * 0.12); }
  }
  if (s.wave) startWave(g, s, x, y, z);
}

/* ---- the Honker's clouds: they slow down, drift, hang, and cover whoever stands in them */
export function throwPuff(g, s, w) { const d = 20 / w.speed; g.clouds.push({ id: g.newId(), owner: s.owner, x: s.x + s.vx * d, y: s.y + s.vy * d, z: s.z, vx: s.vx, vy: s.vy, vz: s.vz * 0.6 + g.r.range(-12, 12), t: 0, life: w.cloud.life * g.r.range(0.85, 1.1), r: 12, full: w.cloud.radius, per: w.cloud.persecond * (s.damage && g.player.power.sauce ? 2 : 1), tint: w.tint, size: w.size, bite: g.r() * 0.25, stuck: false, start: [s.x, s.y] }); }
function stepClouds(g, dt) {
  if (!g.clouds.length) return; const map = g.map, k = Math.exp(-dt / 0.75);
  for (const c of g.clouds) {
    c.t += dt; c.r = 12 + (c.full - 12) * (1 - Math.exp(-c.t / 0.35)); c.vx *= k; c.vy *= k; c.vz = c.vz * k + (Math.sin(g.time * 2 + c.id) * 5) * dt;
    const x0 = c.start ? c.start[0] : c.x, y0 = c.start ? c.start[1] : c.y; c.start = null;
    const h = trace(map, x0, y0, c.z, c.x + c.vx * dt, c.y + c.vy * dt, c.z + c.vz * dt);
    if (h) { if (!c.stuck && !h.sky && h.kind === 'wall') land(g, h, c.size, c.tint); c.stuck = true; c.x = h.x + h.nx * 6; c.y = h.y + h.ny * 6; if (h.nz) { c.vz = 0; c.z = h.z + h.nz * 3; } else { const n = c.vx * h.nx + c.vy * h.ny; c.vx = (c.vx - 1.2 * n * h.nx) * 0.5; c.vy = (c.vy - 1.2 * n * h.ny) * 0.5; } }
    else { c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; }
    if (c.t >= c.life) { const d = trace(map, c.x, c.y, c.z, c.x, c.y, c.z - 200); if (d && !d.sky) land(g, d, c.size * g.r.range(0.7, 1), c.tint); }
  }
  g.clouds = g.clouds.filter((c) => c.t < c.life);
  // four bites a second for each friend; more than a few clouds on one place do no more
  for (const f of g.friends) {
    if (f.out || (g.steps + f.id) % 15) continue; let n = 0, per = 0, own = g.player; for (const c of g.clouds) if (n < MOST_CLOUDS && !(g.duel && c.owner === f) && Math.abs(c.x - f.x) < c.r + f.r && Math.hypot(c.x - f.x, c.y - f.y) < c.r + f.r && c.z > f.z - c.r && c.z < f.z + f.h + c.r) { n++; per += c.per; if (g.duel) own = c.owner; }
    if (n) { const tint = 3; cover(g, f, per * 0.25, { by: own, tint, dx: 0, dy: 0, soft: true, quiet: true }); if (g.r() < 0.5) splat(g, f, f.x + g.r.range(-f.r, f.r), f.y + g.r.range(-f.r, f.r), f.z + f.h * 0.6, f.x - own.x, f.y - own.y, 4, 24, tint, 'friend'); }
  }
  for (const q of g.solids) if (q.clean > 0 && g.steps % 15 === 0) for (const c of g.clouds) if (Math.hypot(c.x - q.x, c.y - q.y) < c.r + q.r) { q.clean -= c.per * 0.25; if (q.clean <= 0) { popPotty(g, q, 0.1); break; } }
}

/* ---- the golden wave: rolls out over the floor from where the glob landed, as far as that place can see */
function startWave(g, s, x, y, z) { g.waves.push({ id: g.newId(), x, y, z: z + 14, t: 0, ring: 0, w: s.wave, tint: s.tint, owner: s.owner, had: new Set(g.duel ? [s.owner] : []), ray: Array.from({ length: RAYS }, () => true), turn: g.r() * TAU }); }
function stepWaves(g, dt) {
  if (!g.waves.length) return; const map = g.map;
  for (const v of g.waves) {
    v.t += dt; const w = v.w, r = w.radius * Math.min(1, v.t / w.time);
    for (const f of g.friends) { if (f.out || v.had.has(f)) continue; const d = Math.hypot(f.x - v.x, f.y - v.y); if (d - f.r > r) continue; v.had.add(f); if (!sight(map, v.x, v.y, v.z, f.x, f.y, f.z + f.h * 0.5, { shots: true })) continue; const n = lerp(w.damage[1], w.damage[0], clamp(d / w.radius, 0, 1)); splat(g, f, f.x, f.y, f.z + 20, f.x - v.x, f.y - v.y, n, 70, v.tint, 'friend'); cover(g, f, n, { by: v.owner, tint: v.tint, dx: f.x - v.x, dy: f.y - v.y, push: 180, quiet: true }); }
    for (const q of g.solids) if (q.clean > 0 && Math.hypot(q.x - v.x, q.y - v.y) < r) { q.clean = 0; popPotty(g, q, 0.05); }
    while (v.ring < RINGS && v.t >= (v.ring + 1) / RINGS * w.time) {
      v.ring++; const R = w.radius * v.ring / RINGS; let sprays = 0;
      for (let i = 0; i < RAYS; i++) {
        if (!v.ray[i] || (v.ring === 1 && i & 1)) continue; const a = v.turn + (i + v.ring * 0.5) / RAYS * TAU, x = v.x + Math.cos(a) * R, y = v.y + Math.sin(a) * R, h = trace(map, v.x, v.y, v.z, x, y, v.z);
        if (h) { v.ray[i] = false; if (!h.sky) land(g, h, 60, v.tint); continue; }
        const d = trace(map, x, y, v.z, x, y, v.z - 260); if (d && !d.sky) { land(g, d, 46 + R * 0.06, v.tint); g.puff('splash', x, y, d.z + 12, 1.1, v.tint); if (sprays++ < 3) g.emit('spray', x, y, d.z + 6, { vx: Math.cos(a) * 60, vy: Math.sin(a) * 60, vz: 190, amount: Math.round(w.drops / RINGS / 3), tint: v.tint }); }
      }
    }
  }
  g.waves = g.waves.filter((v) => v.t < v.w.time + 0.02);
}
