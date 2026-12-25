// Draws one housefly from above on a 2D context, in body units (1 = body length, +x forward).
// Gradients are made once and live in body space, so drawing allocates nothing.
import { TAU, clamp } from './util.js';
import { ACT, HIP_X, HIP_Y } from './flypose.js';

/** the key light comes from the upper left, so shadows fall to the lower right */
const LIGHT = Math.atan2(-0.8, -0.6);
const SHADOW_X = 0.42, SHADOW_Y = 0.56;

/** kinds: 0 and 1 are houseflies (cool and warm grey), 2 a bluebottle, 3 a greenbottle */
const KINDS = [
  { abd: ['#8d8f86', '#5b5d58', '#2b2d30', '#131418'], tho: ['#8b95a1', '#525c69', '#272d36', '#0f1216'], band: 'rgba(14,15,18,0.75)', stripe: 'rgba(12,14,18,0.6)', glint: 0.35 },
  { abd: ['#a3957a', '#6d6250', '#332e29', '#161417'], tho: ['#8d9098', '#565a64', '#2a2c34', '#101115'], band: 'rgba(20,16,14,0.75)', stripe: 'rgba(14,13,16,0.6)', glint: 0.35 },
  { abd: ['#8fb4e8', '#3763ab', '#152a58', '#070d1e'], tho: ['#7e8ea6', '#46536b', '#1f2736', '#0a0d14'], band: 'rgba(4,8,22,0.7)', stripe: 'rgba(8,12,24,0.45)', glint: 0.8 },
  { abd: ['#c3e58a', '#57983c', '#1d4a26', '#07170e'], tho: ['#a8d288', '#46833f', '#1a4028', '#08150e'], band: 'rgba(4,22,12,0.6)', stripe: 'rgba(5,24,14,0.3)', glint: 0.85 },
];
export const KIND_COUNT = KINDS.length;

let G = null, gCtx = null;

function stops(g, list) { for (let i = 0; i < list.length; i += 2) g.addColorStop(list[i], list[i + 1]); return g; }

function gradients(ctx) {
  if (gCtx === ctx) return G;
  gCtx = ctx;
  const rad = (x0, y0, r0, x1, y1, r1, l) => stops(ctx.createRadialGradient(x0, y0, r0, x1, y1, r1), l);
  G = {
    abd: KINDS.map((k) => rad(-0.22, 0, 0.01, -0.26, 0, 0.29, [0, k.abd[0], 0.32, k.abd[1], 0.68, k.abd[2], 1, k.abd[3]])),
    tho: KINDS.map((k) => rad(0.12, 0, 0.01, 0.1, 0, 0.23, [0, k.tho[0], 0.38, k.tho[1], 0.78, k.tho[2], 1, k.tho[3]])),
    head: rad(0.33, 0, 0.0, 0.33, 0, 0.17, [0, '#8d8a83', 0.45, '#4a4845', 1, '#1b1a1b']),
    // eye space: unit circle
    eye: rad(-0.15, -0.1, 0.05, 0, 0, 1, [0, '#9a4431', 0.4, '#742619', 0.78, '#43130e', 1, '#1c0706']),
    glint: rad(0, 0, 0, 0, 0, 1, [0, 'rgba(255,255,255,1)', 0.35, 'rgba(240,246,255,0.55)', 1, 'rgba(225,235,255,0)']),
    // wing space: hinge at 0,0, tip along +x
    wing: stops(ctx.createLinearGradient(0, 0, 0.84, 0), [0, 'rgba(128,96,56,0.62)', 0.18, 'rgba(176,164,142,0.42)',
      0.45, 'rgba(196,206,216,0.36)', 0.7, 'rgba(182,196,224,0.34)', 0.88, 'rgba(216,200,220,0.34)', 1, 'rgba(206,214,206,0.36)']),
    fan: rad(0, 0, 0, 0, 0, 0.84, [0, 'rgba(60,56,54,0.06)', 0.3, 'rgba(120,122,128,0.1)', 0.7, 'rgba(176,184,196,0.14)', 0.92, 'rgba(190,198,210,0.085)', 1, 'rgba(200,206,216,0)']),
    // shadow space: unit circle; crisp when the fly sits, blurred when it is up
    shadowHard: rad(0, 0, 0, 0, 0, 1, [0, 'rgba(10,8,12,0.95)', 0.5, 'rgba(10,8,12,0.8)', 0.8, 'rgba(10,8,12,0.3)', 1, 'rgba(10,8,12,0)']),
    shadowSoft: rad(0, 0, 0, 0, 0, 1, [0, 'rgba(10,8,12,0.8)', 0.35, 'rgba(10,8,12,0.5)', 0.7, 'rgba(10,8,12,0.14)', 1, 'rgba(10,8,12,0)']),
  };
  return G;
}

