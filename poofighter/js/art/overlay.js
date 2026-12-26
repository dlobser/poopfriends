// Things on top of the poo: floating words, short effects, the lob's aim, whose fighter is whose.
import { ENV, KEYS, KEY_LABEL } from '../core/catalog.js';
import { TAU, BONE, PLUM, GOLD, FONT, PCOL, PDARK, clamp, num, ell, rr, line, poly, say, hash } from './util.js';
import { star4 } from './food.js';
import { drawPeek } from './fighter.js';
const S = Math.sin, C = Math.cos, PI = Math.PI;
const PINK = '#ee4290', MINT = '#56c8c2', DUST = '233,221,198', AIR = '246,242,232';
/** Fill the path as a little slab: a darker edge under it, a soft shadow under that. No outlines anywhere. */
function slab(c, col, edge, d = 2.4) {
  c.save(); c.translate(0, d * 2); c.fillStyle = 'rgba(19,17,20,.20)'; c.fill(); c.translate(0, -d); c.fillStyle = edge; c.fill(); c.restore(); c.fillStyle = col; c.fill();
}

function star5(c, x, y, r, rot, col, edge = '#b9791c') {
  const P = () => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = rot + i * PI / 5 - PI / 2, q = i % 2 ? r * 0.55 : r; c.lineTo(x + C(a) * q, y + S(a) * q); } c.closePath(); };
  c.lineJoin = 'round'; c.lineWidth = r * 0.34; c.save(); c.translate(0, Math.max(1.4, r * 0.16)); P(); c.fillStyle = c.strokeStyle = edge; c.fill(); c.stroke(); c.restore(); P(); c.fillStyle = c.strokeStyle = col; c.fill(); c.stroke();
}
function puff(c, x, y, r, a, col = AIR) { ell(c, x, y, r); c.fillStyle = `rgba(${col},${a.toFixed(3)})`; c.fill(); }

