// Bots, for tests, for tuning and for ?bot. 1: a child (backs away from the nearest thing, takes any card). 2: an ordinary player.
// 3: a good one. 4: a PERSON: sees late (half a second behind), looks one step ahead, does not notice every bubble, now and then walks the wrong way, takes the cards
// they fancy. It is set to fall where the owner fell in the game as it was in 2026 (wave 4 or so), so it is the one to tune by. They see only what is on the floor. They are not people: they never get bored, greedy, surprised or lost.
import { T } from './tune.js';
import { makeRng, mix } from './rng.js';

const DIRS = 16, DX = [], DY = []; for (let i = 0; i < DIRS; i++) { DX.push(Math.cos(i * Math.PI * 2 / DIRS)); DY.push(Math.sin(i * Math.PI * 2 / DIRS)); }
const near = [];
export const makeBot = (skill, seed, p) => ({ skill, rng: makeRng(mix(seed, 9001 + p)), wait: 0, dir: 0, pickT: 0, wander: 0, gx: 0, gy: 0, lookT: 0, goal: false, orbit: 1 });

export function stepBot(g, i, dt) {
  const { run } = g, p = run.players[i], b = p.bot, ph = run.state.phase;
  if (ph === 'break') { const k = run.state.picks[i]; if (k && k.left > 0) { b.pickT += dt; if (b.pickT > 0.4) { b.pickT = 0; choose(g, i, k); } } return; }
  if (ph !== 'wave' && ph !== 'sweep') { p.mx = p.my = 0; return; }
  if (p.down) return;
  b.wait -= dt; if (b.wait > 0) return;
  if (b.skill === 1) return child(g, p, b);
  if (b.skill === 4) { b.wait = 0.45 + b.rng() * 0.35; think(g, i, p, b); if (b.rng() < 0.14) { const a = b.rng() * 6.283; p.mx = Math.cos(a); p.my = Math.sin(a); } return; }
  b.wait = b.skill === 2 ? 0.26 + b.rng() * 0.14 : 0.08; think(g, i, p, b);
}

function child(g, p, b) {
  const { run } = g, E = run.enemies, A = run.arena; b.wait = 0.35 + b.rng() * 0.25; let e = null, bd = 300 * 300, close = 0;
  for (let i = 0; i < run.enemyN; i++) { const q = E[i], d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2; if (d < 200 * 200) close++; if (d < bd) { bd = d; e = q; } }
  if (e) { let dx = p.x - e.x, dy = p.y - e.y; const l = Math.hypot(dx, dy) || 1; dx = dx / l + (b.rng() - 0.5) * 0.7; dy = dy / l + (b.rng() - 0.5) * 0.7; if (p.x < 120) dx += 1; if (p.x > A.w - 120) dx -= 1; if (p.y < 120) dy += 1; if (p.y > A.h - 120) dy -= 1; const m = Math.hypot(dx, dy) || 1; p.mx = dx / m; p.my = dy / m; }
  else if (--b.wander <= 0 || p.mx === undefined) { b.wander = 2 + b.rng() * 4; const a = b.rng() * 6.283, x = A.w / 2 - p.x, y = A.h / 2 - p.y, l = Math.hypot(x, y) || 1; p.mx = Math.cos(a) * 0.7 + x / l * 0.3; p.my = Math.sin(a) * 0.7 + y / l * 0.3; }
  if (p.gut >= 1 && close >= 3 && b.rng() < 0.3) p.wantBig = true;
}

