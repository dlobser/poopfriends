// Small funny voices: a buzz (the folds) rung through a mouth. Enough for "yay", "aww" and "hnnng", not for words.
// The throat is a copy of poofighter/js/audio/voice.js (speak), with softer folds.
import { SR, Svf, TAU, buf, clamp, finish, lerp, mix, rand, smooth, wander } from './dsp.js';

export const WHO = ['rabbit', 'wombat', 'penguin', 'goose', 'cow', 'hippo', 'bird', 'elephant'];
/** pitch of each animal's voice, size of its mouth (1 = a grown-up), and how rough it is */
const THROAT = [[350, 1.28, .04], [205, 1.02, .16], [300, 1.18, .08], [320, 1.12, .2], [150, .84, .14], [128, .78, .22], [410, 1.3, .06], [104, .7, .28]].map(([f0, k, rasp]) => ({ f0, k, rasp }));
const VOWELS = { a: [740, 1150, 2450], ae: [680, 1700, 2450], e: [530, 1800, 2480], i: [290, 2250, 2950], o: [560, 860, 2400], u: [320, 850, 2240], uh: [640, 1190, 2390], er: [490, 1330, 1750], m: [250, 950, 2100], ng: [280, 1500, 2300] };

export function speak(r, v, o) {
  const { dur, say } = o, out = buf(dur), n = out.length, slow = wander(r, 6, dur), rasp = o.rasp ?? v.rasp, F = [new Svf(), new Svf(), new Svf()];
  let ph = 0, last = 0, hit = 1, seg = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, k = t / dur, f = v.f0 * o.f(k) * (1 + 0.025 * slow(t) + (o.vib || 0) * Math.sin(TAU * 6 * t));
    if ((i & 15) === 0) {
      while (seg < say.length - 2 && k > say[seg + 1][0]) seg++;
      const [k0, v0] = say[seg], [k1, v1] = say[Math.min(seg + 1, say.length - 1)], m = k1 > k0 ? smooth((k - k0) / (k1 - k0)) : 1, A = VOWELS[v0], B = VOWELS[v1];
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
const j = (r, by = 0.07) => 1 + by * (r() * 2 - 1), T = (w) => THROAT[clamp(w | 0, 0, 7)];

/* (r, who) */
export const VOICES = {
  /** "yaa-HAAY" */
  cheer(r, w) {
    const p = j(r), v = T(w), x = buf(1);
    mix(x, speak(r, v, { dur: .22, f: line([0, 1.1 * p], [1, 1.45 * p]), a: arch(.15, .35), say: [[0, 'i'], [.4, 'a'], [1, 'a']] }), .8);
    mix(x, speak(r, v, { dur: rand(r, .5, .62), f: line([0, 1.5 * p], [.2, 2.05 * p], [.7, 1.85 * p], [1, 1.5 * p]), a: arch(.1, .45), say: [[0, 'a'], [.45, 'ae'], [1, 'i']], vib: .015 }), 1, .2);
    return finish(x, .13, .62, .1);
  },
  /** "ohhh-nooo", downhill */
  groan(r, w) {
    const p = j(r); return finish(speak(r, T(w), { dur: rand(r, .75, .95), f: line([0, 1.35 * p], [.2, 1.4 * p], [.45, 1.08 * p], [1, .68 * p]), a: arch(.12, .45), say: [[0, 'a'], [.35, 'o'], [1, 'u']], breath: .16, vib: .012 }), .12, .6, .1);
  },
  /** wound right up: "hnnnng", going up, and an "ah" when it arrives */
  strain(r, w) {
    const p = j(r), v = T(w), x = buf(.95);
    mix(x, speak(r, v, { dur: .56, f: line([0, 1 * p], [.6, 1.25 * p], [1, 1.6 * p]), a: arch(.2, .2), say: [[0, 'm'], [.5, 'ng'], [1, 'ng']], breath: .2, trill: 19, trillDepth: .35 }), 1);
    mix(x, speak(r, v, { dur: .32, f: line([0, 1.5 * p], [1, .95 * p]), a: arch(.12, .7), say: [[0, 'a'], [1, 'uh']], breath: .4 }), .75, .58);
    return finish(x, .1, .55, .08);
  },
  /** done: "aaahhh", going down, very pleased */
  relief(r, w) {
    const p = j(r); return finish(speak(r, T(w), { dur: rand(r, .6, .72), f: line([0, 1.25 * p], [.18, 1.42 * p], [1, .82 * p]), a: arch(.14, .6), say: [[0, 'a'], [.6, 'a'], [1, 'uh']], breath: .34, vib: .01 }), .11, .55, .1);
  },
  eat(r, w) {
    const p = j(r), x = speak(r, T(w), { dur: .3, f: line([0, 1.1 * p], [.5, 1.5 * p], [1, 1.3 * p]), a: arch(.2, .5), say: [[0, 'm'], [.6, 'm'], [1, 'ng']], breath: .08 }); return finish(x, .1, .5, .05);
  },
};
