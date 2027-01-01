// Hoods and faces, second version. Modelled in head radii (half the head's HEIGHT is 1): x to our right when he looks at us, y up, z out of the face.
// The hood carries the animal; the face is a bare oval let into it, with a groove round it: two small black beads wide apart, a mouth low between them, no nose.
// The cow and the goose have no hood: the face is on the head itself. The first version is in ../figure-v1/.
import { C, LOOK } from './cast.js';
import { MAT, mixc, turn, qrot } from './lumps.js';
const S = Math.sin, K = Math.cos;

/* The face. x y: half its size, at: its middle's height. ex ey eb: the eyes, how far apart, how high, how big. my: the mouth's height; w d t: his own smile, half as wide, how deep, how thick;
   big: other mouths and brows, over their size in the first version. eyes, mouth: what he has when a pose says 'open' and 'smile'. bare: no oval. */
const FACES = {
  wombat:   { x: 1.10, y: 0.62, at: -0.30, ex: 0.64, ey: -0.22, eb: 0.17, my: -0.52, w: 0.36, d: 0.15, t: 0.078, big: 1.25, eyes: 'pill' },
  cow:      { x: 1.02, y: 0.80, at: -0.16, ex: 0.635, ey: -0.16, eb: 0.185, my: -0.50, w: 0.42, d: 0.10, t: 0.078, big: 1.2, mouth: 'buck' },
  bird:     { x: 0.97, y: 0.68, at: -0.21, ex: 0.56, ey: -0.15, eb: 0.19, my: -0.47, w: 0.36, d: 0.12, t: 0.078, big: 1.2 },
  hippo:    { x: 0.85, y: 0.56, at: -0.26, ex: 0.49, ey: -0.29, eb: 0.155, my: -0.60, w: 0.27, d: 0.05, t: 0.078, big: 1.0, eyes: 'lids', mouth: 'smirk' },
  rabbit:   { x: 1.27, y: 0.71, at: -0.15, ex: 0.755, ey: -0.04, eb: 0.21, my: -0.36, w: 0.44, d: 0.13, t: 0.078, big: 1.3 },
  elephant: { x: 1.20, y: 0.70, at: -0.08, ex: 0.79, ey: -0.02, eb: 0.20, my: -0.38, w: 0.48, d: 0.14, t: 0.078, big: 1.3 },
  penguin:  { x: 0.95, y: 0.72, at: -0.13, ex: 0.54, ey: 0.02, eb: 0.205, my: -0.46, w: 0.30, d: 0.10, t: 0.078, big: 1.15, mouth: 'oh' },
  goose:    { x: 1.02, y: 0.98, at: 0.0, ex: 0.575, ey: 0.16, eb: 0.225, my: -0.30, w: 0.33, d: 0.10, t: 0.078, big: 1.3, mouth: 'laugh', bare: true },
  kengo:    { x: 1.20, y: 0.78, at: -0.09, ex: 0.76, ey: -0.04, eb: 0.20, my: -0.54, w: 0.34, d: 0.08, t: 0.078, big: 1.25, mouth: 'lick' },
};
/* The oval leans with the front of the hood: worked out once, so that its rim lies in the hood's own surface and its middle stands a little out of it. */
for (const id in FACES) {
  const F = FACES[id], { wide, deep } = LOOK[id];
  if (F.bare) { Object.assign(F, { c: [0, 0, 0], r: [wide, 1, deep], tilt: 0 }); continue; }
  const skin = (y) => deep * Math.sqrt(Math.max(0.05, 1 - y * y)), z1 = skin(F.at + F.y), z0 = skin(F.at - F.y), z = (z0 + z1) / 2;
  Object.assign(F, { c: [0, F.at, z], tilt: Math.atan2(z1 - z0, 2 * F.y), r: [F.x, Math.hypot(F.y, (z1 - z0) / 2), Math.max(0.34, skin(F.at) - z + 0.09)] });
}
for (const id in FACES) { const F = FACES[id]; F.rot = turn(F.tilt, 0, 0); F.co = K(F.tilt); F.si = S(F.tilt); }
/** How high everybody's mouth is and how far from its middle a microphone should stop, in head radii. */
export const LIPS = Object.fromEntries(Object.entries(FACES).map(([id, f]) => [id, [f.my, f.big * (f.bare ? 0.46 : 0.34)]]));
let F = FACES.wombat, L = null;      // of whoever is being modelled

