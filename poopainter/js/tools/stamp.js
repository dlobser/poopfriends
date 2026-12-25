// The Classic: the pile everybody can draw. Three fat tiers, each a bowed sausage narrower than the one
// below, and a tip that sweeps up and curls over. Seen from the side, laid almost at rest, so all the sim
// has to do is settle it by a hair. It is piped on tier by tier over about half a second.
import { MAX_COPIES } from './symmetry.js';
import { stampHeight } from './sizes.js';
import { clamp, lerp, sat } from './util.js';

// Unit shape, height about 1, origin in the middle, y down.
// [half length, centre y, half thickness, bow (front of the coil hangs lower), slope]
const TIERS = [
  [0.52, 0.310, 0.150, 0.045, 0.022],
  [0.375, 0.050, 0.122, 0.040, -0.028],
  [0.235, -0.170, 0.096, 0.030, 0.034],
];
// the curl: a bezier that leaves the top tier leaning left, sweeps up and hooks over to the right
const TIP = { half: 0.092, x: [-0.03, -0.17, 0.0, 0.15], y: [-0.235, -0.4, -0.6, -0.455] };

/** centre line of tier i at t (-1..1) -> out {x, y, h}: h = half thickness there */
function tierAt(i, t, out) {
  const T = TIERS[i];
  out.x = T[0] * t;
  out.y = T[1] + T[3] * (1 - t * t) + T[4] * t;
  out.h = T[2] * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t), 4)));
  return out;
}
/** centre line of the curl at t (0..1), with its normal (nx, ny) */
function tipAt(t, out) {
  const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t, X = TIP.x, Y = TIP.y;
  out.x = a * X[0] + b * X[1] + c * X[2] + d * X[3];
  out.y = a * Y[0] + b * Y[1] + c * Y[2] + d * Y[3];
  const e = u * u, f = 2 * u * t, g = t * t;
  const dx = e * (X[1] - X[0]) + f * (X[2] - X[1]) + g * (X[3] - X[2]);
  const dy = e * (Y[1] - Y[0]) + f * (Y[2] - Y[1]) + g * (Y[3] - Y[2]), l = Math.hypot(dx, dy) || 1;
  out.nx = -dy / l; out.ny = dx / l;
  out.h = TIP.half * (1 - 0.84 * t);
  return out;
}

/** size and tilt from the drag: pull the tip to where you want it. A plain click uses the brush size. */
export function stampPose(s, size, out) {
  const dx = s.tx - s.downX, dy = s.ty - s.downY, l = Math.hypot(dx, dy);
  if (l < 16) { out.h = stampHeight(size); out.tilt = 0; } else {
    out.h = clamp(l * 2, 36, 460);
    out.tilt = Math.atan2(dx, -dy);
  }
  out.x = s.downX; out.y = s.downY;
  return out;
}

/** trace the silhouette, for the preview under the pointer */
export function traceStamp(ctx, pose) {
  const q = { x: 0, y: 0, h: 0, nx: 0, ny: 0 }, c = Math.cos(pose.tilt), k = Math.sin(pose.tilt), H = pose.h;
  const put = (x, y, first) => {
    const X = pose.x + (x * c - y * k) * H, Y = pose.y + (x * k + y * c) * H;
    if (first) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
  };
  for (let i = 0; i < 4; i++) {
    const N = 24;
    for (let j = 0; j <= 2 * N + 1; j++) {
      const near = j <= N, k = (near ? j : 2 * N + 1 - j) / N;
      if (i < 3) { // points bunch up at the ends, where the outline turns
        tierAt(i, -Math.cos(k * Math.PI), q);
        put(q.x, q.y + (near ? -q.h : q.h), j === 0);
      } else {
        tipAt(k, q);
        const e = near ? q.h : -q.h;
        put(q.x + q.nx * e, q.y + q.ny * e, j === 0);
      }
    }
    ctx.closePath();
  }
}

/** Plan every particle of a pile of unit height with particle radius r (in units of the height).
 *  Returns {n, data: [x, y, z, rScale, shade, lane, along] * n, lanes}. Pure, so it can be tested. */
