// The kitchen: what bakes, for a frame and for a night away alike (CONTRACT.md 3.1).
import { RECIPES, KITCHEN } from '../core/catalog.js';

const EPS = 1e-9;      // seconds: a bake this close to done is done (sums of 1/60 do not add up exactly)

// recipe: what is chosen. now: what is in the oven (it may still be the old choice), null while it waits.
export const newOven = (recipe = 'bun') => ({ recipe, now: null, t: 0, need: RECIPES[recipe].secs, state: 'bake', n: 0 });
export const newKitchen = (now) => ({ on: false, ovens: [newOven()], pantry: { ...KITCHEN.start.pantry }, pantryN: count(KITCHEN.start.pantry), cap: 0, stock: { ...KITCHEN.start.stock }, last: now, away: null });
export const count = (o) => Object.values(o).reduce((a, b) => a + b, 0);
export const shelve = (k, id, n) => { k.pantry[id] = (k.pantry[id] || 0) + n; k.pantryN += n; };

/** Waiting ovens, in order, start if they can. What is still baking has its place on the shelf kept for it. */
function start(k, speed, batch) {
  let room = k.cap - k.pantryN;
  for (const o of k.ovens) if (o.now) room -= batch;
  for (const o of k.ovens) {
    if (o.now) continue;
    const R = RECIPES[o.recipe], needs = Object.entries(R.needs);
    o.need = R.secs / speed;
    if (needs.some(([id, n]) => (k.stock[id] || 0) < n)) { o.state = 'need'; o.t = 0; continue; }
    if (room < batch) { o.state = 'full'; o.t = 0; continue; }
    for (const [id, n] of needs) k.stock[id] -= n;
    room -= batch; o.now = o.recipe; o.state = 'bake';      // o.t: what a tap left over from the last bake
  }
}

/** Bring the kitchen `secs` forward. mods: { speed, cap, batch }. -> { baked: { [recipeId]: n }, done: [{ oven, recipe }] } */
export function advance(k, secs, mods) {
  const speed = mods.speed || 1, batch = mods.batch || 1, baked = {}, done = [];
  if (mods.cap != null) k.cap = mods.cap;
  let left = secs > 0 ? secs : 0;
  for (const o of k.ovens) if (o.now) { const need = RECIPES[o.now].secs / speed; if (need !== o.need) { o.t *= need / o.need; o.need = need; } }      // hotter in mid-bake: as far along as it was
  for (;;) {
    start(k, speed, batch);
    let dt = left, baking = false, any = false;
    for (const o of k.ovens) if (o.now) { baking = true; dt = Math.min(dt, o.need - o.t); }
    if (!baking) break;      // everything waits: nothing can change any more
    dt = Math.max(0, dt); left -= dt;
    k.ovens.forEach((o, i) => {
      if (!o.now) return;
      o.t += dt;
      if (o.t < o.need - EPS) return;
      shelve(k, o.now, batch); baked[o.now] = (baked[o.now] || 0) + batch; done.push({ oven: i, recipe: o.now });
      o.t = Math.max(0, o.t - o.need); o.n++; o.now = null; any = true;
    });
    if (!any) break;         // the time is used up
  }
  return { baked, done };
}
