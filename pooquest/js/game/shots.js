// What flies and what it leaves: your poop, theirs, sticky patches, drops, the mess (CONTRACT.md 3.2, 3.5).
import { POOPS, AIM, PLAYER, FRUIT, GARDEN, THINGS, UPGRADES } from '../core/catalog.js';
import { T } from './tune.js';
import { wet, blocked, clampTo, pushOut, shakeNear, smash, solidOf } from './world.js';
import { bedAt, sow } from './garden.js';
import { strike } from './beasts.js';
import { hurt, room, swallow } from './you.js';
import { pump, pumpAt } from './trip.js';

function shoot(g, s) {
  s = { uid: ++g.uid, z: T.shotZ, vx: 0, vy: 0, a: 0, t: 0, tx: 0, ty: 0, vis: null, lob: false, ...s };
  if (s.lob) { const to = { x: s.tx, y: s.ty }; clampTo(g, to, 10); s.tx = to.x; s.ty = to.y; s.vx = (s.tx - s.x) / s.life; s.vy = (s.ty - s.y) / s.life; s.a = Math.atan2(s.vy, s.vx); }
  g.game.shots.push(s);
}
const zone = (g, z) => g.game.zones.push({ uid: ++g.uid, t: 0, slow: 1, vis: null, ...z });

/** Out of your back. Goes for the animal nearest that line; with none there, for the nearest empty garden bed. */
export function firePoop(g, id) {
  const p = g.game.player, P = POOPS[id], back = Math.atan2(-p.dirY, -p.dirX), lob = P.kind === 'lob', far = P.range * g.light, flight = P.flight * g.light;
  const reach = lob ? Math.min(AIM.range, far + P.blast) : AIM.range, secs = (d) => (lob ? flight : d / P.speed);
  let best = null, bs = Infinity;
  const consider = (o, vx, vy, bed) => {
    const d0 = Math.hypot(o.x - p.x, o.y - p.y); if (d0 > (bed && lob ? far + GARDEN.r : reach)) return;
    const x = o.x + vx * secs(d0), y = o.y + vy * secs(d0), a = Math.atan2(y - p.y, x - p.x), off = Math.abs(Math.atan2(Math.sin(a - back), Math.cos(a - back)));
    const score = bed ? d0 : off + d0 / reach * 0.4;
    if (off <= AIM.cone && score < bs) { bs = score; best = { a, d: Math.hypot(x - p.x, y - p.y) }; }
  };
  for (const a of g.game.animals) if (a.state !== 'dazed') consider(a, a.vx, a.vy);
  if (P.breaks && (!best || bs > 0.5)) for (const t of g.game.things) if (THINGS[t.kind].breaks) { const s = solidOf(t); consider({ x: Math.max(s.x0, Math.min(s.x1, p.x)), y: (s.y0 + s.y1) / 2 }, 0, 0); }
  if (P.cloud && pumpAt(g)) { const s = solidOf(pumpAt(g)); consider({ x: Math.max(s.x0, Math.min(s.x1, p.x)), y: Math.max(s.y0, Math.min(s.y1, p.y)) }, 0, 0); }      // the tank
  if (!best) for (const t of g.game.things) if (t.kind === 'bed' && t.state === 0) consider(t, 0, 0, true);
  const a = best ? best.a : back, d = best ? Math.min(far, best.d) : far;
  const s = { kind: id, sprite: P.sprite, mine: true, x: p.x + Math.cos(back) * 14, y: p.y + Math.sin(back) * 8, r: P.r, color: P.color };
  if (lob) shoot(g, { ...s, lob: true, life: flight, tx: p.x + Math.cos(a) * d, ty: p.y + Math.sin(a) * d });
  else for (let i = 0; i < P.n; i++) { const q = a + (P.n > 1 ? i / (P.n - 1) - 0.5 : 0) * P.spread; shoot(g, { ...s, a: q, vx: Math.cos(q) * P.speed, vy: Math.sin(q) * P.speed, life: far / P.speed }); }
  g.emit('fire', p.x, p.y, { poop: id });
}
/** at you, or at (tx, ty). L.high: it comes from that high up */
export function throwPie(g, a, L, tx = g.game.player.x, ty = g.game.player.y) {
  const up = (a.up || 0) + (L.high || 0), life = L.flight * g.light; const to = { x: tx, y: ty }; clampTo(g, to, 10); tx = to.x; ty = to.y;
  shoot(g, { kind: 'cowpie', sprite: L.sprite, mine: false, lob: true, x: a.x + Math.cos(a.aim) * a.r * 0.8, y: a.y + Math.sin(a.aim) * a.r * 0.5, tx, ty, z: up + T.shotZ, from0: up, r: L.high ? 44 : L.sprite === 'shot.pat' ? 26 : 13, life, color: L.color, from: a, by: L });
  zone(g, { kind: 'mark', mine: false, x: tx, y: ty, r: L.blast, life, color: L.color });
}
export function squirt(g, a, Q) {
  const n = Q.n || 1;
  for (let i = 0; i < n; i++) {
    const q = a.aim + (n > 1 ? i / (n - 1) - 0.5 : 0) * (Q.spread || 0);
    shoot(g, { kind: 'squirt', sprite: Q.sprite, mine: false, x: a.x + Math.cos(q) * a.r, y: a.y + Math.sin(q) * a.r, a: q, vx: Math.cos(q) * Q.speed, vy: Math.sin(q) * Q.speed, r: Q.r, life: Q.range / Q.speed * g.light, color: Q.color, by: Q });
  }
}
/** something sticky dropped where an animal runs */
export function trail(g, a, L) { zone(g, { kind: 'pat', mine: false, x: a.x, y: a.y, r: L.r, life: L.secs, color: L.color, slow: L.slow }); }
const harder = (g) => UPGRADES.sauce.dmg[g.game.up.sauce];