/* u = 0..1 through its life, r = size */
const FX = {
  stars(c, u, r) { if (u < 0.88) for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + 0.3, d = r * (0.3 + 0.9 * (1 - (1 - u) ** 3)); star5(c, C(a) * d, S(a) * d + u * u * r * 0.4, r * 0.2 * (1 - u) + 1, a + u * 5, i % 2 ? GOLD : BONE, i % 2 ? '#b9791c' : '#a58f77'); } },
  dust(c, u, r, d) { for (let i = 0; i < 6; i++) { const s = d ? d : i % 2 ? 1 : -1, k = hash(i + 2); puff(c, s * r * (0.2 + k * 0.6 + u * 0.8), -r * 0.12 - u * r * 0.3 * k, r * (0.14 + 0.16 * u) * (0.6 + k * 0.6), 0.8 * (1 - u), i % 3 ? DUST : AIR); } },
  shock(c, u, r) { c.globalAlpha = 1 - u; ell(c, 0, 0, r * (0.2 + 0.8 * Math.sqrt(u)), r * (0.2 + 0.8 * Math.sqrt(u)) * 0.36); c.lineWidth = 12 * (1 - u) + 2; c.strokeStyle = BONE; c.stroke(); c.lineWidth *= 0.4; c.strokeStyle = PINK; c.stroke(); for (let i = 0; i < 9; i++) { const a = PI + (i + 0.5) * PI / 9, d = r * Math.sqrt(u); line(c, C(a) * d * 0.7, S(a) * d * 0.55, C(a) * d, S(a) * d * 0.8, 6 * (1 - u) + 1, BONE); } },
  sweat(c, u, r) { if (u < 0.85) for (let i = 0; i < 5; i++) { const a = -PI * (0.1 + 0.2 * i), d = r * (0.4 + u * 0.8); ell(c, C(a) * d, S(a) * d + u * u * r * 0.7, r * 0.09 * (1.2 - u), r * 0.14 * (1.2 - u), a + PI / 2); slab(c, '#b8e8f4', '#5aa9b8', 1.2); } },
  honk(c, u, r, d) { const f = d || 1; c.lineCap = 'round'; c.globalAlpha = 1 - u * u; for (let i = 0; i < 4; i++) { const q = r * clamp(u * 1.5 - i * 0.12, 0, 1); if (q < 6) continue; const a0 = f > 0 ? -0.55 : PI - 0.55; c.beginPath(); c.arc(0, 0, q, a0, a0 + 1.1); c.lineWidth = 13; c.strokeStyle = PLUM; c.stroke(); c.lineWidth = 9; c.strokeStyle = i % 2 ? BONE : GOLD; c.stroke(); } const p = Math.min(1, u * 9), sz = Math.min(64, r * 0.24) * (0.4 + 0.6 * p + 0.12 * S(u * 60) * (1 - u)); c.save(); c.translate(f * r * 0.34, -r * 0.24); c.rotate(-0.12 * f); say(c, 'HONK!', 0, 0, sz, GOLD); c.restore(); },
  gust(c, u, r, d) { c.lineCap = 'round'; const f = d || 0; for (let i = 0; i < 9; i++) { const a = f ? (f > 0 ? 0 : PI) + (i - 4) * 0.17 : i * TAU / 9, q = r * (0.2 + u * 0.75) * (0.8 + 0.3 * hash(i)), l = 0.35 * (1 - u) + 0.08; c.beginPath(); c.arc(0, 0, q, a - l, a + l); c.globalAlpha = 1 - u * u; c.lineWidth = 15 * (1 - u) + 4; c.strokeStyle = 'rgba(10,82,92,.42)'; c.stroke(); c.lineWidth = 10 * (1 - u) + 1.5; c.strokeStyle = '#fff'; c.stroke(); } },
  slam(c, u, r) { FX.shock(c, u, r * 1.15); c.globalAlpha = 1; FX.dust(c, u, r, 0); },
  eat(c, u, r) { for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + 0.2, d = r * (0.3 + u * 0.8); c.save(); c.translate(C(a) * d, S(a) * d + u * u * r * 0.6); c.rotate(u * 7 + i); c.fillStyle = [GOLD, BONE, PINK, MINT][i % 4]; const q = r * 0.15 * (1.1 - u); rr(c, -q, -q, q * 2, q * 2, q * 0.6); c.fill(); c.restore(); } if (u < 0.7) say(c, 'nom', r * 0.3, -r * (0.7 + u * 0.7), r * 0.5, BONE); },
  wipe(c, u, r) { c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 22; i++) { const q = i / 22; if (q > u * 1.6) break; c.lineTo(C(q * 11) * r * 0.75, -r * 0.7 + q * r * 1.4); } c.globalAlpha = 1 - u * u; c.save(); c.translate(0, 4); c.lineWidth = r * 0.22; c.strokeStyle = '#b8a88e'; c.stroke(); c.restore(); c.lineWidth = r * 0.22; c.strokeStyle = '#f6f2e8'; c.stroke(); for (let i = 0; i < 4; i++) star4(c, (hash(i) - 0.5) * r * 2, (hash(i + 9) - 0.5) * r * 1.8, r * 0.2 * S(clamp(u * 1.4 - i * 0.1, 0, 1) * PI), '#fff'); },
  crack(c, u, r) { c.globalAlpha = 1 - u; c.lineCap = 'round'; for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + hash(i) * 0.5, q = Math.min(1, u * 5); c.beginPath(); c.moveTo(C(a) * r * 0.2, S(a) * r * 0.2); c.lineTo(C(a + 0.2) * r * 0.55 * q, S(a + 0.2) * r * 0.55 * q); c.lineTo(C(a) * r * q, S(a) * r * q); c.lineWidth = 6; c.strokeStyle = PLUM; c.stroke(); c.lineWidth = 3; c.strokeStyle = BONE; c.stroke(); } },
  steam(c, u, r) { for (let i = 0; i < 4; i++) { const v = clamp(u * 1.3 - i * 0.08, 0, 1); puff(c, (i - 1.5) * r * 0.32 + S(v * 7 + i) * r * 0.12, -v * r * 1.3, r * (0.12 + v * 0.22), 0.7 * (1 - v)); } },
  sparkle(c, u, r) { for (let i = 0; i < 7; i++) { const a = hash(i) * TAU, d = r * (0.25 + 0.75 * hash(i + 20)); star4(c, C(a) * d, S(a) * d - u * r * 0.3, r * 0.28 * S(clamp(u * 1.5 - hash(i + 40) * 0.5, 0, 1) * PI), i % 2 ? '#fff' : GOLD); } },
  splat(c, u, r) { const q = Math.min(1, u * 5); c.globalAlpha = 1 - u; c.beginPath(); for (let i = 0; i < 16; i++) { const a = i * TAU / 16, d = r * q * (i % 2 ? 0.55 : 0.85 + hash(i) * 0.35); c.lineTo(C(a) * d, S(a) * d); } c.closePath(); c.lineJoin = 'round'; c.lineWidth = 6; c.strokeStyle = BONE; c.stroke(); c.lineWidth = 2; c.strokeStyle = 'rgba(92,38,102,.5)'; c.stroke(); },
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
  const big = p.kind === 'big', size = big ? 58 : p.kind === 'score' ? 40 : 28, txt = String(p.text);
  const k = a < 0.4 ? 1 - Math.exp(-a * 14) * C(a * 24) : 1;   // springs in, a bit too big, settles
  const own = p.owner === 0 || p.owner === 1;
  c.save(); c.font = `900 ${size}px ${FONT}`;
  const half = Math.min(780, c.measureText(txt).width / 2 + 10);
  c.translate(clamp(p.x, half, 1600 - half), clamp(p.y - 46 * (1 - (1 - u) ** 2), big ? 125 : 110, 885));
  c.rotate((big ? 0.06 : 0.04) * S(txt.length * 3.7 + p.x) + (big ? S(a * 30) * 0.05 * Math.exp(-a * 5) : 0)); c.scale(Math.max(0.01, k), Math.max(0.01, k));
  c.globalAlpha = u > 0.72 ? (1 - u) / 0.28 : 1;
  if (big) say(c, txt, 0, 0, size, own ? PCOL[p.owner] : GOLD, '#fff8ec');
  else if (p.kind === 'score') say(c, txt, 0, 0, size, own ? BONE : '#fff', own ? PCOL[p.owner] : PLUM);
  else say(c, txt, 0, 0, size, BONE);
  c.restore();
}

