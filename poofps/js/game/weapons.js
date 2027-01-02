// What Kengo holds: choosing, lifting and lowering it, firing. Each weapon works as its words in the catalog say; the numbers are there.
import { WEAPONS, AMMO } from '../core/catalog.js';
import { sight } from '../map/index.js';
import { clamp, wrap } from '../core/util.js';
import { throwShot, throwPuff } from './shots.js';
import { noise } from './friends.js';

const SWAP = 0.17, CONE = 6 * Math.PI / 180, HAND = 33, LOFT = 320;
/** pictures of each weapon's firing (ART's), and how long the whole run of them takes */
export const SHOW = { mitts: [4, 0.34], squeezy: [3, 0.2], bucket: [5, 0.6], softserve: [4, 0.16], logger: [4, 0.6], horn: [3, 0.14], throne: [5, 1.5] };
const HEAVE = 0.5;      // the Golden Toilet: from the chain to the glob
const BEST = [7, 5, 3, 4, 6, 2, 1];

export function createWeapons(g) { g.hold = { st: 'up', t: 1, next: 0, cool: 0, show: null, showT: 0, showN: 0, showLen: 0, charge: 0, held: false, dry: 0, heave: -1, flash: 0, wob: 0, queue: 0, fat: false }; }

export const canFire = (p, id) => { const w = WEAPONS[id]; return !!w && p.has.includes(id) && (!w.ammo || p.ammo[w.ammo] >= w.use); };
/** the best one with something in it. The Golden Toilet and the logs are not chosen for him: too dear, and too near */
export const bestWeapon = (p) => BEST.find((id) => id !== 7 && id !== 5 && canFire(p, id)) || BEST.find((id) => canFire(p, id)) || 1;

export function chooseWeapon(g, id) { const p = g.player, h = g.hold; if (!p.has.includes(id)) return false; const now = h.next || p.weapon; if (id === now) return false; if (id === p.weapon) { h.next = 0; h.st = 'up'; h.t = 1 - h.t; return true; } if (h.st !== 'lower') { h.t = h.st === 'up' ? 1 - h.t : 0; h.st = 'lower'; } h.next = id; h.charge = 0; return true; }

export function stepWeapons(g, input, dt) {
  const p = g.player, h = g.hold, want = input.weapon;
  h.cool = Math.max(0, h.cool - dt); h.dry = Math.max(0, h.dry - dt); h.flash = Math.max(0, h.flash - dt); if (h.show) { h.showT += dt; if (h.showT >= h.showLen) h.show = null; }
  if (g.state !== 'play') { h.st = 'lower'; h.t = Math.min(1, h.t + dt / 0.4); h.charge = 0; h.heave = -1; return; }
  if (h.heave >= 0) { if ((h.heave -= dt) <= 0) { h.heave = -1; release(g, p, WEAPONS[7]); } h.held = input.fire; return; }      // nothing else while it is coming
  if (want === 'next' || want === 'prev') { const d = want === 'next' ? 1 : -1, n = WEAPONS.length - 1; let id = h.next || p.weapon; for (let i = 0; i < n; i++) { id = (id - 1 + d + n) % n + 1; if (canFire(p, id)) { chooseWeapon(g, id); break; } } }
  else if (want >= 1 && want <= 7) chooseWeapon(g, want | 0);
  if (h.st === 'lower') { h.t += dt / SWAP; if (h.t >= 1) { p.weapon = h.next || p.weapon; h.next = 0; h.st = 'up'; h.t = 0; h.show = null; h.cool = Math.min(h.cool, 0.1); g.emit('swap', p.x, p.y, p.z + HAND, { weapon: p.weapon }); } h.held = input.fire; return; }
  if (h.st === 'up') { h.t += dt / SWAP; if (h.t >= 1) { h.st = 'ready'; h.t = 0; } else { h.held = input.fire; return; } }
  const w = WEAPONS[p.weapon], fresh = input.fire && !h.held; h.held = input.fire;
  if (fresh) h.queue = 0.3; else if (h.queue > 0) h.queue -= dt;      // a press a little too early still counts
  if (w.charge) {      // a nugget for each squeeze; keep squeezing and a fat one comes
    if (!input.fire) h.charge = 0;
    if (h.queue > 0) { if (h.cool <= 0) { h.queue = h.charge = 0; shoot(g, p, w); } return; }
    if (!input.fire || h.cool > 0) return; const left = p.ammo[w.ammo];
    if (left < w.charge.use) { h.charge = 0; if (left < w.use) shoot(g, p, w); return; }
    h.charge += dt; if (h.charge >= w.charge.time) { h.charge = 0; shoot(g, p, w, true); } return;
  }
  if ((input.fire || h.queue > 0) && h.cool <= 0) { h.queue = 0; shoot(g, p, w); }
}