/** The face's surface, so that eyes and mouth sit on it. */
const on = (x, y, d = 0) => {
  const [rx, ry, rz] = F.r, e = y - F.c[1], { co, si } = F, u = Math.min(0.97, Math.abs(x) / rx), A = (si / ry) ** 2 + (co / rz) ** 2, B = e * co * si / ry ** 2 - e * si * co / rz ** 2, Q = u * u + (e * co / ry) ** 2 + (e * si / rz) ** 2 - 1;
  return [x, y, F.c[2] + (Math.sqrt(Math.max(0.0004, B * B - A * Q)) - B) / A + d];
};
/** The same, as a little frame lying on the face: at(right, up, out) of it, and which way it looks. What is flat (teeth, lids, an open mouth) must lie on the slope it is on. */
const spot = (x, y) => {
  const p = on(x, y), [rx, ry, rz] = F.r, { co, si } = F, e = p[1] - F.c[1], g = p[2] - F.c[2], b = (e * co + g * si) / ry ** 2, c = (g * co - e * si) / rz ** 2, a = p[0] / rx ** 2, ny = b * co - c * si, nz = b * si + c * co, l = Math.hypot(a, ny, nz) || 1;
  const o = turn(-Math.asin(ny / l), Math.atan2(a, nz), 0); return { o, at: (dx, dy, dz) => { const v = qrot(o, dx, dy, dz); return [p[0] + v[0], p[1] + v[1], p[2] + v[2]]; } };
};
const INK = { mat: MAT.eye }, SHINE = { mat: MAT.wet }, FLAT = { mat: MAT.matte };
function line(k, a, b, c, r, col = C.ink, d = 0.0) { k.coil(on(a[0], a[1], d), on(b[0], b[1], d + 0.03), on(c[0], c[1], d), r, r * 0.95, col, FLAT); }

