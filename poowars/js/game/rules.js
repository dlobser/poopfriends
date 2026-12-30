// Numbers of the rules that are not in the catalog, and small helpers. Pure.
import { PHYS } from '../core/catalog.js';

export const LAUNCH = { min: PHYS.minLaunch, max: PHYS.maxLaunch, dead: 20, pull: PHYS.maxPull };
export const speedOf = (power) => LAUNCH.min + (LAUNCH.max - LAUNCH.min) * (power < 0 ? 0 : power > 1 ? 1 : power);
export const powerOf = (len) => { const p = (len - LAUNCH.dead) / (LAUNCH.pull - LAUNCH.dead); return p < 0 ? 0 : p > 1 ? 1 : p; };

/** How each animal's poo behaves on contact. roll: how fast rolling dies (1/s). */
export const POO = {
  rabbit:   { rest: 0.42, fric: 0.5,  roll: 0.8 },
  wombat:   { rest: 0.06, fric: 0.8,  roll: 3 },
  penguin:  { rest: 0.34, fric: 0.2,  roll: 0.5 },
  goose:    { rest: 0.72, fric: 0.12, roll: 0.35 },
  cow:      { rest: 0.02, fric: 0.95, roll: 4, sticky: true },
  hippo:    { rest: 0.25, fric: 0.6,  roll: 1 },
  bird:     { rest: 0.35, fric: 0.5,  roll: 1 },
  elephant: { rest: 0.15, fric: 0.6,  roll: 0.6 },
};
/** Collision categories. */
export const CAT = { DIRT: 1, STATIC: 2, BLOCK: 4, POO: 8, WALKER: 16, TOILET: 32, LID: 64, GADGET: 128, FIGURE: 256, RIDER: 512, FIGURE2: 1024, STALL: 2048, STALL2: 4096 };
/** Everything loose: plain blocks and the planks of either stall. */
export const LOOSE = CAT.BLOCK | CAT.STALL | CAT.STALL2;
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
