// What a friend has got: the weapons with their levels (and the slots still free), the foods with how many of each. The HUD, the break, the
// pause and the result all show it this way.
import { WEAPONS, WEAPON_SLOTS, FOODS } from '../core/catalog.js';
import { picTag, fillPics } from './art.js';
import { num } from './dom.js';

const list = (p) => (p && Array.isArray(p.weapons) ? p.weapons : []).filter((w) => w && WEAPONS[w.id]);
const foods = (p) => Object.entries((p && p.foods) || {}).filter(([id, n]) => FOODS[id] && n > 0);
export function holdsHTML(p, free = true) {
  const W = list(p); let s = '<span class="sk-weps">';
  for (const w of W) s += `<i class="sk-slot${w.level >= 5 ? ' is-top' : ''}" title="${WEAPONS[w.id].name}">${picTag('w.' + w.id)}<b>${num(w.level, 1)}</b></i>`;
  if (free) for (let i = W.length; i < WEAPON_SLOTS; i++) s += '<i class="sk-slot is-free"></i>';
  s += '</span><span class="sk-foods">'; for (const [id, n] of foods(p)) s += `<i class="sk-food" title="${FOODS[id].name}">${picTag('f.' + id)}${n > 1 ? `<b>${n}</b>` : ''}</i>`;
  return s + '</span>';
}
/** Writes it when it has changed; cheap to call every frame. What is new since last time gets .is-new. */
export function paintHolds(node, p) {
  const W = p && p.weapons, F = p && p.foods; let sig = ''; if (W) for (let i = 0; i < W.length; i++) sig += W[i].id + W[i].level + ','; if (F) for (const k in F) if (F[k]) sig += k + F[k] + ',';
  if (node._sig === sig) return false; const had = node._had; node._sig = sig; node.innerHTML = holdsHTML(p); fillPics(node);
  const now = new Map(); list(p).forEach((w) => now.set('w.' + w.id, w.level)); foods(p).forEach(([id, n]) => now.set('f.' + id, n));
  if (had) for (const [k, v] of now) if (had.get(k) !== v) { const n = node.querySelector(`[data-pic="${k}"]`); if (n) n.parentNode.classList.add('is-new'); }
  node._had = now; return true;
}