function eyes(k, r, T) {
  const n = F.big, lx = r.lx * 0.055, ly = r.ly * -0.05, X = F.ex, Y = F.ey, e = r.eyes === 'open' && F.eyes ? F.eyes : r.eyes, t = F.t * 0.95;
  const ball = (s, q, dx = 0, dy = 0) => {
    const x = s * X + lx + dx, y = Y + ly + dy, p = on(x, y, -0.04), b = q * F.eb, eo = r.eo;
    k.ball(p, [b * 1.03, b * 1.02 * eo, b * 0.85], C.ink, INK).ball([p[0] - b * 0.26 + lx * 0.4, p[1] + b * 0.42 * eo, p[2] + b * 0.70], b * 0.22 * eo, C.white, SHINE);
    if (q > 1.2) k.ball([p[0] + b * 0.36, p[1] - b * 0.42, p[2] + b * 0.68], b * 0.14, C.white, SHINE);
    return p;
  };
  const gt = (s) => { const a = 0.17 * n; line(k, [s * (X + a), Y + a], [s * (X + 0.02), Y + a * 0.4], [s * (X - a), Y - 0.01], t); line(k, [s * (X + a), Y - a], [s * (X + 0.02), Y - a * 0.5], [s * (X - a), Y - 0.01], t); };
  const arc = (s, h, dy = 0) => line(k, [s * X - 0.18 * n, Y + dy], [s * X, Y + dy + h * n * r.eo], [s * X + 0.18 * n, Y + dy], t);
  const brow = (s, inn, out, lift = 0.27, w = 0.062) => line(k, [s * (X - 0.18 * n), Y + (lift + inn) * n], [s * X, Y + (lift + 0.05 + (inn + out) / 2) * n], [s * (X + 0.20 * n), Y + (lift + out) * n], w * n, C.ink, 0.03);
  for (const s of [-1, 1]) switch (e) {
    case 'pill': line(k, [s * (X - 0.145), Y + 0.025 + ly], [s * X, Y + 0.035 + ly], [s * (X + 0.145), Y - 0.015 + ly], 0.098); break;      // shut, and content: the bear's own
    case 'lids': {      // half shut under a straight lid that comes down to the middle: the hippo's own
      ball(s, 0.96, 0, -0.035);
      line(k, [s * (X - 0.19), Y + ly + 0.055], [s * X, Y + ly + 0.075], [s * (X + 0.21), Y + ly + 0.105], 0.056, C.ink, 0.05); break; }
    case 'blink': arc(s, F.eyes === 'pill' ? 0.0 : -0.10); break;
    case 'squeeze': gt(s); break;
    case 'wince': if (s > 0) gt(s); else ball(s, 1.25, 0, 0.03); break;
    case 'relief': arc(s, -0.2, 0.04); break;
    case 'happy': arc(s, 0.26, -0.06); break;
    case 'asleep': arc(s, -0.13, -0.02); break;
    case 'sob': { arc(s, -0.17, 0.02); brow(s, 0.14, -0.05, 0.20, 0.055); const w = 0.012 * S(T * 21 + s), a = on(s * (X + 0.05), Y - 0.12, 0.0), b = on(s * (X + 0.09), Y - 0.30, 0.03), c = on(s * (X + 0.09), Y - 0.46, 0.04); k.coil(a, [b[0] + w, b[1], b[2]], c, 0.055, 0.085 + 0.012 * S(T * 17 + s), C.sweat, SHINE); break; }
    case 'wide': ball(s, 1.28, 0, 0.03); break;
    case 'bulge': ball(s, 1.55, s * 0.03, 0.04 + 0.02 * S(T * 60 + s)); break;
    case 'pop': { const y = 1.35 + 0.18 * S(T * 9 + s * 2); k.coil([s * 0.30, 0.1, 0.6], [s * 0.34, y * 0.6, 0.8], [s * 0.40, y, 0.85], 0.12, 0.10, r.skin, { k: 0.02 }).ball([s * 0.42, y + 0.25, 0.88], [0.27, 0.86, 0.34], C.ink, INK).ball([s * 0.42 - 0.10, y + 0.62, 1.14], [0.085, 0.26, 0.07], C.white, SHINE); break; }
    case 'angry': ball(s, 1.05, 0, -0.02); brow(s, -0.09, 0.08, 0.19, 0.062); break;
    case 'manic': ball(s, s > 0 ? 1.35 : 1.0, 0, 0.02); brow(s, s > 0 ? 0.06 : -0.05, s > 0 ? 0.11 : 0.05, 0.25, 0.055); break;
    case 'smug': { const b = F.eb; ball(s, 1.05); const q = spot(s * X + lx, Y + ly + b * 0.9); k.ball(q.at(0, 0, 0), [b * 1.4, b * 0.66, b * 0.72], r.skin, { k: 0.01, rot: q.o }); line(k, [s * X - b * 1.25, Y + ly + b * 0.30], [s * X, Y + ly + b * 0.36], [s * X + b * 1.25, Y + ly + b * 0.30], 0.040, C.ink, 0.07); break; }
    case 'sad': ball(s, 1.12, 0, -0.03); brow(s, 0.10, -0.05, 0.20, 0.052); break;
    case 'dizzy': { const a = 0.14 * n, q = Y + 0.02 * S(T * 8 + s); line(k, [s * X - a, q + a], [s * X, q], [s * X + a, q - a], t * 0.9); line(k, [s * X - a, q - a], [s * X, q], [s * X + a, q + a], t * 0.9); break; }
    default: ball(s, 1);
  }
  if (e === 'sad') { const u = (T * 0.6) % 1, p = on(-X - 0.04, Y - 0.22 - u * 0.25, 0.02); k.coil(p, [p[0], p[1] + 0.06, p[2]], [p[0], p[1] + 0.17, p[2]], 0.075, 0.02, C.sweat, SHINE); }
  if (e === 'wide' || e === 'bulge' || (Math.abs(r.brow) > 0.3 && (r.eyes === 'open' || e === 'wince') && e !== 'lids')) for (const s of [-1, 1]) brow(s, e === 'bulge' ? 0.10 : 0.06, -0.01, e === 'open' ? 0.24 : e === 'pill' ? 0.20 : 0.31, 0.045);
}

