// Copied from poofighter/js/clay/heads.js and adapted: he may face either way, faces change through a blink, the trunk is on springs.
// Hoods and faces, modelled in head radii: x to our right when he looks at us, y up, z out of the face.
// The hood carries the animal; the face is always the same idea: bare, round, two black eyes, a mouth, no nose.
import { C } from './cast.js';
import { MAT, mixc, turn } from './lumps.js';
const S = Math.sin, K = Math.cos;

/* the face: an egg set into the hood. Its surface, so that eyes and mouth sit on it */
// ex, ey, eb: where the eyes are and how big; m: the mouth's height. Kengo's face is very large, his eyes small, low and wide apart
const FACES = { all: { y: -0.07, z: 0.20, rx: 0.80, ry: 0.72, rz: 0.80, ex: 0.36, ey: -0.05, eb: 0.175, m: -0.40 }, kengo: { y: -0.045, z: 0.18, rx: 0.88, ry: 0.76, rz: 0.83, ex: 0.48, ey: -0.19, eb: 0.138, m: -0.42 } };
const BIG = new Set(['yell', 'wail', 'gape']);
let FACE = FACES.all, MAW = C.maw, TONGUE = C.flush;      // of whoever is being modelled
const on = (x, y, d = 0) => { const u = 1 - (x / FACE.rx) ** 2 - ((y - FACE.y) / FACE.ry) ** 2; return [x, y, FACE.z + FACE.rz * Math.sqrt(Math.max(0.02, u)) + d]; };
const INK = { mat: MAT.eye }, SHINE = { mat: MAT.wet };

function line(k, a, b, c, r, col = C.ink, d = 0.01) { k.coil(on(a[0], a[1], d), on(b[0], b[1], d + 0.03), on(c[0], c[1], d), r, r * 0.9, col, SHINE); }

