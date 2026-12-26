// The level: four rooms and their ledges, as clay sets baked once per match (js/look/rooms.js). The flat
// rooms drawn in here stand in when the oven is still cold (the first second after loading) and where there
// is no WebGL2. They must stay fairly light: fighters, food and above all poo have to stand out.
import { WORLD } from '../core/catalog.js';
import { TAU, FONT, ell, rr, poly, hash, clamp } from './util.js';
import { bakeRoom } from '../look/rooms.js';
import { getOven } from '../look/clay.js';
const W = WORLD.w, H = WORLD.h, S = Math.sin, C = Math.cos;
const fill = (c, f) => { c.fillStyle = f; c.fill(); };
const stroke = (c, s, w) => { c.strokeStyle = s; c.lineWidth = w; c.stroke(); };
const vgrad = (c, y0, y1, ...st) => { const g = c.createLinearGradient(0, y0, 0, y1); st.forEach((s, i) => g.addColorStop(i / (st.length - 1), s)); return g; };

function bathroom(c, F) {
  c.fillStyle = vgrad(c, 0, F, '#eef6f5', '#dfecec'); c.fillRect(0, 0, W, H);
  const t = 80, split = F - 400;
  for (let y = split % t - t; y < F; y += t) for (let x = 0; x < W; x += t) {
    const v = hash(x * 0.13 + y * 1.7), low = y >= split;
    rr(c, x + 1.5, y + 1.5, t - 3, t - 3, 5); fill(c, low ? (v > 0.86 ? '#c5e2df' : v > 0.4 ? '#d3e9e7' : '#cde6e3') : (v > 0.9 ? '#e6f0f0' : v > 0.4 ? '#f3f8f8' : '#eef5f5'));
    c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(x + 7, y + 6, t - 30, 3);
  }
  c.fillStyle = '#bcdcd9'; c.fillRect(0, split - 9, W, 18); c.fillStyle = '#e4f4f2'; c.fillRect(0, split - 9, W, 5);
  // the throne everything is heading for
  c.save(); c.translate(800, F); c.scale(1.35, 1.35);
  const L = '#b4cbcb', A = '#fbfefe', B2 = '#e3eeee', D = '#d2e1e1';
  rr(c, -135, -410, 270, 175, 26); fill(c, A); stroke(c, L, 4); rr(c, -148, -428, 296, 32, 14); fill(c, A); stroke(c, L, 4);
  rr(c, -112, -376, 34, 14, 7); fill(c, '#dfe3d2'); stroke(c, L, 3);
  c.beginPath(); c.moveTo(95, -395); c.lineTo(95, -250); c.lineTo(120, -250); c.lineTo(120, -395); fill(c, B2);
  ell(c, 0, -240, 150, 92); fill(c, A); stroke(c, L, 4);   // lid, up
  ell(c, 0, -234, 120, 70); fill(c, '#f1f7f7');
  c.beginPath(); c.moveTo(-160, -150); c.bezierCurveTo(-150, -60, -90, -50, -80, 0); c.lineTo(80, 0); c.bezierCurveTo(90, -50, 150, -60, 160, -150); c.closePath(); fill(c, A); stroke(c, L, 4);
  c.beginPath(); c.moveTo(70, -90); c.bezierCurveTo(110, -100, 140, -120, 158, -150); c.bezierCurveTo(150, -60, 90, -50, 80, 0); c.lineTo(45, 0); c.closePath(); fill(c, B2);
  ell(c, 0, -152, 166, 46); fill(c, A); stroke(c, L, 4); ell(c, 0, -152, 122, 29); fill(c, D); stroke(c, L, 3); ell(c, 0, -142, 100, 17); fill(c, '#b9dbe4');
  c.restore();
  // a duck, paper, a mirror, a towel
  c.save(); c.translate(290, 200); ell(c, 0, 0, 108, 128); fill(c, '#cfdede'); ell(c, 0, 0, 96, 116); c.fillStyle = vgrad(c, -110, 110, '#f6fcff', '#deeef3'); c.fill();
  c.beginPath(); c.moveTo(-50, 40); c.lineTo(30, -70); c.moveTo(-20, 62); c.lineTo(58, -40); stroke(c, 'rgba(255,255,255,.9)', 9); c.restore();
  c.save(); c.translate(1300, 150); c.beginPath(); c.moveTo(-110, 0); c.lineTo(110, 0); stroke(c, '#c2d2d2', 11); c.fillStyle = '#f0dcd6'; c.fillRect(-78, 2, 130, 190); c.fillStyle = '#e6cbc4'; c.fillRect(-78, 142, 130, 14); c.fillRect(-78, 164, 130, 7); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-78, 2, 42, 190); c.restore();
  c.save(); c.translate(1215, F - 210); rr(c, -52, -52, 104, 20, 8); fill(c, '#cfdede'); ell(c, 0, 0, 44); fill(c, '#fbfdfd'); stroke(c, '#c5d6d6', 3); ell(c, 0, 0, 14); fill(c, '#dfd0bc'); c.fillStyle = '#fbfdfd'; c.fillRect(-44, 0, 30, 92); c.strokeStyle = '#d5e2e2'; c.setLineDash([6, 6]); c.beginPath(); c.moveTo(-44, 58); c.lineTo(-14, 58); c.stroke(); c.setLineDash([]); c.restore();
  c.save(); c.translate(345, F); rr(c, -115, -118, 230, 128, 18); fill(c, '#eaf2f2'); stroke(c, '#c3d5d5', 4); ell(c, -10, -138, 42, 26); fill(c, '#f6e7ae'); ell(c, 26, -170, 22); fill(c, '#f6e7ae'); poly(c, [44, -172, 66, -166, 44, -160]); fill(c, '#f2c9a0'); ell(c, 32, -175, 3.4); fill(c, '#a89c80');
  rr(c, -128, -124, 256, 20, 10); fill(c, '#f7fbfb'); stroke(c, '#c3d5d5', 4); c.restore();
}