let MO = 1;   // how far the mouth has got to its new shape
/** A mouth that is really open: dark inside, a tongue, sometimes teeth. */
function maw(k, x, y, w, h, tongue = 1, teeth = 0) {
  const q = spot(x, y); w *= 0.6 + 0.4 * MO; h *= MO; k.ball(q.at(0, 0, -0.03), [w, h, 0.11], C.maw, { ...SHINE, rot: q.o });
  if (tongue) k.ball(q.at(w * 0.05, h * -0.46, 0.035), [w * 0.60, h * 0.42, 0.085], C.tongue, { mat: MAT.wet, k: 0.01, rot: q.o });
  if (teeth) k.box(q.at(0, h * 0.62, 0.05), [w * 0.60, h * 0.2, 0.05], 0.03, C.white, { ...SHINE, rot: q.o });
}
/** Laughing out loud: straight along the top, corners up, round below. buck: two big teeth in it instead of the tongue. */
function laugh(k, x, y, w, h, buck = 0) {
  h *= 0.35 + 0.65 * MO; const q = spot(x, y - h * 0.10), t = Math.min(0.07, h * 0.3), o = { mat: MAT.matte, k: 0.05, rot: q.o };
  k.ball(q.at(0, h * 0.06, -0.025), [w * 0.74, h * 0.36, 0.095], C.ink, o).coil(q.at(-w * 0.94, h * 0.36, -0.02), q.at(0, h * 0.24, 0.0), q.at(w * 0.94, h * 0.36, -0.02), t * 0.8, t * 0.8, C.ink, o).coil(q.at(-w * 0.94, h * 0.36, -0.02), q.at(0, h * -1.15, 0.0), q.at(w * 0.94, h * 0.36, -0.02), t, t, C.ink, o);
  if (buck) for (const s of [-1, 1]) k.box(q.at(s * w * 0.20, h * 0.02, 0.075), [w * 0.18, h * 0.25, 0.045], 0.03, C.white, { ...SHINE, rot: q.o });
  else k.ball(q.at(0, h * -0.20, 0.05), [w * 0.48, h * 0.21, 0.065], C.tongue, { mat: MAT.wet, k: 0.01, rot: q.o });
}
/** While somebody talks the mouth is `talk` wide open, whatever face he pulls: r.on is how far he has got from one to the other. */
function chatter(k, r, y) {
  const t = r.talk, n = F.big; MO = Math.min(1, r.on * 2 - 1);
  if (r.how === 'sing' || r.how === 'croon' || r.how === 'belt') {      // made to be read from the back of the hall: dark, tall, and as big as the face has room for
    const [w0, w1, h0, h1] = r.how === 'belt' ? [0.17, 0.21, 0.06, 0.42] : r.how === 'croon' ? [0.11, 0.05, 0.04, 0.25] : [0.16, 0.18, 0.045, 0.345], q = F.bare ? 1.15 : 1, floor = F.bare ? -0.80 : F.at - F.y + 0.03, h = Math.min((h0 + h1 * t) * n * q, (F.ey + 0.02 - floor) / 2);
    return maw(k, 0, Math.max(y, floor + h), Math.min((w0 + w1 * t) * n * q, F.ex * (h > 0.3 ? 0.80 : 1)), h, t > 0.3, t > 0.5 && r.how !== 'croon');
  }
  if (r.how === 'shout') maw(k, 0, y - 0.03, (0.19 + 0.13 * t) * n, (0.05 + 0.24 * t) * n, t > 0.3, t > 0.4);
  else if (r.how === 'whisper') maw(k, 0.02, y + 0.02, (0.065 + 0.035 * t) * n, (0.03 + 0.075 * t) * n, 0);
  else maw(k, 0.02, y, (0.15 + 0.07 * t) * n, (0.035 + 0.145 * t) * n, t > 0.3, t > 0.45);
}
function mouth(k, r, T, id) {
  const y = F.my, n = F.big, t = F.t, m = r.mouth === 'smile' && F.mouth ? F.mouth : r.mouth; MO = r.mo; if (r.on > 0.5) return chatter(k, r, y);
  switch (m) {
    case 'buck': laugh(k, 0.02, y, F.w, 0.38, 1); break;
    case 'laugh': laugh(k, 0, y, F.w, 0.54); break;
    case 'grin': if (id === 'cow') laugh(k, 0.02, y, F.w, 0.34, 1); else laugh(k, 0.02, y, Math.max(0.30, F.w * 0.95), 0.27 * n); break;
    case 'oh': { const q = spot(0, y); k.ball(q.at(0, 0, -0.02), [0.19, 0.30 * (0.4 + 0.6 * MO), 0.10], C.ink, { ...FLAT, rot: q.o }).ball(q.at(0, -0.12 * MO, 0.035), [0.10, 0.12 * MO, 0.075], C.tongue, { mat: MAT.wet, rot: q.o }); break; }
    case 'smirk': line(k, [-F.w, y + 0.045], [0.06, y - 0.12], [F.w, y + 0.13], t); break;
    case 'lick': {      // a smile with the tongue out at the corner
      line(k, [-0.24, y - 0.0], [0.08, y - 0.13], [0.33, y + 0.02], t); const q = spot(0.45, y + 0.09), w = 0.02 * S(T * 2.7);
      k.ball(q.at(0, 0, -0.01), [0.18, 0.20, 0.10], C.ink, { ...FLAT, rot: q.o }).ball(q.at(0, -0.02 + w * 0.5, 0.05), [0.095, 0.125, 0.075], C.tongue, { ...SHINE, rot: q.o }); break; }
    case 'yell': maw(k, 0, y - 0.02, 0.27 * n, 0.22 * n, 1, 1); break;
    case 'gape': maw(k, 0, y - 0.04, 0.19 * n, 0.25 * n, 1, 0); break;
    case 'wail': maw(k, 0, y - 0.03, (0.33 + 0.015 * S(T * 31)) * n, (0.22 + 0.03 * S(T * 23)) * n, 1, 1); break;
    case 'yuck': { line(k, [-0.22 * n, y - 0.08], [0, y + 0.10], [0.22 * n, y - 0.06], t); const p = on(0.06, y - 0.03, 0.02); k.coil(p, [p[0], p[1] - 0.12, p[2] + 0.13], [p[0] + 0.02, p[1] - 0.27, p[2] + 0.06], 0.08, 0.10, C.tongue, SHINE); break; }
    case 'honk': maw(k, 0, y - 0.03, 0.34 * n, (0.25 + 0.02 * S(T * 70)) * n, 1, 0); break;
    case 'o': maw(k, 0, y, 0.13 * n, 0.16 * n, 0); break;
    case 'smallo': maw(k, 0.02, y + 0.02, 0.08 * n, 0.09 * n, 0); break;
    case 'grit': {
      const p = on(0, y, -0.01); k.box(p, [0.30 * n, 0.15 * n * MO, 0.09], 0.10, C.ink, SHINE);
      for (const [i, j] of [[-1, 0.5], [0, 0.5], [1, 0.5], [-1, -0.5], [0, -0.5], [1, -0.5]]) k.box([p[0] + i * 0.165 * n, p[1] + j * 0.115 * n * MO, p[2] + 0.055], [0.070 * n, 0.048 * n * MO, 0.055], 0.022, C.white, SHINE);
      break; }
    case 'wobble': for (let i = 0; i < 3; i++) { const x = (-0.19 + i * 0.13) * n, u = i % 2 ? -1 : 1, w = 0.13 * n; line(k, [x, y], [x + w / 2, y + u * w], [x + w, y], t * 0.8); } break;
    case 'tongue': { const w = 0.04 * S(T * 14); line(k, [-0.22 * n, y - 0.02], [0, y + 0.1], [0.22 * n, y], t); const p = on(0.1, y + 0.01, 0.02); k.coil(p, [p[0] + 0.02, p[1] - 0.14, p[2] + 0.17], [p[0] + 0.05 + w, p[1] - 0.36, p[2] + 0.08], 0.085, 0.115, C.tongue, SHINE); break; }
    case 'puff': k.ring(on(0.02, y + 0.02, 0.0), 0.10, 0.05, r.skin, { k: 0.02 }).ball(on(0.02, y + 0.02, 0.0), [0.065, 0.055, 0.05], C.maw, SHINE); break;      // lips pressed tight on a lot of air
    case 'smug': line(k, [-0.17 * n, y - 0.02], [0.08 * n, y - 0.10], [0.24 * n, y + 0.1], t); break;
    case 'flat': line(k, [-0.19 * n, y - 0.02], [0, y - 0.01], [0.19 * n, y - 0.03], t); break;
    case 'frown': line(k, [-0.21 * n, y - 0.09], [0, y + 0.13], [0.21 * n, y - 0.09], t); break;
    case 'cheeks': { const c = 0.5 + 0.5 * S(T * 22);
      for (const s of [-1, 1]) k.ball(on(s * 0.42 * n, y + 0.06, -0.12), [0.29 + 0.05 * (s > 0 ? c : 1 - c), 0.24, 0.27], mixc(r.skin, C.flush, 0.45), { k: 0.09 });
      maw(k, 0.02, y - 0.02, 0.10 + 0.03 * c, 0.08, 0); break; }
    default: line(k, [-F.w, y + F.d * 0.6], [0.01, y - F.d * 1.5], [F.w, y + F.d * 0.6], t);
  }
  if (id === 'rabbit' && (m === 'smile' || m === 'smug')) { const q = spot(0.03, y - (m === 'smile' ? F.d * 1.05 : 0.16) - 0.08); for (const s of [-1, 1]) k.box(q.at(s * 0.108, 0, 0.035), [0.103, 0.125, 0.055], 0.035, C.white, { ...SHINE, rot: q.o }); }
}