/** Try sixteen ways to go (and standing still); for each, look a little ahead at who will be there. */
function think(g, i, p, b) {
  const { run } = g, E = run.enemies, A = run.arena, good = b.skill === 3, human = b.skill === 4, see = good ? 480 : human ? 230 : 360, margin = good ? 70 : human ? 26 : 42, sp = T.PLAYER.speed * p.stats.speed; let n = 0, close = 0, hurtBoss = false; b.good = good;
  for (let k = 0; k < run.enemyN; k++) { const e = E[k]; if (e.state === 'off') continue; const d = Math.hypot(e.x - p.x, e.y - p.y) - e.r; if (d < see) near[n++] = e; if (d < 210) { close++; if (e.boss) hurtBoss = true; } }
  if (p.gut >= 1 && (close >= (good ? 9 : human ? 10 : 7) || (close >= 2 && p.hp < p.hpMax * 0.45) || (hurtBoss && close >= 3))) p.wantBig = true;
  /* somewhere worth going: a friend who is down, a donut when hurt, the thickest corn near enough */
  b.lookT -= good ? 0.08 : 0.33; if (b.lookT <= 0) {
    b.lookT = 0.3; b.goal = false; const o = run.players[1 - i];
    if (o && o.down && !(close > 12)) { b.gx = o.x; b.gy = o.y; b.goal = true; b.pull = 1.6; }
    else { let best = 0; for (let k = 0; k < run.dropN; k++) { const d = run.drops[k]; if (d.to >= 0) continue; const l = Math.hypot(d.x - p.x, d.y - p.y), v = (d.v > 0 ? Math.min(12, d.v) + 2 : d.kind === 'donut' ? (p.hp < p.hpMax * 0.7 ? 60 : 3) : 40) / (90 + l); if (v > best) { best = v; b.gx = d.x; b.gy = d.y; b.goal = true; } } b.pull = 0.55; }
  }
  let gx = 0, gy = 0; if (b.goal) { gx = b.gx - p.x; gy = b.gy - p.y; const l = Math.hypot(gx, gy) || 1; gx /= l; gy /= l; if (l < 30 && b.pull < 1) b.lookT = 0; if (b.pull > 1 && l < 50) { gx = gy = 0; } }
  const steps = good ? 3 : human ? 1 : 2; let best = -1e9, bk = -1;
  const keepX = (A.w / 2 - p.x) / A.w, keepY = (A.h / 2 - p.y) / A.h;
  for (let k = -1; k < DIRS; k++) {
    const dx = k < 0 ? 0 : DX[k], dy = k < 0 ? 0 : DY[k]; let s = k < 0 ? -0.35 : 0; s += (dx * gx + dy * gy) * b.pull + (dx * keepX + dy * keepY) * 0.7; if (k >= 0 && b.dir >= 0) s += (dx * DX[b.dir] + dy * DY[b.dir]) * 0.22;
    for (let q = 1; q <= steps; q++) {
      const t = q === 1 ? 0.22 : q === 2 ? 0.5 : 0.95, x = p.x + dx * sp * t, y = p.y + dy * sp * t, w = q === 1 ? 1.5 : q === 2 ? 1 : 0.6;
      const wall = Math.min(x, y, A.w - x, A.h - y); if (wall < 130) s -= (130 - wall) / 130 * 0.9 * w; if (wall < 10) s -= 0.6 * w;
      for (const o of run.props) if ((o.x - x) ** 2 + (o.y - y) ** 2 < (o.r + 34) ** 2) s -= 0.9 * w;
      for (let j = 0; j < n; j++) {
        const e = near[j]; let ex = e.x + e.vx * t, ey = e.y + e.vy * t; const dash = (e.state === 'wind' || e.state === 'act') && e.reach > 0 && e.pat !== 'suck' && e.pat !== 'fan' && e.pat !== 'arms' && e.pat !== 'flood' && e.pat !== 'socks';
        if (dash) { const c = Math.cos(e.aim), z = Math.sin(e.aim), rx = x - e.x, ry = y - e.y, u = Math.max(0, Math.min(e.reach + 60, rx * c + ry * z)); ex = e.x + c * u; ey = e.y + z * u; }
        const d = Math.hypot(ex - x, ey - y) - e.r - 22, m = e.boss ? margin * 1.8 : margin; if (d < m) s -= (d < 0 ? 2.2 : 1.2 * (1 - d / m)) * w * (dash || e.boss ? 1.8 : 1);
      }
      for (let j = 0; j < run.shotN; j++) { const o = run.shots[j]; if (o.owner >= 0 || (human && o.uid % 3)) continue; if (o.go === 3) { if ((o.tx - x) ** 2 + (o.ty - y) ** 2 < (o.blast + 26) ** 2) s -= 1.5 * w; continue; } const ox = o.x + o.vx * t - x, oy = o.y + o.vy * t - y, d = Math.hypot(ox, oy) - o.r - 20; if (d < 26) s -= (good ? 1.8 : 0.7) * w; }
      for (let j = 0; j < run.zoneN; j++) {
        const z = run.zones[j]; if (z.owner >= 0) continue; const zx = x - z.x, zy = y - z.y, d = Math.hypot(zx, zy);
        if (z.kind === 'suck') { if (z.cone && d < z.r) { let a = Math.atan2(zy, zx) - z.a; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (a < z.cone + 0.1) s -= (1.5 - a) * w; } continue; }
        if (d < z.r + 28) s -= (z.kind === 'slam' ? 2.5 : 1.1) * w * (1.2 - 0.5 * d / z.r);
      }
    }
    s += b.rng() * (good ? 0.05 : human ? 0.9 : 0.3); if (s > best) { best = s; bk = k; }
  }
  b.dir = bk; p.mx = bk < 0 ? 0 : DX[bk]; p.my = bk < 0 ? 0 : DY[bk];
}

const LIKE = { donut: 6, chili: 7.5, beans: 7, coffee: 5.5, cheese: 5.5, prunes: 5, bran: 5, gum: 4, honey: 4.5, yoghurt: 5, pepper: 5.5, curry: 3.5, undies: 9 };
function choose(g, i, k) {
  const { run } = g, p = run.players[i], b = p.bot; if (!k.cards.length) { run.skip(i); return; }
  if (b.skill === 1) { run.pick(i, (b.rng() * k.cards.length) | 0); return; }
  let best = -1, at = 0; for (let j = 0; j < k.cards.length; j++) { const c = k.cards[j]; let s = c.kind === 'food' ? LIKE[c.id] + (c.id === 'donut' && p.hp < p.hpMax * 0.5 ? 3 : 0) : c.isNew ? (p.weapons.length < 3 ? 8.5 : 6.5) : 6.5 + c.level * 0.7; s += b.rng() * (b.skill === 4 ? 8 : b.skill === 2 ? 5 : 1.5); if (b.only && c.kind === 'weapon' && c.isNew) s = -1; if (s > best) { best = s; at = j; } }
  if (b.skill === 3 && best < 7 && k.rerolls > 0) { run.reroll(i); return; }
  if (best < 0) run.skip(i); else run.pick(i, at);
}
