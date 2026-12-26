// The placeholder cast: one body builder strung between p.butt and the pose, eight heads, tails and coats.
import { TAU, LINE, clamp, num, mix, css, ell, rr, fs, line, tube, hull, hash } from './util.js';
import { poseRig } from './poses.js';
import { HEADS } from './heads.js';
import { standInButt } from './butt.js';
const S = Math.sin, C = Math.cos, LW = 3;

/* Radii as fractions of min(w, h): rump, chest, head, neck; limb widths; foot kind. Colours the catalog has no opinion on. */
const SPEC = {
  rabbit:   { rump: 0.31, chest: 0.25, head: 0.42, neck: 0.3, leg: 0.17, arm: 0.15, foot: 'paw', footL: 0.3, light: [1, 0.97, 0.93], bum: [1, 0.80, 0.78] },
  wombat:   { rump: 0.33, chest: 0.3, head: 0.37, neck: 0.4, leg: 0.21, arm: 0.17, foot: 'paw', footL: 0.22, light: [0.70, 0.59, 0.48], bum: [0.80, 0.66, 0.54] },
  cow:      { rump: 0.33, chest: 0.3, head: 0.29, neck: 0.34, leg: 0.17, arm: 0.15, foot: 'hoof', footL: 0.13, light: [1, 0.99, 0.97], bum: [1, 0.82, 0.78] },
  bird:     { rump: 0.31, chest: 0.36, head: 0.30, neck: 0.34, leg: 0.07, arm: 0, foot: 'bird', footL: 0.24, light: [0.80, 0.83, 0.88], bum: [0.95, 0.86, 0.87] },
  hippo:    { rump: 0.34, chest: 0.32, head: 0.29, neck: 0.4, leg: 0.21, arm: 0.17, foot: 'toes', footL: 0.15, light: [0.80, 0.70, 0.74], bum: [0.93, 0.76, 0.79] },
  penguin:  { rump: 0.35, chest: 0.34, head: 0.36, neck: 0.4, leg: 0.12, arm: 0, foot: 'bird', footL: 0.3, light: [0.99, 0.98, 0.95], bum: [1, 0.80, 0.76] },
  goose:    { rump: 0.34, chest: 0.3, head: 0.235, neck: 0.2, leg: 0.08, arm: 0, foot: 'bird', footL: 0.27, light: [1, 1, 0.97], bum: [1, 0.82, 0.76] },
  elephant: { rump: 0.33, chest: 0.31, head: 0.285, neck: 0.38, leg: 0.22, arm: 0.17, foot: 'toes', footL: 0.14, light: [0.70, 0.71, 0.77], bum: [0.80, 0.77, 0.82] },
};
const WHITE = [1, 1, 1], GREEN = [0.45, 0.66, 0.24], MUCK = [0.42, 0.40, 0.16], RED = [0.93, 0.22, 0.16], SHADE = [0.36, 0.20, 0.24], PINK = [0.97, 0.66, 0.68];

/** Colour strings are built once per (fighter, tint, step) and kept. */
const pals = new Map();
function palette(char, tint, amt, red) {
  const a = Math.round(clamp(amt, 0, 1) * 8), q = Math.round(clamp(red, 0, 1) * 8);
  const key = `${char.id}${tint === WHITE ? 'w' : tint === GREEN ? 'g' : 'm'}${a}.${q}`;
  let k = pals.get(key); if (k) return k;
  const s = SPEC[char.id] || SPEC.rabbit, f = (c) => css(mix(c, tint, a / 8)), hd = (c) => css(mix(mix(c, RED, q / 8 * 0.62), tint, a / 8));
  const body = char.color, ac = char.accent, sh = (c, t = 0.2) => mix(c, SHADE, t);
  const beak = char.id === 'bird' ? [0.42, 0.40, 0.44] : ac, foot = char.id === 'bird' ? [0.93, 0.48, 0.42] : char.id === 'goose' || char.id === 'penguin' ? ac : char.id === 'wombat' ? sh(body, 0.45) : body;
  k = { body: f(body), bodySh: f(sh(body, char.id === 'penguin' ? 0.45 : 0.22)), far: f(sh(body, 0.3)), light: f(s.light), lightSh: f(sh(s.light, 0.16)), accent: f(ac), accentSh: f(sh(ac, 0.25)),
    bum: f(s.bum), bumSh: f(sh(s.bum, 0.2)), bumRed: f(mix(s.bum, RED, 0.35)), foot: f(foot), footFar: f(sh(foot, 0.2)), beak: f(beak), beakSh: f(sh(beak, 0.25)), pink: f(char.id === 'elephant' || char.id === 'hippo' ? ac : PINK),
    head: hd(body), headSh: hd(sh(body, 0.2)), muzzle: hd(s.light), horn: f([0.96, 0.88, 0.68]), tuft: f([0.55, 0.36, 0.2]), hoof: f([0.36, 0.28, 0.25]), neck2: f([0.62, 0.48, 0.72]) };
  if (char.id === 'penguin') k.light = hd(s.light);
  if (pals.size > 900) pals.clear();
  pals.set(key, k); return k;
}