function eyes(k, r, T) {
  const lx = r.lx * 0.055, ly = r.ly * -0.05, X = FACE.ex, Y = FACE.ey, w = X - 0.36, e = r.eyes;
  const ball = (s, q, dx = 0, dy = 0) => {
    const x = s * X + lx + dx, y = Y + ly + dy, p = on(x, y, -0.02), b = q * FACE.eb, eo = r.eo;
    k.ball(p, [b, b * 1.14 * eo, b * 0.82], C.ink, { mat: MAT.eye, rot: turn(0.1, x * 0.8, 0) }).ball([p[0] - b * 0.34 + lx * 0.4, p[1] + b * 0.46 * eo, p[2] + b * 0.70], b * 0.34 * eo, C.white, SHINE);
    if (q > 1.2) k.ball([p[0] + b * 0.36, p[1] - b * 0.42, p[2] + b * 0.68], b * 0.16, C.white, SHINE);
    return p;
  };
  const gt = (s) => { line(k, [s * (0.53 + w), Y + 0.17], [s * (0.38 + w), Y + 0.07], [s * (0.19 + w), Y - 0.01], 0.055); line(k, [s * (0.52 + w), Y - 0.17], [s * (0.38 + w), Y - 0.08], [s * (0.19 + w), Y - 0.01], 0.055); };
  const arc = (s, h, dy = 0) => line(k, [s * X - 0.17, Y + dy], [s * X, Y + dy + h * r.eo], [s * X + 0.17, Y + dy], 0.052);
  const brow = (s, inn, out, lift = 0.27, thick = 0.062) => line(k, [s * (0.18 + w), Y + lift + inn], [s * (0.36 + w), Y + lift + 0.05 + (inn + out) / 2], [s * (0.56 + w), Y + lift + out], thick, C.ink, 0.035);
  for (const s of [-1, 1]) switch (e) {
    case 'blink': arc(s, -0.10); break;
    case 'squeeze': gt(s); break;
    case 'wince': if (s > 0) gt(s); else ball(s, 1.25, 0, 0.03); break;
    case 'relief': arc(s, -0.2, 0.04); break;
    case 'happy': arc(s, 0.26, -0.06); break;
    case 'asleep': arc(s, -0.13, -0.02); break;
    case 'sob': { arc(s, -0.17, 0.02); brow(s, 0.14, -0.05, 0.24, 0.06); const j = 0.012 * S(T * 21 + s), a = on(s * (0.42 + w), Y - 0.12, 0.0), b = on(s * 0.50, -0.38, 0.03), c = on(s * 0.50, -0.60, 0.04); k.coil(a, [b[0] + j, b[1], b[2]], c, 0.055, 0.085 + 0.012 * S(T * 17 + s), C.sweat, SHINE); break; }
    case 'wide': ball(s, 1.28, 0, 0.03); break;
    case 'bulge': ball(s, 1.62, s * 0.05, 0.05 + 0.02 * S(T * 60 + s)); break;
    case 'pop': { const y = 1.35 + 0.18 * S(T * 9 + s * 2); k.coil([s * 0.30, 0.1, 0.6], [s * 0.34, y * 0.6, 0.8], [s * 0.40, y, 0.85], 0.12, 0.10, r.skin, { k: 0.02 }).ball([s * 0.42, y + 0.25, 0.88], [0.27, 0.86, 0.34], C.ink, INK).ball([s * 0.42 - 0.10, y + 0.62, 1.14], [0.085, 0.26, 0.07], C.white, SHINE); break; }
    case 'angry': ball(s, 1.05, 0, -0.02); brow(s, -0.07, 0.11, 0.2, 0.075); break;
    case 'manic': ball(s, s > 0 ? 1.4 : 1.0, 0, 0.02); brow(s, s > 0 ? 0.08 : -0.05, s > 0 ? 0.13 : 0.06, 0.27); break;
    case 'smug': ball(s, 1.05); k.ball(on(s * X + lx, Y + ly + 0.15, 0.01), [0.23, 0.12, 0.17], r.skin, { k: 0.01 }); line(k, [s * X - 0.2, Y + ly + 0.045], [s * X, Y + ly + 0.055], [s * X + 0.2, Y + ly + 0.045], 0.034, C.ink, 0.10); break;
    case 'sad': ball(s, 1.12, 0, -0.03); brow(s, 0.10, -0.05, 0.22); break;
    case 'dizzy': { const a = 0.13, q = Y + 0.02 * S(T * 8 + s); line(k, [s * X - a, q + a], [s * X, q], [s * X + a, q - a], 0.05); line(k, [s * X - a, q - a], [s * X, q], [s * X + a, q + a], 0.05); break; }
    default: ball(s, 1);
  }
  if (e === 'sad') { const u = (T * 0.6) % 1, p = on(-0.42, -0.28 - u * 0.3, 0.02); k.coil(p, [p[0], p[1] + 0.06, p[2]], [p[0], p[1] + 0.17, p[2]], 0.075, 0.02, C.sweat, SHINE); }
  if (e === 'wide' || e === 'bulge' || (Math.abs(r.brow) > 0.3 && (e === 'open' || e === 'wince'))) for (const s of [-1, 1]) brow(s, e === 'bulge' ? 0.10 : 0.06, -0.01, e === 'open' ? 0.29 : 0.36, 0.05);
}

