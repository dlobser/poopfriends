// The face every one of them wears: eyes and a mouth, set into the hood, in head radii. From angrypoop/js/figure/heads.js; new here: eyes with
// whites, a muzzle, faces that look straight at the audience. What a face is doing is two words (r.eyes, r.mouth) and a few numbers.
import { C, FACE } from './look.js';
import { MAT, mixc, turn } from './lumps.js';
const S = Math.sin, INK = C.ink, SHINE = { mat: MAT.wet };
export const EYES = ['open', 'blink', 'squeeze', 'wink', 'relief', 'happy', 'wide', 'bulge', 'angry', 'smug', 'sad'];
export const MOUTHS = ['smile', 'grin', 'yell', 'honk', 'o', 'smallo', 'grit', 'smug', 'wobble', 'cheeks', 'tongue', 'frown'];

let lift = 0, MO = 1;                             // a muzzle in the way; how far the mouth has got to its new shape
const on = (x, y, d = 0) => { const u = 1 - (x / FACE.rx) ** 2 - ((y - FACE.y) / FACE.ry) ** 2; let z = FACE.z + FACE.rz * Math.sqrt(Math.max(0.02, u));
  if (lift) { const v = 1 - (x / 0.66) ** 2 - ((y + 0.42) / 0.42) ** 2; if (v > 0) z = Math.max(z, 0.52 + 0.5 * Math.sqrt(v)); } return [x, y, z + d]; };
const line = (k, a, b, c, r, col = INK, d = 0.01) => k.coil(on(a[0], a[1], d), on(b[0], b[1], d + 0.03), on(c[0], c[1], d), r, r * 0.9, col, SHINE);

function eyes(k, L, r) {
  const lx = r.lx * 0.07, ly = r.ly * 0.055, X = 0.33, Y = L.eye === 'white' ? 0.06 : -0.03, e = r.eyes, big = L.eye === 'white';
  const ball = (s, q, dx = 0, dy = 0) => {
    const eo = r.eo;
    if (big) {
      const x = s * X * 0.86 + dx, y = Y + dy, p = on(x, y, -0.08), b = 0.235 * (0.8 + 0.2 * q), px = x + lx * 1.5, py = y + ly * 1.6 - 0.01;
      k.ball(p, [b, b * 1.08 * eo, b * 0.8], C.white, SHINE); const z = p[2] + b * 0.55;
      k.ball([px, py, z], [b * 0.52, b * 0.56 * eo, b * 0.36], INK, { mat: MAT.eye }).ball([px - b * 0.16, py + b * 0.2 * eo, z + b * 0.30], b * 0.15 * eo, C.white, SHINE); return;
    }
    const x = s * X + lx + dx, y = Y + ly + dy, p = on(x, y, -0.02), b = q * 0.19;
    k.ball(p, [b, b * 1.14 * eo, b * 0.82], INK, { mat: MAT.eye, rot: turn(0.1, x * 0.8, 0) }).ball([p[0] - b * 0.34 + lx * 0.4, p[1] + b * 0.46 * eo, p[2] + b * 0.70], b * 0.36 * eo, C.white, SHINE);
  };
  const gt = (s) => { line(k, [s * 0.53, Y + 0.17], [s * 0.38, Y + 0.07], [s * 0.17, Y - 0.01], 0.06); line(k, [s * 0.52, Y - 0.17], [s * 0.38, Y - 0.08], [s * 0.17, Y - 0.01], 0.06); };
  const arc = (s, h, dy = 0) => line(k, [s * X - 0.18, Y + dy], [s * X, Y + dy + h * r.eo], [s * X + 0.18, Y + dy], 0.06);
  const brow = (s, inn, out, up = 0.27, w = 0.066) => { if (big) up += 0.06; line(k, [s * 0.16, Y + up + inn], [s * 0.34, Y + up + 0.05 + (inn + out) / 2], [s * 0.54, Y + up + out], w, L.brow || INK, 0.035); };
  for (const s of [-1, 1]) switch (e) {
    case 'blink': arc(s, -0.10); break;
    case 'squeeze': gt(s); break;
    case 'wink': if (s > 0) arc(s, 0.24, -0.05); else ball(s, 1.2, 0, 0.02); break;
    case 'relief': arc(s, -0.22, 0.05); break;
    case 'happy': arc(s, 0.28, -0.07); break;
    case 'wide': ball(s, 1.28, 0, 0.02); brow(s, 0.06, -0.01, 0.35, 0.05); break;
    case 'bulge': ball(s, 1.62, s * 0.05, 0.04); brow(s, 0.10, -0.01, 0.38, 0.05); break;
    case 'angry': ball(s, 1.08, 0, -0.02); brow(s, -0.07, 0.11, 0.21, 0.08); break;
    case 'smug': ball(s, 1.08); k.ball(on(s * X * (big ? 0.86 : 1) + (big ? 0 : lx), Y + (big ? 0.17 : ly + 0.18), big ? 0.0 : 0.01), [big ? 0.26 : 0.24, 0.13, 0.19], r.skin, { k: 0.01 }); if (!big) line(k, [s * X - 0.2, Y + ly + 0.075], [s * X, Y + ly + 0.09], [s * X + 0.2, Y + ly + 0.075], 0.028, INK, 0.10); break;
    case 'sad': ball(s, 1.12, 0, -0.03); brow(s, 0.10, -0.05, 0.24); break;
    default: ball(s, 1.05);
  }
  if (big && L.bigBrow !== 0 && (e === 'open' || e === 'smug')) for (const s of [-1, 1]) brow(s, 0.05, -0.03, 0.28, 0.045);
}

