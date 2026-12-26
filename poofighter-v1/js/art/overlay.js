// Things on top of the poo: floating words, short effects, the lob's aim, whose fighter is whose.
import { ENV, KEYS, KEY_LABEL } from '../core/catalog.js';
import { TAU, LINE, PCOL, PDARK, clamp, num, ell, rr, fs, line, poly, word, hash } from './util.js';
import { star4 } from './food.js';
import { drawPeek } from './fighter.js';
const S = Math.sin, C = Math.cos, PI = Math.PI;

function star5(c, x, y, r, rot, col, lw) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = rot + i * PI / 5 - PI / 2, q = i % 2 ? r * 0.46 : r; c.lineTo(x + C(a) * q, y + S(a) * q); } c.closePath(); fs(c, col, lw); }
function puff(c, x, y, r, a, col = '255,250,240') { ell(c, x, y, r); c.fillStyle = `rgba(${col},${a.toFixed(3)})`; c.fill(); }

/* u = 0..1 through its life, r = size */
const FX = {
  stars(c, u, r) { if (u < 0.88) for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + 0.3, d = r * (0.3 + 0.9 * (1 - (1 - u) ** 3)); star5(c, C(a) * d, S(a) * d + u * u * r * 0.4, r * 0.2 * (1 - u) + 1, a + u * 5, i % 2 ? '#ffe14d' : '#fff', 2); } },
  dust(c, u, r, d) { for (let i = 0; i < 6; i++) { const s = d ? d : i % 2 ? 1 : -1, k = hash(i + 2); puff(c, s * r * (0.2 + k * 0.6 + u * 0.8), -r * 0.12 - u * r * 0.3 * k, r * (0.14 + 0.16 * u) * (0.6 + k * 0.6), 0.8 * (1 - u), i % 3 ? '232,216,192' : '255,250,240'); } },
  shock(c, u, r) { c.globalAlpha = 1 - u; ell(c, 0, 0, r * (0.2 + 0.8 * Math.sqrt(u)), r * (0.2 + 0.8 * Math.sqrt(u)) * 0.36); c.lineWidth = 12 * (1 - u) + 2; c.strokeStyle = '#fff'; c.stroke(); c.lineWidth *= 0.35; c.strokeStyle = '#ffb52e'; c.stroke(); for (let i = 0; i < 9; i++) { const a = PI + (i + 0.5) * PI / 9, d = r * Math.sqrt(u); line(c, C(a) * d * 0.7, S(a) * d * 0.55, C(a) * d, S(a) * d * 0.8, 5 * (1 - u) + 1, '#fff'); } },
  sweat(c, u, r) { if (u < 0.85) for (let i = 0; i < 5; i++) { const a = -PI * (0.1 + 0.2 * i), d = r * (0.4 + u * 0.8); ell(c, C(a) * d, S(a) * d + u * u * r * 0.7, r * 0.09 * (1.2 - u), r * 0.14 * (1.2 - u), a + PI / 2); fs(c, '#8fd8ff', 1.5); } },
  honk(c, u, r, d) { const f = d || 1; c.lineCap = 'round'; c.globalAlpha = 1 - u * u; for (let i = 0; i < 4; i++) { const q = r * clamp(u * 1.5 - i * 0.12, 0, 1); if (q < 6) continue; const a0 = f > 0 ? -0.55 : PI - 0.55; c.beginPath(); c.arc(0, 0, q, a0, a0 + 1.1); c.lineWidth = 13; c.strokeStyle = LINE; c.stroke(); c.lineWidth = 7; c.strokeStyle = i % 2 ? '#fff' : '#ffb52e'; c.stroke(); } const p = Math.min(1, u * 9), sz = Math.min(64, r * 0.24) * (0.4 + 0.6 * p + 0.12 * S(u * 60) * (1 - u)); c.save(); c.translate(f * r * 0.34, -r * 0.24); c.rotate(-0.12 * f); word(c, 'HONK!', 0, 0, sz, '#ffd83b'); c.restore(); },
  gust(c, u, r, d) { c.lineCap = 'round'; const f = d || 0; for (let i = 0; i < 9; i++) { const a = f ? (f > 0 ? 0 : PI) + (i - 4) * 0.17 : i * TAU / 9, q = r * (0.2 + u * 0.75) * (0.8 + 0.3 * hash(i)), l = 0.35 * (1 - u) + 0.08; c.beginPath(); c.arc(0, 0, q, a - l, a + l); c.globalAlpha = 1 - u * u; c.lineWidth = 15 * (1 - u) + 4; c.strokeStyle = 'rgba(70,110,130,.55)'; c.stroke(); c.lineWidth = 10 * (1 - u) + 1.5; c.strokeStyle = '#fff'; c.stroke(); } },
  slam(c, u, r) { FX.shock(c, u, r * 1.15); c.globalAlpha = 1; FX.dust(c, u, r, 0); },
  eat(c, u, r) { for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + 0.2, d = r * (0.3 + u * 0.8); c.save(); c.translate(C(a) * d, S(a) * d + u * u * r * 0.6); c.rotate(u * 7 + i); c.fillStyle = ['#ffcf4d', '#fff', '#ff9a4d', '#8bd66b'][i % 4]; const q = r * 0.13 * (1.1 - u); c.fillRect(-q, -q, q * 2, q * 2); c.restore(); } if (u < 0.7) word(c, 'nom', r * 0.3, -r * (0.7 + u * 0.7), r * 0.44, '#fff'); },
  wipe(c, u, r) { c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 22; i++) { const q = i / 22; if (q > u * 1.6) break; c.lineTo(C(q * 11) * r * 0.75, -r * 0.7 + q * r * 1.4); } c.globalAlpha = 1 - u * u; c.lineWidth = r * 0.2 + 5; c.strokeStyle = LINE; c.stroke(); c.lineWidth = r * 0.2; c.strokeStyle = '#fff'; c.stroke(); for (let i = 0; i < 4; i++) star4(c, (hash(i) - 0.5) * r * 2, (hash(i + 9) - 0.5) * r * 1.8, r * 0.2 * S(clamp(u * 1.4 - i * 0.1, 0, 1) * PI), '#fff'); },
  crack(c, u, r) { c.globalAlpha = 1 - u; c.lineCap = 'round'; for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + hash(i) * 0.5, q = Math.min(1, u * 5); c.beginPath(); c.moveTo(C(a) * r * 0.2, S(a) * r * 0.2); c.lineTo(C(a + 0.2) * r * 0.55 * q, S(a + 0.2) * r * 0.55 * q); c.lineTo(C(a) * r * q, S(a) * r * q); c.lineWidth = 6; c.strokeStyle = LINE; c.stroke(); c.lineWidth = 2.4; c.strokeStyle = '#fff'; c.stroke(); } },
  steam(c, u, r) { for (let i = 0; i < 4; i++) { const v = clamp(u * 1.3 - i * 0.08, 0, 1); puff(c, (i - 1.5) * r * 0.32 + S(v * 7 + i) * r * 0.12, -v * r * 1.3, r * (0.12 + v * 0.22), 0.7 * (1 - v)); } },
  sparkle(c, u, r) { for (let i = 0; i < 7; i++) { const a = hash(i) * TAU, d = r * (0.25 + 0.75 * hash(i + 20)); star4(c, C(a) * d, S(a) * d - u * r * 0.3, r * 0.28 * S(clamp(u * 1.5 - hash(i + 40) * 0.5, 0, 1) * PI), i % 2 ? '#fff' : '#ffe14d'); } },
  splat(c, u, r) { const q = Math.min(1, u * 5); c.globalAlpha = 1 - u; c.beginPath(); for (let i = 0; i < 16; i++) { const a = i * TAU / 16, d = r * q * (i % 2 ? 0.55 : 0.85 + hash(i) * 0.35); c.lineTo(C(a) * d, S(a) * d); } c.closePath(); c.lineWidth = 5; c.strokeStyle = '#fff'; c.stroke(); c.lineWidth = 2; c.strokeStyle = LINE; c.stroke(); },
};
const SIZE = { stars: 60, dust: 46, shock: 200, sweat: 40, honk: 320, gust: 260, slam: 110, eat: 40, wipe: 50, crack: 60, steam: 44, sparkle: 50, splat: 60 };
const LIFE = 0.6;