let MO = 1;   // how far the mouth has got to its new shape
/** A mouth that is really open: dark inside, a tongue, sometimes teeth. */
function maw(k, x, y, w, h, tongue = 1, teeth = 0) {
  const p = on(x, y, -0.05); w *= 0.6 + 0.4 * MO; h *= MO; k.ball(p, [w, h, 0.13], MAW, SHINE);
  if (tongue) k.ball([p[0] + w * 0.05, p[1] - h * 0.5, p[2] + 0.07], [w * 0.62, h * 0.42, 0.10], TONGUE, { mat: MAT.wet, k: 0.01 });
  if (teeth) k.box([p[0], p[1] + h * 0.66, p[2] + 0.075], [w * 0.62, h * 0.2, 0.05], 0.03, C.white, SHINE);
}
/** While somebody talks the mouth is `talk` wide open, whatever face he pulls: r.on is how far he has got from one to the other. */
function chatter(k, r, y) {
  const t = r.talk; MO = Math.min(1, r.on * 2 - 1);
  if (r.how === 'shout') maw(k, 0, y - 0.03, 0.19 + 0.13 * t, 0.05 + 0.27 * t, t > 0.3, t > 0.4);
  else if (r.how === 'whisper') maw(k, 0.02, y + 0.02, 0.065 + 0.035 * t, 0.03 + 0.075 * t, 0);
  else maw(k, 0.02, y, 0.15 + 0.07 * t, 0.035 + 0.165 * t, t > 0.3, t > 0.45);
}
function mouth(k, r, T, id) {
  const y = FACE.m, m = r.mouth; MO = r.mo; if (r.on > 0.5) return chatter(k, r, y);
  switch (m) {
    case 'grin': maw(k, 0.02, y, 0.24, 0.16, 1, 1); break;
    case 'yell': maw(k, 0, y - 0.03, 0.27, 0.24, 1, 1); break;
    case 'gape': maw(k, 0, y - 0.07, 0.19, 0.29, 1, 0); break;
    case 'wail': maw(k, 0, y - 0.05, 0.33 + 0.015 * S(T * 31), 0.25 + 0.03 * S(T * 23), 1, 1); break;
    case 'yuck': { line(k, [-0.22, y - 0.08], [0, y + 0.10], [0.22, y - 0.06], 0.045); const p = on(0.06, y - 0.03, 0.02); k.coil(p, [p[0], p[1] - 0.12, p[2] + 0.13], [p[0] + 0.02, p[1] - 0.27, p[2] + 0.06], 0.08, 0.10, C.pink, SHINE); break; }
    case 'honk': maw(k, 0, y - 0.05, 0.34, 0.28 + 0.02 * S(T * 70), 1, 0); break;
    case 'o': maw(k, 0, y, 0.13, 0.16, 0); break;
    case 'smallo': maw(k, 0.02, y + 0.02, 0.08, 0.09, 0); break;
    case 'grit': {
      const p = on(0, y, -0.01); k.box(p, [0.30, 0.15 * MO, 0.09], 0.10, C.ink, SHINE);
      for (const [i, j] of [[-1, 0.5], [0, 0.5], [1, 0.5], [-1, -0.5], [0, -0.5], [1, -0.5]]) k.box([p[0] + i * 0.165, p[1] + j * 0.115 * MO, p[2] + 0.055], [0.070, 0.048 * MO, 0.055], 0.022, C.white, SHINE);
      break; }
    case 'wobble': for (let i = 0; i < 3; i++) { const x = -0.19 + i * 0.13, u = i % 2 ? -1 : 1; line(k, [x, y], [x + 0.065, y + u * 0.13], [x + 0.13, y], 0.042); } break;
    case 'tongue': { const w = 0.04 * S(T * 14); line(k, [-0.22, y - 0.02], [0, y + 0.1], [0.22, y], 0.045); const p = on(0.1, y + 0.01, 0.02); k.coil(p, [p[0] + 0.02, p[1] - 0.14, p[2] + 0.17], [p[0] + 0.05 + w, p[1] - 0.36, p[2] + 0.08], 0.085, 0.115, C.pink, SHINE); break; }
    case 'puff': k.ring(on(0.02, y + 0.02, 0.0), 0.085, 0.045, r.skin, { k: 0.02 }).ball(on(0.02, y + 0.02, 0.0), [0.055, 0.045, 0.05], C.maw, SHINE); break;      // lips pressed tight on a lot of air
    case 'smug': line(k, [-0.13, y - 0.03], [0.09, y - 0.09], [0.24, y + 0.1], 0.042); break;
    case 'flat': line(k, [-0.17, y - 0.02], [0, y - 0.01], [0.17, y - 0.03], 0.042); break;
    case 'frown': line(k, [-0.19, y - 0.09], [0, y + 0.13], [0.19, y - 0.09], 0.045); break;
    case 'cheeks': { if (id === 'kengo') { const c = 0.5 + 0.5 * S(T * 13); maw(k, 0.02, y + 0.10, 0.27 + 0.14 * c, 0.08 + 0.26 * c, c > 0.25); break; }      // his own way of eating: a great round hole
      const c = 0.5 + 0.5 * S(T * 22);
      for (const s of [-1, 1]) k.ball(on(s * 0.42, y + 0.06, -0.12), [0.29 + 0.05 * (s > 0 ? c : 1 - c), 0.26, 0.27], mixc(r.skin, C.flush, 0.45), { k: 0.09 });
      maw(k, 0.02, y - 0.02, 0.08 + 0.03 * c, 0.07, 0); break; }
    default: line(k, [-0.15, y + 0.04], [0.01, y - 0.12], [0.17, y + 0.04], 0.042);
  }
  if (id === 'rabbit' && (m === 'smile' || m === 'smug' || m === 'grin')) { const p = on(0.03, y - (m === 'grin' ? 0.07 : 0.10), m === 'grin' ? 0.07 : 0.03); for (const s of [-1, 1]) k.box([p[0] + s * 0.062, p[1], p[2]], [0.054, 0.085, 0.04], 0.02, C.white, SHINE); }
}