function land(g, s) {
  const { game } = g, P = s.mine ? POOPS[s.kind] : s.by, p = game.player;
  if (s.lob) {
    for (const a of game.animals) if (a !== s.from && Math.hypot(a.x - s.x, a.y - s.y) < P.blast + a.r && P.dmg) strike(g, a, P.dmg * (s.mine ? harder(g) : 1), s.kind, s.mine);
    if (!s.mine && Math.hypot(p.x - s.x, p.y - s.y) < P.blast) hurt(g, P.dmg, s.x, s.y);
  }
  if (P.breaks && s.mine) smash(g, s.x, s.y, P.blast, 'brick');
  if (s.mine) { shakeNear(g, s.x, s.y); if (sow(g, s.kind, s.x, s.y)) return; }      // what is planted is gone: no mess, no patch
  if (P.cloud && pump(g, s.x, s.y)) return;
  if (P.cloud) { zone(g, { kind: 'gas', mine: true, x: s.x, y: s.y, r: P.cloud.r, life: P.cloud.secs, color: s.color }); g.emit('gas', s.x, s.y, { r: P.cloud.r }); return; }
  if (P.light) { zone(g, { kind: 'glow', mine: true, x: s.x, y: s.y, r: P.light.r, life: P.light.secs, color: s.color }); g.emit('light', s.x, s.y, { r: P.light.r }); }
  if (wet(g, s.x, s.y)) { g.emit('plunk', s.x, s.y); return; }
  const m = game.mess;
  if (bedAt(g, s.x, s.y) < 0) m.stamps[m.stampN++] = { kind: P.splat < 18 ? 'drip' : 'splat', x: s.x, y: s.y, r: P.splat, a: g.rng() * 6.283, len: 0, amount: 0.9, color: s.color, p: s.mine ? 0 : -1 };
  g.emit('splat', s.x, s.y, { r: P.splat });
  if (P.pat) zone(g, { kind: 'pat', mine: s.mine, x: s.x, y: s.y, r: P.pat.r, life: P.pat.secs, color: s.color, slow: P.pat.slow });
}