function drawFx(c, f) {
  if (!f || !Object.hasOwn(FX, f.kind) || !Number.isFinite(f.x + f.y)) return;
  const u = clamp(num(f.age) / (num(f.life) > 0 ? f.life : LIFE), 0, 1); if (u >= 1) return;
  c.save(); c.translate(f.x, f.y); FX[f.kind](c, u, num(f.r) > 0 ? f.r : SIZE[f.kind], num(f.dir) ? Math.sign(f.dir) : 0); c.restore();
}

function popup(c, p) {
  if (!p || !p.text || !Number.isFinite(p.x + p.y)) return;
  const life = num(p.life) > 0 ? p.life : 1.2, a = num(p.age), u = a / life; if (u >= 1) return;
  const big = p.kind === 'big', size = big ? 48 : p.kind === 'score' ? 34 : 24, txt = String(p.text);
  const k = a < 0.4 ? 1 - Math.exp(-a * 14) * C(a * 24) : 1;   // springs in, a bit too big, settles
  const own = p.owner === 0 || p.owner === 1;
  c.save(); c.font = `900 ${size}px "Arial Black", Impact, system-ui, sans-serif`;
  const half = Math.min(780, c.measureText(txt).width / 2 + 10);
  c.translate(clamp(p.x, half, 1600 - half), clamp(p.y - 46 * (1 - (1 - u) ** 2), big ? 125 : 110, 885));
  c.rotate((big ? 0.06 : 0.04) * S(txt.length * 3.7 + p.x) + (big ? S(a * 30) * 0.05 * Math.exp(-a * 5) : 0)); c.scale(Math.max(0.01, k), Math.max(0.01, k));
  c.globalAlpha = u > 0.72 ? (1 - u) / 0.28 : 1;
  if (big) { word(c, txt, 0, 0, size, '#fff', LINE, 17); word(c, txt, 0, 0, size, own ? PCOL[p.owner] : '#ffd83b', '#fff', 7); }
  else if (p.kind === 'score') word(c, txt, 0, 0, size, own ? PCOL[p.owner] : '#fff', LINE, 9);
  else word(c, txt, 0, 0, size, '#fff', LINE, 7);
  c.restore();
}