/** A cap brim of a beak above the face; g = how far it opens. */
function beak(k, col, x, y, z, l, w, g) {
  k.coil([x, y, z], [x, y + 0.06 + g * 0.35, z + l * 0.55], [x, y - 0.08 + g * 0.75, z + l], w, w * 0.36, col, { mat: MAT.matte, k: 0.03 });
  if (g > 0.05) k.coil([x, y - 0.06, z], [x, y - 0.1, z + l * 0.4], [x, y - 0.20, z + l * 0.72], w * 0.8, w * 0.3, col, { mat: MAT.matte, k: 0.03 });
  for (const s of [-1, 1]) k.ball([x + s * w * 0.42, y + w * 0.72 + g * 0.2, z + l * 0.34], w * 0.13, C.ink);
}

/* an ear on a hinge. e: how far it is swept back */
const HOODS = {
  /* antlers like open hands: a stem, a palm, five fingers; under each a small one of three; round ears. They give a little when his head is thrown about */
  kengo(k, L, r) {
    const e = r.ear, bx = r.lagX * 0.012, by = r.lagY * 0.008, A = { k: 0.09 };
    for (const s of [-1, 1]) {
      const P = (x, y, z) => { const u = Math.max(0, y - 0.5); return [s * x + (bx - e * 0.05) * u, y + by * u, z]; };
      const a = s * (-0.45 - e * 0.3 * s); k.ball([s * 1.03, -0.09, 0.03], [0.26, 0.20, 0.12], L.suit, { k: 0.05, rot: turn(0, s * 0.42, a) }).ball([s * 1.06, -0.10, 0.12], [0.15, 0.11, 0.08], L.skin, { k: 0.03, rot: turn(0, s * 0.42, a) });
      for (const [x, y, q] of [[1.24, 0.39, 0.082], [1.36, 0.61, 0.085], [1.27, 0.82, 0.082]]) k.coil(P(0.73, 0.52, 0), P(x - 0.24, y - 0.12, 0.09), P(x, y, 0.09), 0.12, q - 0.015, L.horn, A);
      k.coil(P(0.58, 0.61, -0.06), P(0.76, 1.06, -0.09), P(0.88, 1.42, 0), 0.20, 0.20, L.horn, { k: 0.13 }).ball(P(0.94, 1.67, 0), [0.36, 0.39, 0.17], L.horn, { k: 0.21, rot: turn(0, 0, s * -0.28) });
      for (const [x, y, z, q] of [[0.67, 2.39, 0.09, 0.121], [1.0, 2.64, 0.03, 0.13], [1.36, 2.52, 0, 0.13], [1.61, 2.20, 0.05, 0.124], [1.67, 1.83, 0.12, 0.112]]) k.coil(P(0.94, 1.73, 0), P(0.94 + (x - 0.94) * 0.55, 1.73 + (y - 1.73) * 0.75, z - 0.09), P(x, y, z), 0.145, q - 0.03, L.horn, { k: 0.10 });
    }
  },
  rabbit(k, L, r) {
    const e = r.ear, f = r.lagY * 0.02;
    for (const s of [-1, 1]) {
      const a = s * 0.17 - e * 0.95 + (s > 0 ? 0.05 : -0.04), b = a - e * 0.75 + s * (0.05 - f), x0 = s * 0.33, y0 = 0.72, l = 0.86, z = -0.12 - s * 0.05;
      const x1 = x0 + S(a) * l, y1 = y0 + K(a) * l, x2 = x1 + S(b) * l * 0.82, y2 = y1 + K(b) * l * 0.82;
      k.coil([x0, y0, z], [x1, y1, z], [x2, y2, z + 0.04], 0.16, 0.235, L.suit, { k: 0.08 });
      k.coil([x0 + (x1 - x0) * 0.5, y0 + (y1 - y0) * 0.5, z + 0.155], [x1, y1, z + 0.15], [x2 - S(b) * 0.03, y2 - K(b) * 0.03, z + 0.17], 0.075, 0.135, L.trim, { k: 0.02 });
    }
  },
  wombat(k, L, r) {
    k.box([0, 0.14, -0.10], [0.98, 0.80, 0.72], 0.42, L.suit, { k: 0.12 });
    for (const s of [-1, 1]) k.ball([s * 0.74, 0.90 - Math.abs(r.ear) * 0.08, -0.05], [0.27, 0.27, 0.14], L.suit, { k: 0.06, rot: turn(0, 0, s * -0.4 - r.ear * 0.3) }).ball([s * 0.74, 0.88 - Math.abs(r.ear) * 0.08, 0.06], [0.15, 0.16, 0.08], L.trim, { k: 0.02 });
    k.box([0, 0.80, 0.52], [0.30, 0.15, 0.20], 0.12, L.foot, { k: 0.05 });   // the hood's own snout, worn like a cap badge
  },
  cow(k, L, r) {
    for (const s of [-1, 1]) {
      k.coil([s * 0.42, 0.72, -0.05], [s * 0.86, 0.86, -0.02], [s * 0.78, 1.30, 0.06], 0.16, 0.055, L.horn, { mat: MAT.matte, k: 0.03 });
      const a = -0.25 - r.ear * 0.5 * s; k.ball([s * 1.16, 0.20 - Math.abs(r.ear) * 0.1, -0.12], [0.34, 0.19, 0.12], s < 0 ? L.trim : L.suit, { k: 0.08, rot: turn(0, 0, s * a) }).ball([s * 1.17, 0.19 - Math.abs(r.ear) * 0.1, -0.03], [0.22, 0.10, 0.08], L.skin, { k: 0.02, rot: turn(0, 0, s * a) });
    }
    k.ball([-0.62, 0.40, 0.26], [0.42, 0.50, 0.44], L.trim, { k: 0.03 });
    for (const x of [-0.2, 0, 0.2]) k.coil([x * 0.6, 0.90, 0.2], [x, 1.08, 0.42], [x * 1.5 + 0.04, 0.70, 0.72], 0.13, 0.06, C.choc, { k: 0.05 });
  },
  bird(k, L, r) {
    beak(k, L.horn, 0.02, 0.66, 0.62, 0.62, 0.165, gape(r));
    k.ball([0.02, 0.74, 0.70], [0.2, 0.12, 0.14], C.white, { k: 0.04 });
    for (const x of [-0.16, 0.02, 0.18]) k.coil([x * 0.4, 0.86, -0.2], [x - 0.08, 1.12, -0.3], [x * 1.4 - 0.22 - r.ear * 0.14, 1.26 - Math.abs(x) * 0.6 + r.ear * 0.1, -0.36], 0.10, 0.045, L.trim, { k: 0.05 });
  },
  hippo(k, L, r) {
    // broad at the bottom: jowls, and a snout for a brim
    for (const s of [-1, 1]) {
      k.ball([s * 0.62, -0.42, 0.14], [0.50, 0.44, 0.46], L.suit, { k: 0.18 });
      k.ball([s * 0.35, 0.72, 0.56], [0.33, 0.27, 0.32], L.suit, { k: 0.14 }).ball([s * 0.36, 0.80, 0.84], [0.10, 0.08, 0.10], C.ink, { cut: 1, k: 0.03 });
      k.ball([s * 0.66, 0.90 - Math.abs(r.ear) * 0.05, -0.18], [0.17, 0.21, 0.11], L.suit, { k: 0.05, rot: turn(0, 0, s * -0.35 - r.ear * 0.35) }).ball([s * 0.66, 0.90 - Math.abs(r.ear) * 0.05, -0.09], [0.09, 0.12, 0.07], L.trim, { k: 0.02 });
    }
  },
  penguin(k, L, r) {
    for (const s of [-1, 1]) k.ball([s * 0.40, 0.16, 0.36], [0.45, 0.52, 0.52], L.trim, { k: 0.04 });
    beak(k, L.horn, 0, 0.74, 0.66, 0.55, 0.15, gape(r));
    for (const s of [-1, 1]) for (const u of [0, 1]) k.coil([s * 0.42, 0.72, 0.44], [s * (0.82 + u * 0.06), 0.96 - u * 0.12, 0.24], [s * (1.14 - u * 0.02) - r.ear * 0.10, 0.94 - u * 0.34 - r.ear * 0.05, 0.02], 0.075, 0.04, L.horn, { k: 0.03 });
  },
  goose(k, L, r) {
    beak(k, L.horn, 0, 0.62, 0.60, 0.98, 0.27, gape(r));
    k.ball([0, 0.72, 0.62], [0.24, 0.2, 0.2], L.horn, { k: 0.05, mat: MAT.matte });
  },
  /* a snout for a brim with two teeth, and a row of spikes over the top */
  dino(k, L, r) {
    k.ball([0, 0.66, 0.62], [0.46, 0.24, 0.46], L.suit, { k: 0.12 }); for (const s of [-1, 1]) k.ball([s * 0.18, 0.80, 0.98], [0.06, 0.05, 0.06], C.ink, { cut: 1, k: 0.02 }).coil([s * 0.26, 0.52, 0.92], [s * 0.26, 0.45, 0.96], [s * 0.26, 0.36, 0.96], 0.08, 0.02, C.white, { k: 0.02 }).ball([s * 0.50, 0.84, 0.30], [0.17, 0.17, 0.15], L.suit, { k: 0.06 });
    for (const [y, z, q] of [[1.0, 0.1, 0.17], [0.90, -0.36, 0.19], [0.58, -0.74, 0.17]]) k.coil([0, y - 0.1, z], [-r.ear * 0.04, y + 0.12, z - 0.06], [-r.ear * 0.10, y + 0.32, z - 0.14], q, 0.03, L.horn, { k: 0.05 });
  },
  elephant(k, L, r, T, o) {
    const e = r.ear, flap = 0.10 * S(T * 2.2) + r.lagX * 0.02;
    for (const s of [-1, 1]) {
      const a = s * (0.28 + flap) - e * 0.25, x = s * 1.30, y = 0.10 + Math.abs(e) * 0.12, w = 0.62 * (1 - 0.22 * Math.max(0, e * s));
      k.ball([x, y, -0.34], [w, 0.80, 0.15], L.suit, { k: 0.10, rot: turn(0, s * -0.35, a) }).ball([x + s * 0.03, y - 0.03, -0.22], [w * 0.74, 0.60, 0.13], L.trim, { k: 0.02, rot: turn(0, s * -0.35, a) });
      if (!o.flat) k.coil([s * 0.50, -0.46, 0.62], [s * 0.62, -0.72, 0.84], [s * 0.54, -0.72, 1.16], 0.11, 0.05, L.horn, { mat: MAT.wet, k: 0.04 });
    }
    trunk(k, L, r, T);
  },
};
const gape = (r) => Math.max(r.on > 0.5 ? 0.06 + r.talk * (r.how === 'shout' ? 0.6 : r.how === 'whisper' ? 0.12 : 0.38) : 0, r.on > 0.5 ? 0 : (GAPE[r.mouth] || 0) * r.mo);
const GAPE = { honk: 0.55, gape: 0.5, wail: 0.45, cheeks: 0.08, yell: 0.42, grin: 0.26, o: 0.24, tongue: 0.24, wobble: 0.10, smallo: 0.10, grit: 0.06 };

