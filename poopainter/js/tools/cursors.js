// Cursors of the Mess and Friends tools. Each is a small drawing in CSS pixels standing beside or on the
// working point, plus the brush circle. Dark outline + light fill, so they read on any surface.
import { eyeSize } from './friends.js';
import { TAU, clamp, lerp, sat } from './util.js';

const INK = '#2e170d';

/** the faint brush circle: a dark line under a light one */
export function ring(ctx, x, y, R, u, alpha = 0.8) {
  const was = ctx.globalAlpha;
  ctx.beginPath(); ctx.arc(x, y, Math.max(R, 2 * u), 0, TAU);
  ctx.globalAlpha = was * alpha * 0.45; ctx.lineWidth = 3.2 * u; ctx.strokeStyle = '#1b0e08'; ctx.stroke();
  ctx.globalAlpha = was * alpha; ctx.lineWidth = 1.3 * u; ctx.strokeStyle = '#fffaf0'; ctx.stroke();
  ctx.globalAlpha = was;
}

function shape(ctx, fill, line = 2) {
  ctx.fillStyle = fill; ctx.fill();
  ctx.lineWidth = line; ctx.strokeStyle = INK; ctx.stroke();
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
function line(ctx, x0, y0, x1, y1, width, color) {
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
  ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke();
}
function dot(ctx, x, y, r, color) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = color; ctx.fill(); }
function wave(ctx, x, y, h, amp, t) {
  ctx.beginPath();
  for (let i = 0; i <= 10; i++) {
    const k = i / 10, px = x + Math.sin(k * 7 + t) * amp, py = y - k * h;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
}

// p = {s: stroke|null, m: mouth, feed 0..1, R: brush radius in css px, brush, color, t, dx, dy}
const DRAW = {
  finger(ctx, p) {
    // the pad is on the point, the finger comes in from the lower right like your own would
    const squash = p.s ? 1.12 : 1;
    ctx.rotate(-0.5); ctx.scale(squash, 1 / squash);
    ctx.beginPath();
    ctx.moveTo(-11, 46); ctx.lineTo(-11, 2); ctx.quadraticCurveTo(-11, -13, 0, -13); ctx.quadraticCurveTo(11, -13, 11, 2); ctx.lineTo(11, 46);
    shape(ctx, '#f2bd98');
    rr(ctx, -7, -9, 14, 13, 6); shape(ctx, '#ffe6d8', 1.3);
    line(ctx, -5, 21, 5, 21, 1.4, 'rgba(120,60,35,0.6)'); line(ctx, -4, 25, 4, 25, 1.2, 'rgba(120,60,35,0.45)');
    if (p.s) { ctx.globalAlpha *= 0.85; dot(ctx, 0, -14, 4.5, p.color); dot(ctx, -8, -9, 3, p.color); }
  },
  fan(ctx, p) {
    const spin = p.t * (p.s ? 26 : 3);
    ctx.rotate(Math.atan2(p.dy, p.dx));
    if (p.s) for (let i = 0; i < 5; i++) { // gusts running down the cone
      const k = (p.t * 2.6 + i * 0.21) % 1, y = (i - 2) * 9 * (1 + k);
      ctx.globalAlpha = 0.75 * Math.sin(k * Math.PI);
      line(ctx, 18 + k * p.R * 1.1, y, 34 + k * p.R * 1.1, y * 1.12, 4, 'rgba(46,23,13,0.4)');
      line(ctx, 18 + k * p.R * 1.1, y, 34 + k * p.R * 1.1, y * 1.12, 2, '#fffaf0');
    }
    ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, TAU); shape(ctx, 'rgba(226,240,232,0.75)', 2.4);
    for (let i = 0; i < 4; i++) {
      const a = spin + (i * TAU) / 4;
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(Math.cos(a + 0.7) * 15, Math.sin(a + 0.7) * 15, Math.cos(a) * 14, Math.sin(a) * 14);
      ctx.closePath(); shape(ctx, '#7fb8a4', 1.2);
    }
    dot(ctx, 0, 0, 4, INK); dot(ctx, -1, -1, 1.5, '#fffaf0');
    ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(21, -7); ctx.lineTo(21, 7); ctx.closePath(); shape(ctx, '#ffd45e', 1.6);
  },
  plunger(ctx, p) {
    const sq = p.s ? 1 + 0.22 * p.feed : 1 - 0.1 * clamp(p.m.v * 0.1, -1, 1);
    ctx.rotate(0.35); ctx.scale(sq, 1 / sq);
    rr(ctx, -4, -62, 8, 46, 4); shape(ctx, '#e3b378');
    line(ctx, -1, -58, -1, -22, 1.5, 'rgba(255,245,220,0.7)');
    ctx.beginPath(); ctx.moveTo(-22, 6);
    ctx.quadraticCurveTo(-21, -20, 0, -20); ctx.quadraticCurveTo(21, -20, 22, 6); ctx.quadraticCurveTo(0, 14, -22, 6);
    shape(ctx, '#c8402f', 2.4);
    ctx.beginPath(); ctx.moveTo(-20, 1); ctx.quadraticCurveTo(0, 9, 20, 1); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(70,12,8,0.6)'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-13, -4); ctx.quadraticCurveTo(-11, -14, -3, -15); ctx.lineWidth = 2.6; ctx.strokeStyle = 'rgba(255,220,205,0.85)'; ctx.stroke();
  },
  hose(ctx, p) {
    ctx.rotate(-0.75);
    if (p.s) for (let i = 0; i < 6; i++) {
      const k = (p.t * 3 + i / 6) % 1, a = Math.sin(i * 12.9) * 0.6;
      dot(ctx, Math.sin(a) * k * 20, -3 - k * 20, 3.4 * (1 - k * 0.5), 'rgba(40,90,130,0.55)');
      dot(ctx, Math.sin(a) * k * 20, -3 - k * 20, 2.3 * (1 - k * 0.5), '#d6f1ff');
    }
    ctx.beginPath(); ctx.moveTo(0, 38); ctx.quadraticCurveTo(0, 56, 18, 58);
    ctx.lineWidth = 13; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 9; ctx.strokeStyle = '#4f9e57'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-5, 2); ctx.lineTo(5, 2); ctx.lineTo(10, 24); ctx.lineTo(-10, 24); ctx.closePath(); shape(ctx, '#e0b13f');
    rr(ctx, -11, 23, 22, 15, 3); shape(ctx, '#c9932c');
    for (let i = -6; i <= 6; i += 4) line(ctx, i, 26, i, 35, 1.4, 'rgba(70,40,5,0.55)');
    line(ctx, -2, 5, -5, 21, 2, 'rgba(255,250,215,0.8)');
  },
  dryer(ctx, p) {
    const shake = p.s ? Math.sin(p.t * 90) * 0.7 : 0;
    ctx.translate(20 + shake, 20); ctx.rotate(0.78);
    if (p.s) for (let i = -1; i <= 1; i++) {
      ctx.save(); ctx.translate(-17, i * 7); ctx.rotate(-Math.PI / 2);
      wave(ctx, 0, 0, 20 + 3 * Math.sin(p.t * 9 + i), 2.4, p.t * 14 + i);
      ctx.lineWidth = 3.6; ctx.strokeStyle = 'rgba(60,20,5,0.4)'; ctx.stroke(); ctx.lineWidth = 2; ctx.strokeStyle = '#ffb35c'; ctx.stroke();
      ctx.restore();
    }
    rr(ctx, 8, 6, 11, 30, 4); shape(ctx, '#5bb7bd');
    ctx.beginPath(); ctx.moveTo(-15, -8); ctx.lineTo(8, -13); ctx.quadraticCurveTo(27, -13, 27, 0); ctx.quadraticCurveTo(27, 13, 8, 13); ctx.lineTo(-15, 8); ctx.closePath();
    shape(ctx, '#7fd3d6', 2.3);
    rr(ctx, -20, -9, 6, 18, 2); shape(ctx, '#2f4b52', 1.6);
    line(ctx, -8, -5, 12, -8, 2.4, 'rgba(255,255,255,0.75)');
    dot(ctx, 15, 1, 4.5, '#2f6a70');
  },
  zap(ctx, p) {
    const R = clamp(p.R, 16, 400), glow = 0.45 + 0.4 * p.feed + 0.1 * Math.sin(p.t * 30);
    for (let i = 0; i < 3; i++) { // arcs crawling round the rim, like the turntable
      const a = p.t * (p.s ? 4.5 : 0.7) + (i * TAU) / 3;
      ctx.beginPath(); ctx.arc(0, 0, R, a, a + 1.2);
      ctx.globalAlpha = 0.6; ctx.lineWidth = 7; ctx.strokeStyle = '#3a1500'; ctx.stroke();
      ctx.globalAlpha = p.s ? glow : 0.8; ctx.lineWidth = 4; ctx.strokeStyle = '#ffb02e'; ctx.stroke();
      ctx.globalAlpha = 1;
    }
    for (let i = -1; i <= 1; i++) {
      ctx.save(); ctx.translate(i * 8, 9);
      wave(ctx, 0, 0, 18, 2.6, p.t * (p.s ? 16 : 2) + i);
      ctx.lineCap = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(58,21,0,0.7)'; ctx.stroke();
      ctx.lineWidth = 2.6; ctx.strokeStyle = '#ffd98a'; ctx.stroke();
      ctx.restore();
    }
  },
  wipe(ctx, p) {
    ctx.rotate(-0.12 + clamp(p.m.jx, -0.4, 0.4) * 0.6);
    const w = clamp(p.R * 0.62, 17, 60), flap = Math.sin(p.t * (p.s ? 14 : 2)) * (p.s ? 3 : 1);
    ctx.beginPath(); ctx.moveTo(-w, -w); ctx.lineTo(w, -w);
    ctx.quadraticCurveTo(w + flap, 0, w, w);
    for (let i = 1; i <= 8; i++) ctx.lineTo(w - (i / 8) * 2 * w, w + (i & 1 ? 3 : 0) + flap * (i / 8)); // torn edge
    ctx.quadraticCurveTo(-w + flap, 0, -w, -w); ctx.closePath();
    ctx.globalAlpha = p.s ? 0.8 : 0.92; shape(ctx, '#fffdf7', 1.8);
    ctx.globalAlpha = 0.5;
    ctx.beginPath(); // quilted diamonds
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const x = i * w * 0.36 + (j & 1 ? w * 0.18 : 0), y = j * w * 0.36; if (Math.abs(x) < w * 0.9) { ctx.moveTo(x + 1.4, y); ctx.arc(x, y, 1.4, 0, TAU); } }
    ctx.fillStyle = '#b9a994'; ctx.fill();
    ctx.setLineDash([3, 3]); line(ctx, -w, -w * 0.72, w, -w * 0.72, 1.2, '#a08c74'); ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  },
  eyes(ctx, p) {
    const r = Math.max(5, p.R * (p.s ? lerp(0.35, 1.9, eyeSize(p.s, p.brush.size)) : 1) * 0.55);
    for (let e = -1; e <= 1; e += 2) {
      ctx.beginPath(); ctx.arc(e * r * 1.08, 0, r, 0, TAU);
      ctx.globalAlpha = 0.88; shape(ctx, '#ffffff', 2);
      dot(ctx, e * r * 1.08 + Math.sin(p.t * 3 + e) * r * 0.2 + clamp(-p.m.jx, -0.4, 0.4) * r, r * 0.35, r * 0.5, '#0d0a0a');
      dot(ctx, e * r * 1.08 - r * 0.35, -r * 0.4, r * 0.18, 'rgba(255,255,255,0.95)');
      ctx.globalAlpha = 1;
    }
  },
  flies(ctx, p) {
    ctx.scale(1.4, 1.4);
    for (let i = 0; i < 3; i++) {
      const a = p.t * (2.1 + i * 0.6) + i * 2.1, x = Math.cos(a) * (13 + i * 4), y = Math.sin(a * 1.3) * (10 + i * 3);
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(Math.cos(a * 1.3) * 1.3, -Math.sin(a)));
      const beat = 0.6 + 0.4 * Math.sin(p.t * 120 + i);
      for (let e = -1; e <= 1; e += 2) {
        ctx.beginPath(); ctx.moveTo(1, 0); ctx.quadraticCurveTo(-3, e * 8 * beat, -9, e * 5 * beat); ctx.quadraticCurveTo(-6, 0, 1, 0);
        ctx.fillStyle = 'rgba(240,248,255,0.8)'; ctx.fill(); ctx.lineWidth = 0.9; ctx.strokeStyle = 'rgba(20,20,20,0.7)'; ctx.stroke();
      }
      dot(ctx, -2, 0, 3.4, '#17181b'); dot(ctx, 2.6, 0, 2.6, '#2b2c30'); dot(ctx, 4, -1.6, 1.2, '#9c2f1c'); dot(ctx, 4, 1.6, 1.2, '#9c2f1c');
      ctx.restore();
    }
    dot(ctx, 0, 0, 3, INK); dot(ctx, 0, 0, 1.7, '#fffaf0');
  },
  stink(ctx, p) {
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      wave(ctx, i * p.R * 0.36, p.R * 0.4, p.R * (i ? 1 : 1.25), p.R * 0.09, p.t * 3 + i);
      ctx.globalAlpha = 0.7; ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
      ctx.globalAlpha = 1; ctx.lineWidth = 3; ctx.strokeStyle = '#b9cf55'; ctx.stroke();
    }
    dot(ctx, 0, p.R * 0.4 + 7, 4, INK); dot(ctx, 0, p.R * 0.4 + 7, 2.5, p.color);
  },
  well(ctx, p) {
    const r = Math.max(9, p.R * 0.7);
    for (let i = 0; i < 2; i++) { // rings falling in
      const k = 1 - ((p.t * 0.5 + i * 0.5) % 1);
      ctx.globalAlpha = 0.7 * Math.sin(k * Math.PI);
      ctx.beginPath(); ctx.arc(0, 0, r * (1 + k * 1.3), 0, TAU); ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#ffe9bd'; ctx.stroke();
    }
    ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); shape(ctx, '#5a3a22', 2.2);
    dot(ctx, -r * 0.3, -r * 0.2, r * 0.24, '#3d2413'); dot(ctx, r * 0.35, r * 0.3, r * 0.17, '#3d2413'); dot(ctx, r * 0.2, -r * 0.48, r * 0.11, '#3d2413');
    ctx.beginPath(); ctx.arc(0, 0, r * 0.84, Math.PI * 1.05, Math.PI * 1.5); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,225,180,0.75)'; ctx.stroke();
    ctx.globalAlpha = 1;
  },
};
const NO_RING = { eyes: 1, flies: 1, zap: 1 };

export function drawToolCursor(ctx, tool, x, y, R, u, m, s, brush, color) {
  const f = DRAW[tool];
  if (!NO_RING[tool]) ring(ctx, x, y, R, u, s ? 0.95 : 0.7);
  if (!f) return;
  arg.s = s; arg.m = m; arg.feed = s ? sat(s.feed) : 0; arg.R = R / u; arg.brush = brush; arg.color = color; arg.t = m.t;
  arg.dx = s ? s.dirX : 0; arg.dy = s ? s.dirY : -1;
  ctx.save();
  ctx.translate(x, y); ctx.scale(u, u);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  f(ctx, arg);
  ctx.restore();
}
const arg = { s: null, m: null, feed: 0, R: 0, brush: null, color: '', t: 0, dx: 0, dy: 0 };