const B = { x: 0, y: 0, dx: 0, dy: 0 }, H = { x: 0, y: 0, r: 0, a: 0 };

/** Everything the parts share, worked out once per fighter per frame. */
const g = { W: 0, H: 0, m: 0, bx: 0, by: 0, dx: 0, dy: 0, rx: 0, ry: 0, rr: 0, cx: 0, cy: 0, cr: 0, hr: 0 };
function measure(p, r, s) {
  const f = p.facing < 0 ? -1 : 1, W = p.char.size[0], Hh = p.char.size[1], m = Math.min(W, Hh);
  let b = p.butt;
  if (!b || !Number.isFinite(b.x + b.y + b.dx + b.dy) || !(b.dx || b.dy)) b = standInButt(p, B);
  g.W = W; g.H = Hh; g.m = m;
  g.bx = (b.x - p.x) * f; g.by = b.y - p.y;
  const l = Math.hypot(b.dx, b.dy) || 1; g.dx = b.dx * f / l; g.dy = b.dy / l;
  const full = 1 + 0.12 * clamp((p.gut ? p.gut.length : 0) / (p.char.gut || 4), 0, 1);   // you can see who has eaten
  g.rr = s.rump * m * r.rump; g.cr = s.chest * m * r.fat * full; g.hr = s.head * m;
  g.rx = g.bx - g.dx * g.rr * 1.08; g.ry = Math.min(g.by - g.dy * g.rr * 1.08, -g.rr * 0.94);
  g.cx = r.cx * W; g.cy = -g.cr - r.cy * (Hh - 2 * g.cr) * 0.9;
  if (p.pose !== 'squashed') g.cy = Math.min(g.cy, -g.cr * 0.9);
  // wherever the game puts the bum, the lying pose keeps its head at the other end
  const side = p.pose === 'slip' && g.dx < 0 ? -1 : 1;
  g.side = side; g.cx *= side;
  H.x = r.hx * W * side; H.y = -g.hr - r.hy * (Hh - 2 * g.hr); H.r = g.hr; H.a = r.ha * side;
}