/** A flat round ear: a dish with its bottom in another colour. The first lumps of the head, because hollowing takes away whatever is there already. */
function dish(k, x, y, z, R, q, a, yaw, thick = 0.17) {
  const o = turn(0, yaw, a), n = [S(yaw), 0, K(yaw)], p = (d) => [x + n[0] * d, y, z + n[2] * d];
  k.ball([x, y, z], [R, R, thick * 1.35], L.suit, { k: 0.02, rot: o }).ball(p(thick * 1.25), [q + 0.035, q + 0.035, thick * 0.9], L.groove, { cut: 1, k: 0.02, rot: o }).ball(p(thick * 0.62), [q, q, thick * 0.62], L.trim, { k: 0.01, rot: o });
}
/* Before the hood: what is hollowed out. e: how far the ears are swept back */
const EARS = {
  wombat(k, r) { for (const s of [-1, 1]) dish(k, s * 1.07 - r.ear * 0.05, 0.85 - Math.abs(r.ear) * 0.10, -0.10, 0.47, 0.25, s * -0.4 - r.ear * 0.3, s * 0.12); },
  hippo(k, r) { for (const s of [-1, 1]) dish(k, s * 0.92 - r.ear * 0.05, 0.92 - Math.abs(r.ear) * 0.08, -0.12, 0.35, 0.18, s * -0.35 - r.ear * 0.35, s * 0.12, 0.15); },
  elephant(k, r, T) {
    const e = r.ear, flap = 0.10 * S(T * 2.2) + r.lagX * 0.02;
    for (const s of [-1, 1]) { const w = 1 - 0.18 * Math.max(0, e * s); dish(k, s * (1.76 * w - 0.03), 0.40 + Math.abs(e) * 0.10, -0.30, 1.32 * w, 1.10 * w, 0, s * (-0.12 - flap) - e * 0.20, 0.17); }
  },
};
/* And after it: what stands on it. */
const HOODS = {
  rabbit(k, r) {
    const e = r.ear, f = r.lagY * 0.02;
    for (const s of [-1, 1]) {
      const a = s * 0.33 - e * 0.85, b = a - e * 0.75 + s * (0.02 - f), x0 = s * 0.74, y0 = 0.70, l = 1.08, z = -0.10, x1 = x0 + S(a) * l, y1 = y0 + K(a) * l, x2 = x1 + S(b) * l, y2 = y1 + K(b) * l;
      k.coil([x0, y0, z], [x1, y1, z], [x2, y2, z], 0.35, 0.47, L.suit, { k: 0.05 });
      k.coil([x0 + (x1 - x0) * 0.42, y0 + (y1 - y0) * 0.42, z + 0.235], [x1, y1, z + 0.250], [x2 - S(b) * 0.04, y2 - K(b) * 0.04, z + 0.285], 0.215, 0.295, L.trim, { k: 0.012 });
    }
  },
  wombat(k) { k.ball([0.02, 0.80, 0.52], [0.56, 0.29, 0.26], L.horn, { k: 0.01, rot: turn(-0.80, 0, 0) }); },      // the hood's own nose, worn like a cap badge
  cow(k, r) {
    for (const s of [-1, 1]) {
      k.coil([s * 0.62, 0.72, -0.02], [s * 1.06, 0.88, 0.0], [s * 0.92, 1.24, 0.06], 0.19, 0.105, L.horn, { mat: MAT.matte, k: 0.02 });
      const a = s * (0.22 - Math.abs(r.ear) * 0.25) - r.ear * 0.3, o = turn(0, s * 0.15, a), y = 0.22 - Math.abs(r.ear) * 0.1;
      k.ball([s * 1.46, y + s * a * 0.45, -0.10], [0.56, 0.29, 0.17], L.suit, { k: 0.05, rot: o }).ball([s * 1.46, y + s * a * 0.45 - 0.02, 0.035], [0.36, 0.155, 0.075], C.inner, { k: 0.012, rot: o });
    }
    k.ball([-0.68, 0.42, 0.34], [0.42, 0.76, 0.70], L.trim, { k: 0.012, rot: turn(0, 0, -0.30) });
    for (const [x, u] of [[-0.20, -0.06], [0.04, 0.0], [0.27, 0.05]]) k.coil([x * 0.8 + 0.02, 0.98, 0.10], [x + 0.04, 1.10, 0.42], [x * 1.15 + 0.08 + u, 0.80, 0.70], 0.135, 0.125, C.tuft, { k: 0.025 });
  },
  bird(k, r) {
    const e = r.ear * 0.25;
    for (const [x, y, w] of [[-0.44, 1.44, 0.225], [0.44, 1.44, 0.225], [0.0, 1.72, 0.27]]) k.coil([x * 0.15, 0.92, 0.16], [x * 0.55 - e * 0.3, 0.92 + (y - 0.92) * 0.45, 0.16], [x - e, y - Math.abs(e) * 0.1, 0.12], 0.10, w, L.trim, { k: 0.02 });
    k.ball([0.01, 0.86, 0.56], 0.30, L.horn, { k: 0.01 });
  },
  hippo(k, r) {
    // the snout for a cap, and a lappet down either side of the face
    const w = r.lagX * 0.012, h = r.lagY * 0.012;
    for (const s of [-1, 1]) k.coil([s * 0.68, 0.62, -0.02], [s * 1.02 + w * 0.5, 0.30, 0.10], [s * 1.22 + w, -0.60 + h, 0.16], 0.36, 0.435, L.suit, { k: 0.08 });
    k.coil([-0.52, 0.46, 0.78], [0, 0.44, 1.14], [0.52, 0.46, 0.78], 0.40, 0.40, L.suit, { k: 0.05 }).ball([0, 0.70, 0.30], [0.74, 0.34, 0.74], L.suit, { k: 0.12 });
    for (const s of [-1, 1]) { const o = turn(-0.50, s * 0.32, 0); k.ring([s * 0.48, 0.66, 1.16], 0.165, 0.060, L.suit, { k: 0.02, rot: o }).ball([s * 0.48, 0.66, 1.16], [0.115, 0.115, 0.14], L.dark, { k: 0.01, rot: o }); }
  },
  penguin(k, r) { for (const s of [-1, 1]) for (const [x, y, c] of [[1.12, 1.24, 1.26], [1.08, 0.90, 1.04]]) k.coil([s * 0.36, 0.86, 0.36], [s * 0.66, c, 0.36], [s * x - r.ear * 0.10, y - Math.abs(r.ear) * 0.08, 0.26], 0.125, 0.095, L.horn, { k: 0.03 }); },
  goose(k) { k.ball([0, 0.70, 0.66], [0.35, 0.30, 0.24], L.horn, { k: 0.01, rot: turn(-0.75, 0, 0) }); },
  elephant(k, r, T) {
    for (const s of [-1, 1]) k.coil([s * 0.66, -0.52, 0.92], [s * 0.70, -0.64, 1.08], [s * 0.72, -0.78, 1.06], 0.150, 0.165, L.horn, { k: 0.015 });
  },
  /* antlers like open hands: a stem, a palm, four fingers; three fins on each side of the face. They give a little when his head is thrown about */
  kengo(k, r) {
    const e = r.ear, bx = r.lagX * 0.012, by = r.lagY * 0.008;
    for (const s of [-1, 1]) {
      const P = (x, y, z) => { const u = Math.max(0, y - 0.6); return [s * x + (bx - e * 0.10) * u, y + by * u, z]; };
      k.coil(P(0.62, 0.76, -0.06), P(0.88, 1.34, -0.06), P(1.10, 1.96, -0.04), 0.235, 0.27, L.horn, { k: 0.06 });
      for (const [x, y] of [[1.80, 1.88], [1.68, 2.42], [1.13, 2.72], [0.64, 2.36]]) k.coil(P(1.08, 1.88, -0.04), P(1.10 + (x - 1.10) * 0.5, 1.92 + (y - 1.92) * 0.42, -0.02), P(x, y, 0.0), 0.19, 0.185, L.horn, { k: 0.05 });
      for (const [x, y, u] of [[1.56, 0.76, 0.34], [1.72, 0.24, 0.10], [1.60, -0.28, -0.12]]) k.coil(P(1.05, u, 0.0), P((1.05 + x) / 2, (u + y) / 2 + 0.03, 0.04), P(x - e * 0.05, y, 0.05), 0.15, 0.175, L.horn, { k: 0.04 });
    }
  },
};