/** The trunk's four free points in head radii (r.trunk, 12 numbers on springs): from the brow, over the face and off to the side he faces. */
export const TRUNK = {
  rest:  [0.55, 1.30, 0.95, 1.35, 0.95, 1.05, 1.25, -0.25, 1.0, 1.72, -0.30, 0.9],
  fwd:   [0.60, 1.10, 1.0, 1.35, 0.95, 1.1, 1.95, 0.35, 1.0, 2.45, 0.75, 0.9],
  back:  [0.40, 1.20, 1.0, 1.05, 1.25, 1.1, 1.55, 0.75, 1.0, 1.95, 1.15, 0.9],
  up:    [0.45, 1.05, 1.0, 1.35, 0.75, 1.1, 1.35, 1.75, 0.8, 0.95, 2.05, 0.7],
  curl:  [0.55, 1.25, 1.0, 1.40, 1.15, 1.1, 1.45, 0.30, 1.1, 0.95, 0.45, 1.25],
  droop: [0.45, 1.10, 0.95, 1.15, 0.95, 1.05, 1.15, -0.30, 1.0, 1.05, -0.95, 1.0],
};
function trunk(k, L, r, T) {
  const P = r.trunk, w = S(T * 2.6) * 0.06, lag = r.lagX * 0.025, ly = r.lagY * 0.02, pts = [[0, 0.62, 0.62]];
  for (let i = 0; i < 4; i++) pts.push([P[i * 3] + (w + lag) * (i + 1) * 0.4, P[i * 3 + 1] + (S(T * 2.1 + i) * 0.04 + ly * 0.5) * (i + 1) * 0.5, P[i * 3 + 2]]);
  k.rope(pts, 0.27, 0.15, L.suit, { k: 0.12 });
  const e = pts[4], b = pts[3], d = [e[0] - b[0], e[1] - b[1]], l = Math.hypot(d[0], d[1]) || 1; k.ball([e[0] + d[0] / l * 0.12, e[1] + d[1] / l * 0.12, e[2]], [0.075, 0.075, 0.12], L.skin, { k: 0.02 });
}