function foot(c, s, k, x, y, a, far) {
  const L = s.footL * g.m, col = far ? k.footFar : k.foot;
  c.save(); c.translate(x, y); c.rotate(a);
  if (s.foot === 'bird') { c.beginPath(); c.moveTo(-L * 0.35, -L * 0.25); c.quadraticCurveTo(L * 0.2, -L * 0.5, L, -L * 0.16); c.lineTo(L * 0.78, -L * 0.02); c.lineTo(L * 0.98, 0.5); c.lineTo(-L * 0.35, 0.5); c.closePath(); fs(c, col, LW * 0.85); }
  else if (s.foot === 'hoof') { rr(c, -L * 0.72, -L * 1.0, L * 1.5, L * 1.05, L * 0.3); fs(c, k.hoof, LW); }
  else {
    ell(c, L * 0.25, -L * 0.34, L * 0.92, L * (s.foot === 'paw' ? 0.42 : 0.62)); fs(c, col, LW);
    if (s.foot === 'toes') for (let i = 0; i < 3; i++) { ell(c, L * (0.3 + i * 0.32), -L * 0.12, L * 0.15, L * 0.19); c.fillStyle = k.pink; c.fill(); }
  }
  c.restore();
}
function leg(c, r, s, k, far) {
  const t = far ? r.ff : r.nf, w = s.leg * g.m, L = s.footL * g.m;
  const tx = t[0] * g.W * g.side, ty = Math.min(-1, -t[1] * g.H);
  const hx = g.rx + (g.cx - g.rx) * 0.35 + (far ? 1 : -1) * g.rr * 0.3, hy = g.ry + (g.cy - g.ry) * 0.3 + g.rr * 0.35;
  const air = -ty > g.H * 0.22, out = Math.sign(tx - hx) || 1;
  const kx = (hx + tx) / 2 + (air ? 0 : (r.knee * g.W + 1) * out), ky = (hy + ty) / 2 - (air ? g.H * 0.02 : r.knee * g.H * 0.5);
  c.lineCap = 'round';
  tube(c, hx, hy, kx, ky, tx, ty - L * 0.35, w, s.foot === 'bird' ? (far ? k.footFar : k.foot) : far ? k.far : k.body, LW * 0.9);
  const a = air ? Math.atan2(ty - ky, tx - kx) + (out > 0 ? -1.0 : 1.0 + Math.PI) : 0;
  if (air && out < 0) { c.save(); c.translate(tx, ty); c.scale(-1, 1); c.translate(-tx, -ty); foot(c, s, k, tx, ty, clamp(-(a - Math.PI) , -1.2, 1.2) * 0.6, far); c.restore(); }
  else foot(c, s, k, tx, ty, air ? clamp(a, -1.2, 0.6) : 0, far);
}
function arm(c, p, r, s, k, far, T) {
  const id = p.char.id, t = far ? r.fh : r.nh, sx = g.cx + (far ? 0.35 : -0.25) * g.cr, sy = g.cy - g.cr * 0.25;
  if (id === 'bird' || id === 'goose' || id === 'penguin') return wing(c, id, r, k, far, sx, sy);
  const hx = t[0] * g.W * g.side, hy = -t[1] * g.H - 2, w = s.arm * g.m;
  c.lineCap = 'round';
  tube(c, sx, sy, (sx + hx) / 2 + (far ? 1 : -1) * g.cr * 0.35, (sy + hy) / 2 + g.cr * 0.12, hx, hy, w, far ? k.far : k.body, LW * 0.9);
  if (id === 'cow') { ell(c, hx, hy, w * 0.62); fs(c, k.hoof, LW * 0.8); }
  else { ell(c, hx, hy, w * 0.66); fs(c, far ? k.far : k.body, LW * 0.8); }
}
/** Wings: r.wing 0 = folded at the side, 1 = straight up and out. */
function wing(c, id, r, k, far, sx, sy) {
  const peng = id === 'penguin', L = g.m * (peng ? 0.62 : id === 'goose' ? 0.82 : 0.9), q = L * (peng ? 0.2 : 0.3), a = r.wing;
  c.save(); c.translate(sx, sy + g.cr * 0.1);
  if (far) { c.scale(-1, 1); if (a < 0.5) { c.restore(); return; } }
  // folded, the wing lies back along the body; raised, it swings up behind the shoulder
  c.rotate(peng ? Math.PI * 0.62 + a * 1.5 : Math.PI * 0.95 + a * 1.15);
  const z = peng ? 1 : 0.68 + 0.32 * clamp(a * 1.6, 0, 1); c.scale(z, -z);
  c.beginPath(); c.moveTo(0, -q * 0.75);
  if (peng) { c.quadraticCurveTo(L * 0.6, -q * 1.4, L, 0); c.quadraticCurveTo(L * 0.6, q * 1.1, 0, q * 0.8); }
  else { c.quadraticCurveTo(L * 0.55, -q * 1.35, L * 1.02, -q * 0.3); c.lineTo(L * 0.84, q * 0.25); c.lineTo(L * 0.86, q * 0.75); c.lineTo(L * 0.62, q * 0.72); c.lineTo(L * 0.58, q * 1.2); c.quadraticCurveTo(L * 0.2, q * 1.5, 0, q * 0.8); }
  c.closePath(); fs(c, far ? k.far : peng ? k.body : k.bodySh, LW);
  if (id === 'bird') { c.lineCap = 'butt'; line(c, L * 0.4, -q * 0.8, L * 0.34, q * 1.1, L * 0.1, LINE); line(c, L * 0.62, -q * 0.7, L * 0.56, q * 0.8, L * 0.1, LINE); }
  c.restore();
}