function disc(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); ctx.fill();
}

/* ───────────────────────────── shadow ───────────────────────────── */
/** Drawn for every fly before any fly, so no shadow falls on top of a neighbour's body. */
export function drawFlyShadow(ctx, f) {
  const g = gradients(ctx);
  const L = f.len, up = clamp(f.z / 60, 0, 1), base = ctx.globalAlpha;
  const x = f.x + 0.7 + f.z * SHADOW_X, y = f.y + 1.1 + f.z * SHADOW_Y;
  const grow = 1 + up * 0.7;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(f.h); ctx.scale(L * grow, L * grow);
  const fade = f.fade * base;
  if (up < 0.35) {
    ctx.fillStyle = g.shadowHard;
    ctx.globalAlpha = fade * 0.62 * (1 - up / 0.35);
    unitShadow(ctx, -0.06, 0, 0.56, 0.25);
    ctx.globalAlpha *= 0.42; // the folded wings let most of the light through
    unitShadow(ctx, -0.26, 0, 0.46, 0.36);
  }
  ctx.fillStyle = g.shadowSoft;
  ctx.globalAlpha = fade * (up < 0.12 ? up / 0.12 : 1) * (0.44 - 0.26 * up);
  unitShadow(ctx, -0.04, 0, 0.62, 0.36);
  ctx.globalAlpha *= 0.3 * f.fan; // a blur of wings hardly blocks any light
  unitShadow(ctx, 0.02, 0, 0.6, 0.95);
  ctx.restore();
}
function unitShadow(ctx, x, y, rx, ry) {
  ctx.save(); ctx.translate(x, y); ctx.scale(rx, ry); disc(ctx, 0, 0, 1, 1); ctx.restore();
}

/* ───────────────────────────── legs ───────────────────────────── */
const KNEE = new Float32Array(4); // knee x,y ankle x,y
function bendLeg(f, i) {
  const p = i % 3, s = i < 3 ? 1 : -1;
  const hx = HIP_X[p], hy = HIP_Y[p] * s, fx = f.feet[i * 2], fy = f.feet[i * 2 + 1];
  const dx = fx - hx, dy = fy - hy, d = Math.hypot(dx, dy) || 1e-3;
  // equal halves; the knee sticks up toward us, so only part of the bend shows from above
  const half = p === 2 ? 0.34 : 0.29;
  const h = Math.sqrt(Math.max(0.0016, half * half - d * d * 0.25)) * 0.62;
  let nx = -dy / d, ny = dx / d;
  const flip = p === 1 ? nx < 0 : ny * s < 0; // the middle knees point forward, the others outward
  if (flip) { nx = -nx; ny = -ny; }
  const kx = hx + dx * 0.44 + nx * h, ky = hy + dy * 0.44 + ny * h;
  KNEE[0] = kx; KNEE[1] = ky;
  KNEE[2] = kx + (fx - kx) * 0.62 + nx * 0.012; KNEE[3] = ky + (fy - ky) * 0.62 + ny * 0.012;
}
/** pairs: bit 0 front, bit 1 middle, bit 2 hind */
function drawLegs(ctx, f, pairs, minW) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let seg = 0; seg < 3; seg++) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      if (!(pairs & (1 << (i % 3)))) continue;
      bendLeg(f, i);
      if (seg === 0) { ctx.moveTo(HIP_X[i % 3], HIP_Y[i % 3] * (i < 3 ? 1 : -1)); ctx.lineTo(KNEE[0], KNEE[1]); }
      else if (seg === 1) { ctx.moveTo(KNEE[0], KNEE[1]); ctx.lineTo(KNEE[2], KNEE[3]); }
      else { ctx.moveTo(KNEE[2], KNEE[3]); ctx.lineTo(f.feet[i * 2], f.feet[i * 2 + 1]); }
    }
    ctx.strokeStyle = seg === 0 ? '#1d1a1a' : seg === 1 ? '#231e1c' : '#2c2623';
    ctx.lineWidth = Math.max(seg === 0 ? 0.042 : seg === 1 ? 0.03 : 0.02, minW * (1 - seg * 0.16));
    ctx.stroke();
  }
}