/** What landed on his head: a dollop, and runs of it down the hood, between and beside the eyes but never over them. */
const RUNS = [[0.06, 0.30, 1, 0.13], [-0.70, -0.30, 1, 0.12], [0.66, -0.08, 1, 0.14], [-0.34, 0.42, 1, 0.10], [0.36, -0.10, -1, 0.14], [-0.40, -0.35, -1, 0.12], [0.93, 0.10, 0, 0.12]];
function dolloped(k, r, T) {
  const g = Math.min(1, r.mess * 1.5), e = 0.35 + 0.65 * g, o = { mat: MAT.wet, k: 0.07 }, w = 0.02 * S(T * 2.3), c = r.mc;
  k.ball([0.03, 0.86, 0.06], [0.70 * e, 0.20 * e, 0.66 * e], c, o);
  if (g > 0.3) k.ball([0.0, 1.02, 0.02], [0.44 * e, 0.19 * e, 0.42 * e], c, o).coil([0.05, 1.10, 0.02], [0.16 + w, 1.26 * (0.8 + 0.2 * e), 0.04], [0.02 + w, 1.24 * (0.8 + 0.2 * e), 0.06], 0.19 * e, 0.05, c, o);
  for (let i = 0; i < RUNS.length; i++) {
    const [x, low, side, q] = RUNS[i], u = Math.min(1, Math.max(0, r.mess * 1.9 - i * 0.14)); if (u < 0.06) continue;
    const y1 = 0.74 + (low - 0.74) * u, z = (y, d) => side * Math.sqrt(Math.max(0.03, 1 - x * x * 0.92 - y * y)) * (side > 0 ? 0.98 : 0.92) + side * d, ym = (0.74 + y1) / 2;
    k.coil([x * 0.8, 0.74, z(0.74, 0.02) * 0.9], [x, ym + 0.05, z(ym, 0.12)], [x, y1, z(y1, 0.05)], q * 0.75, q * (0.8 + 0.25 * u), c, o);
  }
}