function tail(c, id, r, k, T, wag) {
  const nx = -g.dy, ny = g.dx, up = ny > 0 || (Math.abs(ny) < 0.01 && nx > 0) ? -1 : 1;   // the side of the bum that is higher
  const ux = nx * up, uy = ny * up, q = g.rr;
  // root: over the top of the cheeks, never across the way out
  const x = g.bx - g.dx * q * 0.62 + ux * q * 0.98, y = g.by - g.dy * q * 0.62 + uy * q * 0.98;
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (id === 'rabbit') {
    const R = q * 0.52; c.beginPath();
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + wag * 0.3; c.moveTo(x + C(a) * R * 0.55 + R * 0.55, y + S(a) * R * 0.55); c.arc(x + C(a) * R * 0.55, y + S(a) * R * 0.55, R * 0.55, 0, TAU); }
    c.lineWidth = LW * 1.8; c.strokeStyle = LINE; c.stroke(); c.fillStyle = '#fffdf8'; c.fill();
  } else if (id === 'cow' || id === 'elephant') {
    const L = q * 1.25, ex = x + g.dx * L * 0.55 + ux * L * 0.75 + wag * q * 0.2, ey = y + g.dy * L * 0.55 + uy * L * 0.75;
    tube(c, x, y, x + g.dx * L * 0.7, y + g.dy * L * 0.7, ex, ey, q * 0.13, k.body, LW * 0.8);
    ell(c, ex, ey, q * 0.24, q * 0.17, wag); fs(c, id === 'cow' ? k.accent : k.hoof, LW * 0.7);
  } else if (id === 'hippo') {
    if (r.spin) {
      c.save(); c.translate(x + ux * q * 0.2, y + uy * q * 0.2); c.rotate(T * 38);
      ell(c, 0, 0, q * 1.05); c.fillStyle = 'rgba(214,170,184,.4)'; c.fill();
      for (let i = 0; i < 3; i++) { c.rotate(TAU / 3); ell(c, q * 0.55, 0, q * 0.5, q * 0.2); fs(c, k.light, LW * 0.8); }
      ell(c, 0, 0, q * 0.16); fs(c, k.accent, LW * 0.8); c.restore();
    } else {
      const ex = x + g.dx * q * 0.35 + ux * q * 0.5, ey = y + g.dy * q * 0.35 + uy * q * 0.5;
      tube(c, x, y, x + ux * q * 0.3, y + uy * q * 0.3, ex, ey, q * 0.16, k.body, LW * 0.8);
      const a = Math.atan2(ey - y, ex - x) + wag * 0.4;
      for (const s of [-1, 1]) { ell(c, ex + C(a + s * 1.0) * q * 0.26, ey + S(a + s * 1.0) * q * 0.26, q * 0.31, q * 0.16, a + s * 1.0); fs(c, k.light, LW * 0.8); }
    }
  } else if (id === 'wombat') { ell(c, x, y, q * 0.2, q * 0.16); fs(c, k.bodySh, LW * 0.8); }
  else {   // birds: a fan of feathers
    const a = Math.atan2(g.dy * 0.8 + uy * 0.75, g.dx * 0.8 + ux * 0.75) + wag * 0.12, L = q * (id === 'bird' ? 1.45 : id === 'goose' ? 0.95 : 0.6);
    for (let i = -1; i <= 1; i++) {
      c.save(); c.translate(x - ux * q * 0.2, y - uy * q * 0.2); c.rotate(a + i * 0.3); rr(c, -q * 0.2, -q * 0.17, L, q * 0.34, q * 0.17); fs(c, i ? k.bodySh : k.body, LW * 0.85);
      if (id === 'bird') { rr(c, L * 0.6, -q * 0.15, L * 0.16, q * 0.3, 1); c.fillStyle = LINE; c.fill(); }
      c.restore();
    }
  }
}

