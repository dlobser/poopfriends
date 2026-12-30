// A mouth that can say a word: made for the battle cries (cries.js). voice.js has throats that groan; this one has lips, a tongue and a nose.
//
// A buzz (the folds: open slowly, snap shut) and breath go one after the other through five resonances (the mouth) and a nose that can be opened. A word is a list of
// phones; what the mouth does is worked out every 2 ms and glides from phone to phone, and that glide is most of what makes a P a P: the lips shut, nothing comes
// out, a puff, and the resonances rise out of the lips into the vowel. Plain arithmetic like dsp.js: it runs in the worker, on the page and under node.
import { SR, TAU, clamp, lerp, smooth, wander } from './dsp.js';

const HOP = 64;      // samples between two looks at the mouth
/* f: resonances of a grown-up; v: voice, h: breath, s: hiss; n: how open the nose is, z: the hole it leaves; shut: [seconds shut, puff at Hz, how loud, breath after it, voice behind shut lips] */
export const PHONES = {
  aa: { f: [760, 1120, 2500], v: 1 }, ae: { f: [700, 1720, 2480], v: 1 }, eh: { f: [560, 1840, 2520], v: 1 }, uh: { f: [640, 1200, 2420], v: 1 }, ee: { f: [285, 2290, 3010], v: 1 }, oo: { f: [320, 830, 2260], v: 1 }, ow: { f: [480, 880, 2350], v: 1 },
  yu: { f: [330, 1380, 2300], v: 1 }, lu: { f: [335, 1050, 2350], v: 1 },      // the same oo after a Y or an L: the tongue is still in front
  h: { v: 0, h: 0.9 }, r: { f: [400, 1180, 1620], v: 0.7 }, l: { f: [350, 1080, 2750], v: 0.62 }, y: { f: [265, 2250, 3000], v: 0.7 }, w: { f: [300, 620, 2200], v: 0.7 },
  m: { f: [260, 1050, 2200], v: 0.55, n: 1, z: 1050 }, n: { f: [270, 1650, 2550], v: 0.55, n: 1, z: 1700 },
  p: { f: [280, 740, 2150], shut: [0.06, 900, 1.0, 0.045, 0] }, b: { f: [260, 760, 2150], shut: [0.045, 700, 0.7, 0.004, 0.22] }, k: { f: [300, 1750, 2200], shut: [0.05, 1900, 1.3, 0.05, 0] },
};
const WIDTH = [85, 105, 160, 240, 300];

class Ring { // one resonance (or, with hole, the opposite)
  constructor() { this.a = 1; this.b = 0; this.c = 0; this.p = 0; this.q = 0; }
  set(f, w) { const r = Math.exp(-Math.PI * w / SR); this.c = -r * r; this.b = 2 * r * Math.cos(TAU * Math.min(f, SR * 0.45) / SR); this.a = 1 - this.b - this.c; }
  run(x) { const y = this.a * x + this.b * this.p + this.c * this.q; this.q = this.p; this.p = y; return y; }
  hole(x) { const y = (x - this.b * this.p - this.c * this.q) / this.a; this.q = this.p; this.p = x; return y; }
}
/** moving average, there and back: a glide `w` frames long */
function soften(a, w) { const n = a.length, o = new Float32Array(n), h = Math.max(1, w >> 1); for (let pass = 0; pass < 2; pass++) { let s = 0; for (let i = -h; i <= h; i++) s += a[clamp(i, 0, n - 1)]; for (let i = 0; i < n; i++) { o[i] = s / (2 * h + 1); s += a[Math.min(n - 1, i + h + 1)] - a[Math.max(0, i - h)]; } a.set(o); } return a; }

/** Sing `phones` = [[name, seconds, Hz or [Hz from, Hz to], loudness], ...] with throat
 *  V = { k mouth size, rasp, breath, nose, open (share of a cycle the folds are open), tilt Hz, vib [Hz, depth], trill [Hz, depth], crack, two }. tired: 0 fresh, 1 worn out.
 *  -> { x: samples, marks: [[name, from, to], ...] } (marks are for the tests) */
