// Soft Serve. One long tube: several strands side by side, laid row by row along the path. It is an
// extruder, not a stamp: a fixed feed keeps coming, so when the hand slows down the extra length has
// nowhere to go and the nozzle starts to circle. That is what builds the pile.
import { tubeHalf } from './sizes.js';
import { MAX_COPIES } from './symmetry.js';
import { TAU, clamp, ease, lerp, noise1, sat } from './util.js';

const LANES = 7;
const LANE_GAP = 1.15;                       // lane spacing in particle radii
const SLOT = [0, 1, -1, 2, -2, 3, -3];       // lanes come and go from the outside in, the core never breaks
const TURNS = 3.2, FLAT = 0.3;               // loops in one helping of the pile, and how flat they are
const width = (k) => 1 + (LANE_GAP / 2) * (k - 1); // half width of k lanes, in radii

export function tubeTool(T) {
  const { app, em, sym } = T, rng = app.rng;

  function endLane(d, i) {
    const base = i * MAX_COPIES;
    for (let c = 0; c < MAX_COPIES; c++) {
      if (d.strands[base + c]) { app.sim.endStrand(d.strands[base + c]); d.strands[base + c] = 0; }
    }
    d.live[i] = 0;
  }

  /** lay one row across the tube at (x, y). env = how full the tube is here (tapers at both ends) */
  function row(s, d, x, y, env, z) {
    let dx = x - d.lx, dy = y - d.ly;
    const l = Math.hypot(dx, dy);
    if (l > 1e-3) {
      dx /= l; dy /= l;
      if (d.rows > 0) { d.dx = lerp(d.dx, dx, 0.6); d.dy = lerp(d.dy, dy, 0.6); } else { d.dx = dx; d.dy = dy; }
      const m = Math.hypot(d.dx, d.dy) || 1;
      d.dx /= m; d.dy /= m;
    }
    d.lx = x; d.ly = y;
    // lumpy materials come out lumpy: pinched and bulging like a string of sausages
    const lump = 1 + noise1(s.along / (d.r * 4.5) + 7) * (0.05 + 0.24 * em.m.lumpy);
    const r = d.r * env * lump, strand = em.m.elastic > 0;
    for (let i = 0; i < LANES; i++) {
      if (i >= d.k || (i > 0 && env < 0.55)) { if (d.live[i]) endLane(d, i); continue; }
      const base = i * MAX_COPIES;
      if (strand && !d.live[i]) {
        for (let c = 0; c < sym.n; c++) d.strands[base + c] = app.sim.newStrand() | 0;
        d.live[i] = 1;
      }
      const slot = SLOT[i], off = slot * LANE_GAP * r, round = 1 - (slot * slot) / ((d.k * d.k) / 4 + 1);
      em.x = x - d.dy * off; em.y = y + d.dx * off;
      em.z = 1.5 + z + r * 0.9 * round;
      em.vx = d.dx * 14; em.vy = d.dy * 14; em.vz = -60;
      em.mat = em.brushMat; em.fx = em.brushFx; em.r = r * (0.92 + 0.12 * round) * rng.range(0.97, 1.03);
      // darker flanks while it piles onto itself, or the loops would melt into one flat blob
      em.tint(s.along, slot * 0.55, d.still * (0.07 - 0.3 * (1 - round)));
      if (!em.fire(strand ? d.strands : null, base)) return false;
    }
    if (em.brush.corn > 0) { // kernels ride on top; a hard kernel inside the string would snap it
      const off = rng.signed() * r * width(d.k) * 0.75;
      em.x = x - d.dy * off; em.y = y + d.dx * off; em.z = 9 + z + r; em.vx = em.vy = 0; em.vz = -60;
      if (em.corn(Math.min(4, d.k * 0.9))) em.fire();
    }
    d.rows++;
    return true;
  }

  return {
    loop: 'extrude',
    down(s) {
      s.data = {
        acc: 0, rows: 0, laid: 0, lx: s.x, ly: s.y, dx: 0, dy: 1, phi: rng.range(0, TAU), still: 0, hold: 0,
        k: 1, r: em.baseR, sp: em.baseR * 0.55, swap: 0, coil: 0, climb: 0, turn: 0,
        strands: new Int32Array(LANES * MAX_COPIES), live: new Uint8Array(LANES), copies: 0,
      };
      s.data.acc = em.baseR * 1.6; // something shows on the very first frame, even for a quick tap
    },
    step(s, dt) {
      const b = em.brush, d = s.data;
      if (d.copies !== sym.n) { for (let i = 0; i < LANES; i++) endLane(d, i); d.copies = sym.n; }
      const W = tubeHalf(b.size) * lerp(0.72, 1.12, b.flow) * lerp(0.7, 1.3, s.pressure);
      const feed = lerp(50, 190, b.flow) * lerp(0.65, 1.35, s.pressure);
      // A slow careful line stays a clean line: the pouring-in-place only sets in when the hand all but stops.
      const stop = sat(1 - s.len / Math.max(1e-3, feed * dt * 0.6));
      d.still += (stop - d.still) * ease(dt, 0.12);
      const L = Math.max(s.len, feed * dt * d.still, 1e-4), v = Math.max(s.len / dt, s.speed, L / dt);
      const def = em.baseR, cap = Math.max(12, em.capPerCopy() * 0.92), save = Math.max(1, s.tokens / sym.n - 1);

      // As many lanes as fit the width. Too fast for the budget: first stretch the rows, then use fewer,
      // fatter lanes: the tube stays continuous and just gets thinner, like real toothpaste.
      d.swap -= dt;
      const most = clamp(1 + 2 * Math.round(((W / (def * 1.25) - 1) / (LANE_GAP / 2)) / 2), 1, LANES);
      let k = d.swap > 0 && d.rows > 0 ? Math.min(d.k, most) : most, r = def, need = 0;
      for (; ; k -= 2) {
        r = clamp(W / width(k), def * 0.7, def * 1.6);
        need = Math.max((v * k) / cap, (L * k) / save);
        if (need <= r * 0.95 || k === 1) break;
      }
      if (k !== d.k) { d.k = k; d.swap = 0.09; } // lanes do not flicker in and out
      d.r = clamp(Math.max(r, need * 0.9), def * 0.7, def * 1.8);
      d.sp = Math.max(d.r * 0.55, need);

      d.hold = d.still > 0.6 ? d.hold + dt : Math.max(0, d.hold - dt * 4);
      // The pile: wide flattened loops, each a tube's width above the last and tighter, like soft serve
      // seen from the front. After three turns the peak is done and the next helping starts over at the base.
      const layer = (d.turn / TURNS) % 1, glide = ease(dt, 0.14);
      d.coil += (d.still * (W * 2.3 + 2) * (1 - 0.86 * layer) - d.coil) * glide;
      d.climb += (d.still * W * 1.8 * TURNS * layer - d.climb) * glide;
      const coil = d.coil, rise = Math.min(16, d.hold * 4) + layer * 10 * d.still;

      d.acc += L;
      let guard = 160;
      while (d.acc >= d.sp && guard-- > 0) {
        d.acc -= d.sp;
        s.sample(1 - Math.min(1, d.acc / L));
        // even spacing along a flat ellipse: hurry round the ends, take the long front slowly
        const step = d.sp / Math.max(Math.hypot(coil * Math.sin(d.phi), coil * FLAT * Math.cos(d.phi)), W * 0.45 + 2);
        d.phi += step;
        if (d.still > 0.5) d.turn += step / TAU; else d.turn = 0;
        d.laid += d.sp;
        s.along += s.len < L ? d.sp * (1 - s.len / L) : 0;
        const env = Math.min(1, 0.5 + (0.5 * d.laid) / (W * 1.2 + 1)); // rounded nose
        if (!row(s, d, s.sx + Math.cos(d.phi) * coil, s.sy + Math.sin(d.phi) * coil * FLAT - d.climb, env, rise)) break;
      }
      if (guard <= 0) d.acc = 0;
      d.acc = Math.min(d.acc, d.sp * 2);

      s.nozX = Math.cos(d.phi) * coil * 0.6; s.nozY = Math.sin(d.phi) * coil * 0.2 - d.climb;
      const strain = 0.5 + 0.5 * noise1(s.t * 3.1 + s.id);
      s.feed = sat(0.35 + 0.5 * b.flow + 0.3 * (s.pressure - 0.5) + 0.1 * strain);
      T.sound(s, sat(0.2 + 0.5 * b.flow * lerp(0.7, 1.3, s.pressure) + 0.2 * strain),
        lerp(1.35, 0.65, b.size) * (0.92 + 0.16 * strain) * (1 + 0.12 * sat(s.speed / 1500)), em.m.runny);
      em.whiff(s, dt, s.x, s.y, 0.7 + 0.5 * b.size);
    },
    up(s, cancelled) {
      const d = s.data;
      if (!cancelled && d.rows > 0) {
        // pinch it off: a short tail that narrows to nothing
        let x = d.lx, y = d.ly;
        const dx = d.dx, dy = d.dy, tail = 6;
        for (let i = 1; i <= tail; i++) {
          const env = Math.max(0.3, 1 - (i / tail) * 0.8);
          x += dx * d.r * 0.75; y += dy * d.r * 0.75;
          s.along += d.r * 0.75;
          if (!row(s, d, x, y, env, 0)) break;
        }
        s.kick = -0.8;
        T.one('squish', s.x, { gain: 0.3, pitch: 1.3 - em.brush.size * 0.5, wet: em.m.runny });
      }
      for (let i = 0; i < LANES; i++) endLane(d, i);
    },
  };
}
