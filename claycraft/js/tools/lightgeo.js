// The geometry behind the light gizmos: no page, no store, so node can test it. Canvas px, the canvas is the plane z = 0.
// A light behind the clay (z < 0) meets the plane exactly where its mirror image in front does, so only |z| matters here.
import { clamp, D2R } from './util.js';

export const Z_MAX = 5000, CONE = [1, 170], RANGE = [10, 20000];
const LINEAR = 40;   // below this height the wheel moves in even steps: a factor per step would never reach zero

// ---- height ----
/** A whole height the document accepts: never between -1 and 1. up: which side of zero to land on when the sum gives 0. */
export const setZ = (z, up) => { z = Math.round(clamp(z, -Z_MAX, Z_MAX)); return z === 0 ? (up ? 1 : -1) : z; };
/** The height after a drag of dz from z0. */
export const dragZ = (z0, dz) => dz ? setZ(z0 + dz, dz > 0) : z0;
/** The height after a turn of the wheel (dy as in the event: negative = up = toward the viewer). Always moves by at least 1. */
export function wheelZ(z, dy) {
  if (!dy) return z; const k = clamp(-dy * 0.0006, -0.7, 0.7), a = Math.abs(z), by = a > LINEAR ? z * Math.exp(z > 0 ? k : -k) - z : k * LINEAR;
  return setZ(z + (dy < 0 ? Math.max(1, by) : Math.min(-1, by)), dy < 0);
}

// ---- reach ----
/** Radius of the circle on the canvas where the light has faded out; null when it has no range or does not reach the canvas. */
export const reachRadius = l => l.type === 'sun' || l.range == null || l.range <= Math.abs(l.z) ? null : Math.sqrt(l.range * l.range - l.z * l.z);
/** The range that puts that circle at radius r. Always leaves a circle, or its handle would be gone in the middle of a drag. */
export const reachRange = (l, r) => clamp(Math.max(Math.round(Math.hypot(r, l.z)), Math.floor(Math.abs(l.z)) + 1), RANGE[0], RANGE[1]);

// ---- spot ----
/** The beam against the plane: L = distance to the target, tilt = angle between the axis and straight down, (gx, gy) = the way it leans. */
function beam(l) {
  const dx = l.tx - l.x, dy = l.ty - l.y, flat = Math.hypot(dx, dy), h = Math.abs(l.z), lean = flat > 1e-6;
  return { flat, h, L: Math.hypot(flat, h), tilt: Math.atan2(flat, h), gx: lean ? dx / flat : 0, gy: lean ? dy / flat : -1 };
}
/** Where the cone of full angle l.cone meets the canvas: { closed, pts: [[x, y], ...] }. An ellipse when all of it lands, else the
 *  part that does (one branch of a hyperbola), cut off far outside any view. */
export function footprint(l, n = 360) {
  const { h, L, tilt, gx, gy } = beam(l), a = l.cone / 2 * D2R, st = Math.sin(tilt), ct = Math.cos(tilt), sa = Math.sin(a), ca = Math.cos(a), far = Math.max(20000, 20 * L), pts = [];
  // A ray at angle f round the axis (0 = the far side) sinks by D per unit length, so it lands after h / D.
  const D = f => ca * ct - sa * st * Math.cos(f), put = f => { const t = h / D(f), u = t * (ca * st + sa * ct * Math.cos(f)), v = t * sa * Math.sin(f); pts.push([l.x + gx * u - gy * v, l.y + gy * u + gx * v]); };
  const closed = D(0) >= h / far;
  // Even steps in f crowd the points at the near end of a long ellipse. e runs from 0 (a circle) to 1 (about to open), and tan(f / 2) as below gives even steps along it.
  if (closed) { const e = st * sa / (ca * ct), k = Math.sqrt((1 - e) / (1 + e)); for (let i = 0; i < n; i++) { const m = i / n * Math.PI; put(2 * Math.atan2(k * Math.sin(m), Math.cos(m))); } }
  else { const f0 = Math.acos(clamp((ca * ct - h / far) / (sa * st), -1, 1)); for (let i = 0; i <= n; i++) put(Math.PI + (Math.PI - f0) * Math.sin((i / n - 0.5) * Math.PI)); }   // closer together toward both ends, where the points fly apart
  return { closed, pts };
}
/** The rail the cone's handle runs on: out from the target, square to the beam, where the cone always lands. d = distance of its edge. */
export function coneRail(l) { const { L, gx, gy } = beam(l); return { x: l.tx, y: l.ty, vx: -gy, vy: gx, L, d: L * Math.tan(l.cone / 2 * D2R) }; }
/** The full angle that puts the edge at distance d along the rail. */
export const coneAt = (L, d) => clamp(Math.round(2 * Math.atan2(Math.max(0, d), L) / D2R), CONE[0], CONE[1]);

// ---- the edge of the view ----
/** Where a light at screen point (sx, sy) outside a view of w x h is marked: on the border, pad inside it, on the line from the middle
 *  of the view to the light. { x, y, ux, uy: the way to the light, nx, ny: out of the view }, or null when the light is in view. */
export function edgeMark(sx, sy, w, h, pad = 14) {
  if (sx >= 0 && sy >= 0 && sx <= w && sy <= h) return null;
  const cx = w / 2, cy = h / 2, dx = sx - cx, dy = sy - cy, hw = Math.max(1, cx - pad), hh = Math.max(1, cy - pad), kx = hw / Math.abs(dx), ky = hh / Math.abs(dy), k = Math.min(kx, ky), l = Math.hypot(dx, dy);
  return { x: cx + dx * k, y: cy + dy * k, ux: dx / l, uy: dy / l, nx: kx <= ky ? Math.sign(dx) : 0, ny: kx <= ky ? 0 : Math.sign(dy) };
}
/** Marks that would cover each other move along the border, the later ones giving way, so that each can be picked. */
export function spreadMarks(marks, w, h, gap = 24, pad = 14) {
  const x0 = Math.min(pad, w / 2 - 1), y0 = Math.min(pad, h / 2 - 1), W = Math.max(2, w - 2 * x0), H = Math.max(2, h - 2 * y0), P = 2 * (W + H), out = [];
  const at = m => m.ny < 0 ? m.x - x0 : m.nx > 0 ? W + m.y - y0 : m.ny > 0 ? W + H + W - (m.x - x0) : P - (m.y - y0);   // distance along the border, clockwise from the top left
  const place = s => { s = ((s % P) + P) % P; if (s < W) return { x: x0 + s, y: y0, nx: 0, ny: -1 }; if ((s -= W) < H) return { x: x0 + W, y: y0 + s, nx: 1, ny: 0 }; if ((s -= H) < W) return { x: x0 + W - s, y: y0 + H, nx: 0, ny: 1 }; return { x: x0, y: y0 + H - (s - W), nx: -1, ny: 0 }; };
  for (const m of marks) {
    const free = q => out.every(o => Math.hypot(o.x - q.x, o.y - q.y) >= gap - 0.01), s = at(m); let q = m;
    for (let i = 1; !free(q) && i * 6 < P; i++) q = place(s + (i & 1 ? 1 : -1) * Math.ceil(i / 2) * 6); out.push({ ...m, ...q });
  }
  return out;
}
