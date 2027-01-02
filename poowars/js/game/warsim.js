// Stall Wars, the part that moves: the simulation of sim.js plus two people with health, dirt that can be dug away, the two stalls, wind, experience
// and the upgrades kept for a match. Everything a shot can change is in the snapshot, so the computer player's tries come out like the real thing.
import { CRITTERS, FOOD_IDS, PHYS, WARS } from '../core/catalog.js';
import { SIZE, SCALE, BACK } from '../figure/cast.js';
import { Sim, levelSnapshot, H } from './sim.js';
import { CAT, LOOSE, clamp } from './rules.js';

export const HEAL = 25;
const XP = { toilet: 40, food: 15, creature: 1 / 20, plank: 7 };             // creatures: their points in the catalog, times this
const WALK = 170, GRIP = 1100, WET = 70, STEP = 44;                // how fast a shuffle goes; how fast a push dies out on dirt and on a slick; how high a bump he steps over
const PIECE = { scatter: 0.3, spray: 0.22 };                       // what one small piece is worth against a whole poo
const TEAR = 330;                                                  // the push that tears a nailed plank off, units/s
const MOVES_OVER = 14;                                             // half the width of his feet

/** How much of each supercharge a shot has: what the player keeps (0..3) plus what was fed for this one shot. The table the cards promise. */
export function levels(perks, fed) { const w = {}; for (const f of FOOD_IDS) w[f] = Math.min(4, (perks[f] || 0) + fed.reduce((n, q) => n + (q === f ? 1 : 0), 0)); return w; }
export const flight = (w) => [1 + 0.12 * w.coffee, 1 - 0.15 * w.marshmallow];                   // times the speed, times the weight

/** What is a shooter's own stall, measured from his feet: a poo in here goes past his planks. */
const HOME = { back: 270, front: 175, up: 330 };

export function warSnapshot(L, terrain, { seed, animals, slingAhead, keep = null, hurt = 1 }) {
  const S = levelSnapshot(L, terrain, { seed, players: 2 }); S.men = []; S.wet = []; S.river = L.river || 0; S.hurt = hurt;
  L.spawns.slice(0, 2).forEach((p, i) => {
    const id = animals[i], face = i ? -1 : 1, u = SCALE[id], x = p.x - face * slingAhead, y = terrain.floor(x, p.y - 80);
    S.men.push({ kind: 'figure', id: S.nextId++, i, animal: id, x, y, vx: 0, vy: 0, face, w: SIZE[id][0] * u * 0.62, h: SIZE[id][1] * u * 0.94, back: BACK[id], hp: WARS.hp, go: 0, walkLeft: 0, out: false, air: false, hurtT: -9 });
  });
  const k = keep || { xp: [0, 0], rank: [0, 0], perks: [{}, {}], pending: [0, 0], held: [[], []] };
  S.xp = k.xp.slice(); S.rank = k.rank.slice(); S.perks = k.perks.map((p) => ({ ...p })); S.pending = k.pending.slice(); S.held = k.held.map((h) => h.slice());
  return S;
}

export class WarSim extends Sim {
  save() {
    const S = super.save(); S.men = this.men.map((m) => ({ ...m, b: null })); S.wet = this.wet.map((q) => ({ ...q })); S.river = this.river; S.hurt = this.hurt;
    S.xp = this.xp.slice(); S.rank = this.rank.slice(); S.perks = this.perks.map((p) => ({ ...p })); S.pending = this.pending.slice(); return S;
  }
  load(S) {
    if (!this.fx) { if (!this.own) this.own = S.terrain.clone(); else this.own.copy(S.terrain); S = { ...S, terrain: this.own }; }      // a ghost digs in its own dirt
    super.load(S);
    this.men = S.men.map((m) => ({ ...m, b: null })); this.wet = S.wet.map((q) => ({ ...q })); this.river = S.river; this.hurt = S.hurt; this.wreck = 0; this.chew = 0; this.xp = S.xp.slice(); this.rank = S.rank.slice(); this.perks = S.perks.map((p) => ({ ...p })); this.pending = S.pending.slice(); this.dealt = [0, 0];
    for (const m of this.men) if (!m.out) m.b = this.phys.addBody({ shape: 'box', w: m.w, h: m.h, x: m.x - m.face * m.back, y: m.y - m.h / 2, type: 'kinematic', friction: 0.6, restitution: 0.1, cat: m.i ? CAT.FIGURE2 : CAT.FIGURE, mask: CAT.POO | LOOSE, user: m });
  }