/** The trunk's four free points in head radii (r.trunk, 12 numbers on springs): a short one, from between the eyes down the middle of the face. */
export const TRUNK = {
  rest:  [0, -0.20, 1.40, 0, -0.32, 1.46, 0, -0.44, 1.45, 0, -0.55, 1.40],
  fwd:   [0.02, -0.18, 1.45, 0.05, -0.28, 1.72, 0.10, -0.24, 1.96, 0.16, -0.10, 2.12],
  back:  [0, -0.18, 1.44, 0, -0.36, 1.62, 0, -0.50, 1.72, 0, -0.52, 1.90],
  up:    [0, -0.10, 1.48, 0, -0.08, 1.72, 0, 0.12, 1.88, 0, 0.36, 1.84],
  curl:  [0, -0.22, 1.42, 0, -0.46, 1.52, 0.04, -0.62, 1.66, 0.08, -0.50, 1.84],
  droop: [0, -0.26, 1.40, 0, -0.50, 1.44, 0, -0.74, 1.38, 0, -0.96, 1.24],
};
function trunk(k, r, T) {
  const P = r.trunk, w = S(T * 2.6) * 0.02, lag = r.lagX * 0.02, ly = r.lagY * 0.015, pts = [[0, -0.10, 1.10]];
  for (let i = 0; i < 4; i++) pts.push([P[i * 3] + (w + lag) * (i + 1) * 0.4, P[i * 3 + 1] + ly * (i + 1) * 0.25, P[i * 3 + 2]]);
  k.rope(pts, 0.25, 0.25, L.suit, { k: 0.13 });
}