function kitchen(c, F) {
  c.fillStyle = vgrad(c, 0, F, '#fdf4e0', '#f8e9cd'); c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(243,214,160,.28)'; for (let x = 0; x < W; x += 100) c.fillRect(x, 0, 50, F);
  for (let y = F - 330; y < F - 215; y += 38) for (let x = (Math.round((y - F) / 38) & 1) * 38 - 38; x < W; x += 76) { rr(c, x + 1.5, y + 1.5, 73, 35, 4); fill(c, hash(x + y * 3) > 0.7 ? '#f6e0c4' : '#fbeedb'); }
  // window with a sunny day in it
  c.save(); c.translate(800, 215); rr(c, -190, -150, 380, 290, 14); fill(c, '#fffaf0'); stroke(c, '#e5d2ad', 5); c.save(); rr(c, -170, -130, 340, 250, 6); c.clip(); c.fillStyle = vgrad(c, -130, 120, '#d5eef8', '#eef8ee'); c.fillRect(-170, -130, 340, 250); ell(c, 100, -70, 36); fill(c, '#fdeeb0'); for (const [x, y] of [[-70, -60], [-40, -72], [-12, -58]]) { ell(c, x, y, 34, 22); fill(c, '#fbfefe'); } ell(c, -60, 145, 190, 70); fill(c, '#d5e8bf'); ell(c, 130, 155, 150, 66); fill(c, '#cae1b2'); c.restore();
  c.fillStyle = '#fffaf0'; c.fillRect(-7, -132, 14, 252); c.fillRect(-172, -10, 344, 12); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 215, -165); c.lineTo(s * 70, -165); c.quadraticCurveTo(s * 105, -30, s * 205, 60); c.closePath(); fill(c, '#f6cfc0'); for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(s * (190 - i * 34), -165); c.quadraticCurveTo(s * (188 - i * 18), -60, s * (203 - i * 8), 30 - i * 26); stroke(c, '#ecbcab', 3); } } rr(c, -232, -178, 464, 22, 10); fill(c, '#e8cfa0'); c.restore();
  // cupboards along the bottom, then the fridge and the cooker
  c.fillStyle = '#efd8b0'; c.fillRect(0, F - 196, W, 196); rr(c, -10, F - 215, W + 20, 26, 6); fill(c, '#e2c190'); c.fillStyle = '#f1d9ae'; c.fillRect(0, F - 215, W, 6);
  for (let x = 14; x < W; x += 158) { rr(c, x, F - 172, 142, 150, 10); fill(c, '#f6e4c4'); stroke(c, '#dfc497', 3.5); rr(c, x + 18, F - 154, 106, 114, 7); stroke(c, '#e8d2aa', 3); ell(c, x + 126, F - 100, 6); fill(c, '#d9b57c'); }
  c.save(); c.translate(1330, F); rr(c, -118, -560, 236, 562, 24); fill(c, '#eaf3ee'); stroke(c, '#c6d8cd', 5); c.beginPath(); c.moveTo(-116, -380); c.lineTo(116, -380); stroke(c, '#c6d8cd', 5); rr(c, -96, -470, 14, 70, 7); fill(c, '#bccfc4'); rr(c, -96, -350, 14, 110, 7); fill(c, '#bccfc4'); c.save(); c.translate(30, -290); c.rotate(0.06); c.fillStyle = '#fffef8'; c.fillRect(-46, -40, 92, 74); c.beginPath(); c.arc(0, -4, 20, 0, TAU); c.moveTo(-8, -8); c.lineTo(-8, -4); c.moveTo(8, -8); c.lineTo(8, -4); c.moveTo(-9, 6); c.quadraticCurveTo(0, 14, 9, 6); stroke(c, '#d9a58e', 3); ell(c, 0, -40, 6); fill(c, '#eeb0a0'); c.restore(); c.restore();
  c.save(); c.translate(290, F); rr(c, -130, -236, 260, 238, 12); fill(c, '#f3eeea'); stroke(c, '#d8ccc2', 5); rr(c, -100, -168, 200, 120, 12); fill(c, '#e0d6d0'); rr(c, -84, -152, 168, 84, 8); fill(c, '#f0dcc4'); for (let i = 0; i < 4; i++) { ell(c, -84 + i * 56, -204, 12); fill(c, '#d3c4ba'); } rr(c, -112, -188, 224, 10, 5); fill(c, '#d3c4ba');
  rr(c, -90, -318, 130, 80, 14); fill(c, '#eec3b4'); stroke(c, '#dcab9b', 4); rr(c, -98, -328, 146, 16, 8); fill(c, '#f4d2c6'); for (let i = 0; i < 3; i++) { c.beginPath(); const x = -60 + i * 36; c.moveTo(x, -340); c.bezierCurveTo(x - 20, -366, x + 20, -386, x, -414); stroke(c, 'rgba(255,255,255,.75)', 8); } c.restore();
}

