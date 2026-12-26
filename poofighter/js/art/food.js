// The thirteen foods and the seven kinds of poo, each about 44 units across, centred on 0, 0.
// They are clay sculptures, baked at load (js/look/snacks.js). The flat drawings in here stand in for them
// until the bake is done, and for good where there is no WebGL2.
import { TAU, LINE, ell, rr, fs, poly, line, css, mix, hash } from './util.js';
import { bakeSnacks, snackSprite, pooSprite } from '../look/snacks.js';
bakeSnacks();   // not awaited
const S = Math.sin, C = Math.cos, W = 2.6;

function cob(c, kernel, hi, leaf) {
  c.rotate(0.5);
  ell(c, 0, -3, 9.5, 18); fs(c, kernel, W);
  c.save(); c.clip(); c.fillStyle = hi;
  for (let y = -18; y < 14; y += 5) for (let x = -8; x <= 8; x += 5.4) { ell(c, x + ((y / 5) & 1) * 1.4, y, 2, 1.9); c.fill(); }
  c.restore();
  if (leaf) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, 20); c.quadraticCurveTo(s * 18, 12, s * 12, -7); c.quadraticCurveTo(s * 5, 4, 0, 20); fs(c, leaf, W); }
}
const DRAW = {
  carrot(c) {
    c.rotate(0.55);
    for (const a of [-0.5, 0, 0.5]) { c.save(); c.translate(0, -9); c.rotate(a); ell(c, 0, -7, 3.6, 8.5); fs(c, '#58a83c', W * 0.8); c.restore(); }
    c.beginPath(); c.moveTo(-9, -8); c.quadraticCurveTo(0, -15, 9, -8); c.quadraticCurveTo(7, 10, 0, 22); c.quadraticCurveTo(-7, 10, -9, -8); c.closePath(); fs(c, '#ff8b2c', W);
    line(c, -7, -2, -1, -1, 1.6, '#c95d10'); line(c, 6, 4, 1, 5, 1.6, '#c95d10'); line(c, -4, 10, 0, 11, 1.6, '#c95d10');
  },
  banana(c) {
    c.beginPath(); c.moveTo(-16, -13); c.quadraticCurveTo(-13, 11, 14, 9); c.quadraticCurveTo(21, 9, 19, 14); c.quadraticCurveTo(-18, 25, -22, -12); c.closePath(); fs(c, '#ffd93b', W);
    c.beginPath(); c.moveTo(-18, -8); c.quadraticCurveTo(-13, 14, 14, 13); c.lineWidth = 1.6; c.strokeStyle = '#cc9a18'; c.stroke();
    rr(c, -22.5, -19, 7, 8, 2); fs(c, '#7a5a24', W * 0.8);
  },
  corn(c) {   // a corn dog, with one bite of mustard
    c.rotate(0.5); rr(c, -2.5, 6, 5, 18, 2); fs(c, '#ecd3a0', W);
    rr(c, -9.5, -22, 19, 33, 9.5); fs(c, '#c98032', W); rr(c, -6, -19, 5, 22, 2.5); c.fillStyle = 'rgba(255,225,160,.5)'; c.fill();
    c.beginPath(); c.moveTo(-4, -16); for (let i = 1; i < 6; i++) c.lineTo(i % 2 ? 5 : -4, -16 + i * 4.6); c.lineWidth = 3.4; c.strokeStyle = '#ffdb2e'; c.stroke();
  },
  icecream(c) {
    poly(c, [-9.5, 2, 9.5, 2, 0, 23]); fs(c, '#e9ad5e', W); line(c, -5, 5, 3, 16, 1.4, '#a86d2a'); line(c, 5, 5, -3, 16, 1.4, '#a86d2a');
    for (const [x, y, a, b] of [[0, 0, 13, 5.5], [0.5, -7, 10, 5], [0, -13, 6.5, 4.5]]) { ell(c, x, y, a, b, -0.12); fs(c, '#fff0dc', W); }
    c.beginPath(); c.moveTo(-3, -16); c.quadraticCurveTo(0, -25, 5, -21); c.quadraticCurveTo(3, -20, 3.5, -15.5); fs(c, '#fff0dc', W);
  },
  donut(c) {
    ell(c, 0, 1, 19, 17); fs(c, '#d99a55', W); c.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * TAU, r = 16.6 + (i % 4 === 0 ? 1.4 : i % 2 ? 0 : -1); c.lineTo(C(a) * r, -1.5 + S(a) * r * 0.87); } c.closePath(); c.fillStyle = '#ff86bb'; c.fill();
    ell(c, 0, 0, 6, 5); fs(c, '#fff6e6', W);
    const K = ['#fff', '#ffe14d', '#5bc8ff', '#7be07b', '#b07bff'];
    for (let i = 0; i < 13; i++) { const a = i * 2.4, r = 9 + (i % 3) * 2.6; line(c, C(a) * r - 1.4, S(a) * r * 0.87 - 2.4, C(a) * r + 1.4, S(a) * r * 0.87 - 1, 2.3, K[i % 5]); }
  },
  burrito(c) {
    c.rotate(-0.45);
    for (let i = 0; i < 7; i++) { ell(c, 14 + (i % 2) * 3, -8 + i * 2.7, 4.6); fs(c, ['#62b244', '#d8452e', '#6b3b1e', '#ffd34d'][i % 4], W * 0.6); }
    rr(c, -21, -10.5, 37, 21, 10); fs(c, '#f2dba9', W);
    for (const [x, y] of [[-3, -5], [5, 3], [-1, 5], [10, -4]]) { ell(c, x, y, 2.6, 1.7); c.fillStyle = '#c99a55'; c.fill(); }
    rr(c, -21.5, -11, 19, 22, 8); fs(c, '#cfd6dd', W); line(c, -15, -8, -13, 7, 1.4, '#8d98a3'); line(c, -8, -9, -9, 8, 1.4, '#8d98a3');
  },
  goo(c, T) {   // it is looking at you
    c.beginPath(); c.moveTo(-18, 14); c.bezierCurveTo(-24, -4, -13, -15, -5, -13); c.bezierCurveTo(0, -23, 15, -18, 13, -8); c.bezierCurveTo(24, -5, 20, 13, 17, 14); c.closePath(); fs(c, '#7ee03c', W);
    ell(c, -8, -4, 4, 2.6, -0.5); c.fillStyle = '#d6ff9a'; c.fill(); ell(c, 9, 9, 3.4, 2.4); c.fillStyle = '#4ea31c'; c.fill();
    rr(c, 5, -25, 5, 13, 2.5); c.save(); c.translate(-9, -13); c.rotate(-0.5); rr(c, -2.5, -11, 5, 13, 2.4); fs(c, '#fff8e8', W * 0.8); ell(c, -2.2, -11, 2.7); fs(c, '#fff8e8', W * 0.8); ell(c, 2.2, -11, 2.7); fs(c, '#fff8e8', W * 0.8); c.restore();
    ell(c, 3, -3, 6.6); fs(c, '#fff', W * 0.8); ell(c, 3 + S(T * 1.7) * 2.6, -2.6, 3); c.fillStyle = '#231a16'; c.fill();
    c.beginPath(); c.moveTo(-7, 8); c.quadraticCurveTo(1, 5, 9, 8); c.lineWidth = 2; c.strokeStyle = LINE; c.stroke();
  },
  chili(c) {   // a ghost pepper, so: a ghost
    c.beginPath(); c.moveTo(-13, -8); c.bezierCurveTo(-12, -17, 12, -17, 14, -7); c.bezierCurveTo(16, 8, 4, 12, -11, 23); c.bezierCurveTo(-7, 10, -14, 4, -13, -8); c.closePath(); fs(c, '#ef3b23', W);
    ell(c, -7, -7, 2.6, 5, 0.2); c.fillStyle = '#ff9c80'; c.fill();
    c.beginPath(); c.moveTo(-9, -11); c.quadraticCurveTo(0, -20, 11, -11); c.quadraticCurveTo(5, -9, 1, -6.5); c.quadraticCurveTo(-3, -10, -9, -11); c.closePath(); fs(c, '#4fa03a', W * 0.8);
    c.beginPath(); c.moveTo(1, -15); c.quadraticCurveTo(2, -21, 8, -23); c.lineWidth = 7; c.strokeStyle = LINE; c.stroke(); c.lineWidth = 3; c.strokeStyle = '#4fa03a'; c.stroke();
    ell(c, -1.5, 0, 2.3, 3.4); c.fillStyle = '#2a0c06'; c.fill(); ell(c, 6.5, 0, 2.3, 3.4); c.fill(); ell(c, 2.2, 7.5, 2.5, 3.2); c.fill();
  },
  slushie(c) {
    line(c, 4, -8, 9, -24, 7.4); line(c, 4, -8, 9, -24, 3.6, '#ff5470');
    c.beginPath(); c.arc(0, -7, 13, Math.PI, 0); c.closePath(); fs(c, '#6cc8ff', W); ell(c, -5, -13, 3.6, 2.2, -0.5); c.fillStyle = '#dff4ff'; c.fill();
    poly(c, [-14, -7, 14, -7, 10, 22, -10, 22]); fs(c, '#f7fbff', W); poly(c, [-12.4, 1, 12.4, 1, 11, 13, -11, 13]); c.fillStyle = '#2f8dee'; c.fill(); rr(c, -16, -9.5, 32, 5.5, 2.5); fs(c, '#fff', W);
  },
  cheese(c) {
    ell(c, 0, 9, 21, 9.5); fs(c, '#e2a01f', W); c.fillStyle = '#f7bd35'; c.beginPath(); c.moveTo(-21, -5); c.lineTo(-21, 9); c.ellipse(0, 9, 21, 9.5, 0, Math.PI, 0, true); c.lineTo(21, -5); c.closePath(); fs(c, '#f7bd35', W);
    ell(c, 0, -5, 21, 9.5); fs(c, '#ffe07a', W); for (const [x, y, a, b] of [[-8, -7, 4, 2], [7, -3, 4.6, 2.2], [-13, 6, 3.4, 4], [3, 10, 4, 4.4], [14, 5, 2.6, 3.2]]) { ell(c, x, y, a, b); fs(c, '#cf8d16', W * 0.5); }
  },
  beans(c) {
    rr(c, -14, -15, 28, 36, 4); fs(c, '#bcc7d0', W); c.fillStyle = '#e2482f'; c.fillRect(-12.7, -7, 25.4, 20); ell(c, 0, -15, 14, 5); fs(c, '#8a4a22', W);
    for (const [x, y] of [[-6, -16], [1, -14], [7, -16.5]]) { ell(c, x, y, 4, 2.6, 0.3); fs(c, '#b5642f', W * 0.5); }
    ell(c, 0, 3, 8.5, 7.5); c.fillStyle = '#fff4d8'; c.fill(); c.beginPath(); c.ellipse(0, 3, 5, 3.4, 0.35, 0, TAU); fs(c, '#a4552a', W * 0.6);
    c.save(); c.translate(14, -17); c.rotate(0.9); ell(c, 0, -5, 3.6, 11); fs(c, '#dbe3e9', W * 0.8); c.restore();
  },
  gold(c, T) {
    cob(c, '#ffc71f', '#fff2a0', '#d99a12'); c.rotate(-0.5);
    for (let i = 0; i < 3; i++) { const u = (T * 0.8 + i / 3) % 1, x = [-15, 14, 3][i], y = [-10, -4, -21][i]; star4(c, x, y, 6 * S(u * Math.PI), '#fff'); }
  },
  tp(c) {
    c.beginPath(); c.moveTo(6, 6); c.lineTo(20, 6); c.lineTo(20, 23); c.lineTo(16.5, 20.5); c.lineTo(13, 23); c.lineTo(9.5, 20.5); c.lineTo(6, 23); c.closePath(); fs(c, '#f3f6fa', W);
    c.beginPath(); c.moveTo(-18, -9); c.lineTo(-18, 9); c.ellipse(1, 9, 19, 8.5, 0, Math.PI, 0, true); c.lineTo(20, -9); c.closePath(); fs(c, '#fff', W);
    ell(c, 1, -9, 19, 8.5); fs(c, '#fff', W); ell(c, 1, -9, 11.5, 5); c.lineWidth = 1.2; c.strokeStyle = '#c3cbd4'; c.stroke(); ell(c, 1, -9, 6, 2.8); fs(c, '#b98a55', W * 0.8);
    c.setLineDash([2.5, 2.5]); line(c, -17, 5, 19, 5, 1.2, '#c3cbd4'); c.setLineDash([]);
  },
};
export function star4(c, x, y, r, col) {
  if (r < 0.3) return;
  c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8, q = i % 2 ? r * 0.28 : r; c.lineTo(x + C(a) * q, y + S(a) * q); } c.closePath(); c.fillStyle = col; c.fill();
}
/** what moves on a baked food: the eye of the mystery meat, the glints on the golden corn */
const ALIVE = {
  goo(c, T) { const x = 4 + S(T * 1.7) * 2.6; ell(c, x, -3, 3.5, 3.8); c.fillStyle = '#2f212b'; c.fill(); ell(c, x - 1.2, -4.6, 1.2); c.fillStyle = '#f4eee0'; c.fill(); },
  gold(c, T) { for (let i = 0; i < 3; i++) { const u = (T * 0.8 + i / 3) % 1; star4(c, [-13, 14, 5][i], [-8, -2, -20][i], 7 * S(u * Math.PI), '#fff'); } },
};
export function drawFood(c, id, x, y, scale, T = 0, rot = 0) {
  c.save(); c.translate(x, y); c.scale(scale, scale);
  const m = c.getTransform(), baked = snackSprite(c, id, rot, Math.hypot(m.a, m.b) > 1.35);
  if (baked) { if (Object.hasOwn(ALIVE, id)) ALIVE[id](c, T); c.restore(); return; }
  c.restore();
  const f = Object.hasOwn(DRAW, id) ? DRAW[id] : null;
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(scale, scale); c.lineJoin = 'round'; c.lineCap = 'round';
  if (f) f(c, T); else { ell(c, 0, 0, 16); fs(c, '#c98f4a', W); }
  c.restore();
}