/** A mouth that is really open: dark inside, a tongue, sometimes teeth. */
function maw(k, x, y, w, h, tongue = 1, teeth = 0) {
  const p = on(x, y, -0.05); w *= 0.6 + 0.4 * MO; h *= MO; k.ball(p, [w, h, 0.13], C.maw, SHINE);
  if (tongue) k.ball([p[0], p[1] - h * 0.5, p[2] + 0.07], [w * 0.62, h * 0.42, 0.10], C.flush, { mat: MAT.wet, k: 0.01 });
  if (teeth) k.box([p[0], p[1] + h * 0.66, p[2] + 0.075], [w * 0.62, h * 0.2, 0.05], 0.03, C.white, SHINE);
}
function mouth(k, L, r, T, id) {
  const y = lift ? -0.52 : -0.40, m = r.mouth; MO = r.mo; if (id === 'duck') return;                 // (he has a beak for that)
  switch (m) {
    case 'grin': maw(k, 0, y, 0.27, 0.18, 1, 1); break;
    case 'yell': maw(k, 0, y - 0.03, 0.29, 0.26, 1, 1); break;
    case 'honk': maw(k, 0, y - 0.05, 0.34, 0.28, 1, 0); break;
    case 'o': maw(k, 0, y, 0.15, 0.18, 0); break;
    case 'smallo': maw(k, 0, y + 0.02, 0.09, 0.10, 0); break;
    case 'grit': {
      const p = on(0, y, -0.01); k.box(p, [0.31, 0.16 * MO, 0.09], 0.10, INK, SHINE);
      for (const [i, j] of [[-1, 0.5], [0, 0.5], [1, 0.5], [-1, -0.5], [0, -0.5], [1, -0.5]]) k.box([p[0] + i * 0.17, p[1] + j * 0.125 * MO, p[2] + 0.055], [0.073, 0.052 * MO, 0.055], 0.022, C.white, SHINE);
      break; }
    case 'wobble': for (let i = 0; i < 3; i++) { const x = -0.19 + i * 0.13, u = i % 2 ? -1 : 1; line(k, [x, y], [x + 0.065, y + u * 0.13], [x + 0.13, y], 0.045); } break;
    case 'tongue': { const w = 0.05 * S(T * 14); line(k, [-0.22, y - 0.02], [0, y + 0.1], [0.22, y], 0.05); const p = on(0.05, y + 0.01, 0.02); k.coil(p, [p[0] + 0.02, p[1] - 0.14, p[2] + 0.17], [p[0] + 0.03 + w, p[1] - 0.36, p[2] + 0.08], 0.09, 0.12, C.pink, SHINE); break; }
    case 'smug': line(k, [-0.14, y - 0.03], [0.09, y - 0.09], [0.25, y + 0.1], 0.05); break;
    case 'frown': line(k, [-0.19, y - 0.09], [0, y + 0.13], [0.19, y - 0.09], 0.05); break;
    case 'cheeks': for (const s of [-1, 1]) k.ball(on(s * 0.42, y + 0.06, -0.12), [0.32, 0.29, 0.29], mixc(r.skin, C.flush, 0.45), { k: 0.09 }); maw(k, 0, y - 0.02, 0.09, 0.08, 0); break;
    default: line(k, [-0.18, y + 0.04], [0.0, y - 0.14], [0.18, y + 0.04], 0.05);
  }
  if (id === 'rabbit' && (m === 'smile' || m === 'smug' || m === 'grin')) { const g = m === 'grin', p = on(0, y - (g ? 0.07 : 0.10), g ? 0.07 : 0.03), w = 0.062; for (const s of [-1, 1]) k.box([p[0] + s * w, p[1], p[2]], [0.054, 0.085, 0.04], 0.02, C.white, SHINE); }
}

/** r.photo: the face is left bare and marked as the place a photograph goes (material `photo`), rim and all. */
export function sculptFace(k, id, L, r, T) {
  r.skin = r.red > 0.01 ? mixc(L.skin, C.flush, Math.min(0.75, r.red * 0.8)) : L.skin; lift = id === 'monkey' && !r.photo ? 1 : 0;
  const mat = r.photo ? MAT.photo : L.film || L.glaze ? MAT.wet : 0;
  k.ball([0, FACE.y, FACE.z], [FACE.rx, FACE.ry, FACE.rz], r.skin, { k: r.photo ? 0.005 : L.rim === false ? 0.06 : 0.015, mat });
  if (L.rim !== false || r.photo) k.ring([0, FACE.y + 0.01, FACE.z + 0.13], 0.775, 0.085, id === 'penguin' ? C.white : L.suit, { k: 0.05, mat: L.film || L.glaze ? MAT.wet : 0 });   // the rolled edge of the hood
  if (r.photo) return;
  if (r.red > 0.25 || r.eyes === 'happy' || L.film) for (const s of [-1, 1]) k.ball(on(s * 0.54, -0.27, -0.07), r.red > 0.25 ? [0.22, 0.20, 0.19] : [0.15, 0.10, 0.09], C.flush, { k: r.red > 0.25 ? 0.05 : 0.02 });
  eyes(k, L, r); mouth(k, L, r, T, id);
}
