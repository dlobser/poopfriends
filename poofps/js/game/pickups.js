// What lies about: things to pick up (PICKUPS) and furniture (DECOR), and full potties, which pop.
import { PICKUPS, DECOR, PLAYER } from '../core/catalog.js';
import { sectorAt, sight } from '../map/index.js';
import { chooseWeapon, bestWeapon, most } from './weapons.js';
import { burst } from './shots.js';

const TALL = { potty: 35, toilet: 54, crate: 47, bin: 30, sink: 48, cone: 30, plant: 44, roll_stack: 40, mop_bucket: 34, lamp_floor: 39, lamp_tall: 78 };

export function createThings(g) {
  g.solids = [];
  for (const t of g.map.things) {
    if (t.skill > g.skill) continue; const s = sectorAt(g.map, t.x, t.y); if (!s) continue;
    if (PICKUPS[t.type]) g.items.push({ id: g.newId(), type: t.type, x: t.x, y: t.y, z: s.floor, angle: 0, sector: s, give: PICKUPS[t.type].give, say: typeof t.say === 'string' ? t.say : null });
    else if (DECOR[t.type]) {
      const D = DECOR[t.type], d = { id: g.newId(), type: t.type, x: t.x, y: t.y, z: D.hang ? (t.z ?? s.ceil) : s.floor, hang: !!D.hang, fixed: !!D.hang && t.z != null, angle: t.angle, sector: s, r: D.r, h: TALL[t.type] || 32, light: D.light || null, clean: D.clean || 0, full: D.clean || 0, pot: !!D.burst, D, popAt: 0 };
      g.decor.push(d); if (D.solid) g.solids.push(d);
    }
  }
  g.stats.itemsAll = g.items.length; g.pops = [];
}

/** would he be any better for it? */
export function useful(p, give, k) {
  if (give.key) return !p.keys[give.key]; if (give.map || give.power) return true;
  if (give.carry && p.carry < give.carry) return true; if (give.weapon && !p.has.includes(give.weapon)) return true;
  if (give.clean && p.clean < (give.over ? PLAYER.cleanMax : PLAYER.clean)) return true;
  if (give.coat && p.coat < (give.over ? PLAYER.coatMax : 100)) return true;
  if (give.ammo) for (const a in give.ammo) if (p.ammo[a] < most(p, a)) return true;
  return false;
}
export function take(g, it) {
  const p = g.player, v = it.give;
  if (v.key) p.keys[v.key] = true;
  if (v.clean) p.clean = Math.max(p.clean, Math.min(v.over ? PLAYER.cleanMax : PLAYER.clean, p.clean + v.clean));
  if (v.coat) { p.coat = Math.max(p.coat, Math.min(v.over ? PLAYER.coatMax : 100, p.coat + v.coat)); p.coatKind = it.type === 'patch' ? p.coatKind || 'patch' : it.type; }
  if (v.carry) p.carry = Math.max(p.carry, v.carry); const dry = p.weapon === 1 && !g.hold.next;
  if (v.ammo) for (const a in v.ammo) p.ammo[a] = Math.min(most(p, a), p.ammo[a] + Math.max(1, Math.round(v.ammo[a] * g.SK.ammo)));
  if (v.power) p.power[v.power] = Math.max(p.power[v.power] || 0, v.time);
  if (v.map) for (const l of g.map.lines) if (!(l.act && l.act.secretExit)) l.seen = true;
  if (v.weapon && !p.has.includes(v.weapon)) { p.has.push(v.weapon); p.has.sort((a, b) => a - b); chooseWeapon(g, v.weapon); } else if (v.ammo && dry) chooseWeapon(g, bestWeapon(p));
  g.stats.items++; p.goodFlash = 1; g.tell(`You got ${PICKUPS[it.type].name}.`); g.emit('pickup', it.x, it.y, it.z + 12, { what: it.type, id: it.id }); if (it.say) g.say(it.say);
}

/** a potty goes off after a moment: one sets off the next */
export function popPotty(g, d, wait) { d.clean = 0; if (!d.popAt) { d.popAt = g.time + wait; g.pops.push(d); } }

export function stepThings(g, dt) {
  const p = g.player; let got = false;
  if (!g.duel) for (const it of g.items) {
    it.z = it.sector.floor; if (g.state !== 'play') continue; const dx = it.x - p.x, dy = it.y - p.y; if (dx > 34 || dx < -34 || dy > 34 || dy < -34 || dx * dx + dy * dy > 34 * 34) continue;
    if (it.z > p.z + 50 || it.z < p.z - 30 || !useful(p, it.give)) continue;
    if (!sight(g.map, p.x, p.y, p.z + 30, it.x, it.y, it.z + 12)) continue; take(g, it); it.gone = got = true;
  }
  if (got) g.items = g.items.filter((i) => !i.gone);
  for (const d of g.decor) if (!d.fixed) d.z = d.hang ? d.sector.ceil : d.sector.floor;
  for (let i = g.pops.length; i--;) {
    const d = g.pops[i]; if (g.time < d.popAt) continue; g.pops.splice(i, 1); g.decor.splice(g.decor.indexOf(d), 1); g.solids.splice(g.solids.indexOf(d), 1);
    burst(g, { x: d.x, y: d.y, z: d.z + 16, burst: d.D.burst, size: 96, tint: 0, owner: null });
  }
}
