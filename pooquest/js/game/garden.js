// The garden (CONTRACT.md 12.2): a poop on an empty bed plants what that poop grows. It grows by the wall clock, wherever you are.
import { GARDEN, CROPS, CROP_IDS } from '../core/catalog.js';

export const newBed = () => ({ crop: null, state: 0, at: 0, readyAt: 0, grow: 0 });
const cropOf = (poop) => CROP_IDS.find((id) => CROPS[id].from === poop);

/** The bed whose middle is within GARDEN.r of here (the nearest; `empty`: only empty ones), or -1. */
export function bedAt(g, x, y, empty) {
  let best = -1, bd = GARDEN.r * GARDEN.r; const beds = g.game.garden;
  if (g.game.area === GARDEN.area) for (let i = 0; i < beds.length; i++) {      // every pellet asks this every step: keep it plain
    const s = GARDEN.spots[i], dx = s[0] - x, dy = s[1] - y, d = dx * dx + dy * dy;
    if (d <= bd && !(empty && beds[i].crop)) { bd = d; best = i; }
  }
  return best;
}
export function plant(g, i, crop) {
  const at = g.game.now, [x, y] = GARDEN.spots[i];
  Object.assign(g.game.garden[i], { crop, state: 1, at, readyAt: at + CROPS[crop].secs * 1000, grow: 0 });
  g.emit('plant', x, y, { bed: i, crop });
}
/** Your poop is over (x, y): plants if there is an empty bed under it. */
export function sow(g, poop, x, y) {
  const crop = cropOf(poop), i = crop ? bedAt(g, x, y, true) : -1; if (i < 0) return false;
  plant(g, i, crop); return true;
}
/** Bring every bed up to the clock. quiet: no events (you were away). -> how many became ripe. */
export function growBeds(g, quiet) {
  const { now, garden } = g.game; let ripe = 0;
  garden.forEach((b, i) => {
    if (b.state !== 1) return;
    const long = CROPS[b.crop].secs * 1000;
    if (b.readyAt > now + long) { b.at = now; b.readyAt = now + long; }      // the clock went backwards
    b.grow = Math.max(0, Math.min(1, 1 - (b.readyAt - now) / long));
    if (now < b.readyAt) return;
    b.state = 2; b.grow = 1; ripe++;
    if (!quiet) g.emit('ripe', ...GARDEN.spots[i], { bed: i });
  });
  return ripe;
}
export function stepGarden(g) {
  growBeds(g);
  const { game } = g, p = game.player;
  if (game.area !== GARDEN.area || p.out > 0) return;
  game.garden.forEach((b, i) => {
    const [x, y] = GARDEN.spots[i]; if (b.state !== 2 || Math.hypot(p.x - x, p.y - y) > GARDEN.r) return;
    const C = CROPS[b.crop], t = game.things.find((q) => q.kind === 'bed' && q.bed === i);
    Object.assign(b, newBed());
    g.emit('give', x, y, { thing: 'bed', kind: C.gives, bed: i, uid: t && t.uid }); g.gain(C.gives, C.n, x, y);
  });
}
