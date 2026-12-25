// Leaky spot: a crack in the sheet that swells and lets go of a drop every so often, for ever, with the
// brush it was made with. The drops are real particles.
import { BASE_R, FX, MAT } from '../core/consts.js';
import { MATERIALS, bristolToMat } from '../core/catalog.js';
import { TAU, clamp, css, hash, lerp, luma, num, rainbow, rgb } from './util.js';

const DEF = [0.36, 0.22, 0.11];
const col = [0, 0, 0];
const part = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 4, color: col, a: 1, mat: 0, fx: 0, strand: 0 };
const snd = { x: 0, gain: 0.5, pitch: 1, wet: 1 };

/** a clean copy of the brush: it may come from a file */
export function cleanBrush(b, color) {
  b = b && typeof b === 'object' ? b : {};
  return {
    color: rgb(b.color || color, DEF), color2: rgb(b.color2, [0.55, 0.38, 0.16]),
    colorMode: b.colorMode === 'rainbow' || b.colorMode === 'mix' ? b.colorMode : 'solid',
    consistency: Math.round(num(b.consistency, 7, 1, 7)),
    size: num(b.size, 0.4, 0, 1), flow: num(b.flow, 0.5, 0, 1), corn: num(b.corn, 0, 0, 1),
    glow: !!b.glow, sparkle: !!b.sparkle, steam: !!b.steam,
  };
}
export function makeDripper(o, rng) {
  const brush = cleanBrush(o.brush, o.color);
  return { brush, r: 6 + o.size * 11, wait: 0.5, fill: 0, count: num(o.count, 0, 0, 1e9), seed: num(o.seed, rng.next(), 0, 1),
    gCtx: null, wet: null, drop: null };
}
/** seconds between drops: 4 at a trickle, 0.28 at full flow */
const interval = (flow) => 4 * Math.pow(0.07, flow);

export function updateDripper(app, p, dt, rng) {
  p.fill += dt / p.wait;
  if (p.fill < 1) return;
  p.fill = 0;
  p.wait = interval(p.brush.flow) * rng.range(0.7, 1.35);
  release(app, p, rng);
}

function release(app, p, rng) {
  const b = p.brush, mat = bristolToMat(b.consistency), m = MATERIALS[mat];
  const n = m.solid > 0.9 ? 1 + Math.round(b.size * 2) : 2 + Math.round(b.size * 9);
  const r = BASE_R * m.size * (0.75 + b.size * 0.75);
  const g = app.store.state.env.gravity, gx = num(g && g[0], 0), gy = num(g && g[1], 0), gm = Math.hypot(gx, gy);
  // on the wall it lets go downward; on a table it wells up and out in some direction
  const a = gm > 20 ? Math.atan2(gy, gx) : rng.range(0, TAU);
  p.count++;
  // 'mix' streaks: one drop leans toward one of the two colours
  const lean = 0.5 + 0.5 * Math.sin(p.count * 1.7), fx = (b.glow ? FX.GLOW : 0) | (b.sparkle ? FX.SPARKLE : 0) | (b.steam ? FX.STEAM : 0);
  let out = 0;
  for (let i = 0; i < n; i++) {
    const q = r * 0.75 * Math.sqrt(i), t = i * 2.4; // a tight sunflower clump
    part.x = p.x + Math.cos(t) * q; part.y = p.y + Math.sin(t) * q + (gm > 20 ? p.r * 0.3 : 0); part.z = 0;
    const sp = m.solid > 0.9 ? rng.range(60, 130) : rng.range(18, 42);
    part.vx = Math.cos(a) * sp + rng.signed() * 9; part.vy = Math.sin(a) * sp + rng.signed() * 9; part.vz = 0;
    part.fx = fx; part.a = 1;
    if (rng.next() < b.corn * 0.22) {
      const v = rng.range(0.86, 1.06);
      part.mat = MAT.CORN; part.r = BASE_R * MATERIALS[MAT.CORN].size * rng.range(0.9, 1.15);
      col[0] = clamp(0.96 * v, 0, 1); col[1] = 0.76 * v; col[2] = 0.2 * v;
    } else {
      part.mat = mat; part.r = r * rng.range(0.85, 1.12);
      if (b.colorMode === 'rainbow') rainbow(b.color, p.count * 0.045, col);
      else if (b.colorMode === 'mix') { const k = clamp(lean + rng.signed() * 0.2, 0, 1); for (let c = 0; c < 3; c++) col[c] = lerp(b.color[c], b.color2[c], k); }
      else { col[0] = b.color[0]; col[1] = b.color[1]; col[2] = b.color[2]; }
      const v = 1 + rng.signed() * 0.09, warm = rng.signed() * 0.025;
      col[0] = clamp(col[0] * v + warm, 0, 1); col[1] = clamp(col[1] * v, 0, 1); col[2] = clamp(col[2] * v - warm, 0, 1);
    }
    if (app.sim.emit(part) >= 0) out++;
  }
  if (!out) return;
  app.smell.add(p.x, p.y, 0.03);
  snd.x = p.x; snd.wet = m.runny; snd.pitch = rng.range(0.85, 1.2) * (1.15 - b.size * 0.4); snd.gain = 0.3 + b.size * 0.3;
  app.audio.oneShot(m.solid > 0.9 ? 'pellet' : m.runny > 0.3 ? 'drip' : 'plop', snd);
}