  /* ---------------------------------------------------------------- the shot */
  arm(s, o) {
    this.player = o.player || 0;
    const w = levels(this.perks[this.player], s.fed), kept = Object.keys(this.perks[this.player]), [fast, light] = flight(w);
    s.wars = w; s.fed = [...s.fed, ...kept]; for (const f of FOOD_IDS) s[f] = 0;            // what sim.js would do with them is off; these count instead
    s.lemon = w.lemon / 3;                                                    // (sim.js: three planks for one lemon) a plank a level
    s.tricks = 1; s.trickAt2 = -1; s.gum = w.gum; s.fast = fast; s.count = 1 + w.sprinkles; s.big = 1 + 0.25 * w.marshmallow; s.light = light; s.dense = 1 + 0.5 * w.nut;
    this.dealt = [0, 0]; this.wreck = 0; this.chew = 0;
  }
  ownBit() { return this.player ? CAT.FIGURE2 : CAT.FIGURE; }
  /** It leaves past his own nose, his planks, his toilet and whatever else has fallen on him (otherwise a toilet knocked over the sling would trap him); once it is out of the stall everything counts, he too. */
  pooMask(p) { return 0xffff & ~CAT.POO & ~(p.armed ? 0 : this.ownBit()) & ~(p.out ? 0 : LOOSE | CAT.TOILET); }
  outside(p) { const m = this.men[this.player], dx = (p.b.x - m.x) * m.face; return dx > HOME.front || dx < -HOME.back || p.b.y < m.y - HOME.up; }
  pushPoos(h) {
    super.pushPoos(h);
    const m = this.men[1 - this.player], k = this.shot.wars.magnet;
    for (const p of this.poos) {
      if (p.gone || p.hidden) continue; const b = p.b; if (!p.out && this.outside(p)) { p.out = true; b.mask = this.pooMask(p); } if (!p.armed && p.out && this.t - p.t0 > 0.45) { p.armed = true; b.mask = this.pooMask(p); }
      if (!k || p.small || p.onN) continue; this.steer(b, this.t - p.t0, m, k); p.pvx = b.vx; p.pvy = b.vy;
    }
  }
  /** The magnet: a moving thing b turns toward somebody. */
  steer(b, t, m, k) {
    if (m.out || t < 0.2) return;
    const dx = m.b.x - b.x, dy = m.b.y - b.y, d = Math.hypot(dx, dy), v = Math.hypot(b.vx, b.vy); if (d > 1000 || v < 100 || b.vx * dx + b.vy * dy < 0) return;
    const side = (b.vx * dy - b.vy * dx) / (v * d), a = clamp(side * 3, -1, 1) * 0.55 * k * H, c = Math.cos(a), n = Math.sin(a), vx = b.vx * c - b.vy * n; b.vy = b.vx * n + b.vy * c; b.vx = vx;
  }
  /** A poo has struck something that is not a creature. It bursts on ground, planks and people; a toilet it bounces about in. */
  warHit(p, o, c) {
    if (p.fused) return;
    if (o.kind === 'figure') this.fuse(p, c.x, c.y, o);
    else if (o.kind === 'dirt' || o.kind === 'static' || (o.kind === 'block' && c.speed > 60)) { p.lands++; if (p.slam || p.lands > this.shot.gum) this.fuse(p, c.x, c.y, null); }
  }
  fuse(p, x, y, man) { p.fused = true; this.booms.push({ p, x, y, man }); }
  dropPoo(p, how) {
    if (how === 'rest' && this.live && !p.gone) { if (!p.fused) this.fuse(p, p.b.x, p.b.y + p.r * 0.6, null); return; }       // it came to rest on a heap of blocks: it goes off all the same
    super.dropPoo(p, how);
  }
  burst(q) {
    const p = q.p, share = (p.small ? PIECE[p.animal === 'rabbit' ? 'scatter' : 'spray'] : 1) * (this.shot.count > 1 ? 0.8 : 1);
    super.dropPoo(p, 'burst'); this.harm(q.x, q.y, share, p.small ? 0.55 : p.slam ? 1.2 : 1, q.man, p);
  }
  onExplode(x, y, R, pow, kind) { if (kind === 'pie' && this.shot) this.harm(x, y, 1, 1.35, null, null); }       // the cow pat, set off in the air
  harm(x, y, share, wide, man, p) {
    const w = this.shot.wars, hot = 1 + 0.12 * w.chili, R = WARS.blastR * (1 + 0.3 * w.chili) * wide, C = WARS.craterR * (1 + 0.35 * w.chili) * wide, hard = share * hot * (1 + 0.35 * w.nut);
    for (const m of this.men) {
      if (m.out) continue; const b = m.b, dx = Math.max(0, Math.abs(b.x - x) - m.w / 2), dy = Math.max(0, Math.abs(b.y - y) - m.h / 2), d = Math.hypot(dx, dy);
      const n = m === man ? WARS.direct : d < R ? WARS.blast * (1 - d / R) * (this.covered(x, y, m) ? WARS.cover : 1) : 0; const k = hard * this.hurt; if (n * k >= 0.5) this.hurtMan(m, Math.round(n * k), Math.sign(b.x - x) || 1);
    }
    this.dig(x, man ? Math.max(y, man.y - C * 0.5) : y, C, w.lemon);          // a hit in the belly still takes a bite out of the ground he stands on
    if (p) this.explode(x, y, R * 1.2, 0.6 * (0.4 + 0.6 * share) * hot, 'wars', p);
    if (w.prune && !(p && p.small)) {
      const r = 110 + 60 * w.prune; this.wet.push({ x, y, r, by: this.player, left: 2 + w.prune, k: w.prune }); if (this.fx) this.fx.slick(x, y, r);
      const m = this.men[1 - this.player]; if (!m.out && this.onWet(m)) m.vx += (Math.sign(m.x - x) || -m.face) * (150 + 70 * w.prune);
    }
  }
  /** Is there a plank between a bang and somebody? */
  covered(x, y, m) { const dx = m.b.x - x, dy = m.b.y - y, d = Math.hypot(dx, dy) || 1, r = this.phys.raycast(x - dx / d * 30, y - dy / d * 30, m.b.x, m.b.y, LOOSE); return !!r; }
  hurtBlock(e, dmg, hard) {
    const was = e.hp; super.hurtBlock(e, dmg, hard); if (e.nail && was - e.hp > 25) this.unnail(e); if (e.stall < 0 && this.live) this.chew += Math.max(0, was - Math.max(0, e.hp)); if (e.stall !== 1 - this.player || !this.live) return; this.wreck += Math.max(0, was - Math.max(0, e.hp));
    if (e.hp <= 0 && was > 0) this.learn(XP.plank);
  }
  /* The planks of a stall are nailed: they do not move at all until something strong enough has a go at them, or what they stand on is gone. */
  shove(b, dvx, dvy, dav) { const e = b.user; if (e && e.nail) { if (Math.hypot(dvx, dvy) < TEAR) return; this.unnail(e); } super.shove(b, dvx, dvy, dav); }
  unnail(e) {
    if (!e.nail) return; e.nail = false; if (!e.gone && e.b) { this.phys.setType(e.b, 'dynamic'); this.phys.wake(e.b); this.emit('hit', e.b.x, e.b.y, { speed: 500, material: 'door', damage: 0 }); if (this.fx) this.fx.dust(e.b.x, e.b.y, 3); }
    for (const q of this.blocks) if (q.nail && q.on && q.on.includes(e.i)) this.unnail(q);
    for (const g of this.gadgets) if (g.of === e.i && !g.gone) this.pop(g);
    const b = e.b; if (b) for (const q of this.phys.query(b.x - e.ext - 20, b.y - e.ext - 20, b.x + e.ext + 20, b.y + e.ext + 20, [])) if (q.type === 'dynamic') this.phys.wake(q);
  }
  breakBlock(e) { this.unnail(e); super.breakBlock(e); }
  dig(x, y, C, deep) {
    const T = this.terrain; let hit = T.carve(x, y, C); for (let i = 1; i <= (deep ? 1 + 2 * deep : 0); i++) hit = T.carve(x, y + i * C * 0.75, C * (1 - 0.04 * i)) || hit;
    if (!hit) return; this.trace(); this.emit('crater', x, y, { radius: C }); if (this.fx) this.fx.crater(x, y, C);
    const low = y + C * (deep ? 2 + 1.5 * deep : 1) + 120; for (const b of this.phys.query(x - C - 150, y - C - 250, x + C + 150, low, [])) if (b.type === 'dynamic') this.phys.wake(b);
    for (const e of this.blocks) if (e.nail && !e.on && !e.gone && T.floor(e.b.x, e.b.y) > e.b.y + 14 + (Math.abs(Math.sin(e.b.a)) * (e.b.w || 60) + Math.abs(Math.cos(e.b.a)) * (e.b.h || 60)) / 2) this.unnail(e);      // nothing left under a wall
    for (const q of this.toilets) { if (q.rope || q.ride >= 0 || q.fall) continue; q.landY = this.landing(q); if (q.landY > q.y + 5) { q.fall = true; q.vy = 0; for (const b of q.parts) this.phys.setType(b, 'kinematic'); } }
  }