/** The point of the whole game: two cheeks whose crease ends exactly at the bum point. */
function bum(c, id, r, k) {
  const q = g.rr * 0.57 * r.cheek, o = q * 0.6, ax = g.bx - g.dx * q * 0.8, ay = g.by - g.dy * q * 0.8;
  c.save(); c.translate(ax, ay); c.rotate(Math.atan2(g.dy, g.dx));   // x+ = the way out
  const cheeks = () => { c.beginPath(); c.arc(0, -o, q, 0, TAU); c.moveTo(q, o); c.arc(0, o, q, 0, TAU); };
  if (id === 'wombat') {   // square, because of course
    for (const s of [-1, 1]) { rr(c, -q * 0.9, s < 0 ? -q * 1.5 : 0, q * 1.85, q * 1.5, q * 0.34); c.lineWidth = LW * 2; c.strokeStyle = LINE; c.stroke(); }
    for (const s of [-1, 1]) { rr(c, -q * 0.9, s < 0 ? -q * 1.5 : 0, q * 1.85, q * 1.5, q * 0.34); c.fillStyle = k.bum; c.fill(); }
  } else { cheeks(); c.lineWidth = LW * 2; c.strokeStyle = LINE; c.stroke(); cheeks(); c.fillStyle = k.bum; c.fill('nonzero'); }
  for (const s of [-1, 1]) {
    ell(c, q * 0.28, s * o * 1.25, q * 0.34, q * 0.3); c.fillStyle = k.bumRed; c.globalAlpha *= 0.5; c.fill(); c.globalAlpha *= 2;
    ell(c, -q * 0.12, s * o * 1.2 - q * 0.3 * (s > 0 ? 0.3 : 1), q * 0.2, q * 0.13); c.fillStyle = 'rgba(255,255,255,.75)'; c.fill();
  }
  c.beginPath(); c.moveTo(q * 0.84, 0); c.quadraticCurveTo(q * 0.2, q * 0.1, -q * 0.55, 0); c.lineWidth = LW * 0.95; c.strokeStyle = LINE; c.lineCap = 'round'; c.stroke();
  c.restore();
}

function coat(c, id, k) {   // inside a clip of the body
  const { rx, ry, cx, cy, rr: R, cr } = g;
  if (id === 'cow') {
    ell(c, rx + R * 0.55, ry - R * 0.62, R * 0.52, R * 0.4, 0.4); c.fillStyle = k.accent; c.fill(); ell(c, cx + cr * 0.75, cy + cr * 0.35, cr * 0.42, cr * 0.5); c.fill();
  } else if (id === 'penguin') { ell(c, cx + cr * 0.5, cy + cr * 0.45, cr * 0.88, cr * 1.35); c.fillStyle = k.light; c.fill(); }
  else if (id === 'bird') { ell(c, cx + cr * 0.45, cy + cr * 0.5, cr * 0.9, cr * 0.8); c.fillStyle = k.light; c.fill(); ell(c, cx + cr * 0.35, cy - cr * 0.85, cr * 1.1, cr * 0.5, 0.2); c.fillStyle = k.accent; c.fill(); }
  else { ell(c, cx + cr * 0.55, cy + cr * 0.4, cr * 0.72, cr * 0.85); c.fillStyle = k.light; c.fill(); }
}
function neck(c, id, s, k) {
  const w = s.neck * g.m, x0 = g.cx + g.cr * 0.1, y0 = g.cy - g.cr * 0.25, long = id === 'goose';
  const x1 = H.x - g.hr * (long ? 0.1 : 0.1), y1 = H.y + g.hr * 0.3;
  c.lineCap = 'round';
  tube(c, x0, y0, long ? x0 + g.cr * 0.75 : (x0 + x1) / 2, long ? (y0 + y1) / 2 + g.cr * 0.1 : (y0 + y1) / 2, x1, y1, w, id === 'bird' ? k.accent : k.body, LW);
}

function body(c, p, r, s, k) {
  const id = p.char.id;
  hull(c, g.rx, g.ry, g.rr, g.cx, g.cy, g.cr); c.lineWidth = LW * 2; c.strokeStyle = LINE; c.stroke();
  c.fillStyle = k.bodySh; c.fill();
  c.save(); c.clip();
  hull(c, g.rx + 1, g.ry - g.rr * 0.2, g.rr, g.cx + 1, g.cy - g.cr * 0.2, g.cr); c.fillStyle = k.body; c.fill();
  coat(c, id, k); c.restore();
}
function head(c, p, r, k, T) {
  c.save(); c.translate(H.x, H.y); if (g.side < 0) c.scale(-1, 1); c.rotate(H.a * g.side); c.scale(g.hr * r.hsx, g.hr * r.hsy);
  c.lineJoin = 'round'; c.lineCap = 'round';
  (HEADS[p.char.id] || HEADS.rabbit)(c, k, r, LW * 0.92 / g.hr, T); c.restore();
}