function gradients(ctx, p) {
  if (p.gCtx === ctx) return;
  p.gCtx = ctx;
  const c = p.brush.color, up = luma(c) < 0.12 ? 0.1 : 0;
  p.wet = ctx.createRadialGradient(0, 0, 0.5, 0, 0, 1.6);
  p.wet.addColorStop(0, css(c[0] * 0.5, c[1] * 0.5, c[2] * 0.5, 0.85)); p.wet.addColorStop(0.45, css(c[0] * 0.8, c[1] * 0.8, c[2] * 0.8, 0.5));
  p.wet.addColorStop(1, css(c[0], c[1], c[2], 0));
  p.drop = ctx.createRadialGradient(-0.35, -0.4, 0.05, 0, 0, 1);
  p.drop.addColorStop(0, css(c[0] * 1.5 + 0.12, c[1] * 1.5 + 0.12, c[2] * 1.5 + 0.12)); p.drop.addColorStop(0.5, css(c[0] + up, c[1] + up, c[2] + up));
  p.drop.addColorStop(1, css(c[0] * 0.4, c[1] * 0.4, c[2] * 0.4));
}

export function drawDripper(ctx, p, px) {
  const r = p.r * p.k;
  if (r < 0.5) return;
  gradients(ctx, p);
  ctx.save();
  ctx.translate(p.x, p.y); ctx.scale(r, r);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // hairline cracks: a dark line with a lit lower lip
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = pass ? 'rgba(24,16,12,0.78)' : 'rgba(255,250,240,0.35)';
    ctx.lineWidth = Math.max(0.045, 0.6 / (px * r));
    const o = pass ? 0 : 0.07;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) { // uneven, jagged and forked: anything more regular looks like a spider
      let a = p.seed * TAU + (i % 2) * 2.7 + (i > 1 ? 0.75 : 0) + hash(i, p.seed) * 0.5, x = Math.cos(a) * 0.6, y = Math.sin(a) * 0.45;
      ctx.moveTo(x + o, y + o);
      const len = 0.3 + hash(i + 9, p.seed) * 0.75;
      for (let s = 0; s < 4; s++) {
        a += (hash(i * 4 + s + 20, p.seed) > 0.5 ? 0.62 : -0.62) * (s & 1 ? 1 : 0.7);
        x += Math.cos(a) * len * 0.5; y += Math.sin(a) * len * 0.5;
        ctx.lineTo(x + o, y + o);
      }
    }
    ctx.stroke();
  }
  ctx.fillStyle = p.wet; ctx.beginPath(); ctx.arc(0, 0, 1.6, 0, TAU); ctx.fill();
  // the hole, a little ragged
  ctx.fillStyle = '#0d0806';
  ctx.beginPath();
  for (let i = 0; i <= 14; i++) {
    const a = (i % 14) * TAU / 14, q = 0.56 + hash((i % 14) + 40, p.seed) * 0.2;
    if (i) ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q * 0.8); else ctx.moveTo(Math.cos(a) * q, Math.sin(a) * q * 0.8);
  }
  ctx.fill();
  // what is about to come out, bulging and trembling just before it goes
  const f = clamp(p.fill, 0, 1), s = 0.16 + 0.5 * f * f, shake = f > 0.8 ? Math.sin(p.fill * 90) * 0.02 : 0;
  ctx.translate(shake, 0.12 + 0.2 * f); ctx.scale(s, s * (0.9 + 0.35 * f));
  ctx.fillStyle = p.drop; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.ellipse(-0.35, -0.42, 0.2, 0.12, -0.7, 0, TAU); ctx.fill();
  ctx.restore();
}