  /* ---------------------------------------------------------------- the two of them */
  hurtMan(m, n, dir) {
    if (n <= 0 || m.hp <= 0 || !this.live) return; m.hp = Math.max(0, m.hp - n); m.hurtT = this.t; m.vx += dir * n * 6; this.dealt[m.i] += n; this.hits++;
    this.emit('hurt', m.b.x, m.b.y, { player: m.i, damage: n }); if (this.fx) this.fx.text(m.b.x, m.y - m.h - 20, `${n}`, 'damage', m.i);
    if (m.i !== this.player) this.learn(n);
  }
  learn(n) {
    if (!this.live) return; const i = this.player; this.xp[i] += Math.round(n * (1 + (this.shot ? this.shot.wars.nugget : 0)));
    while (this.rank[i] < WARS.xp.length && this.xp[i] >= WARS.xp[this.rank[i]]) { this.rank[i]++; this.pending[i]++; const m = this.men[i]; this.emit('levelup', m.x, m.y - m.h, { player: i }); if (this.fx) this.fx.text(m.x, m.y - m.h - 60, 'Level up!', 'heal', i); }
  }
  onPlop(T) {
    const m = this.men[this.player]; if (m.hp > 0) { const n = Math.min(HEAL, WARS.hp - m.hp); m.hp += n; this.emit('heal', m.x, m.y - m.h / 2, { player: m.i, amount: n }); if (this.fx) this.fx.text(m.x, m.y - m.h - 20, n ? `+${n}` : 'Lovely!', 'heal', m.i); }
    this.learn(XP.toilet);
  }
  points() { return 0; }          // no score here: experience instead
  gain(id, x, y) { const l = this.held[this.player]; this.hits++; this.emit('food', x, y, { id }); if (this.fx) this.fx.food(id, x, y, this.player); if (l.length < 3) l.push(id); this.learn(XP.food); }
  hurtCritter(c, n, vx, vy) {
    const was = c.gone; super.hurtCritter(c, n, vx, vy); if (was || !c.gone || !this.live) return;
    this.learn(CRITTERS[c.t].points * XP.creature); if (!c.food) this.gain(FOOD_IDS[this.rng.int(FOOD_IDS.length)], c.x, c.y);
  }
  knock(a, b, c) {                // a block that lands on somebody
    super.knock(a, b, c); const m = a.kind === 'figure' ? a : b.kind === 'figure' ? b : null, e = m === a ? b : a; if (!m || e.kind !== 'block' || c.speed < 280 || this.t - m.hurtT < 0.35) return;
    const n = Math.round(Math.min(16, e.mass * (c.speed - 220) * 1.4e-5)); if (n > 1) this.hurtMan(m, n, Math.sign(m.b.x - c.x) || 1);
  }