/** One poo kind, lit from the upper left like the real stuff. */
export function drawPoo(c, id, color, x, y, scale) {
  const base = color || [0.34, 0.23, 0.12];
  c.save(); c.translate(x, y); c.scale(scale, scale); const baked = pooSprite(c, id, base); c.restore(); if (baked) return;
  const m = css(base), d = css(mix(base, [0.08, 0.03, 0.02], 0.45)), h = css(mix(base, [1, 0.92, 0.8], 0.45)), LN = css(mix(base, [0.12, 0.05, 0.03], 0.75));
  const blob = (bx, by, rx, ry = rx, rot = 0) => { ell(c, bx, by, rx, ry, rot); fs(c, d, W, LN); c.save(); c.clip(); ell(c, bx - rx * 0.12, by - ry * 0.22, rx, ry, rot); c.fillStyle = m; c.fill(); c.restore(); ell(c, bx - rx * 0.32, by - ry * 0.42, rx * 0.26, ry * 0.16, -0.4); c.fillStyle = h; c.fill(); };
  c.save(); c.translate(x, y); c.scale(scale, scale); c.lineJoin = 'round'; c.lineCap = 'round';
  switch (id) {
    case 'pellets': for (const [a, b, r] of [[-11, 11, 7], [4, 13, 7], [15, 7, 6], [-3, 1, 7], [9, -5, 6], [-13, -5, 6], [1, -13, 6]]) blob(a, b, r, r * 0.92); break;
    case 'log':
      c.rotate(-0.5); rr(c, -21, -8.5, 42, 17, 8.5); fs(c, d, W, LN); c.save(); c.clip(); rr(c, -21, -11.5, 41, 17, 8.5); c.fillStyle = m; c.fill(); c.restore();
      rr(c, -14, -5.5, 19, 3.2, 1.6); c.fillStyle = h; c.fill(); for (const q of [-9, 1, 11]) { c.beginPath(); c.moveTo(q, -7); c.quadraticCurveTo(q + 3, 0, q - 1, 5); c.lineWidth = 1.5; c.strokeStyle = LN; c.stroke(); } break;
    case 'softserve': blob(0, 13, 19, 8); blob(0.5, 4, 14, 7); blob(0, -5, 9.5, 6); c.beginPath(); c.moveTo(-5, -8); c.quadraticCurveTo(-3, -20, 6, -21); c.quadraticCurveTo(3, -15, 5, -8); fs(c, m, W, LN); break;
    case 'mush': c.beginPath(); for (let i = 0; i <= 14; i++) { const a = i / 14 * TAU, r = 1 + (hash(i % 14) - 0.5) * 0.3; c.lineTo(C(a) * 21 * r, 6 + S(a) * 12 * r); } c.closePath(); fs(c, d, W, LN); c.save(); c.clip(); ell(c, -2, 2, 19, 10); c.fillStyle = m; c.fill(); c.restore(); ell(c, -8, 0, 5, 2, -0.3); c.fillStyle = h; c.fill(); blob(6, 5, 3.4); blob(-3, 9, 2.6); blob(1, -11, 4); blob(-14, -8, 2.8); break;
    case 'squirts': for (const [a, b, r, t] of [[-9, 4, 9, 0.35], [9, 9, 8, 0.1], [4, -11, 6.5, 0.5]]) { c.save(); c.translate(a, b); c.rotate(t); c.beginPath(); c.moveTo(0, -r * 2); c.quadraticCurveTo(r * 1.1, -r * 0.4, r, r * 0.1); c.arc(0, r * 0.1, r, 0, Math.PI); c.quadraticCurveTo(-r * 1.1, -r * 0.4, 0, -r * 2); c.closePath(); fs(c, m, W, LN); ell(c, -r * 0.35, r * 0.05, r * 0.2, r * 0.36); c.fillStyle = h; c.fill(); c.restore(); } break;
    case 'boulder': case 'cube': case 'mega':
      if (id === 'cube') rr(c, -17, -17, 34, 34, 6); else { c.beginPath(); for (let i = 0; i <= 11; i++) { const a = i / 11 * TAU, r = 20 * (1 + (hash(i % 11 + 20) - 0.5) * 0.16); c.lineTo(C(a) * r, S(a) * r); } c.closePath(); }
      fs(c, d, W, LN); c.save(); c.clip(); ell(c, -3, -5, 19, 18); c.fillStyle = m; c.fill(); c.restore(); ell(c, -8, -10, 5.5, 3, -0.6); c.fillStyle = h; c.fill();
      c.beginPath(); c.moveTo(3, -15); c.lineTo(6, -6); c.lineTo(1, 0); c.moveTo(12, 3); c.lineTo(5, 7); c.lineTo(7, 14); c.moveTo(-15, 4); c.lineTo(-8, 8); c.lineWidth = 1.7; c.strokeStyle = LN; c.stroke(); break;
    default: { // gas: a guilty little cloud
      const G = css(mix(base, [0.8, 0.88, 0.4], 0.45)), g2 = css(mix(base, [0.95, 1, 0.65], 0.7)); const P = [[-10, 5, 10], [10, 6, 10], [0, -5, 12], [0, 8, 10]];
      c.beginPath(); for (const [a, b, r] of P) { c.moveTo(a + r, b); c.arc(a, b, r, 0, TAU); } c.lineWidth = W * 2; c.strokeStyle = LN; c.stroke(); c.fillStyle = G; c.fill(); ell(c, -4, -9, 5, 3, -0.5); c.fillStyle = g2; c.fill();
      for (const s of [-1, 1]) line(c, s * 6 - 2, 1, s * 6 + 2, 1, 2, LN); c.beginPath(); c.arc(0, 10, 3.5, Math.PI * 1.15, Math.PI * 1.85); c.lineWidth = 2; c.strokeStyle = LN; c.stroke();
    }
  }
  c.restore();
}
