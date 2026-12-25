// Googly eyes: a clear dome with a loose black disc inside. The disc is a real little puck: it falls
// with the room's gravity, bounces off the rim, keeps going when the eye is moved, and rolls to rest.
import { TAU, clamp, num } from './util.js';

const PUPIL = 0.5;            // pupil radius / dome radius
const ROOM = 0.93 - PUPIL;    // how far its centre can travel, in dome radii
export const eyeRadius = (size) => 9 + size * 45;

let G = null, gCtx = null;
/** everything is drawn in a unit circle, so one set of gradients serves every eye */
function gradients(ctx) {
  if (gCtx === ctx) return G;
  gCtx = ctx;
  const rad = (x0, y0, r0, x1, y1, r1, l) => {
    const g = ctx.createRadialGradient(x0, y0, r0, x1, y1, r1);
    for (let i = 0; i < l.length; i += 2) g.addColorStop(l[i], l[i + 1]);
    return g;
  };
  G = {
    shadow: rad(0, 0, 0.6, 0, 0, 1.25, [0, 'rgba(12,8,10,0.5)', 0.5, 'rgba(12,8,10,0.24)', 1, 'rgba(12,8,10,0)']),
    white: rad(-0.25, -0.3, 0.1, 0, 0, 1, [0, '#ffffff', 0.6, '#f5f5f2', 0.86, '#dcdde0', 1, '#a9adb6']),
    pupilShadow: rad(0, 0, 0.7, 0, 0, 1.12, [0, 'rgba(30,30,45,0.45)', 1, 'rgba(30,30,45,0)']),
    pupil: rad(-0.35, -0.4, 0.05, 0, 0, 1, [0, '#34343c', 0.5, '#131318', 1, '#050507']),
    shine: ctx.createLinearGradient(0, -0.85, 0, -0.1),
  };
  G.shine.addColorStop(0, 'rgba(255,255,255,0.78)'); G.shine.addColorStop(1, 'rgba(255,255,255,0.03)');
  return G;
}

export function makeEye(o, rng) {
  const a = num(o.pa, rng.range(0, TAU)), d = num(o.pd, rng.range(0.1, 0.9), 0, 1) * ROOM;
  // the pupil's place and speed are kept in dome radii, so resizing the eye needs no care
  return { px: Math.cos(a) * d, py: Math.sin(a) * d, pvx: 0, pvy: 0, r: eyeRadius(o.size), hitT: 0 };
}

/** the eye itself moved by (dx, dy) world units: the pupil stays where it was in the world */
export function moveEye(p, dx, dy) {
  const k = 1 / p.r;
  p.px -= dx * k * 0.8; p.py -= dy * k * 0.8;
  p.pvx -= dx * k * 5; p.pvy -= dy * k * 5;
}
/** a knock: kick the pupil with a speed in world units / s */
export function kickEye(p, vx, vy) {
  p.pvx = clamp(p.pvx + vx / p.r, -40, 40); p.pvy = clamp(p.pvy + vy / p.r, -40, 40);
}

/** ax, ay = acceleration in the room right here. clack(x, speed) when the pupil hits the rim hard */
export function updateEye(p, dt, ax, ay, clack) {
  const steps = dt > 0.018 ? 3 : 2, h = dt / steps, k = 1 / p.r;
  const still = Math.abs(ax) + Math.abs(ay) < 1;
  const damp = Math.exp(-h * (still ? 1.7 : 0.9));
  p.hitT -= dt;
  for (let s = 0; s < steps; s++) {
    p.pvx = clamp((p.pvx + ax * k * h) * damp, -60, 60); p.pvy = clamp((p.pvy + ay * k * h) * damp, -60, 60);
    p.px += p.pvx * h; p.py += p.pvy * h;
    const d = Math.hypot(p.px, p.py);
    if (d > ROOM) {
      const nx = p.px / d, ny = p.py / d, vn = p.pvx * nx + p.pvy * ny;
      p.px = nx * ROOM; p.py = ny * ROOM;
      if (vn > 0) {
        // bounce, and lose a little of the speed along the rim, so it rocks back and forth and settles
        const e = vn * p.r > 14 ? 1.5 : 1, tx = -ny, ty = nx, vt = (p.pvx * tx + p.pvy * ty);
        p.pvx -= vn * nx * e + tx * vt * h * 1.6; p.pvy -= vn * ny * e + ty * vt * h * 1.6;
        const hit = vn * p.r;
        if (hit > 110 && p.hitT <= 0) { p.hitT = 0.07; clack(p.x, hit); }
      }
    }
  }
}

function disc(ctx, r) { ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); }

export function drawEye(ctx, p, px) {
  const g = gradients(ctx), r = p.r * p.k;
  if (r < 0.3) return;
  const base = ctx.globalAlpha;
  ctx.save();
  ctx.translate(p.x, p.y); ctx.scale(r, r);
  ctx.fillStyle = g.shadow;
  ctx.save(); ctx.translate(0.09, 0.14); disc(ctx, 1.25); ctx.restore();
  ctx.fillStyle = g.white; disc(ctx, 1);
  ctx.save();
  ctx.translate(p.px, p.py); ctx.scale(PUPIL, PUPIL);
  ctx.fillStyle = g.pupilShadow; ctx.save(); ctx.translate(0.1, 0.14); disc(ctx, 1.12); ctx.restore();
  ctx.fillStyle = g.pupil; disc(ctx, 1);
  ctx.restore();
  // the plastic dome over it all: a soft window reflection, a hard dot, light leaking through below
  ctx.fillStyle = g.shine;
  ctx.beginPath(); ctx.ellipse(-0.16, -0.46, 0.6, 0.37, -0.32, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath(); ctx.ellipse(-0.4, -0.52, 0.13, 0.085, -0.7, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 0.06; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, 0, 0.85, 0.35, 1.25); ctx.stroke();
  ctx.strokeStyle = 'rgba(30,30,38,0.75)'; ctx.lineWidth = Math.max(0.035, 0.8 / (px * r));
  ctx.beginPath(); ctx.arc(0, 0, 1 - ctx.lineWidth / 2, 0, TAU); ctx.stroke();
  ctx.globalAlpha = base;
  ctx.restore();
}
