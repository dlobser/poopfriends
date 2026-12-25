// Stink lines: three wavy ribbons that rise off a spot for ever, plus a little real gas from the same place.
import { TAU, css, lerp, luma } from './util.js';

const POINTS = 22;
export const stinkHeight = (size) => 60 + size * 130;

export function makeStink(o, rng) {
  return { t: rng.range(0, 20), gasT: 0, r: 10 + o.size * 22, ink: null, halo: null, gCtx: null };
}

/** gas(x, y, vx, vy, radius, color, amount) */
export function updateStink(p, dt, rng, gas) {
  p.t += dt;
  if ((p.gasT -= dt) > 0) return;
  p.gasT = rng.range(0.22, 0.5);
  gas(p.x + rng.signed() * p.r * 0.8, p.y - 4, rng.signed() * 18, -rng.range(45, 95), 10 + p.r * 0.7, p.color, 0.07);
}

function gradients(ctx, p) {
  if (p.gCtx === ctx) return;
  p.gCtx = ctx;
  const c = p.color, light = luma(c) < 0.45 ? 1 : 0; // the halo keeps dark ink readable on dark paint, and the reverse
  const make = (r, g, b, a) => {
    const q = ctx.createLinearGradient(0, 0, 0, -1);
    q.addColorStop(0, css(r, g, b, 0)); q.addColorStop(0.16, css(r, g, b, a));
    q.addColorStop(0.55, css(r, g, b, a * 0.75)); q.addColorStop(1, css(r, g, b, 0));
    return q;
  };
  p.ink = make(lerp(c[0], 0.5, 0.12), lerp(c[1], 0.62, 0.12), lerp(c[2], 0.1, 0.12), 0.78);
  const v = light ? 0.95 : 0.12;
  p.halo = make(lerp(c[0], v, 0.75), lerp(c[1], v, 0.75), lerp(c[2], v * 0.7, 0.75), light ? 0.42 : 0.24);
}

/** one ribbon in unit height: thin at both ends, wave travelling upward and widening as it goes */
function ribbon(ctx, p, i, width, aspect) {
  const ph = i * 2.1, speed = 2.6 + i * 0.35;
  ctx.beginPath();
  for (let side = 0; side < 2; side++) {
    for (let n = 0; n <= POINTS; n++) {
      const s = (side ? POINTS - n : n) / POINTS;
      const amp = (0.022 + 0.05 * s) * (0.85 + 0.15 * Math.sin(p.t * 0.7 + i));
      const x = (i - 1) * (0.15 + s * 0.05) * aspect + amp * Math.sin(s * TAU * 1.55 - p.t * speed + ph)
        + 0.02 * s * Math.sin(p.t * 0.9 + ph);
      const w = width * Math.sin(Math.PI * Math.min(1, 0.06 + s * 0.94)) * (side ? -1 : 1);
      if (n === 0 && side === 0) ctx.moveTo(x + w, -s); else ctx.lineTo(x + w, -s);
    }
  }
  ctx.closePath(); ctx.fill();
}

export function drawStink(ctx, p) {
  gradients(ctx, p);
  const h = stinkHeight(p.size) * p.k;
  if (h < 1) return;
  ctx.save();
  ctx.translate(p.x, p.y); ctx.scale(h, h);
  const aspect = 0.75 + 0.35 * p.size, base = ctx.globalAlpha;
  for (let i = 0; i < 3; i++) {
    // each line swells and thins on its own slow clock, so they seem to rise one after the other
    ctx.globalAlpha = base * (0.72 + 0.28 * Math.sin(p.t * 1.3 + i * 2.1));
    ctx.fillStyle = p.halo; ribbon(ctx, p, i, 0.03, aspect);
    ctx.fillStyle = p.ink; ribbon(ctx, p, i, 0.0135, aspect);
  }
  ctx.globalAlpha = base;
  ctx.restore();
}