/* ───────────────────────────── body ───────────────────────────── */
function abdomenPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(-0.02, -0.1);
  ctx.bezierCurveTo(-0.12, -0.21, -0.34, -0.21, -0.44, -0.1);
  ctx.bezierCurveTo(-0.5, -0.045, -0.5, 0.045, -0.44, 0.1);
  ctx.bezierCurveTo(-0.34, 0.21, -0.12, 0.21, -0.02, 0.1);
  ctx.closePath();
}
function drawAbdomen(ctx, k, g, f) {
  const breathe = 1 + Math.sin(f.age * 7) * 0.012;
  ctx.save(); ctx.scale(breathe, 1);
  ctx.fillStyle = g.abd[f.kind];
  abdomenPath(ctx); ctx.fill();
  // segment edges curve backward; the dark line down the middle is the housefly's signature
  ctx.strokeStyle = k.band; ctx.lineCap = 'round';
  ctx.lineWidth = 0.022;
  ctx.beginPath();
  ctx.moveTo(-0.14, -0.172); ctx.quadraticCurveTo(-0.2, 0, -0.14, 0.172);
  ctx.moveTo(-0.25, -0.178); ctx.quadraticCurveTo(-0.31, 0, -0.25, 0.178);
  ctx.moveTo(-0.35, -0.15); ctx.quadraticCurveTo(-0.4, 0, -0.35, 0.15);
  ctx.stroke();
  ctx.lineWidth = 0.034; ctx.globalAlpha *= 0.6;
  ctx.beginPath(); ctx.moveTo(-0.08, 0); ctx.lineTo(-0.44, 0); ctx.stroke();
  ctx.restore();
}
function drawThorax(ctx, k, g, f) {
  ctx.fillStyle = g.tho[f.kind];
  ctx.beginPath();
  ctx.moveTo(0.285, 0);
  ctx.bezierCurveTo(0.285, 0.12, 0.2, 0.182, 0.1, 0.182);
  ctx.bezierCurveTo(0.0, 0.182, -0.05, 0.13, -0.065, 0.085);
  ctx.quadraticCurveTo(-0.125, 0.05, -0.125, 0); // the scutellum: a small shield over the waist
  ctx.quadraticCurveTo(-0.125, -0.05, -0.065, -0.085);
  ctx.bezierCurveTo(-0.05, -0.13, 0.0, -0.182, 0.1, -0.182);
  ctx.bezierCurveTo(0.2, -0.182, 0.285, -0.12, 0.285, 0);
  ctx.fill();
  ctx.strokeStyle = k.stripe; ctx.lineWidth = 0.022; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0.245, 0.028); ctx.lineTo(-0.02, 0.032);
  ctx.moveTo(0.245, -0.028); ctx.lineTo(-0.02, -0.032);
  ctx.moveTo(0.215, 0.088); ctx.lineTo(0.0, 0.098);
  ctx.moveTo(0.215, -0.088); ctx.lineTo(0.0, -0.098);
  ctx.stroke();
  // the seam in front of the scutellum, and a few stiff bristles
  ctx.lineWidth = 0.012;
  ctx.beginPath();
  ctx.moveTo(-0.055, 0.09); ctx.quadraticCurveTo(-0.035, 0, -0.055, -0.09);
  for (let s = -1; s <= 1; s += 2) {
    ctx.moveTo(0.18, 0.15 * s); ctx.lineTo(0.17, 0.205 * s);
    ctx.moveTo(0.05, 0.172 * s); ctx.lineTo(0.02, 0.222 * s);
    ctx.moveTo(-0.1, 0.045 * s); ctx.lineTo(-0.17, 0.075 * s);
    ctx.moveTo(-0.455, 0.07 * s); ctx.lineTo(-0.51, 0.09 * s);
    ctx.moveTo(-0.478, 0.025 * s); ctx.lineTo(-0.535, 0.03 * s);
  }
  ctx.stroke();
}
function drawHead(ctx, g, f, lx, ly) {
  ctx.save();
  ctx.translate(0.28, 0); ctx.rotate(f.head); ctx.translate(-0.28, 0);
  if (f.mouth > 0.02) { // the sponge on a stick it eats with
    ctx.strokeStyle = '#2a211e'; ctx.lineWidth = 0.035; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0.39, 0); ctx.lineTo(0.41 + f.mouth * 0.08, 0); ctx.stroke();
    ctx.fillStyle = '#4a372f'; disc(ctx, 0.42 + f.mouth * 0.09, 0, 0.022, 0.042);
  }
  ctx.strokeStyle = '#1a1717'; ctx.lineWidth = 0.014;
  ctx.beginPath();
  ctx.moveTo(0.4, 0.016); ctx.lineTo(0.45, 0.036); ctx.moveTo(0.4, -0.016); ctx.lineTo(0.45, -0.036);
  ctx.stroke();
  ctx.fillStyle = g.head; disc(ctx, 0.33, 0, 0.085, 0.165);
  for (let s = -1; s <= 1; s += 2) {
    ctx.save();
    ctx.translate(0.335, 0.094 * s); ctx.rotate(-0.36 * s); ctx.scale(0.1, 0.08);
    ctx.fillStyle = g.eye; disc(ctx, 0, 0, 1, 1);
    ctx.restore();
    ctx.fillStyle = g.glint;
    glint(ctx, 0.335 + lx * 0.036, 0.094 * s + ly * 0.034, 0.032, 0.026, 0.75);
  }
  ctx.restore();
}
function glint(ctx, x, y, rx, ry, a) {
  ctx.save(); ctx.globalAlpha *= a; ctx.translate(x, y); ctx.scale(rx, ry); disc(ctx, 0, 0, 1, 1); ctx.restore();
}