function keycap(c, x, y, s, label, i, down) {
  const d = down ? 3 : 0; rr(c, x - s / 2, y - s / 2 + 5, s, s, 7); fs(c, PDARK[i], 3); rr(c, x - s / 2, y - s / 2 + d, s, s, 7); fs(c, '#fffaf0', 3); word(c, label, x, y + d + 1, s * 0.55, PCOL[i], LINE, 0.01);
}
function buried(c, p, T) {
  const i = p.i === 1 ? 1 : 0; drawPeek(c, p, T);
  const h = p.char.size[1], y = Math.max(150, p.y - h - 62), x = clamp(p.x, 90, 1510), K = KEYS[i];
  const b = 1 + 0.07 * S(T * 18); c.save(); c.translate(x, y - 38); c.scale(b, b); word(c, 'MASH!', 0, 0, 28, '#ffd83b', LINE, 8); c.restore();
  const n = Math.floor(T * 9) % 3; [K.left, K.up, K.right].forEach((code, j) => keycap(c, x + (j - 1) * 36, y, 30, KEY_LABEL(code), i, n === j));
  rr(c, x - 52, y + 25, 104, 11, 5.5); fs(c, '#fff', 3); const q = clamp(num(p.dig), 0, 1); if (q > 0.03) { rr(c, x - 50, y + 27, 100 * q, 7, 3.5); c.fillStyle = PCOL[i]; c.fill(); }
}
function marker(c, p, T) {
  const i = p.i === 1 ? 1 : 0, stick = { rabbit: 0.36, cow: 0.14, bird: 0.05, goose: 0.1, elephant: 0.12 }[p.char.id] || 0.08;
  const y = Math.max(20, p.y - Math.max(num(p.h, 60), p.char.size[1] * 0.75) - p.char.size[1] * stick - 24 + S(T * 4 + i) * 2);
  rr(c, p.x - 17, y - 11, 34, 20, 8); fs(c, PCOL[i], 3); poly(c, [p.x - 6, y + 9, p.x + 6, y + 9, p.x, y + 17]); c.fillStyle = LINE; c.fill(); poly(c, [p.x - 4, y + 6, p.x + 4, y + 6, p.x, y + 13]); c.fillStyle = PCOL[i]; c.fill();
  word(c, p.cpu ? 'CPU' : 'P' + (i + 1), p.x, y, p.cpu ? 11.5 : 14, '#fff', LINE, 0.01);
}
function aim(c, p, T) {
  const a = p.aim, i = p.i === 1 ? 1 : 0; if (!a || !Number.isFinite(a.x + a.y + a.vx + a.vy)) return;
  const g = ENV.gravity[1]; c.save();
  for (let k = 0; k < 17; k++) {   // dots crawl along it; it fades before it tells you where it lands
    const t = (k + (T * 3) % 1) * 0.055, x = a.x + a.vx * t, y = a.y + a.vy * t + g * t * t / 2; if (y > 862 || x < 0 || x > 1600) break;
    c.globalAlpha = 0.9 * (1 - k / 17); ell(c, x, y, 5.4 - k * 0.2); fs(c, k % 2 ? '#fff' : PCOL[i], 1.8);
  }
  c.restore();
}
function cloud(c, q, T) {
  if (!q || !Number.isFinite(q.x + q.y)) return; const r = num(q.r, 100), u = clamp(num(q.age) / (num(q.life) > 0 ? q.life : 4), 0, 1); if (u >= 1) return;
  c.save(); c.translate(q.x, q.y); c.globalAlpha = 0.75 * Math.min(1, num(q.age) * 4) * Math.min(1, (1 - u) * 3); c.lineCap = 'round';
  for (let i = -1; i <= 1; i++) { c.beginPath(); for (let k = 0; k <= 10; k++) c.lineTo(i * r * 0.45 + S(k * 0.75 + T * 4 + i) * 6, r * 0.25 - k * r * 0.075); c.lineWidth = 6; c.strokeStyle = 'rgba(80,90,20,.55)'; c.stroke(); c.lineWidth = 3; c.strokeStyle = '#dbe86a'; c.stroke(); }
  c.rotate(-0.08 + S(T * 2) * 0.05); word(c, 'pee-yew', 0, -r * 0.68, 19, '#e8f29a', '#55601a', 5.5); c.restore();
}

