// Poo planet: a dark cratered ball, slowly turning, heavy enough to pull the painting toward it.
import { TAU, css, hash, num } from './util.js';

const CRATERS = 26;
export const wellRadius = (size) => 16 + size * 38;
export const wellMass = (size) => 4e6 * Math.max(0.15, size);

export function makeWell(o, rng) {
  return { r: wellRadius(o.size), seed: num(o.seed, rng.next(), 0, 1), spin: num(o.spin, rng.range(0, TAU)), gCtx: null, ball: null, halo: null, rim: null };
}
export function updateWell(p, dt) { p.spin = (p.spin + dt * 0.16) % TAU; }

function gradients(ctx, p) {
  if (p.gCtx === ctx) return;
  p.gCtx = ctx;
  const c = p.color;
  const s = (g, l) => { for (let i = 0; i < l.length; i += 2) g.addColorStop(l[i], l[i + 1]); return g; };
  p.ball = s(ctx.createRadialGradient(-0.4, -0.45, 0.05, -0.1, -0.12, 1.12), [
    0, css(c[0] * 0.85 + 0.1, c[1] * 0.85 + 0.09, c[2] * 0.85 + 0.08), 0.35, css(c[0] * 0.6 + 0.04, c[1] * 0.6 + 0.035, c[2] * 0.6 + 0.03),
    0.75, css(c[0] * 0.26 + 0.015, c[1] * 0.26 + 0.012, c[2] * 0.26 + 0.015), 1, css(0.02, 0.016, 0.022)]);
  // the sheet looks pressed in around it
  p.halo = s(ctx.createRadialGradient(0, 0, 0.8, 0, 0, 2.3), [0, 'rgba(8,5,12,0.5)', 0.3, 'rgba(8,5,12,0.16)', 1, 'rgba(8,5,12,0)']);
  p.rim = s(ctx.createRadialGradient(-0.16, -0.19, 0.74, 0, 0, 1.0), [0, 'rgba(150,180,255,0)', 0.6, 'rgba(150,180,255,0.05)', 1, 'rgba(176,200,255,0.55)']);
}

export function drawWell(ctx, p, px) {
  const r = p.r * p.k;
  if (r < 0.5) return;
  gradients(ctx, p);
  const base = ctx.globalAlpha;
  ctx.save();
  ctx.translate(p.x, p.y); ctx.scale(r, r);
  ctx.fillStyle = p.halo; ctx.beginPath(); ctx.arc(0, 0, 2.3, 0, TAU); ctx.fill();
  // rings falling inward: the pull, made just visible
  ctx.strokeStyle = 'rgb(150,160,200)'; ctx.lineWidth = Math.max(0.015, 0.7 / (px * r));
  for (let i = 0; i < 3; i++) {
    const k = (p.spin / TAU * 24 + i / 3) % 1;
    ctx.globalAlpha = base * 0.26 * Math.sin(Math.PI * k);
    ctx.beginPath(); ctx.arc(0, 0, 2.5 - 1.45 * k * k, 0, TAU); ctx.stroke();
  }
  ctx.globalAlpha = base;
  ctx.fillStyle = p.ball; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill();
  for (let i = 0; i < CRATERS; i++) {
    const lat = Math.asin(hash(i, p.seed) * 1.7 - 0.85), lon = hash(i + 30, p.seed) * TAU + p.spin;
    const face = Math.cos(lat) * Math.cos(lon);
    if (face < 0.12) continue;
    const x = Math.cos(lat) * Math.sin(lon), y = Math.sin(lat), q = 0.07 + 0.2 * hash(i + 60, p.seed) ** 1.6;
    // seen at a slant near the edge: squash it along the direction of the edge
    if (Math.hypot(x, y) + q * face > 0.985) continue;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(Math.atan2(y, x)); ctx.scale(face * q, q); ctx.rotate(-Math.atan2(y, x));
    ctx.globalAlpha = base * Math.min(1, face * 2);
    ctx.fillStyle = 'rgba(255,232,200,0.26)'; ctx.beginPath(); ctx.arc(0.13, 0.16, 1.02, 0, TAU); ctx.fill(); // lit far lip
    ctx.fillStyle = 'rgba(6,4,6,0.62)'; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(120,96,76,0.24)'; ctx.beginPath(); ctx.arc(0.2, 0.24, 0.68, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = p.rim; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill();
  ctx.restore();
}
