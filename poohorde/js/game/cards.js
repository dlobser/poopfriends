// The cards of a break: what is dealt, what each says (with the numbers as they really are for this friend) and what taking one does.
import * as C from '../core/catalog.js';
import { T } from './tune.js';
import { restat, newWeapon, heal } from './players.js';

const at = (v, l) => (Array.isArray(v) ? v[l] : v);
const num = (v) => (Math.abs(v) >= 20 ? String(Math.round(v)) : String(Math.round(v * 10) / 10));
const secs = (v) => String(Math.round(v * 100) / 100);
const pct = (v) => Math.round((v - 1) * 100) + '%';

export function weaponText(p, id, level) {
  const W = T.WEAPONS[id], S = p.stats, l = level - 1, up = W.up[l], isNew = level === 1, was = (v) => (isNew ? num(at(v, l) * S.dmg) : `${num(at(v, l - 1) * S.dmg)} to ${num(at(v, l) * S.dmg)}`);
  if (W.kind === 'aura') return isNew ? `${up} ${was(W.dmg)} damage every ${secs(W.tick / S.rate)} s.` : `${up} Damage ${was(W.dmg)}, every ${secs(W.tick / S.rate)} s.`;
  if (W.kind === 'orbit') return isNew ? `${up} ${was(W.dmg)} damage a bite.` : `${up} Damage ${was(W.dmg)} a bite.`;
  if (W.kind === 'jet') return isNew ? `${up} ${was(W.dps)} damage a second.` : `${up} Damage ${was(W.dps)} a second, for ${secs(W.on[l])} s at a time.`;
  return isNew ? `${up} ${was(W.dmg)} damage${at(W.n, l) > 1 ? ' each' : ''}, every ${secs(at(W.cd, l) / S.rate)} s.` : `${up} Damage ${was(W.dmg)}, every ${secs(at(W.cd, l) / S.rate)} s.`;
}
export function foodText(id) {
  const F = T.FOODS[id], m = F.mul || {}, a = F.add || {};
  switch (id) {
    case 'beans': return `Everything fires ${pct(m.rate)} faster.`;
    case 'chili': return `${pct(m.dmg)} more damage. Your mess burns ${pct(m.burn)} hotter.`;
    case 'bran': return `A trail and splats ${pct(m.flow)} wider.`;
    case 'coffee': return `${pct(m.speed)} faster on your feet.`;
    case 'donut': return `${a.hp} more health, and ${F.heal} back now.`;
    case 'gum': return `Your mess is ${pct(m.sticky)} stickier: cleaners wade.`;
    case 'honey': return `Corn comes to you from ${pct(m.pickup)} further off.`;
    case 'prunes': return `Every blast and cloud ${pct(m.area)} bigger.`;
    case 'cheese': return `Binds you up: every hit hurts ${a.armor} less.`;
    case 'yoghurt': return `Heals you ${a.turfRegen} a second while you stand in mess.`;
    case 'pepper': return `${Math.round(a.crit * 100)}% more hits are whoppers (double).`;
    case 'curry': return `Luckier cards, and ${pct(m.corn)} more corn.`;
    default: return F.text;
  }
}

/** A hand of cards: always at least one about a weapon while there is one to be had. */
export function deal(g, p) {
  const { rng } = g, luck = p.stats.luck, n = T.GROW.cards + (luck >= 3 ? 1 : 0), news = [], ups = [], foods = [], out = [];
  if (p.weapons.length < C.WEAPON_SLOTS) for (const id of C.WEAPON_IDS) if (!p.weapons.some((w) => w.id === id)) news.push(id);
  for (const w of p.weapons) if (w.level < 5) ups.push(w.id);
  for (const id of C.FOOD_IDS) if ((p.foods[id] || 0) < T.FOODS[id].max && (!T.FOODS[id].rare || rng() < 0.12 + 0.05 * luck)) foods.push(id);
  const draw = (list) => list.splice((rng() * list.length) | 0, 1)[0], few = p.weapons.length < 3;
  for (let i = 0; i < n; i++) {
    const a = news.length ? (few ? 0.34 : 0.2) : 0, b = ups.length ? 0.36 + 0.02 * luck : 0; let r = rng(); if (i === 0 && a + b > 0) r *= a + b; if (!foods.length) r *= a + b;
    if (r < a) out.push(weaponCard(p, draw(news))); else if (r < a + b) out.push(weaponCard(p, draw(ups))); else if (foods.length) out.push(foodCard(p, draw(foods))); else if (ups.length) out.push(weaponCard(p, draw(ups))); else if (news.length) out.push(weaponCard(p, draw(news)));
  }
  for (let i = out.length - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0, c = out[i]; out[i] = out[j]; out[j] = c; }
  return out;
}
function weaponCard(p, id) { const w = p.weapons.find((q) => q.id === id), level = w ? w.level + 1 : 1; return { kind: 'weapon', id, level, isNew: !w, name: T.WEAPONS[id].name, text: weaponText(p, id, level), rare: level === 5 }; }
function foodCard(p, id) { const level = (p.foods[id] || 0) + 1; return { kind: 'food', id, level, isNew: level === 1, name: T.FOODS[id].name, text: foodText(id), rare: !!T.FOODS[id].rare }; }

/** Give a friend a weapon (or its next level) or a food. */
export function give(p, id) {
  if (T.WEAPONS[id]) { const w = p.weapons.find((q) => q.id === id); if (w) { if (w.level >= 5) return false; w.level++; } else { if (p.weapons.length >= C.WEAPON_SLOTS) return false; p.weapons.push(newWeapon(id)); } return true; }
  const F = T.FOODS[id]; if (!F || (p.foods[id] || 0) >= F.max) return false; p.foods[id] = (p.foods[id] || 0) + 1; restat(p); if (F.heal) heal(p, F.heal); return true;
}