/* ───────────────────────────── wings ───────────────────────────── */
/** hinge at 0,0; the stiff leading edge is on the -y side */
function wingPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(0, -0.012);
  ctx.bezierCurveTo(0.15, -0.07, 0.5, -0.112, 0.7, -0.07);
  ctx.bezierCurveTo(0.8, -0.045, 0.85, 0.03, 0.8, 0.09);
  ctx.bezierCurveTo(0.72, 0.19, 0.45, 0.24, 0.25, 0.19);
  ctx.bezierCurveTo(0.12, 0.155, 0.05, 0.09, 0, 0.03);
  ctx.closePath();
}
function wingVeins(ctx, minW) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(46,34,26,0.8)'; ctx.lineWidth = Math.max(0.017, minW * 0.6);
  ctx.beginPath();
  ctx.moveTo(0, -0.012); ctx.bezierCurveTo(0.15, -0.07, 0.5, -0.112, 0.7, -0.07); ctx.quadraticCurveTo(0.775, -0.05, 0.81, 0.005);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(52,40,32,0.62)'; ctx.lineWidth = Math.max(0.0095, minW * 0.35);
  ctx.beginPath();
  ctx.moveTo(0.03, -0.012); ctx.quadraticCurveTo(0.4, -0.062, 0.745, -0.05);
  ctx.moveTo(0.05, 0); ctx.quadraticCurveTo(0.45, -0.014, 0.812, 0.012);
  ctx.moveTo(0.05, 0.012); ctx.quadraticCurveTo(0.35, 0.05, 0.6, 0.095); ctx.quadraticCurveTo(0.68, 0.1, 0.775, 0.022);
  ctx.moveTo(0.05, 0.022); ctx.quadraticCurveTo(0.25, 0.1, 0.5, 0.18);
  ctx.moveTo(0.42, -0.008); ctx.lineTo(0.41, 0.058);
  ctx.moveTo(0.57, 0.088); ctx.lineTo(0.49, 0.165);
  ctx.stroke();
}
function drawWingRest(ctx, g, f, side, ang, minW) {
  ctx.save();
  ctx.translate(0.1, 0.13 * side); ctx.scale(1, side); ctx.rotate(ang);
  ctx.fillStyle = g.wing; wingPath(ctx); ctx.fill();
  wingVeins(ctx, minW);
  // the sheen slides along the membrane as the fly turns under the light
  const a = LIGHT - f.h, dir = (side > 0 ? a : -a) - ang;
  const along = 0.45 + 0.2 * Math.cos(dir), k = 0.5 + 0.5 * Math.sin(dir * 2 + 0.6);
  ctx.fillStyle = g.glint;
  glint(ctx, along, 0.05 + 0.03 * Math.sin(dir), 0.22, 0.045, 0.22 + 0.5 * k * k);
  ctx.restore();
}
function drawWingFan(ctx, g, f, side) {
  ctx.save();
  ctx.translate(0.1, 0.13 * side); ctx.scale(1, side);
  ctx.fillStyle = g.fan;
  for (let i = 0; i < 7; i++) { // stacked sectors: dense where the wing spends its time, no hard edge
    const w = 0.3 + i * 0.08;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 0.84, 1.68 - w, 1.68 + w); ctx.closePath(); ctx.fill();
  }
  // the instant this frame happened to catch
  const s = Math.sin(f.beat + side * 0.3);
  ctx.save();
  ctx.rotate(1.68 + s * 0.68); ctx.globalAlpha *= 0.5;
  ctx.fillStyle = g.wing; wingPath(ctx); ctx.fill();
  ctx.fillStyle = g.glint; glint(ctx, 0.5, 0.03, 0.26, 0.05, 0.4 + 0.35 * Math.cos(f.beat));
  ctx.restore();
  ctx.restore();
}

