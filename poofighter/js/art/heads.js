// The eight heads. Drawn in head units: the origin is the middle of the skull, 1 = skull radius,
// facing right. `r` is the pose rig, `k` the palette, `w` the outline width in head units.
import { TAU, LINE, ell, rr, fs, poly, line, tube } from './util.js';
const S = Math.sin, C = Math.cos;
const INK = '#2a1810', WHITE = '#fffdf6', TONGUE = '#f0788a', MOUTH = '#6b1f28';

/* ───────── eyes: cx, cy = between them, s = half the gap, q = radius ───────── */
function eyes(c, k, r, w, cx, cy, s, q, T, iris) {
  const st = r.eyes, lx = Math.max(-1, Math.min(1, r.lx)) * 0.42, ly = Math.max(-1, Math.min(1, r.ly)) * 0.42;
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (let i = 0; i < 2; i++) {
    const near = i === 1, x = cx + (near ? -s : s), e = near ? q : q * 0.88, side = near ? -1 : 1;
    c.strokeStyle = LINE; c.lineWidth = w * 1.25;
    if (st === 'squeeze' || (st === 'wince' && near)) {
      c.beginPath(); c.moveTo(x + side * e * 0.75, cy - e * 0.62); c.lineTo(x - side * e * 0.6, cy + e * 0.08); c.lineTo(x + side * e * 0.75, cy + e * 0.68); c.stroke();
    } else if (st === 'happy') {
      c.beginPath(); c.arc(x, cy + e * 0.45, e * 0.82, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
    } else if (st === 'relief' || st === 'blink') {
      c.beginPath(); c.arc(x, cy - e * 0.25, e * 0.8, Math.PI * 0.1, Math.PI * 0.9); c.stroke();
      if (st === 'relief') line(c, x + side * e * 0.9, cy - e * 1.15, x - side * e * 0.3, cy - e * 1.5, w, LINE);
    } else {
      let g = e, pu = 0.52, px = lx, py = ly;
      if (st === 'wide' || st === 'wince') { g = e * 1.22; pu = 0.24; }
      if (st === 'pop') { g = e * (near ? 1.45 : 1.15); pu = 0.24; px = near ? lx : -lx; py = near ? -0.2 : 0.3; }
      if (st === 'bulge') { g = e * (near ? 1.5 : 1.15); pu = 0.2; }
      if (st === 'manic') { g = e * 1.12; pu = 0.36; }
      ell(c, x, cy, g * 0.88, g); fs(c, WHITE, w);
      if (st === 'dizzy') {
        c.beginPath();
        for (let a = 0; a < 11; a += 0.7) { const d = g * 0.72 * a / 11, b = a * side + T * 6; if (a) c.lineTo(x + C(b) * d, cy + S(b) * d); else c.moveTo(x, cy); }
        c.lineWidth = w * 0.8; c.stroke();
      } else {
        const ex = x + px * g, ey = cy + py * g;
        if (iris) { ell(c, ex, ey, g * (pu + 0.24)); c.fillStyle = iris; c.fill(); }
        ell(c, ex, ey, g * pu); c.fillStyle = INK; c.fill();
        ell(c, ex - g * pu * 0.35, ey - g * pu * 0.4, g * pu * 0.36); c.fillStyle = '#fff'; c.fill();
      }
      const lid = st === 'smug' ? 0.05 : st === 'sad' ? -0.35 : 0;
      if (lid) {   // half-closed: the top of the ball in skin colour
        c.beginPath(); const a = st === 'sad' ? side * 0.35 : 0;
        c.ellipse(x, cy, g * 0.88, g, 0, Math.PI + a + (0.12 - lid * 0.3), TAU + a - (0.12 - lid * 0.3)); c.closePath(); fs(c, k.head, w * 0.8);
      }
      if (st === 'angry' || st === 'manic') {
        const d = st === 'angry' ? 0.62 : 0.4;   // brows pressed onto the balls
        line(c, x + side * g * 1.0, cy - g * (0.72 + d * 0.55), x - side * g * 0.85, cy - g * (1.05 - d), w * 1.9, LINE);
      }
      if (r.brow < 0) line(c, x + side * g * 0.9, cy - g * 1.15, x - side * g * 0.5, cy - g * 1.15 + g * 0.55 * r.brow, w * 1.2, LINE);
    }
  }
}

/* ───────── mouths: m = half width ───────── */
function mouth(c, r, w, x, y, m, T) {
  c.strokeStyle = LINE; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round';
  switch (r.mouth) {
    case 'grin': case 'honk':
      c.beginPath(); c.moveTo(x - m, y - m * 0.2); c.quadraticCurveTo(x, y + m * 0.1, x + m, y - m * 0.2);
      c.quadraticCurveTo(x + m * 0.8, y + m * 1.15, x, y + m * 1.15); c.quadraticCurveTo(x - m * 0.8, y + m * 1.15, x - m, y - m * 0.2); fs(c, MOUTH, w);
      ell(c, x, y + m * 0.78, m * 0.5, m * 0.26); c.fillStyle = TONGUE; c.fill(); break;
    case 'yell':
      ell(c, x, y + m * 0.4, m * 0.9, m * 1.05); fs(c, MOUTH, w);
      ell(c, x, y + m * 0.98, m * 0.55, m * 0.34); c.fillStyle = TONGUE; c.fill();
      rr(c, x - m * 0.55, y - m * 0.52, m * 1.1, m * 0.32, m * 0.1); c.fillStyle = WHITE; c.fill(); break;
    case 'o': case 'smallo': { const q = r.mouth === 'o' ? 0.5 : 0.3; ell(c, x, y + m * 0.2, m * q, m * q * 1.2); fs(c, MOUTH, w); break; }
    case 'grit':
      rr(c, x - m * 1.05, y - m * 0.32, m * 2.1, m * 0.98, m * 0.36); fs(c, WHITE, w);
      line(c, x - m, y + m * 0.17, x + m, y + m * 0.17, w * 0.6);
      for (let i = -1; i <= 1; i++) line(c, x + i * m * 0.5, y - m * 0.28, x + i * m * 0.5, y + m * 0.62, w * 0.6); break;
    case 'wobble':
      c.beginPath(); c.moveTo(x - m, y + m * 0.2);
      for (let i = 1; i <= 8; i++) c.lineTo(x - m + i * m * 0.25, y + m * 0.2 + (i % 2 ? -1 : 1) * m * 0.17);
      c.stroke(); break;
    case 'tongue':
      c.beginPath(); c.moveTo(x - m * 0.1, y + m * 0.1); c.lineTo(x - m * 0.05, y + m * 1.0); c.arc(x + m * 0.35, y + m * 1.0, m * 0.4, Math.PI, 0, true); c.lineTo(x + m * 0.75, y + m * 0.05); fs(c, TONGUE, w);
      line(c, x + m * 0.35, y + m * 0.25, x + m * 0.35, y + m * 0.95, w * 0.6, '#b8485c');
      c.beginPath(); c.moveTo(x - m, y + m * 0.35); c.quadraticCurveTo(x, y - m * 0.35, x + m, y + m * 0.2); c.lineWidth = w; c.strokeStyle = LINE; c.stroke(); break;
    case 'smug': c.beginPath(); c.moveTo(x - m * 0.7, y + m * 0.25); c.quadraticCurveTo(x + m * 0.4, y + m * 0.5, x + m, y - m * 0.35); c.stroke(); break;
    case 'frown': c.beginPath(); c.arc(x, y + m * 1.0, m * 0.9, Math.PI * 1.2, Math.PI * 1.8); c.stroke(); break;
    case 'cheeks': c.beginPath(); c.arc(x, y + m * 0.1, m * 0.28, 0, TAU); fs(c, MOUTH, w); break;
    default: c.beginPath(); c.arc(x, y - m * 0.55, m, Math.PI * 0.15, Math.PI * 0.85); c.stroke();
  }
}
function bulgeCheek(c, k, r, w, x, y, q) {
  if (r.mouth !== 'cheeks') return;
  ell(c, x, y, q, q * 0.88); fs(c, k.head, w);
  ell(c, x - q * 0.1, y + q * 0.1, q * 0.5, q * 0.36); c.fillStyle = 'rgba(240,110,110,.5)'; c.fill();
}

/* ───────── beaks: hinge at x, y; length l, half thickness h ───────── */
function beak(c, k, r, w, x, y, l, h) {
  const m = r.mouth, gape = m === 'honk' ? 0.62 : m === 'yell' ? 0.5 : m === 'grin' ? 0.34 : m === 'o' || m === 'tongue' ? 0.3 : m === 'smallo' ? 0.16 : m === 'wobble' ? 0.14 : 0;
  const grit = m === 'grit', up = -gape * 0.55, dn = gape * 0.75 + (grit ? 0.14 : 0);
  if (gape > 0.1) { poly(c, [x, y - h * 0.4, x + C(up) * l * 0.85, y + S(up) * l * 0.85, x + C(dn) * l * 0.78, y + S(dn) * l * 0.78, x, y + h * 0.6]); fs(c, MOUTH, w); }
  if (m === 'tongue' || m === 'honk' || m === 'yell' || m === 'grin') {
    const a = (up + dn) / 2 + (m === 'tongue' ? 0.35 : 0.1), q = m === 'tongue' ? 1.25 : 0.72;
    tube(c, x + l * 0.15, y + h * 0.1, x + C(a) * l * q * 0.7, y + S(a) * l * q * 0.6, x + C(a) * l * q, y + S(a) * l * q + h * 0.3, h * 0.5, TONGUE, m === 'tongue' ? w * 0.7 : 0);
  }
  c.save(); c.translate(x, y); c.rotate(dn);
  c.beginPath(); c.moveTo(-h * 0.2, 0); c.lineTo(l * 0.86, -h * 0.05); c.quadraticCurveTo(l * 0.7, h * 0.85, -h * 0.2, h * 0.85); c.closePath(); fs(c, k.beakSh, w); c.restore();
  if (grit) {
    rr(c, x + h * 0.05, y - h * 0.32, l * 0.72, h * 0.72, h * 0.2); fs(c, WHITE, w * 0.8);
    for (let i = 1; i < 5; i++) line(c, x + h * 0.05 + l * 0.144 * i, y - h * 0.3, x + h * 0.05 + l * 0.144 * i, y + h * 0.38, w * 0.6);
  }
  c.save(); c.translate(x, y); c.rotate(up);
  c.beginPath(); c.moveTo(-h * 0.25, -h * 0.95); c.quadraticCurveTo(l * 0.55, -h * 1.05, l, h * 0.08); c.quadraticCurveTo(l * 0.5, h * 0.3, -h * 0.25, h * 0.15); c.closePath(); fs(c, k.beak, w);
  ell(c, l * 0.32, -h * 0.42, h * 0.14, h * 0.1); c.fillStyle = LINE; c.fill(); c.restore();
}

/* ───────── ears ───────── */
/** Long ear, hinged at x, y; a = lean from upright (positive = toward the back). Bends further along. */
function longEar(c, w, x, y, a, l, q, out, inn, bend) {
  c.save(); c.translate(x, y); c.rotate(-a);
  const bx = -bend * l * 0.5;
  c.beginPath(); c.moveTo(-q * 0.6, 0.1); c.bezierCurveTo(-q * 1.35, -l * 0.5, bx - q * 0.9, -l * 1.02, bx, -l); c.bezierCurveTo(bx + q * 1.1, -l * 0.98, q * 1.25, -l * 0.45, q * 0.6, 0.1); c.closePath(); fs(c, out, w);
  c.beginPath(); c.moveTo(-q * 0.1, -0.1); c.bezierCurveTo(-q * 0.6, -l * 0.5, bx - q * 0.3, -l * 0.86, bx, -l * 0.84); c.bezierCurveTo(bx + q * 0.4, -l * 0.8, q * 0.6, -l * 0.4, q * 0.25, -0.1); c.fillStyle = inn; c.fill(); c.restore();
}
function skull(c, k, w, rx, ry, y = 0) {
  ell(c, 0, y, rx, ry); c.fillStyle = k.headSh; c.fill();
  c.save(); c.clip(); ell(c, 0.04, y - ry * 0.16, rx * 1.02, ry); c.fillStyle = k.head; c.fill(); c.restore();
  ell(c, 0, y, rx, ry); c.lineWidth = w; c.strokeStyle = LINE; c.stroke();
}
function blush(c, x, y, q) { ell(c, x, y, q, q * 0.62); c.fillStyle = 'rgba(244,120,120,.42)'; c.fill(); }

export const HEADS = {
  rabbit(c, k, r, w, T) {
    const e = r.ear;
    longEar(c, w, 0.3, -0.72, e * 1.05 - 0.14, 1.62, 0.25, k.headSh, k.pink, e * 0.5);
    longEar(c, w, -0.28, -0.76, e * 1.15 + 0.16, 1.7, 0.27, k.head, k.pink, e * 0.6);
    skull(c, k, w, 1.05, 0.92);
    ell(c, 0.42, 0.36, 0.56, 0.38); c.fillStyle = k.light; c.fill();
    blush(c, -0.32, 0.36, 0.24);
    eyes(c, k, r, w, 0.36, -0.14, 0.4, 0.32, T);
    bulgeCheek(c, k, r, w, 0.08, 0.42, 0.48);
    mouth(c, r, w, 0.55, 0.44, 0.27, T);
    if (r.mouth === 'smile' || r.mouth === 'grin' || r.mouth === 'smug') { rr(c, 0.42, 0.45, 0.27, 0.27, 0.05); fs(c, WHITE, w * 0.7); line(c, 0.555, 0.46, 0.555, 0.7, w * 0.5); }
    ell(c, 0.6, 0.16, 0.13, 0.1); fs(c, k.accent, w * 0.6);
    c.globalAlpha *= 0.5; line(c, 0.0, 0.28, -0.5, 0.18, w * 0.5); line(c, 0.0, 0.38, -0.5, 0.42, w * 0.5); c.globalAlpha *= 2;
  },
  wombat(c, k, r, w, T) {
    const e = r.ear * 0.5;
    for (const [x, a] of [[0.5, 0.3], [-0.62, -0.35]]) { c.save(); c.translate(x, -0.68); c.rotate(a - e); ell(c, 0, -0.1, 0.27, 0.34); fs(c, k.headSh, w); ell(c, 0, -0.08, 0.13, 0.19); c.fillStyle = k.pink; c.fill(); c.restore(); }
    c.beginPath(); c.moveTo(-1.12, 0.12); c.bezierCurveTo(-1.12, -0.95, -0.6, -0.95, 0, -0.93); c.bezierCurveTo(0.7, -0.92, 1.1, -0.55, 1.14, 0.12); c.bezierCurveTo(1.14, 0.85, 0.6, 0.92, 0, 0.9); c.bezierCurveTo(-0.7, 0.92, -1.12, 0.75, -1.12, 0.12); c.closePath(); fs(c, k.head, w);
    ell(c, 0.5, 0.38, 0.6, 0.46); c.fillStyle = k.light; c.fill();
    blush(c, -0.5, 0.36, 0.24);
    eyes(c, k, r, w, 0.36, -0.24, 0.48, 0.28, T);
    bulgeCheek(c, k, r, w, -0.05, 0.42, 0.48);
    mouth(c, r, w, 0.54, 0.52, 0.27, T);
    rr(c, 0.26, -0.02, 0.62, 0.38, 0.18); fs(c, k.accent, w * 0.8);
    ell(c, 0.44, 0.06, 0.1, 0.05, -0.3); c.fillStyle = 'rgba(255,255,255,.45)'; c.fill();
  },
  cow(c, k, r, w, T) {
    const e = r.ear * 0.6;
    for (const s of [1, -1]) {   // horns, then ears sticking out sideways
      c.beginPath(); c.moveTo(s * 0.32, -0.75); c.quadraticCurveTo(s * 0.85, -0.85, s * 0.72, -1.5); c.quadraticCurveTo(s * 1.22, -0.85, s * 0.68, -0.52); c.closePath(); fs(c, k.horn, w);
      c.save(); c.translate(s * 0.86, -0.42); c.rotate(s * (0.25 + (s < 0 ? -e : e) * 0.6)); ell(c, s * 0.32, 0, 0.42, 0.23); fs(c, s > 0 ? k.head : k.accent, w); ell(c, s * 0.34, 0.04, 0.24, 0.11); c.fillStyle = k.pink; c.fill(); c.restore();
    }
    skull(c, k, w, 0.95, 1.0);
    c.save(); ell(c, 0, 0, 0.93, 0.98); c.clip(); ell(c, -0.62, -0.42, 0.66, 0.72, 0.3); c.fillStyle = k.accent; c.fill(); c.restore();
    ell(c, 0, 0, 0.95, 1.0); c.lineWidth = w; c.strokeStyle = LINE; c.stroke();
    ell(c, 0.1, -0.9, 0.3, 0.18, 0.2); fs(c, k.tuft, w * 0.8);
    eyes(c, k, r, w, 0.24, -0.26, 0.42, 0.3, T);
    bulgeCheek(c, k, r, w, -0.25, 0.42, 0.52);
    ell(c, 0.4, 0.5, 0.82, 0.5); fs(c, k.pink, w);
    ell(c, 0.18, 0.28, 0.09, 0.12, 0.3); c.fillStyle = '#a4505c'; c.fill(); ell(c, 0.74, 0.28, 0.09, 0.12, -0.3); c.fill();
    mouth(c, r, w, 0.46, 0.62, 0.3, T);
  },
  bird(c, k, r, w, T) {
    skull(c, k, w, 1.05, 1.02);
    beak(c, k, r, w, 0.82, 0.22, 0.95, 0.3);
    ell(c, 0.92, -0.06, 0.26, 0.19, 0.25); fs(c, WHITE, w * 0.8);   // the white lump every pigeon has
    eyes(c, k, r, w, 0.24, -0.2, 0.42, 0.4, T, '#ff8a2a');
    bulgeCheek(c, k, r, w, 0.2, 0.55, 0.56);
  },
  hippo(c, k, r, w, T) {
    const e = r.ear * 0.4;
    for (const [x, a] of [[0.5, 0.35], [-0.5, -0.35]]) { c.save(); c.translate(x, -0.88); c.rotate(a - e); ell(c, 0, -0.08, 0.17, 0.23); fs(c, k.headSh, w); ell(c, 0, -0.06, 0.08, 0.12); c.fillStyle = k.pink; c.fill(); c.restore(); }
    skull(c, k, w, 0.95, 0.95, -0.04);
    eyes(c, k, r, w, 0.22, -0.42, 0.42, 0.29, T);
    const op = r.mouth === 'yell' || r.mouth === 'honk' ? 0.55 : r.mouth === 'grin' ? 0.36 : r.mouth === 'tongue' || r.mouth === 'o' ? 0.3 : 0;
    if (op) {   // that jaw
      rr(c, -0.35, 0.3 + op, 1.75, 0.68, 0.34); fs(c, k.headSh, w);
      rr(c, -0.22, 0.4, 1.5, 0.3 + op, 0.2); fs(c, MOUTH, w); ell(c, 0.5, 0.62 + op * 0.85, 0.5, 0.16); c.fillStyle = TONGUE; c.fill();
      for (const x of [-0.02, 0.98]) { rr(c, x, 0.5 + op * 0.5, 0.2, 0.36, 0.08); fs(c, WHITE, w * 0.7); }
    }
    ell(c, 0.52, 0.32, 1.02, op ? 0.44 : 0.58); fs(c, k.muzzle, w);
    ell(c, 0.34, 0.02, 0.11, 0.08, -0.2); c.fillStyle = LINE; c.fill(); ell(c, 0.9, 0.05, 0.11, 0.08, 0.2); c.fill();
    if (!op) {
      bulgeCheek(c, k, r, w, -0.15, 0.4, 0.55); mouth(c, r, w, 0.55, 0.45, r.mouth === 'smile' ? 0.55 : 0.42, T);
      if (r.mouth === 'smile' || r.mouth === 'smug') for (const x of [0.18, 0.76]) { rr(c, x, 0.5, 0.18, 0.2, 0.05); fs(c, WHITE, w * 0.7); }
    } else if (r.mouth === 'tongue') { rr(c, 0.55, 0.72, 0.5, 0.95, 0.24); fs(c, TONGUE, w); }
  },
  penguin(c, k, r, w, T) {
    if (r.eyes !== 'pop') for (const a of [-0.35, 0, 0.35]) { c.save(); c.translate(-0.15, -0.9); c.rotate(a - 0.35 - r.ear * 0.4); poly(c, [-0.09, 0.1, 0, -0.38, 0.09, 0.1]); fs(c, k.head, w * 0.7); c.restore(); }
    skull(c, k, w, 1.0, 1.0);
    c.beginPath(); c.moveTo(0.26, -0.34); c.bezierCurveTo(0.05, -0.85, -0.6, -0.55, -0.45, 0.1); c.bezierCurveTo(-0.35, 0.7, 0.1, 0.9, 0.5, 0.78); c.bezierCurveTo(0.95, 0.55, 0.98, 0, 0.88, -0.3); c.bezierCurveTo(0.7, -0.7, 0.4, -0.65, 0.26, -0.34); c.closePath(); c.fillStyle = k.light; c.fill();
    blush(c, -0.14, 0.38, 0.2);
    eyes(c, k, r, w, 0.28, -0.14, 0.36, 0.29, T);
    bulgeCheek(c, { ...k, head: k.light }, r, w, 0.1, 0.5, 0.45);
    beak(c, k, r, w, 0.42, 0.22, 0.82, 0.21);
  },
  goose(c, k, r, w, T) {
    skull(c, k, w, 1.1, 1.0);
    beak(c, k, r, w, 0.72, 0.16, 1.45, 0.44);
    ell(c, 0.8, -0.2, 0.24, 0.24); fs(c, k.beak, w);
    eyes(c, k, r, w, 0.16, -0.28, 0.42, 0.4, T);
    if (r.eyes === 'open' || r.eyes === 'smug' || r.eyes === 'blink') { line(c, -0.72, -0.92, 0.02, -0.52, w * 2.1); line(c, 0.92, -0.92, 0.38, -0.52, w * 2.1); }   // born angry
    bulgeCheek(c, k, r, w, 0.05, 0.55, 0.62);
  },
  elephant(c, k, r, w, T) {
    const e = r.ear, flap = S(T * 3) * 0.04;
    c.save(); c.translate(0.6, -0.25); c.rotate(0.15 - e * 0.2); ell(c, 0.52, 0.02, 0.6, 0.72); fs(c, k.headSh, w); c.restore();   // far ear
    skull(c, k, w, 1.0, 1.0);
    c.save(); c.translate(-0.42, -0.2); c.rotate(-e * 0.45 + flap);
    c.beginPath(); c.moveTo(0.12, -0.55); c.bezierCurveTo(-0.5, -1.25, -1.6, -0.95, -1.5, 0.05); c.bezierCurveTo(-1.45, 0.85, -0.6, 1.15, -0.1, 0.62); c.bezierCurveTo(0.2, 0.3, 0.25, -0.2, 0.12, -0.55); c.closePath(); fs(c, k.head, w);
    c.beginPath(); c.moveTo(-0.12, -0.4); c.bezierCurveTo(-0.5, -0.88, -1.28, -0.7, -1.24, 0.02); c.bezierCurveTo(-1.2, 0.6, -0.6, 0.8, -0.28, 0.42); c.bezierCurveTo(-0.05, 0.2, 0, -0.1, -0.12, -0.4); c.closePath(); c.fillStyle = k.pink; c.fill(); c.restore();
    for (let i = -1; i <= 1; i++) line(c, 0.08 + i * 0.09, -0.92, 0.08 + i * 0.2, -1.22 - (i ? 0 : 0.1), w * 0.8);
    blush(c, -0.05, 0.38, 0.22);
    eyes(c, k, r, w, 0.36, -0.2, 0.42, 0.28, T);
    if (r.mouth !== 'smile') mouth(c, r, w, 0.3, 0.62, 0.27, T); else mouth(c, r, w, 0.2, 0.68, 0.24, T);
    bulgeCheek(c, k, r, w, 0.1, 0.5, 0.5);
    trunk(c, k, r, w, T);
  },
};

function trunk(c, k, r, w, T) {
  const z = S(T * 2.4) * 0.05; let p;
  switch (r.trunk) {
    case 'up': p = [1.65, 0.45, 1.6, -0.3, 1.35, -1.15 + z]; break;
    case 'fwd': case 'blow': p = [1.3, 0.25, 1.7, 0.2, 2.45, 0.12 + z]; break;
    case 'fwd2': p = [1.35, 0.4, 1.55, 0.9, 2.1, 0.62 + z]; break;
    case 'curl': p = [1.5, 0.4, 1.75, 1.05, 1.2, 1.0]; break;
    case 'droop': p = [1.15, 0.5, 1.15, 1.0, 0.95, 1.75]; break;
    default: p = [1.3, 0.5, 1.12, 1.15, 1.5, 1.32 + z];
  }
  const wd = 0.42; c.lineCap = 'butt';
  c.beginPath(); c.moveTo(0.62, 0.2); c.bezierCurveTo(...p); c.lineCap = 'round'; c.lineWidth = wd + w * 2; c.strokeStyle = LINE; c.stroke(); c.lineWidth = wd; c.strokeStyle = k.head; c.stroke();
  ell(c, 0.6, 0.12, 0.3, 0.27); c.fillStyle = k.head; c.fill();
  c.lineWidth = w * 0.55; c.strokeStyle = LINE; c.globalAlpha *= 0.45;
  for (let i = 1; i < 5; i++) {
    const t = 0.18 + i * 0.13, u = 1 - t;
    const x = u * u * u * 0.62 + 3 * u * u * t * p[0] + 3 * u * t * t * p[2] + t * t * t * p[4], y = u * u * u * 0.2 + 3 * u * u * t * p[1] + 3 * u * t * t * p[3] + t * t * t * p[5];
    const dx = u * u * (p[0] - 0.62) + 2 * u * t * (p[2] - p[0]) + t * t * (p[4] - p[2]), dy = u * u * (p[1] - 0.2) + 2 * u * t * (p[3] - p[1]) + t * t * (p[5] - p[3]), l = Math.hypot(dx, dy) || 1;
    c.beginPath(); c.moveTo(x - dy / l * 0.19, y + dx / l * 0.19); c.lineTo(x + dy / l * 0.1, y - dx / l * 0.1); c.stroke();
  }
  c.globalAlpha /= 0.45;
  if (r.trunk === 'blow') { ell(c, p[4] + 0.18, p[5], 0.17, 0.32); fs(c, k.headSh, w); ell(c, p[4] + 0.2, p[5], 0.08, 0.2); c.fillStyle = LINE; c.fill(); }
}