export function sing(r, phones, V, tired = 0) {
  // the mouth, every 2 ms
  const plan = []; let first = true;
  phones.forEach(([name, dur, hz, loud = 1], i) => {
    const P = PHONES[name], next = PHONES[phones[Math.min(phones.length - 1, i + 1)][0]];
    if (P.shut) { const [shut, puff, amp, breath, bar] = P.shut; const s = dur ?? (first ? 0.012 : shut); if (s > 0) plan.push({ name, dur: s, f: P.f, v: bar, h: 0, hz, loud }); if (breath) plan.push({ name, dur: Math.max(0.006, breath), f: P.f, v: 0, h: 0.75, hz, loud, puff, amp, snap: 1 }); }
    else plan.push({ name, dur, f: P.f || next.f, v: P.v, h: P.h || 0, n: P.n, z: P.z, hz, loud });
    first = false;
  });
  const total = plan.reduce((a, q) => a + q.dur, 0), N = Math.ceil(total * SR / HOP) + 1, tr = Array.from({ length: 7 }, () => new Float32Array(N)), [F1, F2, F3, AV, AH, NO, ZE] = tr, pitch = new Float32Array(N), marks = [], puffs = [];
  let t = 0, last = 200; for (const q of plan) { if (q.hz) last = Array.isArray(q.hz) ? q.hz[0] : q.hz; if (last) break; }
  for (const q of plan) {
    const a = Math.round(t * SR / HOP), b = Math.min(N, Math.round((t + q.dur) * SR / HOP) + 1), from = q.hz ? (Array.isArray(q.hz) ? q.hz[0] : q.hz) : last, to = q.hz ? (Array.isArray(q.hz) ? q.hz[1] : q.hz) : last;
    for (let i = a; i < b; i++) { F1[i] = q.f[0]; F2[i] = q.f[1]; F3[i] = q.f[2]; AV[i] = q.v * q.loud; AH[i] = q.h * q.loud; NO[i] = q.n || 0; ZE[i] = q.z || 0; pitch[i] = Math.log2(from * Math.pow(to / from, smooth((i - a) / Math.max(1, b - a)))); }
    if (q.puff) puffs.push([Math.round(t * SR), q.puff * V.k, q.amp * q.loud]); marks.push([q.name, t, t + q.dur]); last = to; t += q.dur;
  }
  for (let i = N - 1, z = 0; i >= 0; i--) { if (ZE[i]) z = ZE[i]; else ZE[i] = z || 1200; }
  for (const f of [F1, F2, F3]) soften(f, 20); soften(NO, 9); soften(ZE, 9); soften(AH, 4); soften(AV, 5); soften(pitch, 14);
  // the sound
  const n = (N - 1) * HOP, out = new Float32Array(n), R = [new Ring(), new Ring(), new Ring(), new Ring(), new Ring()], np = new Ring(), nz = new Ring(), slow = wander(r, 5, total), fast = wander(r, 40, total), breath = V.breath + tired * 0.5, rasp = V.rasp + tired * 0.25;
  let ph = 0, ph2 = 0.3, beat = 1, odd = 0, lp = 0, open = V.open, hold = 0; const k = V.k ** 0.75; np.set(270, 100); R[3].set(3500 * k, WIDTH[3]); R[4].set(Math.min(4650 * k, 6500), WIDTH[4]);
  const fold = (q, dt) => { const x = q / open; let y = q < open ? 2 * x - 3 * x * x : 0; const d = (q - open) / dt; if (d >= 0 && d < 1) y -= (1 - d) * (1 - d) / 2; else if (d < 0 && d > -1) y += (1 + d) * (1 + d) / 2; return y; };
  for (let i = 0; i < n; i++) {
    const fr = i / HOP, j = fr | 0, m = fr - j, s = i / SR;
    if (i % HOP === 0) {
      hold = AV[j] > 0.8 ? hold + HOP / SR : 0;      // how long this vowel has been held: the wobble comes in late, as a singer's does
      const f0 = 2 ** pitch[j], lazy = tired * 0.3; R[0].set(Math.max(lerp(F1[j], 520, lazy) * k ** 0.8, f0 * 1.06), WIDTH[0] + 90 * NO[j] + 40 * AH[j]); R[1].set(lerp(F2[j], 1250, lazy) * k, WIDTH[1]); R[2].set(lerp(F3[j], 2450, lazy) * k, WIDTH[2]);
      const nose = clamp(NO[j] + V.nose * AV[j], 0, 1); nz.set(lerp(270, ZE[j] * k, nose), lerp(100, 160, nose));
    }
    const late = smooth((hold - 0.12) / 0.25), up = V.crack && hold < 0.045 && AV[j] > 0.5 ? V.crack : 1, f0 = 2 ** lerp(pitch[j], pitch[j + 1] ?? pitch[j], m) * up * (1 + 0.010 * slow(s) + (0.006 + 0.02 * tired) * fast(s) + V.vib[1] * late * Math.sin(TAU * V.vib[0] * s)) * (1 - tired * 0.07 * smooth(s / 0.5)), dt = f0 / SR;
    ph += dt; if (ph >= 1) { ph -= 1; odd ^= 1; beat = clamp(1 + rasp * (0.8 * (r() * 2 - 1) - (odd ? 0.5 : 0)), 0.1, 1.7); }
    let g = fold(ph, dt) * beat; if (V.two) { ph2 += dt * 1.028; if (ph2 >= 1) ph2 -= 1; g = g * 0.72 + fold(ph2, dt * 1.028) * V.two; }
    const av = lerp(AV[j], AV[j + 1] ?? 0, m), ah = lerp(AH[j], AH[j + 1] ?? 0, m), no = r() * 2 - 1; lp += (g - lp) * (1 - Math.exp(-TAU * V.tilt * (1 - 0.6 * tired) / SR));
    let x = lp * av * (1 - 0.45 * tired) + no * 0.11 * (ah + breath * av * (ph < open ? 1 : 0.4)); if (V.trill) x *= 1 - V.trill[1] * late * (0.5 + 0.5 * Math.sin(TAU * V.trill[0] * s));
    x = nz.hole(np.run(x)); for (const q of R) x = q.run(x); out[i] = x;
  }
  // the puffs of the lips do not go through the mouth: they are in front of it
  for (const [at, f, amp] of puffs) { const b = new Ring(); b.set(f, f * 0.9); for (let i = 0, e = 1; i < SR * 0.03 && at + i < n; i++) { e *= Math.exp(-1 / (0.006 * SR)); out[at + i] += b.run((r() * 2 - 1) * e) * 0.55 * amp; } }
  return { x: out, marks };
}
