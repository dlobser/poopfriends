// The dance library. A move is a function of the music's phase and nothing else: strike(p, D, id, phase, energy, T) fills the pose p.
// phase runs 0..1 over `beats` beats, so beat n is at phase n / beats and what lands on a beat lands on it at any tempo.
// How a move is made to read (learned from Poofighter): the limb arrives ON the beat, having left late and fast; it goes a little too far and
// comes back; the body drops on the beat and rises between; ears, bellies, bums and tails are not posed at all, they swing on springs (index.js).
// Written facing us, leading with our right; the renderer mirrors it for face -1. Numbers are in figure.js' measures.
import { rest, KEYS, ANGLES } from './figure.js';
const S = Math.sin, K = Math.cos, PI = Math.PI, abs = Math.abs, max = Math.max, min = Math.min;
const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ease = (t) => { t = cl(t); return t * t * (3 - 2 * t); }, mod = (a, n) => ((a % n) + n) % n, lerp = (a, b, t) => a + (b - a) * t;

/** 1 on every beat, 0 half way between. */
const dn = (b) => 0.5 + 0.5 * K(2 * PI * b);
/** +1 on even beats, -1 on odd ones, lingering there. */
const side = (b, q = 0.65) => { const c = K(PI * b); return Math.sign(c) * abs(c) ** q; };
/** Through a list of values, one a beat, round and round: leaves late (`lead` of a beat before), arrives on the beat, overshoots, settles. */
function snap(b, list, lead = 0.42, over = 0.16) {
  const n = list.length, i = Math.floor(b), f = b - i, a = list[mod(i, n)], z = list[mod(i + 1, n)], was = list[mod(i - 1, n)];
  let v = a + (a - was) * over * S(f * 10) * Math.exp(-f * 5) * (1 - ease((f - 0.4) * 3));
  if (f > 1 - lead) { const t = (f - 1 + lead) / lead; v += (z - v) * t * t * (3 - 2 * t); }
  return v;
}
/** The same for feet: a foot that has somewhere to go is lifted on the way. Returns [x, height]. */
function walk(b, list, lead = 0.45, up = 0.16) {
  const n = list.length, i = Math.floor(b), f = b - i, a = list[mod(i, n)], z = list[mod(i + 1, n)]; if (a === z || f < 1 - lead) return [a, 0];
  const t = (f - 1 + lead) / lead; return [lerp(a, z, ease(t)), S(t * PI) * up * min(1, abs(z - a))];
}
let D = null, mid = 0;                                   // this figure's measurements; the `ao` that brings a hand to the middle
const arms = (p, lo, lu, lf, ro = lo, ru = lu, rf = lf) => { p.aoL = lo; p.auL = lu; p.afL = lf; p.aoR = ro; p.auR = ru; p.afR = rf; };
const fists = (p, v = 1) => { p.clL = p.clR = v; };
const onHips = (p) => arms(p, 0.50, -0.62, 0.05);
const clap = (p, t, h = -0.05) => { const o = lerp(0.62, mid + 0.08, t); arms(p, o, h + 0.15 * (1 - t), 0.72); };
const feet = (p, w, turn = 0.35) => { p.fxL = p.fxR = w; p.fwL = p.fwR = turn; };
const face = (p, eyes, mouth) => { p.eyes = eyes; p.mouth = mouth; };
/** Look at the audience whatever the body does (up to a neck's limit, which for clay is generous). */
const toUs = (p, v = 0) => { let y = v - p.yaw - 0; y = mod(y + PI, 2 * PI) - PI; p.ny = cl(y, -2.5, 2.5); };

