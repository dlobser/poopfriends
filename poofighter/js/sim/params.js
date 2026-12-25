// Turns the abstract 0..1 material properties of the catalog into solver numbers, for a side view: density
// means volume (it must hold), gravity pulls down the screen, and what grips is the pile and the ledges.
// All displacement-like numbers are per fixed substep (DT), because the solver works in displacements.
import { BASE_R, MAT } from '../core/consts.js';
import { MATERIALS } from '../core/catalog.js';

export const DT = 1 / 120;
export const MAX_SPEED = 2600;       // 21.7 units per substep; solids and bodies are swept, so nothing tunnels
export const GRID_MARGIN = 60;
export const CEILING = -900;         // a lob may leave the top of the screen and come back down
/** a particle with this much `solid` is a hard lump (contacts); below it is goo (density solver) */
export const HARD = 0.9;
const SPACING = 1.68;

/** seconds a settled bit lasts, by material id */
export const LIFE = [12, 20, 20, 16, 14, 11, 8, 6, 12, 20, 10];

/** One Float64Array per property, indexed by material id. */
export function buildParams() {
  const N = MAT.COUNT;
  const col = () => new Float64Array(N);
  const p = {
    runny: col(), solid: col(), sticky: col(), spread: col(),
    r: col(),        // default radius
    range: col(),    // interaction radius / particle radius
    dens: col(),     // relative weight per area
    rho0: col(), rhoN0: col(), // density it is content with
    kp: col(), kn: col(),      // pressure and close-range pressure, fraction of the range per substep
    coh: col(),      // how far below rest density it still pulls together
    cap: col(),      // most pressure can move it in one substep, in radii
    visc: col(),     // 0..0.5 share of the velocity difference to its neighbours lost per substep
    body: col(),     // friction against the pile that carries it, in units of gravity
    slide: col(),    // the same once it moves, relative to body: pellets start hard but roll far
    side: col(),     // support lost per sideways neighbour: small = long overhangs
    mu: col(),       // Coulomb friction when it strikes something
    cling: col(),    // share of its speed a wall takes off it per substep: goo creeps down walls
    bounce: col(),
    link: col(),     // tube spring stiffness per iteration
    fill: col(),     // area of the field one unit of particle area stands for: a packed pile reads 1
    stiff: col(), slip: col(), // what the field reports
  };
  for (let i = 0; i < N; i++) {
    const m = MATERIALS[i];
    const run = m.runny, hard = m.solid >= HARD, stiff = 1 - run;
    p.runny[i] = run; p.solid[i] = hard ? 1 : 0; p.sticky[i] = m.sticky; p.spread[i] = m.spread;
    p.r[i] = BASE_R * m.size;
    p.range[i] = hard ? 2.1 : 2.3 + 0.5 * run;
    p.dens[i] = hard ? 1.7 : i === MAT.WATER ? 0.9 : 1.15 + 0.15 * stiff;
    // content when its six neighbours are this many radii away: a pile must keep its volume, or a load of
    // logs squashes down to a smear and nobody can hide behind it
    const w = 1 - (SPACING - 0.1 * run) / p.range[i];
    p.rho0[i] = 6 * w * w;
    p.rhoN0[i] = 5 * w * w * w;
    p.kp[i] = 0.08; p.kn[i] = 0.12;
    p.coh[i] = 0.25;
    p.cap[i] = 0.3 + 0.1 * run;
    p.visc[i] = Math.max(0.018, 0.46 * Math.pow(stiff, 0.6));
    p.body[i] = hard ? 0.55 : 2.1 * stiff * stiff;
    p.slide[i] = hard ? 0.3 : 1;
    p.side[i] = hard ? 1 : 0.1 + run;
    p.mu[i] = hard ? 0.12 : 0.9 * m.sticky * stiff;
    p.cling[i] = hard ? 0 : 0.1 * m.sticky * stiff;
    p.bounce[i] = hard ? 0.52 : 0;
    p.link[i] = m.elastic < 0.05 ? 0 : 0.25 + 0.6 * m.elastic;
    p.fill[i] = hard ? 0.85 : 0.52 + Math.max(0, run - 0.62) * 1.1; // goo at the bottom of a pile overlaps
    p.stiff[i] = hard ? 1 : m.solid >= 0.25 ? 1 : Math.max(0, 0.52 - 0.72 * run);
    p.slip[i] = hard ? 0.5 : run > 0.9 ? 1 : run > 0.5 ? 0.3 : 0;
  }
  return p;
}