  onWet(m) { for (const q of this.wet) if (q.by !== m.i && Math.abs(q.x - m.x) < q.r && Math.abs(q.y - m.y) < 170) return q; return null; }
  /** The ground under his feet: the highest of three places, not counting walls beside him. */
  footing(x, y) {
    const T = this.terrain; let g = T.floor(x, y - STEP);
    for (const o of [-MOVES_OVER, MOVES_OVER]) if (!T.solid(x + o, y - STEP)) g = Math.min(g, T.floor(x + o, y - STEP)); return g;
  }
  blocked(m, s) {
    const T = this.terrain, x = m.x + s * 22; if (x < 90 || x > this.W - 90) return true; if (T.solid(x, m.y - STEP) || T.floor(x, m.y - STEP) < m.y - 36) return true;
    const o = this.men[1 - m.i]; if (!o.out && Math.abs(o.x - x) < 190 && (o.x - m.x) * s > 0) return true;
    for (const k of [0.25, 0.75]) { const bx = m.b.x, by = m.y - m.h * k; if (this.phys.raycast(bx, by, bx + s * (m.w / 2 + 8), by, CAT.STATIC | LOOSE)) return true; }
    return false;
  }
  moveMan(m, h) {
    if (m.out) return; const T = this.terrain; if (!m.go && !m.vx && !m.air && m.ver === T.version) return;
    const wet = this.onWet(m), go = m.walkLeft > 0 ? m.go : 0;
    if (!m.air) {
      if (go) m.vx += clamp(go * WALK - m.vx, -(wet ? 300 : 2400) * h, (wet ? 300 : 2400) * h);
      else { const f = (wet ? WET : GRIP) * h; m.vx -= clamp(m.vx, -f, f); if (wet) { const y0 = T.floor(m.x - 12, m.y - STEP), y1 = T.floor(m.x + 12, m.y - STEP), k = clamp((y1 - y0) / 24, -1, 1); if (Math.abs(k) > 0.09) m.vx += k * 700 * h; } }
    }
    if (m.vx) { const s = Math.sign(m.vx); if (this.blocked(m, s)) m.vx = 0; else { const dx = m.vx * h; m.x += dx; if (m.walkLeft > 0) m.walkLeft = Math.max(0, m.walkLeft - Math.abs(dx)); } }
    const g = this.footing(m.x, m.y), gone = g >= this.H - 1;
    if (!m.air && !gone && g - m.y < 14) m.y = g; else { m.vy += PHYS.g * h; m.y += m.vy * h; m.air = true; if (!gone && m.y >= g) { if (m.vy > 300 && this.fx) this.fx.dust(m.x, g, 6); m.y = g; m.vy = 0; m.air = false; } }
    m.ver = T.version;
    if (m.y > this.H + 80 || (this.river && m.y > this.river + 40)) { m.out = true; m.hp = 0; m.vx = m.vy = 0; this.phys.removeBody(m.b); m.b = null; this.emit('fall', m.x, this.H, { player: m.i }); if (this.river) this.splash(m.x, 1.6); }
  }
  /** Something went into the river. */
  splash(x, k) { this.emit('river', x, this.river, { size: k }); if (this.fx) this.fx.river(x, this.river, k); }
  drown() {
    for (const p of this.poos) if (!p.gone && !p.hidden && p.b.y > this.river + 40) { this.splash(p.b.x, p.small ? 0.4 : 1); this.dropPoo(p, 'out'); }
    for (const e of this.blocks) if (!e.gone && !e.wet && e.b.y > this.river + 20) { e.wet = true; this.splash(e.b.x, 0.7); }
  }
  step() {
    for (const m of this.men) { this.moveMan(m, H); if (m.b) { m.b.vx = (m.x - m.face * m.back - m.b.x) / H; m.b.vy = (m.y - m.h / 2 - m.b.y) / H; } }
    super.step();
    for (const m of this.men) if (m.b) { m.b.x = m.x - m.face * m.back; m.b.y = m.y - m.h / 2; m.b.a = 0; m.b.vx = m.b.vy = m.b.av = 0; }
    if (this.river) this.drown();
  }
  /** How much of a stall still stands, 0..1: planks that are whole and about where they were put. */
  standing(i) { let n = 0, k = 0; for (const e of this.blocks) if (e.stall === i) { n++; if (e.gone || !e.b) continue; if (e.hx === undefined) { e.hx = e.b.x; e.hy = e.b.y; } if (Math.hypot(e.b.x - e.hx, e.b.y - e.hy) < 50) k++; } return n ? k / n : 0; }
  get still() { return this.men.every((m) => m.out || (!m.air && Math.abs(m.vx) < 4)); }
  get settled() { return super.settled && (this.still || this.quietT > WARS.settleMax); }
  /** Enough seen for somebody only trying shots out. */
  get done() { return this.live && !this.poos.length && !this.booms.length && this.quietT > 0.1 && this.still; }
  /** Where his sling stands: in front of him, nearer if there is a wall of dirt in the way. */
  slingOf(m, ahead, up, out) {
    const T = this.terrain, y = m.y - up; let k = ahead; for (; k > 0; k -= 12) { const x = m.x + m.face * k; if (!T.solid(x, y - 26) && !T.solid(x, y) && !T.solid(x, y + 30) && !T.solid(x + m.face * 24, y)) break; }
    k = Math.max(0, k); out.x = m.x + m.face * k; out.y = y; out.ground = T.floor(out.x, y); out.face = m.face; out.stand = out.feet = m.y; return out;
  }
}
