// The friends' noises that are not words (a strain, a yelp, a hooray) and crowds of people: a buzz (the folds) rung through a mouth.
// A copy of the Studio's js/audio/voice.js without its babble; the throat is poofighter's (speak).
import { SR, Svf, TAU, buf, clamp, finish, lerp, mix, rand, smooth, wander } from './dsp.js';
import { ANIMALS } from '../core/catalog.js';

export const WHO = Object.keys(ANIMALS);
/** size of the mouth (1 = a grown-up), and how rough the voice is */
const MOUTH = { rabbit: [1.24, .03], wombat: [1.02, .12], penguin: [1.18, .06], goose: [1.1, .16], cow: [.86, .1], hippo: [.78, .16], bird: [1.28, .05], elephant: [.72, .18] };
const semis = (n) => Math.pow(2, n / 12);
/** f0: from the pitch in the catalog. These all go up an octave from there, so the high ones start a little lower. */
const THROAT = WHO.map((id) => { const f0 = 261.63 * semis(+ANIMALS[id].voice || 0), [k, rasp] = MOUTH[id] || [1, .1]; return { f0: 250 * Math.pow(f0 / 250, .72), k, rasp }; });
const VOW = { a: [740, 1150, 2450], ae: [680, 1700, 2450], e: [530, 1800, 2480], i: [290, 2250, 2950], o: [560, 860, 2400], u: [320, 850, 2240], uh: [640, 1190, 2390], er: [490, 1330, 1750], m: [250, 950, 2100], ng: [280, 1500, 2300] };

export function speak(r, v, o) {
  const { dur, say } = o, out = buf(dur), n = out.length, slow = wander(r, 6, dur), rasp = o.rasp ?? v.rasp, F = [new Svf(), new Svf(), new Svf()];
  let ph = 0, last = 0, hit = 1, seg = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, k = t / dur, f = v.f0 * o.f(k) * (1 + 0.025 * slow(t) + (o.vib || 0) * Math.sin(TAU * 6 * t));
    if ((i & 15) === 0) {
      while (seg < say.length - 2 && k > say[seg + 1][0]) seg++;
      const [k0, v0] = say[seg], [k1, v1] = say[Math.min(seg + 1, say.length - 1)], m = k1 > k0 ? smooth((k - k0) / (k1 - k0)) : 1, A = VOW[v0], B = VOW[v1];
      F[0].set(Math.max(lerp(A[0], B[0], m) * v.k, f * 1.05), 5); F[1].set(lerp(A[1], B[1], m) * v.k, 8); F[2].set(Math.min(4000, lerp(A[2], B[2], m) * v.k), 8);
    }
    ph += f / SR; if (ph >= 1) { ph -= 1; hit += (1 + rasp * 1.4 * (r() - 0.5) - hit) * 0.7; }
    const flow = ph < 0.42 ? 0.5 - 0.5 * Math.cos(Math.PI * ph / 0.42) : ph < 0.7 ? 0.5 + 0.5 * Math.cos((ph - 0.42) / 0.28 * Math.PI) : 0;      // both ends of the closing are round
    const x = (flow - last) * SR / f * 0.18 * hit + (r() * 2 - 1) * (o.breath ?? 0.1) * (0.35 + 0.65 * flow); last = flow;
    for (const q of F) q.run(x);
    let y = F[0].bp - F[1].bp * 0.75 + F[2].bp * 0.4 + 0.12 * x;
    if (o.trill) y *= 1 - (o.trillDepth ?? 0.6) * (0.5 + 0.5 * Math.sin(TAU * o.trill * t));
    out[i] = y * Math.max(0, o.a(k));
  }
  return out;
}
const arch = (up, down) => (k) => smooth(k / up) * (1 - smooth((k - 1 + down) / down));
export const line = (...p) => (k) => { let i = 0; while (i < p.length - 2 && k > p[i + 1][0]) i++; return lerp(p[i][1], p[i + 1][1], smooth((k - p[i][0]) / (p[i + 1][0] - p[i][0]))); };
const j = (r, by = 0.07) => 1 + by * (r() * 2 - 1), T = (w) => THROAT[clamp(w | 0, 0, THROAT.length - 1)];


/** several goes of one voice after another: ha ha ha */
const run = (r, x, v, times, dur, f, say, o = {}) => times.forEach((t, i) => mix(x, speak(r, v, { dur: dur * rand(r, .92, 1.08), f: line([0, f(i) * 1.12], [1, f(i) * .86]), a: arch(.12, .6), say, breath: .28, ...o }), Math.pow(.96, i), t));

/* (r, who) -> channels */
export const VOICES = {
  /** "yaa-HAAY" */
  cheer(r, w) {
    const p = j(r), v = T(w), x = buf(1);
    mix(x, speak(r, v, { dur: .22, f: line([0, 1.1 * p], [1, 1.45 * p]), a: arch(.15, .35), say: [[0, 'i'], [.4, 'a'], [1, 'a']] }), .8);
    mix(x, speak(r, v, { dur: rand(r, .5, .62), f: line([0, 1.5 * p], [.2, 1.95 * p], [.7, 1.8 * p], [1, 1.45 * p]), a: arch(.1, .45), say: [[0, 'a'], [.45, 'ae'], [1, 'i']], vib: .015 }), 1, .2);
    return finish(x, .11, .58, .1);
  },
  /** "hnnnng", going up, and an "ah" when it arrives */
  strain(r, w) {
    const p = j(r), v = T(w), x = buf(.98);
    mix(x, speak(r, v, { dur: .64, f: line([0, 1 * p], [.6, 1.22 * p], [1, 1.55 * p]), a: arch(.2, .2), say: [[0, 'm'], [.5, 'ng'], [1, 'ng']], breath: .2, trill: 19, trillDepth: .35 }), 1);
    mix(x, speak(r, v, { dur: .3, f: line([0, 1.45 * p], [1, .95 * p]), a: arch(.12, .7), say: [[0, 'a'], [1, 'uh']], breath: .4 }), .4, .65);
    return finish(x, .09, .52, .08);
  },
  /** "waaAAH!": the ground has gone */
  yelp(r, w) { const p = j(r); return finish(speak(r, T(w), { dur: rand(r, .55, .66), f: line([0, 1.1 * p], [.35, 2 * p], [1, 1.4 * p]), a: arch(.12, .4), say: [[0, 'u'], [.25, 'a'], [1, 'ae']], breath: .14, vib: .03 }), .1, .56, .1); },
  /** "ugh" */
  effort(r, w) { const p = j(r); return finish(speak(r, T(w), { dur: rand(r, .2, .26), f: line([0, 1.15 * p], [1, .85 * p]), a: arch(.1, .6), say: [[0, 'uh'], [1, 'm']], breath: .22 }), .08, .48, .06); },
};

/** a room full of them: n throats saying the same thing, not quite together. make(r, v, i) -> samples; spread: seconds. Two channels. */
export function crowd(r, dur, n, spread, make) {
  const L = buf(dur), R = buf(dur); for (let i = 0; i < n; i++) { const v = { f0: 118 * Math.pow(3, r()), k: rand(r, .85, 1.2), rasp: rand(r, .03, .2) }, x = make(r, v, i), p = rand(r, .15, .85), t = r() * spread, a = rand(r, .6, 1); mix(L, x, a * Math.cos(p * Math.PI / 2), t); mix(R, x, a * Math.sin(p * Math.PI / 2), t); }
  return [L, R];
}
export { arch };