export function planStamp(r) {
  const out = [], q = { x: 0, y: 0, h: 0, nx: 0, ny: 0 }, step = r * 1.0;
  let lane = 0, along = 0;
  for (let i = 0; i < 4; i++) {
    const tip = i === 3, len = tip ? 0.52 : TIERS[i][0] * 2, half = tip ? TIP.half : TIERS[i][2];
    const n = Math.max(3, Math.round(len / step));
    // whole lanes, squeezed or opened a little so they exactly fill the tier; the outermost ones stop
    // short of the edge, which leaves the crease that keeps the tiers apart
    const rows = Math.max(1, Math.round((half * 2 - r * 0.7) / (r * 1.2)));
    const gap = rows > 1 ? (half * 2 - r * 1.9) / (rows - 1) : 0;
    for (let j = 0; j <= n; j++) {
      // odd tiers run right to left: one continuous squeeze, like piping icing
      const u = j / n, t = i & 1 ? 1 - u : u;
      if (tip) tipAt(u, q); else tierAt(i, t * 2 - 1, q);
      for (let k = 0; k < rows; k++) {
        const off = (k - (rows - 1) / 2) * gap, rel = half > r ? off / half : 0;
        let ox = 0, oy = off, rs = 1;
        if (tip) {
          const s = q.h / half; // the whole bundle narrows together toward the point
          if (k > 0 && s < 0.45 && k !== (rows - 1) / 2) continue;
          ox = q.nx * off * s; oy = q.ny * off * s; rs = Math.max(0.5, 0.45 + 0.55 * s);
        } else if (Math.abs(off) > q.h - r * 0.55 && !(k === (rows - 1) >> 1 && q.h > r * 0.3)) continue;
        // light from the top left: bright upper shoulder, dark underside, so the tiers read at any size
        const shade = tip ? 0.1 - 0.12 * rel : 0.13 - 0.05 * rel - (rel > 0 ? 0.3 * rel * rel : 0.02 * rel);
        out.push(q.x + ox, q.y + oy, (1 - rel * rel) * r * 0.8, rs * (1.1 - 0.2 * rel * rel), shade, lane + k, along);
      }
      along += len / n;
    }
    lane += rows;
  }
  return { n: out.length / 7, data: out, lanes: lane };
}

export function stampTool(T) {
  const { app, em, sym } = T, rng = app.rng;
  const pose = { x: 0, y: 0, h: 0, tilt: 0 };

  return {
    late: true,
    down(s) { s.data = { pose: { x: 0, y: 0, h: 0, tilt: 0 } }; stampPose(s, em.brush.size, s.data.pose); },
    step(s) { stampPose(s, em.brush.size, s.data.pose); s.feed = 0.25 + 0.1 * Math.sin(s.t * 9); },
    up(s, cancelled) {
      if (cancelled) return;
      stampPose(s, em.brush.size, pose);
      T.checkpoint(s);
      const def = em.baseR, n = sym.n, H = pose.h;
      // area of the silhouette is about 0.6 H^2; aim for a particle count and let the radius follow
      const aim = Math.min(700, 1700 / n, (em.space() * 0.7) / n) * Math.max(0.35, em.room());
      let r = clamp(Math.sqrt((0.6 * H * H) / (Math.max(24, aim) * 1.15)), 2.2, Math.max(def * 2.3, 14));
      let plan = planStamp(r / H);
      while (plan.n * n > Math.max(200, em.space() * 0.9) && r < 16) { r *= 1.25; plan = planStamp(r / H); }
      const c = Math.cos(pose.tilt), k = Math.sin(pose.tilt), px = pose.x, py = pose.y, a = plan.data;
      const strands = new Int32Array(plan.lanes * MAX_COPIES), begun = new Uint8Array(plan.lanes);
      const along0 = s.along, strand = em.m.elastic > 0, dur = clamp((plan.n * n) / 1300, 0.35, 4);
      const wet = em.m.runny, pitch = lerp(1.3, 0.65, sat(H / 300));
      const loop = app.audio.loop('extrude');
      const snd = { intensity: 0.5, pitch, x: px, wet };
      let i = 0, t = 0;

      const finish = () => {
        for (let q = 0; q < strands.length; q++) if (strands[q]) { app.sim.endStrand(strands[q]); strands[q] = 0; }
        if (loop && loop.stop) loop.stop();
      };
      // carries on after the pointer is up; index.js steps it. sym is refreshed for every job step.
      T.addJob({
        step(dt) {
          t += dt;
          const to = Math.min(plan.n, Math.ceil(plan.n * sat(t / dur)));
          for (; i < to; i++) {
            const o = i * 7, ln = a[o + 5], base = ln * MAX_COPIES;
            const x = a[o] * H, y = a[o + 1] * H;
            if (strand && !begun[ln]) { begun[ln] = 1; for (let q = 0; q < sym.n; q++) strands[base + q] = app.sim.newStrand() | 0; }
            em.x = px + x * c - y * k; em.y = py + x * k + y * c;
            em.z = 0.5 + a[o + 2] * H; em.vx = em.vy = 0; em.vz = -20;
            em.mat = em.brushMat; em.fx = em.brushFx; em.r = r * a[o + 3] * rng.range(0.97, 1.03);
            em.tint(along0 + a[o + 6] * H, ln * 0.5, a[o + 4]);
            em.fire(strand ? strands : null, base, true);
            if (em.brush.corn > 0 && em.corn(0.7)) { em.z += 10; em.fire(null, 0, true); }
          }
          if (loop && loop.set) {
            snd.intensity = 0.45 + 0.35 * Math.sin((t / dur) * Math.PI);
            snd.pitch = pitch * (1 + 0.5 * (t / dur)); // the last bit is always a squeak
            loop.set(snd);
          }
          if (i < plan.n) return false;
          finish();
          T.one('plop', px, { gain: 0.6, pitch, wet });
          return true;
        },
        stop: finish,
        copies: n,
      });
      s.kick = 1.3;
      s.whiffT = 0;
      em.whiff(s, 0.1, px, py - H * 0.3, 1.8);
    },
  };
}
