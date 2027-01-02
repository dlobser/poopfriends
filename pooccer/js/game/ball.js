// The ball: how it rolls, how it comes off a wall, and where it will be.
import { PITCH as P, BALL as B, radiusOf, massOf } from '../core/catalog.js';
import { wallAt, OUT, floorAt, launch } from './pitch.js';
export const createBall = () => ({ on: true, x: P.L / 2, y: P.W / 2, px: P.L / 2, py: P.W / 2, vx: 0, vy: 0, s: 0, r: radiusOf(0), m: massOf(0), touch: -1, touchT: 99 });
export function sizeBall(b, s) { b.s = Math.min(B.full, s); b.r = radiusOf(b.s); b.m = massOf(b.s); }
/** what the floor takes off its speed in dt, and what a launcher gives it. -> true if one did */
export function rollOn(b, dt) {
  const v = Math.hypot(b.vx, b.vy); if (v > 0) { const k = floorAt(b.x, b.y).roll * dt, n = Math.max(0, v * Math.exp(-B.roll * k) - B.stop * k) / v; b.vx *= n; b.vy *= n; } return launch(b, dt);
}
/** out of the wall, and off it. -> how fast it hit (0: it did not) */
export function wallOff(b) {
  const d = wallAt(b.x, b.y, b.r, true); if (d <= 0) return 0; const nx = OUT.x, ny = OUT.y; b.x += nx * d; b.y += ny * d; const vn = b.vx * nx + b.vy * ny; if (vn >= 0) return 0;
  const e = vn < -40 ? B.wall : 0, out = OUT.bouncy ? Math.max(-vn * 0.98, B.spring) : -vn * e; b.vx += (out - vn) * nx; b.vy += (out - vn) * ny; return -vn;
}
/** Where it goes if nobody touches it: F.x[i], F.y[i], at i * F.dt. goal: 0 or 1, whose bowl it ends in, or -1; when, and how fast. */
export function createForesight(dt = 1 / 20, secs = 2.6) { const n = Math.round(secs / dt) + 1; return { dt, n, x: new Float64Array(n), y: new Float64Array(n), goal: -1, t: 0, v: 0 }; }
const G = { x: 0, y: 0, vx: 0, vy: 0, r: 0 };
export function foresee(b, F) {
  G.x = b.x; G.y = b.y; G.vx = b.vx; G.vy = b.vy; G.r = b.r; F.goal = -1; F.t = F.dt * F.n; F.v = 0; const sub = Math.max(1, Math.ceil(Math.hypot(b.vx, b.vy) * F.dt / 20)), h = F.dt / sub;
  for (let i = 0; i < F.n; i++) {
    F.x[i] = G.x; F.y[i] = G.y; if (F.goal >= 0) continue;
    for (let k = 0; k < sub; k++) { rollOn(G, h); G.x += G.vx * h; G.y += G.vy * h; wallOff(G); if (G.x < 0 || G.x > P.L) { F.goal = G.x < 0 ? 0 : 1; F.t = (i + (k + 1) / sub) * F.dt; F.v = Math.hypot(G.vx, G.vy); break; } }
  }
  return F;
}