const DANCE = {
  /* ------------------------------------------------ grooves */
  bounce: [2, 0.35, (p, b, a) => {
    const d = dn(b), s = side(b); p.hy = -0.27 * a * d + 0.03; p.hx = s * 0.30 * a; p.hr = s * 0.14 * a; p.sq = 0.12 * a * d; p.nr = s * 0.16 * a; p.fpL = max(0, s) * 0.35; p.fpR = max(0, -s) * 0.35; p.np = 0.12 * a * d; p.lx = -s * 0.05 * a;
    arms(p, 0.62, -0.50 + 0.42 * a * d, 0.50, 0.62, -0.50 + 0.42 * a * dn(b + 0.08), 0.50); fists(p, 0.8); face(p, 'open', 'smile');
  }],
  step: [4, 0.4, (p, b, a) => {
    const w = 1.05 * a, x = snap(b, [w, w * 1.15, -w, -w * 1.15], 0.6, 0.06), [r, ry] = walk(b, [1 + w * 0.8, 1 + w * 0.8, 1 + w * 0.8, -0.05], 0.5, 0.2), [l, ly] = walk(b, [1 + w * 0.8, -0.05, 1 + w * 0.8, 1 + w * 0.8], 0.5, 0.2);
    p.hx = x; p.fxR = r; p.fyR = ry; p.fxL = l; p.fyL = ly; const d = dn(b), c = max(0, K(PI * (b - 1))) ** 3; p.hy = -0.10 * a * d; p.lx = x * 0.10; p.nr = x * 0.18; p.hr = -x * 0.08; p.sq = 0.07 * d * a;
    clap(p, c, -0.12); face(p, c > 0.6 ? 'happy' : 'open', c > 0.3 ? 'grin' : 'smile'); p.lookx = x * 0.4;
  }],
  sway: [2, 0.35, (p, b, a) => {
    const s = side(b, 0.8); feet(p, 1.25); p.hx = s * 0.88 * a; p.hr = s * 0.42 * a; p.lx = -s * 0.30 * a; p.tk = -0.8; p.nr = s * 0.24 * a; p.nx = s * 0.10; p.hy = -0.06 - 0.06 * a * dn(b); p.hw = s * 0.15;
    arms(p, 0.55 + s * 0.12, 0.98, 0.15, 0.55 - s * 0.12, 0.98, 0.15); p.aoL += s * -0.30 * a; p.aoR += s * 0.30 * a; face(p, 'happy', 'smile'); p.fyL = max(0, s) * 0.0; p.fpL = max(0, s) * 0.45; p.fpR = max(0, -s) * 0.45;
  }],
  twerk: [4, 0.7, (p, b, a) => {
    const w = b * 2, up = 0.5 - 0.5 * K(2 * PI * w), s = side(b * 0.5 + 0.25, 1); p.yaw = PI - 0.42; feet(p, 1.45, 0.55); p.hy = -0.34 + 0.13 * up * a; p.hp = 0.20 + 0.62 * a * up; p.hz = -0.16 * up * a; p.lz = 0.62 - 0.10 * up; p.hx = s * 0.12;
    p.ck = 1.10 + 0.12 * a * up; toUs(p, -0.10); p.nr = 0.12 * S(PI * b); p.nu = 0.30; p.nx = -0.42; arms(p, 0.30, -0.78, 0.62); fists(p, 0.5); p.wag = S(2 * PI * w) * 0.6;
    face(p, b % 2 < 1 ? 'wink' : 'happy', b % 2 < 1 ? 'smug' : 'grin');
  }],
  spin: [4, 0.65, (p, b, a) => {
    if (b < 1) { const t = ease(b); p.yaw = -0.75 * t; p.hy = -0.22 * t; p.sq = 0.10 * t; p.tw = -0.35 * t; arms(p, lerp(0.42, 0.75, t), lerp(-0.86, -0.25, t), lerp(0.2, 0.3, t), lerp(0.42, mid, t), lerp(-0.86, -0.25, t), lerp(0.2, 0.7, t)); p.nr = -0.1 * t; toUs(p, 0); face(p, 'smug', 'smug'); }
    else if (b < 3) { const t = (b - 1) / 2, u = ease(t * 0.85 + 0.15 * t); p.yaw = -0.75 + (4 * PI + 0.75) * u; const h = S(t * PI) ** 0.6; p.hy = 0.10 * h; p.st = 0.12 * h; p.sq = -0.10 * h; feet(p, lerp(1, 0.35, h), 0.1); p.fpL = p.fpR = 0.55 * h; p.fyR = 0.42 * h; p.fzR = -0.15 * h; p.fpR = 0.9 * h; p.oy = 0.03 * h;
      arms(p, lerp(0.7, mid + 0.35, h), lerp(-0.2, 0.05, h), 0.62); fists(p, h); face(p, t < 0.85 ? 'happy' : 'wide', 'o'); }
    else { const f = b - 3, o = Math.exp(-f * 4) * S(f * 12) * 0.12, k = 1 - ease((f - 0.55) / 0.45); p.hy = -0.16 * k * (1 - 0.5 * f) + o; p.sq = 0.14 * k * Math.exp(-f * 3); feet(p, 1 + 0.5 * k); arms(p, lerp(0.42, 1.0, k), lerp(-0.86, 0.35, k) + o, 0.2); p.nr = 0.12 * k + o; p.hx = 0.2 * k; face(p, 'happy', 'grin'); }
  }],
  worm: [4, 0.95, (p, b, a) => {
    // flat on his belly, head to our right, a wave from hands to feet. In this frame up is -z and the way he goes is +y.
    const w = 2 * PI * b / 2, A = 0.30 * a, at = (o) => S(w - o), r = D.L.rump / D.L.hipY;
    p.yaw = PI / 2; p.pitch = PI / 2; p.oy = r * 0.74; p.ox = -(D.L.headY * 0.52) / D.L.hipY + 0.16 * S(PI * b / 2);
    p.lz = min(-0.12, -0.46 - 0.56 * at(0) * a); p.hz = -A * 0.62 * (1 + at(1.9)); p.hp = -0.5 * at(1.0) * a; p.fzL = p.fzR = -A * 1.7 * max(0, at(3.0)); feet(p, 0.8, 0.1); p.fpL = p.fpR = 1.1 + 0.4 * at(2.7); p.hy = -0.10;
    p.np = -PI / 2 - 0.15 * at(-0.4); p.nr = -1.12; p.nz = -0.35 - 0.12 * at(-0.3); p.nu = -0.05; arms(p, 0.55, 0.42 - 0.25 * at(-0.2), 0.52 + 0.30 * at(0)); face(p, at(0) > 0.2 ? 'happy' : 'squeeze', at(0) > 0 ? 'grin' : 'o');
  }],
  point: [4, 0.55, (p, b, a) => {
    // finger to the ceiling, finger to the floor
    const h = mod(b, 4), one = h < 1.6 || h > 3.6 ? 1 : 0, u = snap(b, [1, 0, 1, 0], 0.4, 0.10), who = snap(b, [1, 1, -1, -1], 0.42, 0), R = cl((who + 1) / 2), up = [0.72, 1.05, 0.15], dw = [mid - 0.30, -0.80, 0.55], hipA = [0.50, -0.62, 0.05]; void one;
    const g = [0, 1, 2].map((i) => lerp(dw[i], up[i], u)); arms(p, ...[0, 1, 2].map((i) => lerp(g[i], hipA[i], R)), ...[0, 1, 2].map((i) => lerp(hipA[i], g[i], R)));
    const s = who; p.hx = s * lerp(-0.45, 0.35, u) * -a; p.hr = -s * (u - 0.5) * 0.36 * a; p.lx = s * lerp(-0.06, 0.16, u) * a; p.nr = s * lerp(-0.12, 0.20, u); p.ny = s * lerp(-0.45, 0.35, u); p.np = lerp(0.16, -0.22, u); p.hy = -0.08 - 0.06 * dn(b); feet(p, 1.3);
    p.fwR = 0.35 + 0.5 * R; p.fwL = 0.35 + 0.5 * (1 - R); p.fpR = -0.28 * R * u; p.fpL = -0.28 * (1 - R) * u; p.lookx = s * (u - 0.4); p.looky = u * 1.2 - 0.6; face(p, u > 0.6 ? 'smug' : 'open', u > 0.6 ? 'grin' : 'smug');
  }],
  moonwalk: [8, 0.5, (p, b, a) => {
    const go = b < 4 ? b / 4 : 2 - b / 4, d = snap(b / 4, [1, -1], 0.10, 0.06); p.yaw = 1.05 * d; p.ox = (0.5 - ease(go) * 0.35 - go * 0.65) * 1.5 * a;
    // one foot flat and sliding back, the other up on its toe; then they change over
    const w = mod(b, 2), foot = (o) => { const t = mod(w + o, 2); return t < 1 ? [lerp(0.42, -0.42, t), 0, 0] : [lerp(-0.42, 0.42, ease(t - 1)), 0.05, 0.95 * S(cl((t - 1) * 1.0) * PI) ** 0.5]; }, L = foot(0), R = foot(1);
    p.fzL = L[0]; p.fyL = L[1] * L[2]; p.fpL = L[2]; p.fzR = R[0]; p.fyR = R[1] * R[2]; p.fpR = R[2]; feet(p, 0.7, 0.05); p.hy = -0.05 - 0.04 * dn(b); p.lz = 0.20; p.hp = 0.10; p.np = 0.10 + 0.12 * dn(b); p.nz = 0.10 * K(2 * PI * b); toUs(p, 0.45 * d);
    arms(p, 0.35, -0.75, 0.45 * S(PI * b), 0.35, -0.75, -0.45 * S(PI * b)); if (d > 0) { p.aoR = 0.55; p.auR = 0.92; p.afR = 0.55; } else { p.aoL = 0.55; p.auL = 0.92; p.afL = 0.55; } p.lookx = 0.3 * d; face(p, 'smug', 'smug');
  }],
  shimmy: [4, 0.55, (p, b, a) => {
    const w = S(2 * PI * b * 3), s = side(b * 0.5, 1); p.tw = 0.42 * w * a; p.hw = -0.14 * w * a; p.lx = 0.08 * w; p.lz = 0.10 + 0.24 * s; p.hy = -0.12 - 0.10 * (0.5 + 0.5 * s); p.hz = -0.10 * s; feet(p, 1.3); p.jig = 1;
    arms(p, 0.92, -0.20 + 0.14 * w, 0.18 + 0.12 * w, 0.92, -0.20 - 0.14 * w, 0.18 - 0.12 * w); p.nr = 0.10 * S(PI * b); p.np = -0.10 * s; face(p, 'happy', 'grin'); p.ck = 1 + 0.03 * w;
  }],
  headbang: [2, 0.85, (p, b, a) => {
    const d = dn(b) ** 1.4, f = mod(b, 1), back = S(cl((f - 0.35) / 0.5) * PI); feet(p, 1.6, 0.5); p.lz = 0.10 + 0.62 * a * d - 0.18 * back; p.np = 0.15 + 0.60 * a * d - 0.35 * back; p.hy = -0.16 - 0.12 * d; p.hp = 0.25 * d; p.hz = -0.18 * d; p.nr = 0.10 * side(b); p.ear = -0.2 + 0.5 * back;
    arms(p, 0.62, lerp(0.55, 0.05, d), 0.62, 0.62, lerp(0.55, 0.05, d), 0.62); fists(p); face(p, d > 0.45 ? 'squeeze' : 'angry', d > 0.45 ? 'grit' : 'yell'); p.sq = 0.06 * d;
  }],
  shuffle: [2, 0.8, (p, b, a) => {
    // the running man: a knee up on the beat, stamped down, both slide
    const h = mod(b, 2), leg = (o) => { const t = mod(h + o, 2); if (t < 0.5) return [lerp(0.30, 0.44, t * 2), 0.46 * (1 - ease(t * 2)) * a, -0.25]; if (t < 1.5) return [lerp(0.44, -0.50, t - 0.5), 0, 0.0]; const u = (t - 1.5) * 2; return [lerp(-0.50, 0.30, ease(u)), ease(u) * 0.46 * a, 0.6 * (1 - u) - 0.25 * u]; }, L = leg(0), R = leg(1);
    p.yaw = 0.72; p.fzL = L[0]; p.fyL = L[1]; p.fpL = L[2]; p.fzR = R[0]; p.fyR = R[1]; p.fpR = R[2]; feet(p, 0.75, 0.1); const d = dn(b * 1); p.hy = -0.02 - 0.12 * dn(b + 0.5) * a; p.lz = 0.16; p.np = 0.06 + 0.10 * d; toUs(p, 0.25); const q = K(PI * b);
    arms(p, 0.45, -0.32 - 0.25 * q, 0.35 - 0.45 * q, 0.45, -0.32 + 0.25 * q, 0.35 + 0.45 * q); fists(p); p.tw = 0.18 * q; face(p, 'open', 'grin');
  }],
  robot: [4, 0.5, (p, b, a) => {
    const n = (l) => snap(b, l, 0.16, 0.10); feet(p, 1.1, 0.2); p.tw = n([0.5, 0.5, -0.5, -0.5]) * a * 0.8; p.ny = n([0, 0.6, 0, -0.6]); p.lz = n([0, 0.32, 0, 0.32]) * a; p.hx = n([0.2, 0.2, -0.2, -0.2]); p.hy = n([-0.02, -0.12, -0.02, -0.12]); p.nr = n([0.16, 0, -0.16, 0]);
    arms(p, n([0.80, 0.80, 0.66, 0.66]), n([0.62, 0.62, -0.62, -0.10]), n([0.15, 0.55, 0.5, 0.5]), n([0.66, 0.66, 0.80, 0.80]), n([-0.62, -0.10, 0.62, 0.62]), n([0.5, 0.5, 0.15, 0.55])); fists(p, 0.6); face(p, 'wide', mod(b, 2) < 1 ? 'smallo' : 'grit'); p.lookx = p.ny;
  }],
  stomp: [4, 0.75, (p, b, a) => {
    // a sumo's: the leg goes up and out, the floor gets it on the beat
    const i = Math.floor(b), f = b - i, s = i % 2 ? -1 : 1, l = f < 0.25 ? 0 : S(ease((f - 0.25) / 0.75) * PI) ** 0.8, land = (f > 0.88 ? ease((f - 0.88) / 0.12) : Math.exp(-f * 6)) * a; const who = -s;
    p[who > 0 ? 'fyR' : 'fyL'] = 0.55 * l * a; p[who > 0 ? 'fxR' : 'fxL'] = 1.45 + 0.35 * l; p[who > 0 ? 'fxL' : 'fxR'] = 1.45; p.fwL = p.fwR = 0.6; p.hx = -who * 0.62 * l; p.lx = -who * 0.26 * l * a; p.hr = who * 0.22 * l; p.nr = -who * 0.16 * l; p.hy = -0.20 - 0.14 * land + 0.10 * l; p.sq = 0.22 * land; p.oy = 0;
    arms(p, 0.95, -0.25 - 0.25 * land + 0.45 * l * (who > 0 ? 1 : 0.3), 0.3, 0.95, -0.25 - 0.25 * land + 0.45 * l * (who > 0 ? 0.3 : 1), 0.3); fists(p, 0.6); p.fat = 1 + 0.06 * land; p.ck = 1 + 0.12 * land; p.tk = l; face(p, land > 0.35 ? 'squeeze' : 'angry', land > 0.35 ? 'yell' : 'grin');
  }],
  flap: [2, 0.7, (p, b, a) => {
    const w = 0.5 + 0.5 * K(2 * PI * b * 2), s = side(b); feet(p, 1.1, 0.7); p.hy = -0.18 - 0.06 * w; p.lz = 0.24; p.hp = 0.35; p.hx = s * 0.35 * a; p.hr = s * 0.20; p.hw = s * 0.32 * a; arms(p, 0.80, lerp(-0.55, 0.52, w) * a, -0.05); p.nz = 0.32 * dn(b * 2) * a; p.nr = s * 0.12; p.np = 0.1; p.wag = s * 0.7; p.oy = 0.05 * w * a;
    p.fyL = max(0, s) * 0.14; p.fyR = max(0, -s) * 0.14; p.fpL = max(0, s) * 0.4; p.fpR = max(0, -s) * 0.4; face(p, 'wide', w > 0.5 ? 'o' : 'smallo');
  }],
  twist: [2, 0.6, (p, b, a) => {
    const s = side(b, 0.85), lo = 0.5 - 0.5 * K(PI * b); feet(p, 1.0, 0); p.hw = 0.85 * s * a; p.tw = -0.60 * s * a; p.fwL = 0.1 - 0.75 * s * a; p.fwR = 0.1 + 0.75 * s * a; p.fpL = p.fpR = 0.35; p.hy = -0.10 - 0.30 * lo; p.hx = s * 0.35; p.lz = 0.10; p.nr = s * 0.12; p.lx = -s * 0.16;
    arms(p, 0.72, -0.30 + 0.20 * s, 0.55 + 0.30 * s, 0.72, -0.30 - 0.20 * s, 0.55 - 0.30 * s); fists(p); face(p, 'happy', 'grin');
  }],
  floss: [4, 0.75, (p, b, a) => {
    // both straight arms to one side, hips to the other; one arm goes behind, then the other
    const w = b * 2, s = side(w, 0.55); feet(p, 1.25, 0.2); p.hx = -s * 0.90 * a; p.hr = -s * 0.30; p.lx = s * 0.05; p.hy = -0.10; const c = mid - 0.80;
    const l = s > 0 ? c : 1.0, r = s > 0 ? 1.0 : c, t = abs(s); arms(p, lerp(0.2, l, t), -0.42 - 0.4 * (1 - t), 0, lerp(0.2, r, t), -0.42 - 0.4 * (1 - t), 0); p.afL = lerp(0.4, s > 0 ? 0.62 : 0.05, t); p.afR = lerp(0.4, s > 0 ? 0.05 : 0.62, t); fists(p); p.nr = s * 0.05; face(p, 'open', 'smug');
  }],
  wave: [4, 0.4, (p, b, a) => {
    const w = PI * b, u = (o) => S(w - o); feet(p, 1.2); arms(p, 0.98, 0.15 + 0.62 * u(0) * a, 0.15, 0.98, 0.15 + 0.62 * u(2.6) * a, 0.15); p.lx = 0.20 * u(1.3) * a; p.tw = 0.18 * u(1.0); p.hx = -0.35 * u(1.8) * a; p.nr = 0.24 * u(1.5); p.hr = 0.12 * u(1.8); p.hy = -0.06 - 0.05 * u(1.3); p.nx = 0.10 * u(1.2); p.nu = 0.06 * u(1.3); p.lookx = -0.8 * K(w - 0.4); p.looky = 0.3 * u(1.3); face(p, 'relief', 'smile');
  }],
  cancan: [4, 0.8, (p, b, a) => {
    const i = Math.floor(b), f = b - i, right = i < 2, kick = i % 2 === 1 ? Math.exp(-f * 2.2) * (1 - ease((f - 0.6) / 0.4)) : ease((f - 0.55) / 0.45), knee = i % 2 === 0 ? S(cl(f / 0.95) * PI) * (1 - ease((f - 0.55) / 0.45)) : 0, n = right ? 'R' : 'L', s = right ? 1 : -1;
    p['fy' + n] = 1.12 * kick * a + 0.42 * knee; p['fz' + n] = 0.34 * kick * a + 0.25 * knee; p['fx' + n] = 1 + 1.55 * kick; p['fp' + n] = -0.9 * kick + 0.5 * knee; p.hx = -s * 0.70 * max(kick, knee); p.lx = -s * 0.30 * kick; p.hr = s * 0.25 * kick; p.lz = -0.16 * kick; p.hy = 0.02 - 0.12 * dn(b); p.oy = 0.08 * S(mod(b, 1) * PI) * a; p.nr = s * 0.10 * kick;
    onHips(p); face(p, 'happy', kick > 0.5 ? 'yell' : 'grin');
  }],
  belly: [4, 0.45, (p, b, a) => {
    const w = PI * b, c = K(w), s = S(w); feet(p, 1.35, 0.4); p.hx = c * 0.70 * a; p.hz = s * 0.22 * a; p.hr = c * 0.24 * a; p.hp = -s * 0.22 * a; p.hw = -s * 0.2; p.hy = -0.12; p.lx = -c * 0.14 * a; p.fat = 1.02 + 0.07 * s * a; p.nr = -c * 0.08; p.nx = -c * 0.08;
    arms(p, 0.95, 0.12 + 0.22 * S(w * 2), 0.3, 0.95, 0.12 - 0.22 * S(w * 2), 0.3); p.wag = -c * 0.8; face(p, 'relief', 'smug');
  }],
  headspin: [4, 1, (p, b, a) => {
    const t = b / 4, w = 2 * PI * b / 2; p.piv = 2; p.roll = PI; p.oy = -(D.H - 1) / D.L.hipY; p.yaw = 4 * PI * t; feet(p, 1.5 + 0.5 * S(w * 2), 0.6); p.fyL = 0.12 + 0.24 * S(w); p.fyR = 0.12 - 0.24 * S(w); p.fzL = 0.45 * K(w); p.fzR = -0.45 * K(w); p.fpL = p.fpR = 0.7; p.hx = 0.12 * S(w); arms(p, 0.75, 0.50, 0.1); face(p, 'wide', 'yell'); void a;
  }],
  roof: [4, 0.6, (p, b, a) => {
    const d = dn(b), s = side(b * 0.5, 1); feet(p, 1.35, 0.5); p.hy = -0.22 * a * d - 0.02; p.sq = 0.10 * d; p.st = 0.08 * (1 - d); arms(p, 0.78, lerp(1.08, 0.62, d), 0.25); p.np = -0.16 + 0.14 * d; p.nr = s * 0.10; p.hx = s * 0.20; p.looky = 0.5; face(p, 'happy', d > 0.5 ? 'grin' : 'yell'); p.fpL = p.fpR = 0.4 * (1 - d); p.tk = 1 - d;
  }],
  cossack: [2, 0.95, (p, b, a) => {
    const s = side(b, 0.7), R = max(0, s), L = max(0, -s), hop = 1 - dn(b); p.hy = -0.40 + 0.16 * hop; p.oy = 0.06 * hop; p.fzR = 0.45 * R; p.fzL = 0.45 * L; p.fxR = 0.9 + 1.9 * R; p.fxL = 0.9 + 1.9 * L; p.fyR = 0.42 * R * a; p.fyL = 0.42 * L * a; p.hx = -s * 0.25; p.hr = s * 0.15; p.fpR = -0.95 * R; p.fpL = -0.95 * L; p.lz = -0.10; p.hz = -0.12; p.nr = -s * 0.10; p.lx = -s * 0.08;
    arms(p, mid - 0.18, -0.02, 0.66, mid - 0.18, 0.06, 0.74); fists(p); face(p, 'happy', 'yell');
  }],
  waddle: [2, 0.45, (p, b, a) => {
    const s = side(b, 0.75); p.roll = s * 0.24 * a; feet(p, 1.0, 0.6); p.fyL = max(0, s) * 0.20; p.fyR = max(0, -s) * 0.20; p.hw = s * 0.28; p.tw = s * 0.1; p.nr = -s * 0.14; p.hx = 0.0; p.ox = 0.05 * s; arms(p, 0.78, -0.55 + 0.12 * S(PI * b), -0.12, 0.78, -0.55 - 0.12 * S(PI * b), -0.12); p.wag = s; p.hp = 0.18; p.hy = -0.04 * dn(b); face(p, 'open', 'smile'); p.lookx = s * 0.5;
  }],

  /* ------------------------------------------------ accents: once, on a note. The note is at phase 0 unless `at` says otherwise */
  jump: [2, 0.9, (p, b, a) => {
    // up off the note at once, legs apart in the air, and down on the next beat
    const t = cl(b / 1.0), air = 4 * t * (1 - t), land = b > 1 ? Math.exp(-(b - 1) * 5) * (1 - ease(b - 1)) : 0, go = 1 - ease(b * 4); p.oy = 0.85 * air * a * min(1, 36 / D.L.hipY) ** 0.7; p.hy = -0.24 * go - 0.30 * land; p.sq = 0.16 * go + 0.22 * land - 0.12 * air; p.fyL = p.fyR = 0.24 * air; feet(p, 1 + 0.9 * air * a, 0.5); p.fpL = p.fpR = 0.5 * air;
    const h = b < 1 ? ease(b * 3.5) : 1 - ease(b - 1); arms(p, lerp(0.5, 0.85, h), lerp(-0.7, 0.92, h), 0.2); p.ear = -0.4 * air; p.np = -0.15 * air; p.tk = air; face(p, air > 0.3 ? 'happy' : 'wide', air > 0.1 || land > 0.2 ? 'yell' : 'smile');
  }, 'accent'],
  clap: [1, 0.5, (p, b, a) => {
    const t = b < 0.5 ? 1 - ease(b * 2.6) * 0.75 : 0.25 * (1 - ease((b - 0.5) * 2)); clap(p, t, 0.10); p.hy = -0.10 * a * Math.exp(-b * 5); p.nr = 0.12 * (1 - b) * S(b * 6); p.sq = 0.10 * Math.exp(-b * 6); p.lx = 0.05; const k = ease((b - 0.7) / 0.3); if (k > 0) { p.aoL = lerp(p.aoL, 0.42, k); p.aoR = p.aoL; p.auL = lerp(p.auL, -0.86, k); p.auR = p.auL; p.afL = lerp(p.afL, 0.2, k); p.afR = p.afL; } face(p, 'happy', 'grin');
  }, 'accent'],
  kick: [1, 0.8, (p, b, a) => {
    const k = Math.exp(-b * 1.2) * (1 - ease((b - 0.45) / 0.55)); p.fyR = 1.05 * k * a; p.fzR = 0.40 * k; p.fxR = 1 + 1.6 * k; p.hr = 0.22 * k; p.fpR = -0.8 * k; p.hx = -0.5 * k; p.lx = -0.30 * k; p.lz = -0.12 * k; p.nr = -0.08 * k; p.hy = 0.04 * k; arms(p, lerp(0.42, 0.95, k), lerp(-0.86, 0.35, k), 0.1, lerp(0.42, 0.8, k), lerp(-0.86, -0.1, k), lerp(0.2, -0.3, k)); p.fpL = 0.35 * k; face(p, 'angry', 'yell');
  }, 'accent'],
  dab: [1, 0.7, (p, b, a) => {
    const k = 1 - ease((b - 0.6) / 0.4), o = Math.exp(-b * 6) * S(b * 16) * 0.10; arms(p, lerp(0.42, 1.05, k), lerp(-0.86, 0.55 + o, k), 0.1, lerp(0.42, mid - 0.50, k), lerp(-0.86, 0.62, k), 0.80); p.lx = -0.12 * k; p.nr = -0.30 * k; p.ny = 0.30 * k; p.np = 0.34 * k; p.hx = 0.35 * k; p.hy = -0.10 * k; feet(p, 1.25); face(p, 'relief', 'smug'); void a;
  }, 'accent'],

  /* ------------------------------------------------ holds: for a long note. The arms are out by the first quarter; then he only trembles */
  'hold.wide': [2, 0.5, (p, b, a) => {
    const v = S(2 * PI * b * 3), w = K(PI * b); feet(p, 1.4, 0.5); arms(p, 0.98, 0.55 + 0.03 * v, 0.2, 0.98, 0.55 - 0.03 * v, 0.2); p.np = -0.24; p.lz = -0.16; p.st = 0.10; p.hy = -0.04 + 0.02 * w; p.nr = 0.09 * w; p.hx = 0.12 * w; p.fat = 1.05 + 0.015 * v; p.tk = 1; p.ear = -0.15; face(p, 'relief', 'yell'); void a;
  }, 'hold'],
  'hold.point': [2, 0.5, (p, b, a) => {
    const w = K(PI * b), v = S(2 * PI * b * 2) * 0.03; feet(p, 1.5, 0.5); p.fxR = 1.7; p.hx = -0.55; p.hr = 0.22; p.lx = 0.20; p.nr = 0.14 + 0.03 * w; p.ny = 0.2; p.np = -0.12; arms(p, 0.50, -0.62, 0.05, 0.82, 1.02 + v, 0.15); p.hy = -0.10 + 0.02 * w; p.fpR = -0.3; p.lookx = 0.6; p.looky = 0.7; face(p, 'smug', 'grin'); void a;
  }, 'hold'],
  'hold.sing': [2, 0.4, (p, b, a) => {
    const v = S(2 * PI * b * 4), w = K(PI * b); feet(p, 1.1); arms(p, mid + 0.1, -0.12, 0.7, 0.85, 0.25 + 0.05 * w, 0.4); p.lx = 0.10 * w; p.nr = 0.12 * w; p.np = -0.18; p.hx = 0.18 * w; p.mouth = 'o'; p.eyes = 'relief'; p.nu = 0.02 * v; p.st = 0.05; p.tk = 0.6; void a;
  }, 'hold'],

  /* ------------------------------------------------ coming, going, standing about */
  enter: [4, 0.7, (p, b, a) => {
    if (b < 2) { const s = side(b * 2, 0.8), d = dn(b * 2); p.yaw = 0.62; p.hy = -0.10 * d; p.roll = s * 0.05; p.fzL = -s * 0.42; p.fzR = s * 0.42; p.fyL = max(0, S(2 * PI * b)) * 0.24; p.fyR = max(0, -S(2 * PI * b)) * 0.24; toUs(p, 0.1); arms(p, 0.45, -0.72, 0.5 * s, 0.6, 0.85 + 0.12 * S(b * 14), 0.3); face(p, 'happy', 'grin'); }
    else if (b < 3) { const t = b - 2, air = 4 * t * (1 - t); p.yaw = 0.62 + (2 * PI - 0.62) * ease(t); p.oy = 0.62 * air * a; p.fyL = p.fyR = 0.20 * air; p.hy = -0.2 * (1 - ease(t * 4)); arms(p, 0.7, lerp(-0.2, 0.9, t), 0.1); face(p, 'wide', 'yell'); }
    else { const f = b - 3, o = Math.exp(-f * 4) * S(f * 13) * 0.10, l = Math.exp(-f * 6); p.hy = -0.26 * l - 0.04; p.sq = 0.20 * l; feet(p, 1.4, 0.5); arms(p, 0.96, 0.52 + o, 0.25); p.nr = o; p.tk = 1 - l; face(p, 'happy', 'grin'); }
  }, 'enter'],
  leave: [4, 0.6, (p, b, a) => {
    if (b < 2) { const k = ease(b * 2); arms(p, 0.50, -0.70, 0.1, lerp(0.42, 0.82, k) + 0.16 * S(b * 2 * PI * 1.5) * k, lerp(-0.86, 0.98, k), 0.25); p.nr = 0.12 * S(PI * b); p.lx = 0.08 * k; p.hy = -0.05 * dn(b); face(p, b < 1 ? 'happy' : 'wink', 'grin'); }
    else { const t = b - 2, s = side(t * 2, 0.8), k = ease(t * 2.5); p.yaw = -1.25 * k; p.hy = -0.12 * k + 0.05 * dn(t * 2); p.lz = 0.24 * k; p.fzL = -s * 0.40; p.fzR = s * 0.40; p.fyL = max(0, S(2 * PI * t)) * 0.36; p.fyR = max(0, -S(2 * PI * t)) * 0.36; p.fpL = p.fpR = 0.4; arms(p, 0.5, -0.10, 0.62); toUs(p, t < 1 ? 0 : -1.0); p.wag = s; p.hr = s * 0.14; face(p, 'smug', 'smug'); } void a;
  }, 'leave'],
  idle: [8, 0.1, (p, b, a, T) => {
    const br = S(T * 2.6), w = K(PI * b / 4); p.fat = 1 + 0.018 * br; p.nu = 0.022 * br; p.st = 0.012 * br; p.hx = 0.26 * w; p.hr = 0.07 * w; p.lx = -0.04 * w; p.nr = 0.05 * w; p.auL += 0.02 * br; p.auR += 0.02 * br; p.aoL += 0.03 * w; p.aoR -= 0.03 * w; p.hy = -0.02 * dn(b) * (0.4 + a); p.np = 0.03 * dn(b);
    const look = snap(b / 2, [0, 0.9, 0, -0.9], 0.16, 0); p.ny = look * 0.5; p.lookx = look; if (b > 5.0 && b < 7.0) { const k = ease((b - 5) * 3) * (1 - ease((b - 6.6) * 3)); p.aoR = lerp(p.aoR, 0.42, k); p.auR = lerp(p.auR, -0.55 + 0.06 * S(T * 24), k); p.afR = lerp(p.afR, -0.42, k); p.hr -= 0.10 * k; p.hx -= 0.2 * k; p.ck = 1 + 0.03 * S(T * 24) * k; face(p, k > 0.5 ? 'relief' : 'open', 'smile'); }      // an itch
  }, 'idle'],

  /* ------------------------------------------------ and why they are called the Poop Friends */
  'poo.squat': [4, 0.8, (p, b, a, T) => {
    // beat 1: uh-oh. Turned, bum out, and a strain that grows until beat 3, when it drops. Then: bliss.
    const back = ease(b / 0.55), k = cl((b - 0.5) / 1.5), out = b >= 2, v = b - 2, puff = out ? Math.exp(-v * 4) : 0, end = ease((b - 3.45) / 0.55), j = S(T * 62) * (out ? 0 : k); p.yaw = 2.22 * back; feet(p, 1.35, 0.5); toUs(p, 0.35); p.nr = 0.10 * back;
    if (!out) { p.hy = -0.34 * back - 0.06 * k; p.lz = 0.62 * back; p.hp = 0.42 * back + 0.10 * k; p.hz = -0.18 * back; p.ck = 1.08 + 0.14 * k; p.nx = 0.02 * j; p.hx = 0.025 * j; p.nu = -0.12 * k; p.red = 0.25 + 0.75 * k; p.sweat = 1.2 * k; p.sq = 0.06 * k; p.ear = 0.8 * k; p.tk = -0.6; arms(p, 0.55, -0.55, 0.62); fists(p);
      if (b < 0.5) { p.sweat = 0; p.red = 0; face(p, 'wide', 'smallo'); } else face(p, k > 0.8 ? 'bulge' : 'squeeze', k > 0.8 ? 'cheeks' : 'grit'); }
    else { p.hy = lerp(-0.40, -0.20, ease(v)) + 0.14 * puff; p.lz = lerp(0.55, 0.22, ease(v * 1.2)); p.hp = 0.5 - 0.2 * ease(v); p.hz = -0.18; p.ck = 1.06 + 0.24 * S(v * 20) * Math.exp(-v * 3) + 0.1 * puff; p.red = 0.4 * puff; p.nr = 0.10 + 0.10 * S(PI * v); p.np = -0.16; p.ear = -0.3 * puff; p.tk = ease(v * 3); p.sq = -0.12 * puff; arms(p, 0.35, lerp(-0.6, -0.3, ease(v)), 0.6); face(p, 'relief', v < 0.45 ? 'o' : 'smile'); p.yaw = lerp(2.22, 1.9, end); } void a;
  }, 'poo'],
  'poo.shake': [2, 0.7, (p, b, a) => {
    const s = S(2 * PI * b * 2.5) * (1 - ease((b - 1.5) * 2)), k = 1 - ease((b - 1.6) / 0.4) * 0.5; p.yaw = 2.45; feet(p, 1.35, 0.5); p.hy = -0.24 * k; p.lz = 0.52 * k; p.hp = 0.46 * k; p.hx = 0.50 * s * a; p.hr = 0.16 * s; p.hw = 0.34 * s * a; p.wag = s; p.ck = 1.10; toUs(p, 0.2); p.nr = -0.08 * s; arms(p, 0.50, -0.45, 0.45); p.fpL = max(0, s) * 0.4; p.fpR = max(0, -s) * 0.4; face(p, 'happy', b < 1 ? 'tongue' : 'grin');
  }, 'poo'],
  'poo.proud': [4, 0.5, (p, b, a) => {
    // hands on hips, chest out, and a finger that says: mine
    const k = ease(b / 0.7), e = 1 - ease((b - 3.5) / 0.5), pt = ease((b - 0.8) / 0.4), jab = dn(b * 2) * pt; p.yaw = lerp(1.9, 0.75, k); feet(p, 1.2, 0.5); p.lz = -0.16 * k; p.st = 0.08 * k; p.hx = 0.25; p.hy = -0.03 * dn(b); toUs(p, lerp(0.2, b > 1.8 && b < 2.6 ? -0.75 : 0.05, k)); p.np = -0.10 + (b > 1.8 && b < 2.6 ? 0.25 : 0); p.nr = -0.10 * pt; p.tk = 0.7 * pt;
    arms(p, lerp(0.42, 0.50, k), -0.60 - 0.10 * jab, lerp(0.05, -0.80, pt) - 0.12 * jab, 0.50, -0.62, 0.05); p.auL = lerp(-0.6, -0.55 - 0.1 * jab, pt); p.lookx = b > 1.8 && b < 2.6 ? -0.8 : 0; face(p, b > 1.8 && b < 2.6 ? 'happy' : 'smug', b > 2.6 ? 'grin' : 'smug'); void a; void e;
  }, 'poo'],
};