function pancake(c, p, r, s, k, T) {   // squashed: drawn apart, a flat animal with popped eyes
  const W = g.W, t = Math.max(7, g.H * 0.17), wob = 1 + 0.12 * S(num(p.poseT) * 30) * Math.exp(-num(p.poseT) * 6);
  const x0 = Math.min(-W * 0.62, g.bx + g.rr * 0.3), x1 = W * 0.75;
  foot(c, s, k, x0 - 2, -1, 0, true); foot(c, s, k, W * 0.72, -1, 0, false);
  c.save(); c.translate(0, g.by); c.scale(1, 0.5); c.translate(0, -g.by); tail(c, p.char.id, r, k, T, 0); c.restore();
  c.beginPath(); c.moveTo(x0, 0); c.quadraticCurveTo(x0 - 8, -t, x0 + W * 0.25, -t * wob); c.quadraticCurveTo(0, -t * 1.5 * wob, x1 - W * 0.2, -t * wob); c.quadraticCurveTo(x1 + 9, -t, x1, 0); c.closePath();
  c.lineWidth = LW * 2; c.strokeStyle = LINE; c.stroke(); c.fillStyle = k.bodySh; c.fill();
  c.save(); c.clip(); c.translate(0, -t * 0.32); c.fillStyle = k.body; c.fillRect(-W, -t * 1.6, W * 2, t * 1.4);
  if (p.char.id === 'cow') { ell(c, -W * 0.25, -t * 0.5, W * 0.16, t * 0.4); c.fillStyle = k.accent; c.fill(); }
  c.restore();
  // the bum, ironed too
  c.save(); c.translate(0, g.by); c.scale(1.15, 0.5); c.translate(0, -g.by); const bx = g.bx; g.bx /= 1.15; bum(c, p.char.id, r, k); g.bx = bx; c.restore();
  H.x = W * 0.2; H.y = -t * 1.05; c.save(); c.translate(H.x, H.y); c.scale(g.hr * 1.42, g.hr * 0.5);
  c.lineJoin = 'round'; HEADS[p.char.id](c, k, r, LW * 1.25 / g.hr, T); c.restore();
  // eyes redrawn at their real shape, on top, wobbling
  for (const q of [[-0.38, 1.0, 1], [0.42, 0.78, -1]]) {
    const R = g.hr * 0.42 * q[1], x = H.x + q[0] * g.hr, y = H.y - R * 1.0 + S(T * 9 + q[0] * 5) * 1.2;
    ell(c, x, y, R, R * 1.12); fs(c, '#fffdf6', LW); ell(c, x + r.lx * R * 0.4, y + q[2] * R * 0.25, R * 0.26); c.fillStyle = '#2a1810'; c.fill();
  }
}

function tintOf(p, T) {
  if (num(p.hitFlash) > 0) return [WHITE, 0.8];
  if (num(p.invuln) > 0 && S(T * 40) > 0) return [WHITE, 0.55];
  if (num(p.gross) > 0) return [GREEN, 0.42 + 0.08 * S(T * 9)];
  if (num(p.slime) > 0.05) return [MUCK, clamp(p.slime, 0, 1) * 0.42];
  return [MUCK, 0];
}