function keycap(c, x, y, s, label, i, down) {
  const d = down ? 3 : 0; rr(c, x - s / 2, y - s / 2 + 5, s, s, 8); slab(c, PDARK[i], PDARK[i], 1.5); rr(c, x - s / 2, y - s / 2 + d, s, s, 8); c.fillStyle = PCOL[i]; c.fill(); c.font = `900 ${s * 0.6}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText(label, x, y + d + 1, s - 6);
}
function buried(c, p, T) {
  const i = p.i === 1 ? 1 : 0; drawPeek(c, p, T);
  const h = p.char.size[1], y = Math.max(150, p.y - h - 62), x = clamp(p.x, 90, 1510), K = KEYS[i];
  const b = 1 + 0.07 * S(T * 18); c.save(); c.translate(x, y - 38); c.scale(b, b); say(c, 'MASH!', 0, 0, 34, GOLD); c.restore();
  const n = Math.floor(T * 9) % 3; [K.left, K.up, K.right].forEach((code, j) => keycap(c, x + (j - 1) * 36, y, 30, KEY_LABEL(code), i, n === j));
  rr(c, x - 52, y + 25, 104, 11, 5.5); c.fillStyle = 'rgba(19,17,20,.72)'; c.fill(); const q = clamp(num(p.dig), 0, 1); if (q > 0.03) { rr(c, x - 50, y + 27, 100 * q, 7, 3.5); c.fillStyle = PCOL[i]; c.fill(); }
}
function marker(c, p, T) {
  const i = p.i === 1 ? 1 : 0, stick = { rabbit: 0.36, cow: 0.14, bird: 0.05, goose: 0.1, elephant: 0.12 }[p.char.id] || 0.08;
  const y = Math.max(20, p.y - Math.max(num(p.h, 60), p.char.size[1] * 0.75) - p.char.size[1] * stick - 24 + S(T * 4 + i) * 2);
  const w = p.cpu ? 40 : 34, tag = () => { rr(c, p.x - w / 2, y - 12, w, 22, 11); c.moveTo(p.x - 6, y + 8); c.lineTo(p.x + 6, y + 8); c.lineTo(p.x, y + 16); c.closePath(); };
  c.save(); c.translate(0, 3); tag(); c.fillStyle = PDARK[i]; c.fill(); c.restore(); tag(); c.fillStyle = PCOL[i]; c.fill();
  c.font = `900 ${p.cpu ? 14 : 16}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText(p.cpu ? 'CPU' : 'P' + (i + 1), p.x, y);
}
function aim(c, p, T) {
  const a = p.aim, i = p.i === 1 ? 1 : 0; if (!a || !Number.isFinite(a.x + a.y + a.vx + a.vy)) return;
  const g = ENV.gravity[1]; c.save();
  for (let k = 0; k < 28; k++) {   // dots crawl along it. The arc IS the aiming now, so it is bold and runs most of the way; only its far end fades
    const t = (k + (T * 3) % 1) * 0.05, x = a.x + a.vx * t, y = a.y + a.vy * t + g * t * t / 2; if (y > 862 || x < 0 || x > 1600) break;
    c.globalAlpha = Math.min(1, 1.9 * (1 - k / 28)); ell(c, x, y, 8.5 - k * 0.14); slab(c, k % 2 ? BONE : PCOL[i], k % 2 ? '#8a7763' : PDARK[i], 1.6);
  }
  c.restore();
}
function cloud(c, q, T) {
  if (!q || !Number.isFinite(q.x + q.y)) return; const r = num(q.r, 100), u = clamp(num(q.age) / (num(q.life) > 0 ? q.life : 4), 0, 1); if (u >= 1) return;
  c.save(); c.translate(q.x, q.y); c.globalAlpha = 0.75 * Math.min(1, num(q.age) * 4) * Math.min(1, (1 - u) * 3); c.lineCap = 'round';
  for (let i = -1; i <= 1; i++) { c.beginPath(); for (let k = 0; k <= 10; k++) c.lineTo(i * r * 0.45 + S(k * 0.75 + T * 4 + i) * 6, r * 0.25 - k * r * 0.075); c.lineWidth = 6; c.strokeStyle = 'rgba(70,84,20,.45)'; c.stroke(); c.lineWidth = 3.6; c.strokeStyle = '#d3e272'; c.stroke(); }
  c.rotate(-0.08 + S(T * 2) * 0.05); say(c, 'pee-yew', 0, -r * 0.68, 24, '#e6f096', '#4d5a1c'); c.restore();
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
    if (num(p.stun) > 0) for (let k = 0; k < 4; k++) { const a = T * 5 + k * TAU / 4, hx = p.x + C(a) * p.char.size[0] * 0.5, hy = p.y - num(p.h, 60) * 1.02 + S(a) * 7; star5(c, hx, hy, 8 + S(a) * 2, a, k % 2 ? BONE : GOLD, k % 2 ? '#a58f77' : '#b9791c'); }
    if (num(p.gross) > 0) { const u = (T * 1.4) % 1; c.globalAlpha = 1 - u; say(c, 'cough', p.x + (p.facing < 0 ? -1 : 1) * (p.char.size[0] * 0.7 + u * 20), p.y - p.char.size[1] * 0.75 - u * 16, 19, '#d8e67c', '#4d5a1c'); c.globalAlpha = 1; }
  }
  if (pops) for (let i = 0; i < pops.length; i++) popup(c, pops[i]);
}