function park(c, F) {
  c.fillStyle = vgrad(c, 0, F, '#cfeaf7', '#e8f6f3', '#f3f8e4'); c.fillRect(0, 0, W, H);
  ell(c, 1310, 150, 88); fill(c, 'rgba(255,240,180,.5)'); ell(c, 1310, 150, 58); fill(c, '#fff2b8');
  for (const [x, y, s] of [[240, 150, 1.2], [760, 95, 0.9], [1090, 250, 1], [490, 300, 0.7]]) { c.beginPath(); for (const [a, b, r] of [[-60, 8, 30], [-22, -14, 42], [30, -8, 38], [68, 10, 26]]) { c.moveTo(x + (a + r) * s, y + b * s); c.arc(x + a * s, y + b * s, r * s, 0, TAU); } fill(c, 'rgba(255,255,255,.85)'); }
  const hill = (y, a, f, col, ph) => { c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 20) c.lineTo(x, F - y + S(x * f + ph) * a + S(x * f * 2.3 + ph) * a * 0.3); c.lineTo(W, H); fill(c, col); };
  hill(230, 40, 0.004, '#d6ead0', 1); hill(130, 34, 0.0055, '#cae5bf', 4);
  const tree = (x, y, s, col, col2) => { c.save(); c.translate(x, y); c.scale(s, s); c.beginPath(); c.moveTo(-17, 0); c.quadraticCurveTo(-8, -80, -14, -170); c.lineTo(14, -170); c.quadraticCurveTo(8, -80, 20, 0); fill(c, '#d3bfa3'); for (const [a, b, r] of [[-62, -190, 58], [62, -186, 56], [0, -260, 78], [-10, -180, 62]]) { ell(c, a, b, r); fill(c, col); } for (const [a, b, r] of [[-70, -208, 34], [-16, -290, 44], [48, -210, 30]]) { ell(c, a, b, r); fill(c, col2); } c.restore(); };
  tree(150, F - 50, 1.35, '#b9dcaa', '#c8e6ba'); tree(1480, F - 60, 1.5, '#b9dcaa', '#c8e6ba'); tree(1040, F - 105, 0.7, '#c2e0b6', '#d0e9c5');
  // the bench, the bin, and the pond the geese own
  ell(c, 610, F - 48, 210, 30); fill(c, '#c3e3ec'); ell(c, 590, F - 54, 150, 14); fill(c, '#d9eff4');
  hill(28, 6, 0.012, '#bcdca6', 0);
  c.save(); c.translate(1180, F - 12); c.fillStyle = '#c3ab8c'; c.fillRect(-120, -70, 12, 72); c.fillRect(108, -70, 12, 72); for (let i = 0; i < 3; i++) { rr(c, -142, -152 + i * 25, 284, 17, 7); fill(c, '#dbc5a6'); } rr(c, -146, -72, 292, 18, 7); fill(c, '#d3bb99'); c.restore();
  c.save(); c.translate(390, F - 12); c.fillStyle = '#c8b9a6'; c.fillRect(-4, -190, 9, 192); rr(c, -58, -214, 118, 58, 8); fill(c, '#f6eedd'); stroke(c, '#d3c3a9', 4); c.font = '900 17px "Arial Black", Impact, system-ui, sans-serif'; c.textAlign = 'center'; c.fillStyle = '#c0ae92'; c.fillText('PLEASE', 1, -190); c.fillText('SCOOP', 1, -168); c.restore();
  for (let i = 0; i < 46; i++) { const x = hash(i) * W, y = F - 6 - hash(i + 99) * 26; for (let k = 0; k < 5; k++) { ell(c, x + C(k * TAU / 5) * 4, y + S(k * TAU / 5) * 4, 3); fill(c, i % 3 ? '#fbfaf2' : '#f8d5dd'); } ell(c, x, y, 2.6); fill(c, '#f4da8c'); }
}