/** What landed on his head: a dollop, and runs of it down the hood, between and beside the eyes but never over them. */
const RUNS = [[0.06, 0.34, 1, 0.12], [-0.92, -0.30, 1, 0.12], [0.90, -0.08, 1, 0.14], [-0.34, 0.46, 1, 0.10], [0.36, -0.10, -1, 0.14], [-0.40, -0.35, -1, 0.12], [0.97, 0.10, 0, 0.12]];
function dolloped(k, id, r, T) {
  const g = Math.min(1, r.mess * 1.5), e = 0.35 + 0.65 * g, o = { mat: MAT.wet, k: 0.07 }, w = 0.02 * S(T * 2.3), c = r.mc, { wide, deep } = LOOK[id], W = 0.5 + wide * 0.5, up = id === 'hippo' ? 0.08 : 0;
  k.ball([0.03, 0.88 + up, 0.06], [0.70 * e * W, 0.20 * e, 0.66 * e], c, o);
  if (g > 0.3) k.ball([0.0, 1.04 + up, 0.02], [0.44 * e, 0.19 * e, 0.42 * e], c, o).coil([0.05, 1.12 + up, 0.02], [0.16 + w, 1.28 * (0.8 + 0.2 * e) + up, 0.04], [0.02 + w, 1.26 * (0.8 + 0.2 * e) + up, 0.06], 0.19 * e, 0.05, c, o);
  for (let i = 0; i < RUNS.length; i++) {
    const [x, low, side, q] = RUNS[i], u = Math.min(1, Math.max(0, r.mess * 1.9 - i * 0.14)); if (u < 0.06) continue;
    const y1 = 0.74 + (low - 0.74) * u, z = (y, d) => side * deep * Math.sqrt(Math.max(0.03, 1 - x * x * 0.92 - y * y)) + side * d, ym = (0.74 + y1) / 2;
    k.coil([x * 0.7 * wide, 0.74, z(0.74, 0.02) * 0.9], [x * wide, ym + 0.05, z(ym, 0.12)], [x * wide, y1, z(y1, 0.05)], q * 0.75, q * (0.8 + 0.25 * u), c, o);
  }
}