export function stepShots(g, dt) {
  const { game } = g, p = game.player, { w, h } = game.arena;
  for (let i = game.shots.length - 1; i >= 0; i--) {
    const s = game.shots[i]; s.t += dt;
    let done = s.t >= s.life;
    if (s.lob) {
      if (done) { s.x = s.tx; s.y = s.ty; s.z = 0; } else { const u = s.t / s.life; s.x += s.vx * dt; s.y += s.vy * dt; s.z = (T.shotZ + (s.from0 || 0)) * (1 - u) + 4 * T.lobHigh * u * (1 - u); }
    } else {
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.x < 0 || s.y < 0 || s.x > w || s.y > h) { clampTo(g, s, 1); done = true; }
      if (s.mine) { for (const a of game.animals) if (a.state !== 'dazed' && Math.hypot(a.x - s.x, a.y - s.y) < a.r + s.r) { strike(g, a, POOPS[s.kind].dmg * harder(g), s.kind, true); done = true; break; } }
      else if (p.out <= 0 && p.z < T.duck && Math.hypot(p.x - s.x, p.y - s.y) < p.r + s.r) { hurt(g, s.by.dmg, s.x - s.vx, s.y - s.vy); done = true; }
      if (!done && ((!(s.by && s.by.over) && blocked(g, s.x, s.y, 0)) || (s.mine && bedAt(g, s.x, s.y, true) >= 0))) done = true;
    }
    if (done) { land(g, s); game.shots.splice(i, 1); }
  }
  for (let i = game.zones.length - 1; i >= 0; i--) { const z = game.zones[i]; z.t += dt; if (z.t >= z.life) game.zones.splice(i, 1); }
}

/* ---- what an animal drops, and a tree */
/** Things hop out all round a circle. */
export function spill(g, kinds, x, y, r) {
  for (const kind of kinds) { const q = g.rng() * 6.283, v = r * 1.4 + 60 + g.rng() * 60; g.game.drops.push({ uid: ++g.uid, kind, x, y, z: 0, t: 0, to: false, vis: null, vx: Math.cos(q) * v, vy: Math.sin(q) * v }); }
}
export function dropLoot(g, a, B) {
  const out = [];
  for (let n = B.corn; n > 0;) { const v = n >= 5 ? 5 : 1; out.push(v === 5 ? 'corn5' : 'corn1'); n -= v; }
  if (B.tuft && g.rng() < B.tuftChance) out.push(B.tuft);
  spill(g, out, a.x, a.y, a.r);
}
export function stepDrops(g, dt) {
  const { game } = g, p = game.player;
  for (let i = game.drops.length - 1; i >= 0; i--) {
    const d = game.drops[i]; d.t += dt;
    if (d.t < T.dropRest) { const u = d.t / T.dropRest; d.x += d.vx * dt; d.y += d.vy * dt; d.z = 4 * 60 * u * (1 - u); pushOut(g, d, 12); clampTo(g, d, 12); continue; }
    d.z = 0;
    const F = FRUIT[d.kind];
    if (F && (p.out > 0 || room(p, F) < 1)) d.to = false;      // no room: it stays where it is
    if (F && !d.to && d.t >= F.lie) { game.drops.splice(i, 1); continue; }
    const dx = p.x - d.x, dy = p.y - d.y, l = Math.hypot(dx, dy);
    if (p.out > 0) { d.to = false; continue; }
    if (l < PLAYER.pickup && !(F && room(p, F) < 1)) d.to = true;
    if (!d.to) continue;
    const step = T.dropSpeed * dt;
    if (l > p.r + step) { d.x += dx / l * step; d.y += dy / l * step; d.z = 20; continue; }
    game.drops.splice(i, 1);
    if (d.kind === 'corn1' || d.kind === 'corn5') g.gain('corn', d.kind === 'corn5' ? 5 : 1, p.x, p.y);
    else if (F) { g.emit('pickup', p.x, p.y, { kind: d.kind }); swallow(g, d.kind, 1); }
    else { g.emit('pickup', p.x, p.y, { kind: d.kind }); g.gain(d.kind, 1, p.x, p.y); }
  }
}
