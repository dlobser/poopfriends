// Poopainter: shared constants. Every module imports from here; nothing in here imports anything.

/** Floats per particle in the packed buffers the sim hands to the renderer
 *  (sim.pack() for live particles, sim.bakeBuf for particles that are drying into the painting). */
export const PSTRIDE = 16;
/** Offsets inside one packed particle. */
export const P = Object.freeze({
  X: 0, Y: 1,        // position on the paper, world units
  Z: 2,              // height above the paper, world units (0 = lying on it)
  R: 3,              // physical radius, world units (the renderer draws its kernel wider)
  CR: 4, CG: 5, CB: 6, // colour, sRGB 0..1
  MAT: 7,            // material id (MAT.*), stored as a float
  FX: 8,             // FX.* bitfield, stored as a float
  SEED: 9,           // 0..1, fixed for the particle's life: use it for per-particle variation
  VX: 10, VY: 11,    // velocity on the paper, world units / s
  A: 12,             // opacity 0..1 (water and washed-out stuff is thin)
  AGE: 13,           // seconds since it was emitted
  VZ: 14,            // vertical speed (negative = falling toward the paper)
  SPARE: 15,
});

/** Material ids. 0..6 are the seven types of the Bristol stool chart (type 1 = id 0). */
export const MAT = Object.freeze({
  B1: 0, B2: 1, B3: 2, B4: 3, B5: 4, B6: 5, B7: 6,
  WATER: 7,   // the hose: thin, washes paint away, re-wets
  CORN: 8,    // a kernel. Solid, yellow, never digested.
  CUBE: 9,    // wombat cube: solid and square
  SEED: 10,   // small dark solid bit (seeds, peanuts)
  COUNT: 11,
});

/** Per-particle effect bits. */
export const FX = Object.freeze({
  GLOW: 1,      // emissive (radioactive)
  SPARKLE: 2,   // glitter that twinkles
  STEAM: 4,     // hot: life/ draws steam wisps above it while fresh
  STRAND: 8,    // part of an extruded tube (set by the sim on strand particles)
  SPLASH: 16,   // secondary droplet thrown by an impact
});

/** Sim event types (sim.events, stride EVSTRIDE: type, x, y, intensity 0..1, mat). */
export const EVSTRIDE = 5;
export const EV = Object.freeze({
  LAND: 1,     // an airborne particle hit the paper (liquids splat)
  BOUNCE: 2,   // a solid bit bounced
  DRIP: 3,     // a drip started running or fell off
  POP: 4,      // a bubble burst / plunger released
  SQUISH: 5,   // goo squeezed hard (high pressure under a finger or a pile-up)
});

/** A document always has about this much world area, whatever its shape, so a brush is the same size
 *  relative to the picture on a phone and on a desktop, and a full page costs the same particles. */
export const WORLD_AREA = 1_500_000;

/** Base physical particle radius in world units. Materials scale it (catalog MATERIALS[..].size). */
export const BASE_R = 4;

/** Coarse grid of "how fresh does it smell here": flies and stink lines follow it. */
export const SMELL_W = 48;
export const SMELL_H = 48;