export function sculptHead(k, id, look, r, T) {
  F = FACES[id]; L = look; r.skin = r.red > 0.01 ? mixc(L.skin, C.flush, Math.min(0.8, r.red * 0.9)) : L.skin;
  if (EARS[id]) EARS[id](k, r, T);
  const whole = F.bare || id === 'cow'; k.ball([0, 0, 0], [L.wide, 1, L.deep], whole ? r.skin : L.suit, { k: id === 'goose' ? 0.10 : 0.035 });
  if (!F.bare) {      // the oval: a bed cut into the hood, which shows as a dark line all round, and the face laid in it
    const g = id === 'cow' ? 0.022 : 0.034; k.ball(F.c, [F.r[0] + g, F.r[1] + g, F.r[2] + 0.01], L.groove, { cut: 1, k: 0.02, rot: F.rot }).ball(F.c, F.r, r.skin, { k: 0.01, rot: F.rot });
  }
  if (HOODS[id]) HOODS[id](k, r, T);
  if (r.puff > 0.03) { const u = r.puff, n = F.big; for (const s of [-1, 1]) k.ball(on(s * Math.min(F.x * 0.7, 0.46 * n), F.my + 0.08, -0.10 + 0.05 * u), [0.20 + 0.17 * u, 0.18 + 0.12 * u, 0.18 + 0.18 * u], mixc(r.skin, C.flush, 0.45), { k: 0.09 }); }
  else if (r.red > 0.25 || r.eyes === 'happy') for (const s of [-1, 1]) k.ball(on(s * Math.min(F.x * 0.74, F.ex + 0.12), F.ey - 0.26, -0.07), r.red > 0.25 ? [0.22, 0.17, 0.17] : [0.15, 0.09, 0.09], C.flush, { k: r.red > 0.25 ? 0.05 : 0.02 });
  eyes(k, r, T); mouth(k, r, T, id); if (id === 'elephant') trunk(k, r, T);
  if (r.mess > 0.02) dolloped(k, id, r, T);
}