function sewer(c, F) {
  c.fillStyle = vgrad(c, 0, F, '#e2e6d6', '#d3dac8'); c.fillRect(0, 0, W, H);
  for (let y = 0, j = 0; y < F; y += 44, j++) for (let x = -(j & 1) * 55 - 5; x < W; x += 110) { const v = hash(x * 0.7 + y * 2.1); rr(c, x + 2, y + 2, 106, 40, 6); fill(c, v > 0.85 ? '#d2d9c2' : v > 0.45 ? '#e4e8d9' : '#dee3d1'); c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(x + 8, y + 5, 80, 3); }
  // the big pipe
  c.save(); c.translate(800, F - 330); ell(c, 0, 0, 232); fill(c, '#c3cbb4'); ell(c, 0, 0, 205); fill(c, '#d8dec9'); ell(c, 0, 0, 178); c.fillStyle = vgrad(c, -178, 178, '#a9b59f', '#bfcaa9'); c.fill(); ell(c, 14, 14, 128); fill(c, '#9dab94'); for (let i = 0; i < 12; i++) { ell(c, C(i * TAU / 12) * 218, S(i * TAU / 12) * 218, 7); fill(c, '#b2bba1'); }
  c.beginPath(); c.moveTo(-96, 128); c.quadraticCurveTo(0, 100, 96, 128); c.lineTo(112, 334); c.lineTo(-112, 334); c.closePath(); c.fillStyle = vgrad(c, 110, 334, '#c5d69a', '#cfdeae'); c.fill(); for (const x of [-62, -20, 30, 70]) { c.beginPath(); c.moveTo(x * 0.85, 124); c.lineTo(x, 330); stroke(c, 'rgba(240,248,214,.7)', 6); }
  for (const [x, y] of [[-40, 30], [30, 30]]) { ell(c, x, y - 20, 13, 17); fill(c, '#e9eed9'); ell(c, x + 3, y - 18, 5); fill(c, '#7f8b77'); } c.restore();   // somebody lives there
  const pipe = (x0, y0, x1, y1, w) => { c.lineCap = 'butt'; for (const [k, s] of [[1, '#b4bda6'], [0.82, '#cdd5bf'], [0.3, '#e2e7d6']]) { c.beginPath(); const o = k === 0.3 ? -w * 0.16 : 0; c.moveTo(x0 + (x0 === x1 ? o : 0), y0 + (y0 === y1 ? o : 0)); c.lineTo(x1 + (x0 === x1 ? o : 0), y1 + (y0 === y1 ? o : 0)); stroke(c, s, w * k); } };
  pipe(0, 120, W, 120, 54); pipe(250, 0, 250, F, 64); pipe(1370, 0, 1370, F, 64);
  for (const x of [250, 1370]) for (const y of [120, 520]) { rr(c, x - 44, y - 40, 88, 80, 10); fill(c, '#c0c9b1'); stroke(c, '#aab49a', 4); for (const [a, b] of [[-30, -26], [30, -26], [-30, 26], [30, 26]]) { ell(c, x + a, y + b, 5); fill(c, '#a5af95'); } }
  c.save(); c.translate(1370, 330); for (let i = 0; i < 6; i++) { c.rotate(TAU / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -44); stroke(c, '#dcb5a4', 8); } ell(c, 0, 0, 46); stroke(c, '#e2bcab', 12); ell(c, 0, 0, 11); fill(c, '#d3a896'); c.restore();
  for (let i = 0; i < 26; i++) { const x = hash(i + 5) * W, l = 14 + hash(i + 40) * 46; rr(c, x, 146, 9 + hash(i) * 7, l, 6); fill(c, 'rgba(178,203,128,.55)'); }
}