export function drawOverlay(c, st, T) {
  const fx = st.fx, pops = st.popups, clouds = st.clouds, ps = st.players;
  c.lineJoin = 'round'; c.lineCap = 'round';
  if (clouds) for (let i = 0; i < clouds.length; i++) cloud(c, clouds[i], T);
  if (fx) for (let i = 0; i < fx.length; i++) drawFx(c, fx[i]);
  if (ps) for (let i = 0; i < ps.length; i++) {
    const p = ps[i]; if (!p || !p.char || !Number.isFinite(p.x + p.y)) continue;
    if (p.aim) aim(c, p, T);
    if (num(p.buried) >= 1) { buried(c, p, T); continue; }
    marker(c, p, T);
    if (num(p.stun) > 0) for (let k = 0; k < 4; k++) { const a = T * 5 + k * TAU / 4, hx = p.x + C(a) * p.char.size[0] * 0.5, hy = p.y - num(p.h, 60) * 1.02 + S(a) * 7; star5(c, hx, hy, 8 + S(a) * 2, a, k % 2 ? '#fff' : '#ffe14d', 2); }
    if (num(p.gross) > 0) { const u = (T * 1.4) % 1; c.globalAlpha = 1 - u; word(c, 'cough', p.x + (p.facing < 0 ? -1 : 1) * (p.char.size[0] * 0.7 + u * 20), p.y - p.char.size[1] * 0.75 - u * 16, 15, '#d5e67a', '#4a5418', 4); c.globalAlpha = 1; }
  }
  if (pops) for (let i = 0; i < pops.length; i++) popup(c, pops[i]);
}