/** px = device pixels per world unit: keeps the legs from vanishing on small screens. */
export function drawFly(ctx, f, px) {
  const g = gradients(ctx), k = KINDS[f.kind] || KINDS[0];
  const L = f.len * (1 + f.z * 0.0055);
  const minW = 0.62 / (px * L);
  const base = ctx.globalAlpha;
  ctx.save();
  ctx.globalAlpha = base * f.fade;
  ctx.translate(f.x, f.y); ctx.rotate(f.h); ctx.scale(L, L);
  const a = LIGHT - f.h, lx = Math.cos(a), ly = Math.sin(a);
  const act = f.air || f.dead ? ACT.IDLE : f.act;
  const frontOver = act === ACT.EYES, hindOver = act === ACT.WINGS;
  drawLegs(ctx, f, 7 & ~(frontOver ? 1 : 0) & ~(hindOver ? 4 : 0), minW);
  drawAbdomen(ctx, k, g, f);
  ctx.fillStyle = g.glint;
  glint(ctx, -0.25 + lx * 0.06, ly * 0.09, 0.13, 0.06, k.glint);
  drawThorax(ctx, k, g, f);
  ctx.fillStyle = g.glint;
  glint(ctx, 0.1 + lx * 0.07, ly * 0.08, 0.085, 0.06, k.glint * 0.9);
  drawHead(ctx, g, f, lx, ly);
  if (f.fan < 0.98) {
    ctx.save(); ctx.globalAlpha *= 1 - f.fan;
    drawWingRest(ctx, g, f, 1, f.wingR, minW); drawWingRest(ctx, g, f, -1, f.wingL, minW);
    ctx.restore();
  }
  if (f.fan > 0.02) {
    ctx.save(); ctx.globalAlpha *= f.fan;
    drawWingFan(ctx, g, f, 1); drawWingFan(ctx, g, f, -1);
    ctx.restore();
  }
  if (frontOver) drawLegs(ctx, f, 1, minW);
  if (hindOver) drawLegs(ctx, f, 4, minW);
  ctx.restore();
}