const THEME = {
  bathroom: { draw: bathroom, top: '#fdfefe', face: '#b9d3d6', low: '#8fb2b7', edge: '#5d8087', floor: ['#d6c3b0', '#b99f88', '#8e7460'], strip: '#f1e6da' },
  kitchen: { draw: kitchen, top: '#ffe9bd', face: '#dba968', low: '#b98244', edge: '#7d5328', floor: ['#cfa7a0', '#b98a83', '#855c57'], strip: '#eed0c8' },
  park: { draw: park, top: '#9bd06a', face: '#c39866', low: '#9a7146', edge: '#61462b', floor: ['#b58c5f', '#9b7349', '#6d4e30'], strip: '#8cc65c' },
  sewer: { draw: sewer, top: '#dfe5d3', face: '#98a58f', low: '#76846f', edge: '#4c5847', floor: ['#a3ad98', '#87927c', '#5f6a58'], strip: '#cbd3bc' },
};

function ledge(c, p, t, name, i) {
  c.save(); c.translate(p.x, p.y);
  rr(c, 9, 12, p.w, p.h, 8); fill(c, 'rgba(60,45,35,.13)'); rr(c, 5, 8, p.w, p.h, 8); fill(c, 'rgba(60,45,35,.13)');
  // brackets under it, so it hangs on the wall instead of floating
  if (name !== 'park') for (const x of [p.w * 0.16, p.w * 0.84]) { poly(c, [x - 7, p.h - 2, x + 7, p.h - 2, x + 5, p.h + 20, x - 5, p.h + 20]); fill(c, t.low); stroke(c, t.edge, 2.5); }
  else for (let x = 16; x < p.w - 10; x += 22) { const l = 6 + hash(x + i * 31) * 14; c.beginPath(); c.moveTo(x, p.h - 3); c.quadraticCurveTo(x + 5, p.h + l * 0.5, x + S(x) * 5, p.h + l); stroke(c, t.edge, 2.2); }
  const r = name === 'park' ? 10 : name === 'sewer' ? 3 : 7;
  rr(c, 0, 0, p.w, p.h, r); c.fillStyle = vgrad(c, 0, p.h, t.face, t.low); c.fill();
  c.save(); c.clip();
  if (name === 'kitchen') for (let x = 0; x < p.w; x += 9) { c.beginPath(); c.moveTo(x, p.h); c.quadraticCurveTo(x + 34, 12 + hash(x) * 5, x + 90, p.h * 0.7); if (hash(x + 7) > 0.72) stroke(c, 'rgba(125,83,40,.3)', 1.6); }
  if (name === 'sewer') for (let x = 0; x < p.w; x += 14) { poly(c, [x, p.h, x + 7, p.h, x + 14, 9, x + 7, 9]); fill(c, 'rgba(76,88,71,.28)'); }
  if (name === 'bathroom') for (let x = 44; x < p.w; x += 44) { c.fillStyle = 'rgba(93,128,135,.35)'; c.fillRect(x, 8, 2.5, p.h); }
  if (name === 'park') for (let x = 6; x < p.w; x += 26) { ell(c, x + hash(x) * 12, 13 + hash(x + 3) * 6, 2.4, 1.7); fill(c, 'rgba(97,70,43,.45)'); }
  c.fillStyle = t.top; c.fillRect(0, 0, p.w, 8); c.restore();
  rr(c, 0, 0, p.w, p.h, r); stroke(c, t.edge, 3);
  if (name === 'park') grass(c, 2, p.w - 2, 1, t);
  else { c.beginPath(); c.moveTo(8, 3.6); c.lineTo(p.w - 8, 3.6); stroke(c, 'rgba(255,255,255,.75)', 2.6); }
  c.restore();
}
function grass(c, x0, x1, y, t) {
  c.beginPath(); c.moveTo(x0, y + 8);
  for (let x = x0; x < x1; x += 9) { const h = 3 + hash(x * 1.3) * 5; c.lineTo(x + 2, y - h); c.lineTo(Math.min(x1, x + 9), y + 1); }
  c.lineTo(x1, y + 8); for (let x = x1; x > x0; x -= 14) c.quadraticCurveTo(x - 7, y + 15, Math.max(x0, x - 14), y + 8);
  c.closePath(); fill(c, t.top); c.beginPath(); c.moveTo(x0 + 6, y + 3); c.lineTo(x1 - 6, y + 3); stroke(c, 'rgba(230,255,190,.6)', 2.4);
}
function floor(c, p, t, name) {
  c.fillStyle = 'rgba(60,45,35,.10)'; c.fillRect(p.x, p.y - 7, p.w, 7);
  c.fillStyle = vgrad(c, p.y, p.y + p.h, ...t.floor); c.fillRect(p.x, p.y, p.w, p.h);
  if (name === 'park') for (let i = 0; i < 60; i++) { ell(c, p.x + hash(i + 300) * p.w, p.y + 18 + hash(i + 500) * 20, 3 + hash(i) * 4, 2.5); fill(c, 'rgba(97,70,43,.3)'); }
  else for (let x = 0, w = name === 'sewer' ? 120 : 80, i = 0; x < p.w; x += w, i++) {   // tiles seen edge-on, in perspective
    const a = p.x + x, m = 800; poly(c, [a, p.y + 10, a + w, p.y + 10, m + (a + w - m) * 1.12, p.y + p.h, m + (a - m) * 1.12, p.y + p.h]); fill(c, i & 1 ? 'rgba(255,255,255,.2)' : 'rgba(70,40,25,.07)');
  }
  c.fillStyle = t.strip; c.fillRect(p.x, p.y, p.w, 10); c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(p.x, p.y + 1, p.w, 3); c.fillStyle = t.edge; c.fillRect(p.x, p.y - 2, p.w, 3); c.fillStyle = 'rgba(60,40,25,.28)'; c.fillRect(p.x, p.y + 10, p.w, 3);
  if (name === 'park') { c.save(); grass(c, p.x, p.x + p.w, p.y + 1, t); c.restore(); }
}