function shoot(g, p, w, fat = false) {
  const h = g.hold, use = fat ? w.charge.use : w.use;
  if (w.ammo && p.ammo[w.ammo] < use) { if (h.dry <= 0) { h.dry = 0.4; g.emit('empty', p.x, p.y, p.z + HAND, { weapon: w.id }); chooseWeapon(g, bestWeapon(p)); } return false; }
  if (w.ammo && !g.freeAmmo) p.ammo[w.ammo] -= use;
  h.cool = fat ? 0.4 : 1 / w.rate; h.fat = fat; h.show = fat ? 'fat' : 'fire'; h.showT = 0; [h.showN, h.showLen] = fat ? [3, 0.34] : SHOW[w.key]; h.flash = 0.07;
  g.emit('fire', p.x + Math.cos(p.angle) * 20, p.y + Math.sin(p.angle) * 20, p.z + HAND, fat ? { weapon: w.id, charged: true } : { weapon: w.id }); noise(g);
  if (w.wave) h.heave = HEAVE; else release(g, p, w, fat);
  return true;
}

/** the friend (or full potty) he is pointing at, if any: within about six degrees and nothing in between */
export function findAim(g, p, far = 2400) {
  let best = null, least = Infinity; const z = p.z + HAND;
  const look = (b, fine) => {
    const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy); if (d > far || d < 1) return; const off = Math.abs(wrap(Math.atan2(dy, dx) - p.angle)); if (off > CONE && off > Math.atan2(b.r, d)) return;
    const score = off + d / 9000 + fine; if (score < least && sight(g.map, p.x, p.y, z, b.x, b.y, b.z + b.h * 0.6, { shots: true })) { least = score; best = b; }
  };
  for (const f of g.friends) if (!f.out && f !== p && !f.hide) look(f, 0);
  if (!best) for (const s of g.solids) if (s.clean > 0) look(s, 0.05);
  return best;
}

/** the poop leaves */
function release(g, p, w, fat = false) {
  const h = g.hold, aim = findAim(g, p), z = p.z + HAND, r = g.r, sauce = p.power.sauce ? 2 : 1, size = fat ? w.charge.size : w.size, dmg = fat ? w.charge.damage : w.damage;
  const at = (a) => {      // the upward speed that brings it to the chest; else a lob comes back to the hand's height a little way off
    const d = aim ? Math.max(20, Math.hypot(aim.x - p.x, aim.y - p.y)) : LOFT, T = d / w.speed, dz = aim ? aim.z + aim.h * 0.6 - z : 0; return clamp(dz / T + w.arc * T / 2, -w.speed * 1.4, w.speed * 1.4);
  };
  const vz = at(), base = { mine: true, owner: p, x: p.x, y: p.y, z, arc: w.arc, damage: [dmg[0] * sauce, dmg[1] * sauce], size, tint: w.tint, weapon: w.id };
  for (let i = 0; i < w.count; i++) {
    let a = p.angle + (r() + r() - 1) * w.spread, up = vz, v = w.speed;
    if (w.count > 1) { a = p.angle + ((i + 0.5) / w.count - 0.5) * 2 * w.spread + (r() - 0.5) * 0.03; up += r.range(-45, 45); v *= r.range(0.92, 1.05); }
    if (w.key === 'softserve') { h.wob += 0.55; a = p.angle + Math.sin(h.wob) * w.spread + (r() - 0.5) * 0.012; up += Math.cos(h.wob * 0.7) * 18; }
    const s = { ...base, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: up };
    if (w.cloud) { throwPuff(g, s, w); continue; }
    Object.assign(s, w.key === 'logger' ? { sprite: 'shot_log', fat: 9, bounce: w.bounce, fuse: w.fuse, burst: { ...w.burst, damage: w.burst.damage * sauce } } : w.wave ? { sprite: 'shot_gold', fat: 14, wave: { ...w.wave, damage: w.wave.damage.map((n) => n * sauce) }, scale: 1.3 } : { sprite: fat ? 'shot_big' : 'shot_nugget', fat: fat ? 9 : 4, scale: fat ? 1 : w.key === 'softserve' ? 1.1 : 1.3 });
    if (w.push) s.push = w.push / w.count; if (w.key === 'mitts') s.sprite = 'shot_blob';
    throwShot(g, s, 18);
  }
}
/** how full he can be */
export const most = (p, k) => Math.round(AMMO[k].max * p.carry);
