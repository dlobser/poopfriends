// Turns the abstract 0..1 material properties of the catalog into solver numbers.
// All displacement-like numbers are per fixed substep (DT), because the solver works in displacements.
import { BASE_R, MAT } from '../core/consts.js';
import { MATERIALS } from '../core/catalog.js';

export const DT = 1 / 120;
export const Z_GRAVITY = 2600;
export const MAX_SPEED = 1500;       // on the sheet: 12.5 units per substep, about one interaction radius
export const MAX_AIR_SPEED = 4200;
export const OPEN_MARGIN = 60;
/** a particle with this much `solid` is a hard lump (contacts); below it is goo (density solver) */
export const HARD = 0.9;

/** One Float64Array per property, indexed by material id. */
export function buildParams() {
  const N = MAT.COUNT;
  const col = () => new Float64Array(N);
  const p = {
    runny: col(), solid: col(), sticky: col(), elastic: col(), spread: col(),
    r: col(),        // default radius
    range: col(),    // interaction radius / particle radius
    dens: col(),     // relative weight per area
    rho0: col(), rhoN0: col(), // density it is content with (goo may sit much denser than liquid)
    kp: col(), kn: col(),      // pressure and close-range pressure, fraction of the range per substep
    coh: col(),      // how far below rest density it still pulls together
    cap: col(),      // most pressure can move it in one substep, in radii: this is what makes goo creep
    visc: col(),     // 0..0.5 share of the velocity difference to its neighbours lost per substep
    hold: col(),     // acceleration the sheet can resist at grip 1 (static friction)
    drag: col(),     // 1/s viscous drag on the sheet at grip 1
    body: col(),     // the same as hold, but against its own supported pile, in units of gravity
    side: col(),     // support lost per sideways neighbour: small = long overhangs
    bounce: col(),
    link: col(),     // tube spring stiffness per iteration
  };
  for (let i = 0; i < N; i++) {
    const m = MATERIALS[i];
    const run = m.runny, hard = m.solid >= HARD, stiff = 1 - run;
    p.runny[i] = run; p.solid[i] = hard ? 1 : 0; p.sticky[i] = m.sticky; p.elastic[i] = m.elastic;
    p.spread[i] = m.spread;
    p.r[i] = BASE_R * m.size;
    p.range[i] = hard ? 2.1 : 2.3 + 0.5 * run;
    p.dens[i] = hard ? 1.7 : i === MAT.WATER ? 0.9 : 1.15 + 0.15 * stiff;
    p.rho0[i] = 1.65 + 3.1 * stiff * stiff;
    p.rhoN0[i] = 3.2 * stiff * stiff * stiff;
    p.kp[i] = 0.006 + 0.022 * run;
    p.kn[i] = 0.005 + 0.04 * run * run;
    p.coh[i] = 0.35;
    p.cap[i] = 0.05 + 0.35 * run * run;
    p.visc[i] = Math.max(0.018, 0.46 * Math.pow(stiff, 0.6));
    p.hold[i] = 1500 * m.sticky * (hard ? 1.5 : 1 - 0.7 * run);
    p.drag[i] = hard ? 1.6 : 2.6 + 14 * m.sticky;
    p.body[i] = hard ? 0.5 : 2.1 * stiff * stiff;
    p.side[i] = hard ? 1 : 0.1 + run;
    p.bounce[i] = hard ? 0.5 : 0;
    p.link[i] = m.elastic < 0.05 ? 0 : 0.25 + 0.6 * m.elastic;
  }
  return p;
}

/** Seen from above, density means thickness, and goo may sit several layers deep (its rest density is
 *  high and it gives way slowly). Seen from the side (a tank, space) it means volume, which must hold.
 *  Blend between the two by how much the surface grips. */
export function loosen(p, out, grip) {
  const mix = (a, b) => b + (a - b) * grip;
  for (let i = 0; i < MAT.COUNT; i++) {
    const run = p.runny[i], stiff = 1 - run;
    out.rho0[i] = mix(p.rho0[i], 1.6 + 1.1 * stiff * stiff);
    out.rhoN0[i] = mix(p.rhoN0[i], 0.9 * stiff * stiff * stiff);
    out.kp[i] = mix(p.kp[i], 0.03);
    out.kn[i] = mix(p.kn[i], 0.05);
    out.cap[i] = mix(p.cap[i], 0.3 + 0.1 * run);
    out.coh[i] = mix(p.coh[i], 0.45);
  }
}