function extras(c, p, r, T) {   // sweat, steam, flies, drips: in the fighter's own space
  const hx = H.x, hy = H.y, R = g.hr;
  if (r.sweat > 0) for (let i = 0; i < 4; i++) {
    const u = (T * 1.7 + i * 0.27) % 1, a = -Math.PI * (0.12 + 0.25 * i), d = R * (1.1 + u * 1.0);
    drop(c, hx + C(a) * d, hy + S(a) * d + u * u * R * 0.7, R * 0.17 * (1.1 - u) * Math.min(1.3, 0.6 + r.sweat * 0.5), '#8fd8ff');
  }
  if (r.steam) for (let i = 0; i < 4; i++) {
    const u = (T * 2.2 + i * 0.25) % 1; ell(c, hx + R * (0.9 + u * 0.8) * (i % 2 ? 1 : -0.9), hy - R * (0.1 + u * 0.9), R * (0.1 + u * 0.2));
    c.fillStyle = `rgba(255,255,255,${(0.8 * (1 - u)).toFixed(2)})`; c.fill();
  }
  if (r.flies) for (let i = 0; i < 3; i++) {
    const a = T * (3 + i) + i * 2.1, x = hx + C(a) * R * 1.4, y = hy - R * 0.9 + S(a * 1.7) * R * 0.5, f = S(T * 60 + i) * 2;
    ell(c, x - 3, y - 3.4, 3.8, 2.1 + f * 0.4, 0.7); fs(c, '#f4fbff', 1); ell(c, x + 3, y - 3.4, 3.8, 2.1 + f * 0.4, -0.7); fs(c, '#f4fbff', 1); ell(c, x, y, 3.4, 2.8); c.fillStyle = '#231a16'; c.fill();
  }
  const sl = clamp(num(p.slime), 0, 1);
  if (sl > 0.12) for (let i = 0; i < 1 + sl * 4; i++) {
    const u = (T * (0.5 + hash(i + 3) * 0.4) + hash(i)) % 1, x = (hash(i * 7 + 1) - 0.5) * g.W * 0.9;
    drop(c, x, -g.H * (0.75 - u * 0.7), 3.2 * (1 - u * 0.4), '#6b5222');
  }
}
function drop(c, x, y, q, col) {
  if (q < 1.1) return;
  c.beginPath(); c.moveTo(x, y - q * 2.1); c.quadraticCurveTo(x + q * 1.1, y - q * 0.4, x + q, y + q * 0.1); c.arc(x, y + q * 0.1, q, 0, Math.PI); c.quadraticCurveTo(x - q * 1.1, y - q * 0.4, x, y - q * 2.1); c.closePath();
  c.fillStyle = col; c.fill(); c.lineWidth = 1.2; c.strokeStyle = LINE; c.stroke();
}

function begin(c, p, T) {
  const s = SPEC[p.char.id] || SPEC.rabbit, r = poseRig(p, T);
  measure(p, r, s);
  const [tc, ta] = tintOf(p, T);
  c.save(); c.translate(p.x + (r.shake ? S(T * 95) * r.shake * 0.7 : 0), p.y); c.scale(p.facing < 0 ? -1 : 1, 1);
  c.lineJoin = 'round'; c.lineCap = 'round';
  return [s, r, palette(p.char, tc, ta, 0), palette(p.char, tc, ta, r.red)];
}

/** One fighter, in world units, from p (see the contract's Player). `extra` false leaves out sweat and flies. */
export function drawFighter(c, p, T, extra = true) {
  const [s, r, k, kh] = begin(c, p, T), id = p.char.id, wag = S(T * (p.pose === 'win' ? 16 : p.pose === 'run' ? 11 : 3));
  if (p.pose === 'squashed') pancake(c, p, r, s, k, T);
  else {
    const low = p.pose === 'slide' || p.pose === 'flop';
    arm(c, p, r, s, k, true, T); leg(c, r, s, k, true);
    if (!r.legFront) leg(c, r, s, k, false);
    if (!r.spin) tail(c, id, r, k, T, wag);
    if (id === 'goose') neck(c, id, s, k);
    body(c, p, r, s, k);
    if (id !== 'goose') neckFill(c, id, s, k);
    bum(c, id, r, k);
    if (r.spin) tail(c, id, r, k, T, wag);   // the propeller goes round in front
    if (r.legFront) { leg(c, r, s, k, false); }
    if (!r.armFront && !low) arm(c, p, r, s, k, false, T);
    head(c, p, r, kh, T);
    if (r.armFront || low) arm(c, p, r, s, k, false, T);
  }
  if (extra) extras(c, p, r, T);
  c.restore();
}
function neckFill(c, id, s, k) { if (Math.hypot(H.x - g.cx, H.y - g.cy) > g.cr + g.hr * 0.6) neck(c, id, s, k); }

/** Set by art: which fighters are clay. Those show their own head over the heap (render/shade.js), nothing to draw here. */
let clayed = () => false;
export const usesClay = (f) => { clayed = f; };

/** Buried: just the top of the head (eyes, ear tips) peeping out, for the overlay. */
export function drawPeek(c, p, T) {
  if (clayed(p)) return;
  const [, r, , kh] = begin(c, p, T);
  c.beginPath(); c.rect(-g.W * 2, -g.H * 3, g.W * 4, g.H * 3 + H.y + g.hr * 0.2); c.clip();
  head(c, p, r, kh, T); c.restore();
}
export const hasFighter = (id) => id in SPEC;