export function sculptHead(k, id, L, r, T, o) {
  const own = id === 'kengo'; FACE = own ? FACES.kengo : FACES.all;
  if (own) FACE.ey = -0.19 + (r.mouth === 'cheeks' ? 0.36 : BIG.has(r.mouth) ? 0.16 : 0.24 * Math.min(1, r.puff * 1.6));      // a big mouth or blown cheeks push his low eyes up, as in Flushed
  MAW = own ? C.mawK : C.maw; TONGUE = own ? C.rose : C.flush;
  r.skin = r.red > 0.01 ? mixc(L.skin, C.flush, Math.min(0.8, r.red * 0.9)) : L.skin;
  const long = id === 'goose';
  k.ball([0, 0.03, -0.06], own ? [1, 0.88, 0.85] : long ? [0.98, 0.96, 1.0] : [1, 0.93, 0.90], L.suit, { k: 0.12 });
  HOODS[id](k, L, r, T, o);
  k.ball([0, FACE.y, FACE.z], [FACE.rx, FACE.ry, FACE.rz], r.skin, { k: 0.015 });
  if (!o.flat) k.ring([0, FACE.y + 0.01, FACE.z + 0.13], own ? 0.835 : 0.775, 0.085, id === 'penguin' ? L.trim : L.suit, { k: 0.05 });   // the rolled edge of the hood
  if (r.puff > 0.03) { const u = r.puff; for (const s of [-1, 1]) k.ball(on(s * (own ? 0.55 : 0.46), own ? -0.37 : -0.31, -0.10 + 0.05 * u), own ? [0.17 + 0.12 * u, 0.15 + 0.11 * u, 0.16 + 0.12 * u] : [0.20 + 0.17 * u, 0.18 + 0.15 * u, 0.18 + 0.20 * u], mixc(r.skin, C.flush, 0.45), { k: 0.09 }); }
  else if (r.red > 0.25 || r.eyes === 'happy') for (const s of [-1, 1]) k.ball(on(s * 0.52, -0.27, -0.07), r.red > 0.25 ? [0.22, 0.20, 0.19] : [0.15, 0.10, 0.09], C.flush, { k: r.red > 0.25 ? 0.05 : 0.02 });
  eyes(k, r, T); mouth(k, r, T, id);
  if (r.mess > 0.02) dolloped(k, r, T);
}