/** the later worlds have no flat drawing: the nearest of the old four stands in */
const FLAT = { restroom: 'bathroom', powder: 'bathroom', plane: 'bathroom', festival: 'park', litter: 'sewer', diner: 'kitchen', pizzeria: 'kitchen', fancy: 'kitchen' };
function drawFlat(c, level) {
  const plats = (level && level.platforms) || [], fl = plats.find((p) => p.kind === 'floor');
  const want = level && level.theme, name = Object.hasOwn(THEME, want) ? want : Object.hasOwn(FLAT, want) ? FLAT[want] : 'bathroom', t = THEME[name], F = clamp(fl ? fl.y : 860, 300, H);
  c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
  t.draw(c, F);
  c.fillStyle = 'rgba(255,253,246,.22)'; c.fillRect(0, 0, W, H);   // a breath of haze: the back wall stays back
  for (const p of plats) if (p.kind === 'wall') { c.fillStyle = t.low; c.fillRect(p.x, p.y, p.w, p.h); rr(c, p.x, p.y, p.w, p.h, 3); stroke(c, t.edge, 3); }
  if (fl) floor(c, fl, t, name);
  plats.forEach((p, i) => { if (p.kind === 'ledge') ledge(c, p, t, name, i); });
  c.restore();
}

/** The clay room over whatever is in `c`. false: not possible (yet). */
function drawClay(c, level) {
  const fl = ((level && level.platforms) || []).find((p) => p.kind === 'floor'), F = clamp(fl ? fl.y : 860, 300, H), m = c.getTransform();
  const r = level && bakeRoom(level, Math.max(0.25, Math.hypot(m.a, m.b)), F); if (!r) return false;
  c.drawImage(r.cv, 0, 0, W, H);
  c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
  c.beginPath(); c.rect(0, 0, W, H); for (const p of level.platforms) c.rect(p.x - 2, p.y - 2, p.w + 4, p.h + 14); c.clip('evenodd');   // ledges hang in front of what is written on the wall
  for (const [t, x, y, size = 21, col = '#6a2a64', a = 0] of r.letters || []) {
    c.save(); c.translate(x, y); c.rotate(a * Math.PI / 180); c.font = `900 ${size}px ${FONT}`;
    if (size === 21 && col === '#6a2a64') { c.fillStyle = 'rgba(255,255,255,.6)'; c.fillText(t, 0, 1.6); } c.fillStyle = col; c.fillText(t, 0, 0); c.restore();
  }
  c.restore(); return true;
}
let turn = 0;
export function drawBackdrop(c, level) {
  const mine = ++turn;
  try { if (drawClay(c, level)) return; } catch (err) { console.warn('[look] room', err); }
  drawFlat(c, level);
  const m = c.getTransform(), oven = getOven();
  // still warming up: put the clay in as soon as it can be, unless another level has come since. main.js takes the canvas again on 'pf-backdrop'.
  if (oven.ok && !oven.warm) oven.ready.then((ok) => {
    if (!ok || mine !== turn) return;
    c.save(); c.setTransform(m); let done = false; try { done = drawClay(c, level); } catch (err) { console.warn('[look] room', err); } c.restore();
    if (done) window.dispatchEvent(new CustomEvent('pf-backdrop', { detail: c.canvas }));
  });
}
