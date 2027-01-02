// The effective numbers of the game: the catalog's tables with this module's changes laid over them. Everything in js/game reads
// these, never the catalog. T is a deep copy, so nothing here can change the catalog. X: numbers the catalog has no place for.
import * as C from '../core/catalog.js';

const copy = (o) => (Array.isArray(o) ? o.map(copy) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, copy(v)])) : o);
export const T = {
  MESS: copy(C.MESS), PLAYER: copy(C.PLAYER), STATS: copy(C.STATS), ANIMALS: copy(C.ANIMALS), WEAPONS: copy(C.WEAPONS), FOODS: copy(C.FOODS),
  ENEMIES: copy(C.ENEMIES), BOSSES: copy(C.BOSSES), WAVES: copy(C.WAVES), TWO: copy(C.TWO), GROW: copy(C.GROW), DROPS: copy(C.DROPS),
};
export const X = {
  dmgGrow: 0.05,        // every wave after the first the cleaners' touches and shots hurt this much more
  messGrow: 0.5,        // the mess's damage keeps up with the cleaners' health: times hp ^ this
  slowMost: 0.75,       // however sticky, mess never slows a cleaner by more than this
  offCorn: 1,           // share of their corn cleaners leave when they clock off at the end of a wave
  sudsSlow: 0.6,        // a friend in suds walks at this share of their speed
  speedGrow: 0.02,      // every wave after the first the cleaners are this much faster
  mostAlive: 240,       // never more cleaners than this at once, two friends or not (frame time)
  wearOut: 1 / 45,      // a boss that has lost patience (its wave's secs are up) takes this much more damage for every second since, and faster and faster; the Big Sponge stops healing
  giveUp: 60, giveUpSecs: 100,      // and this long after that its health runs out by itself, all of it in so many seconds
  packEvery: [12, 18],  // seconds between packs
  swell: { from: 2, high: 11, low: 6, up: 1.15, down: 0.35 },      // from this wave on (0..11; never with a boss) they come in swells: so many seconds at `up` times the rate, then a breather at `down`
  keep: { reviveSecs: 1.4, reviveHp: 0.6 },      // "Keep going": a friend who fell is helped up sooner and fitter
  coneLean: 0.35,       // how far (radians) the Corn Cannon's fan leans toward somebody
};
/** Lay changes over a table: patch({ WEAPONS: { log: { dmg: [...] } } }). Arrays replace, objects merge. */
export function patch(changes, onto = T) {
  for (const k in changes) { const v = changes[k]; if (v && typeof v === 'object' && !Array.isArray(v) && onto[k] && typeof onto[k] === 'object') patch(v, onto[k]); else onto[k] = v; }
}
// What differs from the catalog, and why (see the report): the one place to look.
// corn: what everybody drops, times this. There are fewer of them than there were (2027), so each is worth more and the picks keep coming.
const wave = (r0, r1, cap, hp, corn = 1, more) => ({ rate: [r0, r1], cap, hp, corn, ...more });
export const CHANGES = {
  MESS: { dps: 4 },
  WAVES: { 0: wave(1.3, 2.6, 60, 1.0), 1: wave(2.0, 4.0, 90, 1.1), 2: wave(1.0, 1.6, 45, 1.2), 3: wave(2.7, 4.6, 80, 1.4, 1.25, { mix: { spray: 1 } }), 4: wave(3.1, 5.3, 95, 1.85, 1.35, { mix: { spray: 1 } }), 5: wave(1.2, 1.9, 40, 1.75, 1.4),
    6: wave(3.5, 6.2, 110, 2.6, 1.35, { mix: { spray: 1 } }), 7: wave(3.8, 6.9, 125, 3.1, 1.35, { mix: { spray: 1 } }), 8: wave(1.5, 2.5, 55, 3.0, 1.3), 9: wave(4.2, 7.7, 150, 4.0, 1.25), 10: wave(5.0, 9.1, 195, 4.9, 1.2), 11: wave(2.0, 3.4, 80, 6.8) },
  GROW: { need: (level) => Math.round(10 + 8 * level + 1.45 * level * level), breakHeal: 0.4 },
  ENEMIES: { soap: { speed: 118 }, roll: { speed: 172 }, sponge: { speed: 72 }, brush: { speed: 92 }, spray: { shot: { every: 3.2, dmg: 8, speed: 235 } }, duck: { speed: 142 }, robovac: { speed: 62 }, bleach: { lob: { every: 5, secs: 5, dps: 6 } } },
  WEAPONS: { squirt: { dmg: [12, 14, 15, 18, 21] }, sprinkler: { dmg: [9, 12, 14, 17, 21] }, log: { dmg: [18, 22, 27, 34, 42] }, cloud: { dmg: [7, 9, 11, 15, 20] }, flies: { dmg: [11, 12, 16, 19, 23] }, corn: { dmg: [11, 14, 17, 20, 24] },
    runs: { dps: [64, 80, 100, 126, 160] }, rain: { dmg: [11, 12, 13, 15, 17] } },
  ANIMALS: { elephant: { perk: { hp: 55, speed: 0.94 } } },
  TWO: { rate: 1.85, hp: 1.8 },
};
patch(CHANGES);