/** id -> { beats, loop, energy (how lively it is at its best), kind, drop (poo.squat: the phase at which it falls), travel (it wanders to and fro) } */
export const MOVES = Object.fromEntries(Object.entries(DANCE).map(([id, [beats, energy, , kind = 'groove']]) => [id, { beats, loop: kind === 'groove' || kind === 'hold' || kind === 'idle', energy, kind }]));
MOVES['poo.squat'].drop = 0.5; MOVES.jump.land = 0.5;

/** What suits whom: grooves from gentle to wild, then everybody's favourite accent. The stage may use anything for anybody. */
export const REPERTOIRE = {
  hippo:    { grooves: ['bounce', 'sway', 'belly', 'stomp', 'twerk', 'roof', 'step', 'worm'], accent: 'jump' },
  wombat:   { grooves: ['bounce', 'step', 'robot', 'twerk', 'shuffle', 'cossack', 'stomp', 'headspin'], accent: 'clap' },
  bird:     { grooves: ['bounce', 'flap', 'step', 'shimmy', 'twist', 'shuffle', 'spin', 'wave'], accent: 'jump' },
  rabbit:   { grooves: ['bounce', 'step', 'shimmy', 'floss', 'twist', 'shuffle', 'spin', 'headbang'], accent: 'kick' },
  elephant: { grooves: ['bounce', 'sway', 'stomp', 'belly', 'roof', 'twerk', 'point', 'headbang'], accent: 'jump' },
  penguin:  { grooves: ['waddle', 'sway', 'flap', 'step', 'spin', 'worm', 'twist', 'wave'], accent: 'clap' },
  goose:    { grooves: ['bounce', 'wave', 'flap', 'moonwalk', 'headbang', 'cancan', 'step', 'waddle'], accent: 'kick' },
  kengo:    { grooves: ['bounce', 'point', 'floss', 'moonwalk', 'robot', 'shuffle', 'spin', 'worm'], accent: 'dab' },
  bubble:   { grooves: ['sway', 'wave', 'belly', 'bounce', 'spin', 'shimmy', 'twist', 'headspin'], accent: 'jump' },
  monkey:   { grooves: ['bounce', 'sway', 'point', 'roof', 'moonwalk', 'cossack', 'twerk', 'headspin'], accent: 'clap' },
  duck:     { grooves: ['waddle', 'bounce', 'flap', 'twist', 'twerk', 'step', 'shimmy', 'spin'], accent: 'jump' },
  cow:      { grooves: ['sway', 'step', 'cancan', 'belly', 'twerk', 'headbang', 'point', 'roof'], accent: 'kick' },
  sponge:   { grooves: ['bounce', 'twist', 'robot', 'floss', 'wave', 'cossack', 'point', 'cancan'], accent: 'dab' },
};

