// Numbers of the rules that are not in the catalog, and small helpers. Pure.
import { PHYS } from '../core/catalog.js';

export const LAUNCH = { min: PHYS.minLaunch, max: PHYS.maxLaunch, dead: 20, pull: PHYS.maxPull };
export const speedOf = (power) => LAUNCH.min + (LAUNCH.max - LAUNCH.min) * (power < 0 ? 0 : power > 1 ? 1 : power);
export const powerOf = (len) => { const p = (len - LAUNCH.dead) / (LAUNCH.pull - LAUNCH.dead); return p < 0 ? 0 : p > 1 ? 1 : p; };

/** How each animal's poo behaves on contact. rolling: the slope it stops on, as a tangent (0.2 = 11 degrees); damp: how fast rolling dies
 *  besides (1/s); loss: how much of its speed along the ground a hard landing takes. Tuned with dev/game-tune.mjs. */
export const POO = {
  rabbit:   { rest: 0.30, fric: 0.5,  rolling: 0.24, damp: 0.6, loss: 0.72 },
  wombat:   { rest: 0.06, fric: 0.8,  rolling: 0,    damp: 1,   loss: 0.70 },
  penguin:  { rest: 0.26, fric: 0.3,  rolling: 0.18, damp: 0.4, loss: 0.66 },
  goose:    { rest: 0.46, fric: 0.25, rolling: 0.18, damp: 0.4, loss: 0.74 },
  cow:      { rest: 0.02, fric: 0.95, rolling: 0.6,  damp: 4,   loss: 0.90 },
  hippo:    { rest: 0.20, fric: 0.6,  rolling: 0.26, damp: 0.7, loss: 0.70 },
  bird:     { rest: 0.28, fric: 0.5,  rolling: 0.26, damp: 0.7, loss: 0.72 },
  elephant: { rest: 0.12, fric: 0.6,  rolling: 0.2,  damp: 0.4, loss: 0.68 },
};
/** Collision categories. */
export const CAT = { DIRT: 1, STATIC: 2, BLOCK: 4, POO: 8, WALKER: 16, TOILET: 32, LID: 64, GADGET: 128 };
export const WORLD_MASK = CAT.DIRT | CAT.STATIC;

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const rgb = (c) => (c[0] << 16) | (c[1] << 8) | c[2];
/** A small seeded generator whose state is one number (so it can be saved and put back). */
export class Rng {
  constructor(seed = 1) { this.s = (Math.imul(seed | 0, 0x9e3779b1) ^ 0x5bd1e995) >>> 0; }
  next() { let t = this.s = (this.s + 0x6d2b79f5) >>> 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  range(a, b) { return a + (b - a) * this.next(); }
  int(n) { return Math.floor(this.next() * n); }
}