/* Where one part of a move gives way to the next: [beat, how many beats the change takes]. The new part starts from exactly where the old one
   stopped and what is left of the difference fades, so that no limb is in two places within a frame. Landings are short: they should hit. */
const JOINS = {
  spin: [[1, 0.22], [3, 0.14]], moonwalk: [[3.8, 0.35], [7.8, 0.35]], shuffle: [[0.5, 0.2], [1.5, 0.2]], floss: [0, 1, 2, 3].flatMap((i) => [[i + 0.25, 0.12], [i + 0.75, 0.12]]),
  jump: [[1, 0.08]], enter: [[2, 0.2], [3, 0.12]], leave: [[2, 0.25], [3, 0.25]], 'poo.squat': [[0.5, 0.2], [2, 0.12]], 'poo.proud': [[1.8, 0.16], [2.6, 0.16]],
};
const was = rest(), now = rest(), E = 1e-5;
/** Fill pose p. d: dims(id). phase 0..1, energy 0..1, T: seconds (only breath, tremble and itches use it). */
export function strike(p, d, id, phase, energy, T = 0) {
  rest(p); D = d; mid = -d.shX / d.L.armL; const m = Object.hasOwn(DANCE, id) ? DANCE[id] : DANCE.idle, loop = MOVES[id]?.loop !== false;
  phase = Number.isFinite(phase) ? phase : 0; phase = loop ? mod(phase, 1) : cl(phase, 0, 0.99999); 
  const n = m[0]; let b = phase * n; for (const [at] of JOINS[id] || []) if (Math.abs(b - at) < E) b = at + E;      // (exactly on a join: already the new part)
  const a = 0.55 + 0.6 * cl(Number.isFinite(energy) ? energy : 0.5); m[2](p, b, a, T);
  for (const [at, w] of JOINS[id] || []) {
    const t = loop ? mod(b - at, n) : b - at; if (t < 0 || t >= w) continue; const k = 1 - ease(t / w);
    m[2](rest(was), at - E, a, T); m[2](rest(now), at + E, a, T); for (const q of KEYS) { let e = was[q] - now[q]; if (e && ANGLES.has(q)) e -= 2 * PI * Math.round(e / 2 / PI); if (e) p[q] += e * k; }
  }
  return p;
}
