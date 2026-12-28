// Writes the round 5 themes (songs/climb-*.scraggle, boss-*.scraggle, victory.scraggle) as Scraggle Band band files.
//   node dev/audio-make-themes.mjs [name ...]     (no name: all of them; --check prints the harmony report; --tune measures the recordings; --lead, the tunes)
// Scraggle Band's own animals only play a C D E G A ladder, which is most of why the first two tracks sounded the way they did.
// These themes bring their own animals: short recordings (as if made in the tool's studio), synthesised here, each in a white-key
// and, where a tune needs it, a black-key copy, so any note can be written. So below, notes are written by name.
// CAREFUL: running this puts the songs back as they are written here; changes made in the tool live only in the file it saves.
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url), site = new URL('../../../../', here), CHECK = process.argv.includes('--check'), only = process.argv.slice(2).filter(a => !a.startsWith('-'));
const build = readFileSync(new URL('music/index.html', site), 'utf8').match(/src="([^"]+)\/js\/main\.js"/)[1], js = p => import(new URL(`music/${build}/js/${p}`, site));
const model = await js('core/model.js'), { PRESETS, FAMILIES, ladderSemis } = await js('audio/presets.js'), { exportBand, importBand } = await js('io/index.js');
const presets = { presetFor: c => FAMILIES[model.familyOf(c)]?.[0] ?? null, isPreset: id => id in PRESETS, presetFamily: id => PRESETS[id]?.family };
const hz = m => 440 * 2 ** ((m - 69) / 12), PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = n => { const m = n.match(/^([A-G])([#b]?)(\d)$/); return m ? PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1) : null; };

// ------------------------------------------------------------------ the recordings (mono, 32 kHz)
const SR = 32000; let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 * 2 - 1;
const smooth = (x, a, b) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
function biquad(x, type, f, q) {       // f: Hz or a function of time
  let a = 0, b = 0; const out = new Float32Array(x.length); for (let i = 0; i < x.length; i++) { const fc = Math.min(SR * .22, typeof f === 'function' ? f(i / SR) : f), g = Math.tan(Math.PI * fc / SR), k = 1 / q, d = 1 / (1 + g * (g + k)), v1 = d * (a + g * (x[i] - b)), v2 = b + g * v1; a = 2 * v1 - a; b = 2 * v2 - b; out[i] = type === 'low' ? v2 : type === 'band' ? v1 * k : x[i] - k * v1 - v2; } return out;
}
const buf = d => new Float32Array(Math.round(d * SR)), add = (a, b, g = 1) => { for (let i = 0; i < a.length && i < b.length; i++) a[i] += b[i] * g; return a; };
/** a saw or pulse without the harsh top (sum of partials) */
function wave(d, f, kind = 'saw', top = 9000) { const x = buf(d); let p = 0; const f0 = f(0), n = Math.max(1, Math.floor(top / f0)); for (let i = 0; i < x.length; i++) { p += f(i / SR) / SR; let s = 0; for (let h = 1; h <= n; h += kind === 'square' ? 2 : 1) s += Math.sin(2 * Math.PI * h * p) / h * (1 - h / (n + 1)); x[i] = s * .55; } return x; }
function shape(x, a, d, s, r) { const T = x.length / SR; for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] *= smooth(t, 0, a) * (s + (1 - s) * Math.exp(-Math.max(0, t - a) / d)) * (1 - smooth(t, T - r, T)); } return x; }
function string(d, f, { bright = .6, damp = .5, t60 = 1, pick = .2, soft = false } = {}) {     // Karplus-Strong with a fractional delay
  const N = SR / f, n = Math.ceil(N) + 2, L = new Float32Array(n), x = buf(d), fb = 10 ** (-3 / (t60 * f)); let lp = 0, w = 0, last = 0;
  const ex = new Float32Array(Math.ceil(N)); let e = 0; for (let i = 0; i < ex.length; i++) { e += (rnd() - e) * bright; ex[i] = e; } if (soft) { let q = 0, u = 0; for (let i = 0; i < ex.length; i++) { q += (ex[i] - q) * .45; u += (q - u) * .45; ex[i] = u * 2 * Math.sin(Math.PI * (i + .5) / ex.length); } }      // soft: a fingertip, not a nail: no edge to click
  const P = Math.max(1, Math.round(pick * N)); const dm = damp * .5, D = N - dm;        // the loop's low-pass delays by about `dm` samples
  for (let i = 0; i < x.length; i++) { const r = (w - D + n * 2) % n, k = Math.floor(r), y = L[k % n] * (1 - (r - k)) + L[(k + 1) % n] * (r - k); lp = y * (1 - dm) + last * dm; last = y; const inp = i < ex.length ? ex[i] - (i >= P ? ex[i - P] : 0) : 0; L[w] = lp * fb + inp; x[i] = L[w]; w = (w + 1) % n; } return x;
}
const glide = (f, c, t, vib = 0, rate = 5.6, late = .22) => s => f * 2 ** ((c * Math.exp(-s / t * 3) + vib * smooth(s, late, late + .15) * Math.sin(2 * Math.PI * rate * s)) / 1200);
const brass = (d, f, { open = 3200, dark = 500, scoop = -90, vib = 14, growl = 0, r = .05 } = {}) => { let x = wave(d, glide(f, scoop, .06, vib), 'saw', 8000); if (growl) for (let i = 0; i < x.length; i++) x[i] *= 1 - growl * (.5 + .5 * Math.sin(2 * Math.PI * 31 * i / SR)); x = biquad(x, 'low', t => dark + (open - dark) * smooth(t, 0, .05) * (.55 + .45 * Math.exp(-t / .16)), .9); const n = buf(d); for (let i = 0; i < n.length; i++) n[i] = rnd() * Math.exp(-i / SR / .02) * .25; return shape(add(x, biquad(n, 'band', 1800, 1.2)), .018, .25, .72, r); };
const drive = (x, g) => { for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * g + .12) - .119; return x; };
const level = (x, g) => { let p = 1e-9; for (const v of x) p = Math.max(p, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] / p * g); return x; };      // squeezes the click of a plucked string down to its body
const TRIAD = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 10, 7] };
const throat = (d, f, F, g = 1) => { const s = wave(d, f, 'saw', 5000), o = buf(d); for (const [a, b, q, k] of F) add(o, biquad(s, 'band', t => a + (b - a) * smooth(t, 0, d * .5), q), k * g); return o; };
// each: m = the note (or chord root) it is recorded at -> samples. `at` is that note; `who` the animal that wears it (that decides where on the stage it stands)
const VOICES = {
  horns: { at: 'C4', who: 'trex', make: f => add(brass(.3, f, { open: 3600 }), brass(.3, f / 2, { open: 2200, scoop: -40 }), .7) },                 // trumpet and tenor in octaves: a stab
  hornsL: { at: 'C4', who: 'trex', make: f => add(brass(.95, f, { open: 3000 }), brass(.95, f / 2, { open: 1900, scoop: -40 }), .7) },
  trumpet: { at: 'C5', who: 'owl', make: f => brass(.34, f, { open: 5200, dark: 900, vib: 0 }) }, trumpetL: { at: 'C5', who: 'owl', make: f => brass(1, f, { open: 4600, dark: 900, vib: 26 }) },
  bone: { at: 'C3', who: 'bat', make: f => brass(.42, f, { open: 1700, dark: 300, scoop: -160 }) }, boneL: { at: 'C3', who: 'bat', make: f => { let x = brass(1.05, f, { open: 1500, dark: 300, scoop: -420, vib: 20 }); return x; } },
  sax: { at: 'C4', who: 'trex', make: f => { const x = brass(.4, f, { open: 3000, dark: 700, scoop: -130, growl: .45, vib: 0 }); return add(x, biquad(x, 'band', 1150, 3), .8); } },
  upright: { at: 'C2', who: 'bear', make: f => { const x = string(.62, f, { bright: .5, damp: .75, t60: 1.5, pick: .28 }); add(x, biquad(x, 'band', 420, 1), 1.1); const c = buf(.62); for (let i = 0; i < c.length; i++) c[i] = rnd() * Math.exp(-i / SR / .006); return shape(level(add(x, biquad(c, 'band', 1400, 1), .35), 3), .004, .5, .4, .06); } },
  slap: { at: 'C2', who: 'bear', make: f => { let x = string(.42, f, { bright: .85, damp: .4, t60: 1.1, pick: .12 }); x = drive(add(x, biquad(x, 'band', 900, 1.2), .8), 1.6); return shape(x, .001, .3, .4, .05); } },
  clav: { at: 'C4', who: 'moose', make: f => { const x = string(.2, f, { bright: .95, damp: .15, t60: .7, pick: .09 }); return shape(drive(biquad(x, 'band', 1500, .6), 2.2), .001, .12, .1, .03); } },
  chop: { at: 'C4', who: 'moose', chord: true, make: (f, q) => { const x = buf(.15); for (const s of TRIAD[q]) add(x, string(.15, f * 2 ** (s / 12), { bright: .8, damp: .3, t60: .6, pick: .15 })); return shape(level(biquad(x, 'high', 350, .7), 2.5), .001, .08, .05, .03); } },     // a scratch of guitar, the whole chord
  organ: { at: 'C4', who: 'moose', chord: true, make: (f, q) => { const x = buf(.2); for (const s of TRIAD[q]) { const g = f * 2 ** (s / 12); for (const [h, k] of [[.5, .5], [1, 1], [1.5, .6], [2, .5], [4, .15]]) for (let i = 0; i < x.length; i++) x[i] += Math.sin(2 * Math.PI * g * h * i / SR) * k * .2; } return shape(drive(x, 1.3), .004, .2, .8, .03); } },
  squeeze: { at: 'C4', who: 'moose', chord: true, make: (f, q) => { const x = buf(.24); for (const s of TRIAD[q]) for (const c of [-9, 8]) add(x, wave(.24, () => f * 2 ** ((s + c / 100) / 12), 'saw', 5000), .4); return shape(biquad(x, 'low', 2600, .8), .02, .2, .8, .05); } },
  calliope: { at: 'C5', who: 'owl', make: f => { const x = buf(.42), g = glide(f, -45, .05, 22, 6.6, .08), n = buf(.42); let p = 0; for (let i = 0; i < x.length; i++) { const t = i / SR; p += g(t) / SR; x[i] = Math.sin(2 * Math.PI * p) + .35 * Math.sin(4.02 * Math.PI * p) + .16 * Math.sin(6 * Math.PI * p); n[i] = rnd() * (.35 * Math.exp(-t / .025) + .06); } return shape(add(x, biquad(n, 'band', f * 2, 2), 1.4), .012, .3, .8, .06); } },
  twang: { at: 'E3', who: 'trex', make: f => spring(string(.75, f, { bright: .95, damp: .12, t60: 1.6, pick: .11 }), .75) }, tremolo: { at: 'E3', who: 'trex', make: f => shape(spring(string(.2, f, { bright: .9, damp: .2, t60: .8, pick: .1 }), .2), .001, .14, .25, .04) },
  fuzz: { at: 'A2', who: 'trex', make: f => power(f, .3) }, fuzzL: { at: 'A2', who: 'trex', make: f => power(f, 1) },
  piano: { at: 'C4', who: 'moose', chord: true, make: (f, q) => { const x = buf(.42); for (const s of TRIAD[q]) for (const c of [0, .06]) add(x, string(.42, f * 2 ** ((s + c) / 12), { bright: .5, damp: .35, t60: 1.6, pick: .13 }), .5); return shape(level(x, 2.5), .002, .3, .3, .06); } },
  bom: { at: 'C3', who: 'bear', make: f => shape(throat(.5, glide(f, -60, .05), [[420, 330, 4, 1], [800, 700, 5, .8], [2300, 2300, 6, .1]]), .012, .16, .35, .1) },
  ooh: { at: 'C4', who: 'snail', chord: true, make: (f, q) => { const x = buf(1.2); TRIAD[q].forEach((s, i) => add(x, throat(1.2, glide(f * 2 ** (s / 12), -30, .1, 10, 5 + i * .3), [[340, 340, 4, 1], [760, 700, 5, .6], [2500, 2500, 6, .06]]), .5)); return shape(x, .09, 1, .9, .25); } },
  croon: { at: 'C5', who: 'cat', make: f => shape(throat(.8, glide(f, -170, .12, 32, 5.4, .25), [[520, 760, 4, 1], [1100, 1250, 5, .8], [2700, 2700, 6, .2]]), .03, .6, .75, .12) },          // the soloist
};
Object.assign(VOICES, {     // the adventurers: small, warm, nothing driven hard
  whistle: { at: 'C5', who: 'owl', sus: true, make: (f, q, d) => puff(d, glide(f, -70, .05, 16, 5.6, .24), [[1, 1], [2, .07], [3, .03]], .13, .03) },
  recorder: { at: 'C5', who: 'owl', sus: true, make: (f, q, d) => puff(d, glide(f, -25, .03, 9, 5, .3), [[1, 1], [2, .16], [3, .22], [4, .05], [5, .06]], .16, .022) },
  ocarina: { at: 'C5', who: 'owl', sus: true, make: (f, q, d) => puff(d, glide(f, -45, .04, 12, 5.4, .22), [[1, 1], [2, .05], [3, .12]], .1, .02) },
  melodica: { at: 'C5', who: 'snail', sus: true, make: (f, q, d) => { const x = add(wave(d, glide(f, -12, .04, 7, 5, .25), 'square', 7000), wave(d, glide(f * 1.0035, -12, .04, 7, 5, .25), 'saw', 7000), .5); return shape(biquad(biquad(x, 'low', 2700, .8), 'high', 300, .7), .028, .4, .85, .07); } },
  horn: { at: 'C4', who: 'bat', sus: true, make: (f, q, d) => brass(d, f, { open: 1500, dark: 420, scoop: -30, vib: 6, r: .08 }) },
  cornet: { at: 'C5', who: 'trex', sus: true, make: (f, q, d) => brass(d, f, { open: 4200, dark: 1100, scoop: -35, vib: d > .4 ? 14 : 0, r: .05 }) },
  glock: { at: 'C6', who: 'snail', make: f => bars(.9, f, [[1, 1, .32], [2.76, .35, .12], [5.4, .18, .05]], .12) },
  mbox: { at: 'C5', who: 'snail', make: f => bars(1.3, f, [[1, 1, .42], [2, .4, .3], [3.01, .16, .14], [6.27, .2, .05]], .1) },
  xylo: { at: 'C6', who: 'snail', make: f => bars(.4, f, [[1, 1, .085], [3, .4, .04], [6.1, .16, .018]], .3) },
  pizz: { at: 'C4', who: 'cat', make: f => { const x = string(.42, f, { bright: .45, damp: .85, t60: .62, pick: .3, soft: true }); add(x, biquad(x, 'band', 480, 1.2), .7); return shape(level(x, 1.8), .003, .2, .3, .06); } },
  nylon: { at: 'C4', who: 'cat', make: f => { const x = string(1.1, f, { bright: .5, damp: .6, t60: 1.8, pick: .3, soft: true }); add(x, biquad(x, 'band', 230, 1.5), .5); return shape(level(x, 1.5), .003, .7, .3, .15); } },
  uke: { at: 'C4', who: 'moose', chord: true, make: (f, q) => { const x = buf(.42), v = TRIAD[q], notes = [v[2], v[0] + 12, v[1] + 12, v[2] + 12]; notes.forEach((n, i) => later(x, string(.42, f * 2 ** (n / 12), { bright: .6, damp: .5, t60: .7, pick: .24, soft: true }), i * .011)); return shape(level(biquad(x, 'high', 180, .7), 2), .002, .2, .25, .07); } },
  pad: { at: 'C4', who: 'moose', chord: true, sus: true, make: (f, q, d) => { const x = buf(d + .3); for (const [s, g] of [[-12, .6], ...TRIAD[q].map(k => [k, 1]), [12, .5]]) for (const c of [-7, 6]) add(x, wave(d + .3, glide(f * 2 ** ((s + c / 100) / 12), 0, 1, 5, 4.6 + c * .06, .2), 'saw', 3500), .25 * g); return shape(biquad(x, 'low', 1500, .6), .2, 3, .9, .35); } },
  pah: { at: 'C4', who: 'moose', chord: true, make: (f, q) => { const x = buf(.17); for (const s of TRIAD[q]) add(x, brass(.17, f * 2 ** (s / 12), { open: 2100, dark: 600, scoop: -20, vib: 0 }), .5); return x; } },
  stacc: { at: 'C4', who: 'cat', make: f => { const x = buf(.17); for (const c of [-8, 0, 7]) add(x, wave(.17, () => f * 2 ** (c / 1200), 'saw', 6000), .4); const n = buf(.17); for (let i = 0; i < n.length; i++) n[i] = rnd() * Math.exp(-i / SR / .012); return shape(biquad(add(x, biquad(n, 'band', 2200, 1), .3), 'low', 3200, .7), .006, .07, .35, .05); } },
  tuba: { at: 'C2', who: 'bear', make: f => { const x = brass(.34, f, { open: 900, dark: 260, scoop: -50, vib: 0, r: .08 }), y = buf(.34); for (let i = 0; i < y.length; i++) y[i] = Math.sin(2 * Math.PI * f * i / SR) * .5 + Math.sin(4 * Math.PI * f * i / SR) * .35; return add(x, shape(y, .02, .2, .5, .1), .7); } },
  contra: { at: 'C2', who: 'bear', make: f => { const x = string(.7, f, { bright: .5, damp: .75, t60: 1.6, pick: .3, soft: true }); add(x, biquad(x, 'band', 420, 1), 1); return shape(level(x, 2.2), .004, .5, .4, .08); } },
  timp: { at: 'C3', who: 'bear', make: f => bars(.7, f, [[1, 1, .28], [1.5, .55, .2], [1.99, .35, .14], [2.44, .2, .1]], .4, 500) },
});
Object.assign(VOICES, {     // the Sump (round 7): round things that ring, and the big one's own voice
  celesta: { at: 'C5', who: 'owl', make: f => { const x = bars(1.25, f, [[1, 1, .46], [2, .10, .30], [4, .24, .11], [5.02, .05, .05]], .035, 1500); return shape(x, .003, 1.2, .9, .08); } },      // felt on steel, over a wooden box
  bassoon: { at: 'C3', who: 'bat', sus: true, make: (f, q, d) => { const s = wave(d, glide(f, -35, .04, d > .4 ? 9 : 0, 5.2, .25), 'saw', 4500), x = biquad(s, 'low', 520, .8); add(x, biquad(s, 'band', 480, 3), .9); add(x, biquad(s, 'band', 1150, 5), .35); return shape(x, .016, .35, .75, .06); } },
});
Object.assign(VOICES, {     // the Boiler Room (round 8): the engine under the band. Its strokes are round puffs with a push of air behind them: nothing hisses, nothing ticks
  chuff: { at: 'C4', who: 'bear', make: () => chug(.26, 620, 260, .075, .9) }, chuf: { at: 'C4', who: 'moose', make: () => chug(.17, 1150, 620, .045, .25) },
  toot: { at: 'C5', who: 'owl', make: f => { const x = buf(.5); [[1, 1], [1.25, .7], [1.5, .75]].forEach(([k, g]) => add(x, puff(.5, glide(f * k, -110, .06, 9, 6.2, .2), [[1, 1], [2, .22], [3, .10]], .10, .03), .5 * g)); return x; } },      // the works whistle: three pipes, a major chord on the note that is written
});
Object.assign(VOICES, {     // the Laundry (round 9): what is in the drum goes over one way, and back
  chime: { at: 'C5', who: 'snail', make: f => { const x = bars(1.3, f, [[1, 1, .42], [2, .4, .3], [3.01, .14, .12]], .03, 1500); return shape(x, .004, 1.3, .95, .08); } }, pluck: { at: 'C4', who: 'cat', make: f => { const x = string(.42, f, { bright: .4, damp: .85, t60: .62, pick: .3, soft: true }); add(x, biquad(x, 'band', 480, 1.2), .7); return shape(biquad(level(x, 1.6), 'low', 2600, .7), .007, .2, .3, .06); } },      // the music box and the plucked string again, with felt on the stick: no knock
  slosh: { at: 'C4', who: 'bear', make: () => slop(.42, 260, 640) }, slop: { at: 'C4', who: 'bear', make: () => slop(.42, 560, 240) },
});
function slop(d, f0, f1) { const x = buf(d), n = buf(d); for (let i = 0; i < n.length; i++) n[i] = rnd(); const y = biquad(n, 'band', t => f0 + (f1 - f0) * smooth(t, 0, d * .8), 1.1); for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] = y[i] * 2 + Math.sin(2 * Math.PI * (70 * t - 24 * t * t)) * .35 * Math.exp(-t / .12); } return shape(x, .07, d, .9, .2); }
function chug(d, f0, f1, tc, thump) { const x = buf(d), n = buf(d); for (let i = 0; i < n.length; i++) n[i] = rnd(); const y = biquad(biquad(n, 'low', t => f1 + (f0 - f1) * Math.exp(-t / tc), .8), 'high', 130, .7); let p = 0; for (let i = 0; i < x.length; i++) { const t = i / SR; p += (58 + 40 * Math.exp(-t / .03)) / SR; x[i] = y[i] * 1.6 * Math.exp(-t / tc) + Math.sin(2 * Math.PI * p) * thump * .5 * Math.exp(-t / .06); } return shape(x, .012, d, .95, .06); }
const later = (a, b, t) => { const k = Math.round(t * SR); for (let i = 0; i + k < a.length && i < b.length; i++) a[i + k] += b[i]; return a; };
/** a blown pipe: a few partials, a chiff at the start, breath all along */
function puff(d, g, partials, breath, attack) { const x = buf(d), n = buf(d), f0 = g(1); let p = 0; for (let i = 0; i < x.length; i++) { const t = i / SR; p += g(t) / SR; let s = 0; for (const [h, k] of partials) s += Math.sin(2 * Math.PI * h * p) * k; x[i] = s; n[i] = rnd() * (Math.exp(-t / .022) + .16); } return shape(add(x, biquad(n, 'band', f0 * 2, 1.6), breath * 3), attack, .4, .85, .06); }
/** a struck bar or skin: partials [ratio, loudness, seconds to fall to 1/e] and the knock of the stick */
function bars(d, f, partials, knock, at = 2600) { const x = buf(d), n = buf(d); for (let i = 0; i < x.length; i++) { const t = i / SR; for (const [h, k, tc] of partials) if (h * f < SR * .45) x[i] += Math.sin(2 * Math.PI * f * h * t) * k * Math.exp(-t / tc); n[i] = rnd() * Math.exp(-t / .005); } return shape(add(x, biquad(n, 'band', at, 1), knock), .0012, d, .9, .05); }
function spring(x, d) { const y = biquad(biquad(x, 'high', 160, .7), 'low', 5200, .8), o = Float32Array.from(y); for (const [t, g] of [[.031, .42], [.043, -.34], [.067, .26], [.089, -.2]]) { const k = Math.round(t * SR); for (let i = k; i < o.length; i++) o[i] += y[i - k] * g; } return shape(drive(o, 1.4), .001, d * .7, .35, .06); }
function power(f, d) { const x = buf(d); for (const [s, g] of [[0, 1], [7, .8], [12, .6]]) for (const c of [-5, 6]) add(x, wave(d, () => f * 2 ** ((s + c / 100) / 12), 'saw', 7000), .5 * g); return shape(biquad(biquad(drive(x, 3.2), 'low', 3400, .8), 'high', 90, .7), .003, .6, .75, .05); }
function wav(x) { let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40); for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.round(x[i] / p * 30000), 44 + i * 2); return b; }

// ------------------------------------------------------------------ writing a song
// A lane is `voice` or a built-in animal: a token per step, `|` for the eye only, a/b = two halves of a step.
// Tokens: .  x (a hit)  D4 (a note)  D4~ (the voice's long recording)  Dm7-ish chords for chord voices: C Cm C7
const FXP = { [-1]: -7, 0: 0, 1: 7 }, TICKS = ['raccoon', 'hedgehog'];
function rung(target, root) { let best = null; for (const [fx, s] of Object.entries(FXP)) for (let p = -5; p <= 7; p++) if (root + ladderSemis(p, root) + s === target) { const cost = Math.abs(p) + (Math.abs(p) > 4 ? 4 : 0) + (+fx ? 3 : 0); if (!best || cost < best.cost) best = { pitch: p, fx: +fx, cost }; } return best; }
async function band({ file, tempo, backdrop, sounds, gains = {}, parts, order, drop = [], up = 0, cuts = {}, pairs = false }) {   // up: everything recorded is this many semitones above what is written; cuts: how many steps long a sustained voice is recorded; pairs: lanes count half steps
  const DROP = [...drop, ...TICKS];      // four sounds at once is the tool's limit: these give way, the last ones first
  const p = model.newProject(presets); p.songs = []; p.backdrop = backdrop; const blobs = new Map(), made = new Map();
  for (const [who, s] of Object.entries(sounds)) { const i = p.instruments.find(q => q.id === `i-${who}`); i.preset = s[0]; i.gain = s[1] ?? 1; Object.assign(i.fx, s[2] || {}); }
  const unit = 60 / tempo / (pairs ? 2 : 1), voice = (name, black, q = '', cut = 0) => { const V = VOICES[name], key = name + q + (cut || '') + (black ? '#' : ''); if (!made.has(key)) { if (!V) throw new Error(`no voice ${name}`); seed = 7; const f = hz(midi(V.at) + up + (black ? 1 : 0)); blobs.set(key, new Blob([wav(V.make(f, q, (cut || 1) * unit * 1.2 + .06))])); const g = gains[name] ?? gains[name.replace(/L$/, '')] ?? 1, i = model.addInstrument(p, { id: `v-${key}`, character: V.who, kind: 'sample', sample: key, hue: (made.size * 47 + 20) % 360, gain: Array.isArray(g) ? g[0] : g, builtin: false }); if (Array.isArray(g)) Object.assign(i.fx, g[1]); made.set(key, i); } return made.get(key); };
  // a recording made at note `at` sits on rung 0 of the tool's C ladder: every rung is that many semitones up or down from it
  const place = (name, m, q, cut) => { let best = null; for (const black of [false, true]) { const at = midi(VOICES[name].at) + (black ? 1 : 0), r = rung(60 + m - at, 60); if (r) { r.cost += black && !made.has(name + (q || '') + (cut || '') + '#') ? (Object.keys(cuts).length ? 40 : 2.5) : 0; if (!best || r.cost < best.r.cost) best = { r, black }; } } if (!best) throw new Error(`${file}: ${name} cannot play ${m}`); const i = voice(name, best.black, q, cut); return { inst: i.id, pitch: best.r.pitch, ...(best.r.fx ? { fx: { ...i.fx, pitch: best.r.fx } } : {}) }; };
  function note(who, tok) {
    if (tok === 'o') return { inst: `i-${who}`, pitch: 0, preset: 'snare-tok' };      // the fox on a wood block
    const [name_, held] = tok.split('*'); tok = name_; if (tok === 'x' && VOICES[who]) return place(who, midi(VOICES[who].at));
    if (tok === 'x') return { inst: `i-${who}`, pitch: 0 }; const V = VOICES[who], long = tok.endsWith('~'), t = tok.replace(/[~*].*$/, '');
    if (V && V.chord) { const m = t.match(/^([A-G][#b]?)(m|7)?$/); if (!m) throw new Error(`${file} ${who}: ${tok}`); let r = midi(m[1] + '4'); if (r > 66) r -= 12; return place(who, r, m[2] || '', V.sus ? (cuts[who] || [4])[0] : 0); }
    const m = midi(t); if (m == null) throw new Error(`${file} ${who}: ${tok}`); if (V && V.sus) { const c = cuts[who] || [1, 3], n = +(held || 1); return place(who, m, '', c.filter(k => k <= n).pop() || c[0]); } if (V) return place(who + (long ? 'L' : ''), m);
    const i = p.instruments.find(q => q.id === `i-${who}`), r = rung(m, PRESETS[i.preset].root); if (!r) throw new Error(`${file}: the ${who} has no ${tok}`); return { inst: i.id, pitch: r.pitch, ...(r.fx ? { fx: { ...i.fx, pitch: r.fx } } : {}) };
  }
  let n = 0, dropped = 0; const ids = {}, sum = {};
  for (const [name, lanes] of Object.entries(parts)) {
    const rows = Object.entries(lanes).map(([w, l]) => { const t = l.split(/[\s|]+/).filter(Boolean); return [w, pairs ? Array.from({ length: t.length / 2 }, (_, i) => t[2 * i] + '/' + t[2 * i + 1]) : t]; }), len = rows[0][1].length; if (len % 4 || len > 32) throw new Error(`${file} ${name}: ${len} steps`);
    const steps = Array.from({ length: len }, (_, i) => ({ cells: rows.some(([, t]) => (t[i] || '').includes('/')) ? [[], []] : [[]] }));
    rows.sort((a, b) => DROP.indexOf(a[0]) - DROP.indexOf(b[0])); const bass = []; let rubs = [];
    for (const [who, t] of rows) { if (t.length !== len) throw new Error(`${file} ${name} ${who}: ${t.length} of ${len}`); t.forEach((tok, i) => tok.split('/').forEach((a, c) => { if (a === '.') return; const cell = steps[i].cells[c]; if (cell.length >= 4) { if (DROP.includes(who)) { dropped++; return; } throw new Error(`${file} ${name} step ${i}: a fifth sound (${who})`); } const k = note(who, a); if (cell.some(q => q.inst === k.inst)) throw new Error(`${file} ${name} ${who} ${i}: twice`); cell.push(k); n++; })); }
    ids[name] = model.addSong(p, { id: `s-${name}`, tempo, bars: len / 4, steps }).id; sum[name] = len;
  }
  model.addChain(p, { id: 'c-main', links: order.map(k => { if (!ids[k]) throw new Error(`${file}: ${k}`); return ids[k]; }) }); if (order.length > 16) throw new Error(`${file}: ${order.length} links`);
  if (made.size > 12) throw new Error(`${file}: ${made.size} recordings, the tool takes 12: ${[...made.keys()].join(' ')}`);
  p.currentSongId = p.songs[0].id; p.currentChainId = 'c-main'; model.setChainOn(p, true);
  const out = await exportBand(p, async k => blobs.get(k)), bytes = Buffer.from(await out.arrayBuffer()), back = await importBand(new Blob([bytes]), { model, presets });
  const count = q => q.songs.reduce((a, s) => a + s.steps.reduce((b, t) => b + t.cells.reduce((k, c) => k + c.length, 0), 0), 0); if (back.error || back.warnings.length || count(back.project) !== n || back.blobs.length !== blobs.size) throw new Error(`${file} does not read back: ${JSON.stringify([back.error, back.warnings, n, count(back.project)])}`);
  writeFileSync(new URL(`../songs/${file}.scraggle`, here), bytes); const pcs = new Set(), secs = order.reduce((a, k) => a + sum[k], 0) * 60 / tempo;
  for (const lanes of Object.values(parts)) for (const [w, l] of Object.entries(lanes)) if (!(VOICES[w] && VOICES[w].chord)) for (const t of l.split(/[\s|/]+/)) { const m = midi(t.replace(/[~*].*$/, '')); if (m != null) pcs.add(m % 12); }
  console.log(`${file.padEnd(17)} ${(bytes.length / 1024 | 0)} KB  ${p.songs.length} parts  ${order.length} links  ${n} notes  ${secs.toFixed(1)} s  ${made.size} recordings  notes used: ${'C C# D Eb E F F# G Ab A Bb B'.split(' ').filter((_, i) => pcs.has(i)).join(' ')}${dropped ? `  (${dropped} cymbal ticks gave way)` : ''}`);
  if (CHECK) report(parts);
}
// tunes against the chord or bass under them: strong-beat notes a semitone or tritone from the bass, for a second look
function report(parts) { for (const [name, lanes] of Object.entries(parts)) { const get = w => lanes[w] ? lanes[w].split(/[\s|]+/).filter(Boolean) : null, bass = get('upright') || get('slap') || get('bear') || get('bom') || get('fuzz'); if (!bass) continue; let b = null; const rub = []; bass.forEach((t, i) => { const m = midi(t.split('/')[0].replace(/[~*].*$/, '')); if (m != null) b = m; for (const w of Object.keys(lanes)) { if (['upright', 'slap', 'bear', 'bom'].includes(w)) continue; const k = midi((get(w)[i] || '').split('/')[0].replace(/[~*].*$/, '')); if (k != null && b != null && [1, 11].includes(((k - b) % 12 + 12) % 12)) rub.push(`${i}:${get(w)[i]}/${bass[i]}`); } }); if (rub.length) console.log(`    ${name}: ${rub.join(' ')}`); } }

// ------------------------------------------------------------------ writing by length
/** 'E5:3 F5 G5:4 | ...' -> one token a step ('E5*3 . . F5*1 ...'); every bar is checked. '-' rests. */
const T = (bar, text) => text.split('|').map((b, k) => { const out = []; for (const w of b.trim().split(/\s+/)) { const [n, d = '1'] = w.split(':'); out.push(n === '-' ? '.' : n.includes('/') ? n : `${n}*${d}`, ...Array(d - 1).fill('.')); } if (out.length !== bar) throw new Error(`bar ${k + 1} has ${out.length} of ${bar}: ${b}`); return out.join(' '); }).join(' | ');
const NOTES = { C: ['C', 'E', 'G'], F: ['F', 'A', 'C'], G: ['G', 'B', 'D'], Am: ['A', 'C', 'E'], Dm: ['D', 'F', 'A'], Em: ['E', 'G', 'B'], Fm: ['F', 'C', 'F'], Bb: ['D', 'F', 'A'], E: ['E', 'B', 'E'], D: ['D', 'A', 'D'] }, LOW = { C: ['C3', 'G2'], F: ['F2', 'C3'], G: ['G2', 'D3'], Am: ['A2', 'E3'], Dm: ['D3', 'A2'], Em: ['E3', 'B2'], Fm: ['F2', 'C3'], Bb: ['D3', 'F2'], E: ['E2', 'B2'], D: ['D3', 'A2'] };
const per = (chords, f) => chords.split(' ').map((c, i) => f(c, i)).join(' | ');           // a bar for each chord
const oct = (n, o) => n + o, down8 = lane => lane.replace(/([A-G]b?)(\d)/g, (_, a, b) => a + (+b - 1)), up8 = lane => lane.replace(/([A-G]b?)(\d)/g, (_, a, b) => a + (+b + 1)), low8 = lane => lane.replace(/([A-G][#b]?)(\d)/g, (_, a, b) => a + (+b - 1)), high8 = lane => lane.replace(/([A-G][#b]?)(\d)/g, (_, a, b) => a + (+b + 1)), sec = (name, bar, half, lanes) => { const o = {}; [0, 1].forEach(k => { o[name + (k + 1)] = Object.fromEntries(Object.entries(lanes).map(([w, l]) => [w, l.split('|').slice(k * half, (k + 1) * half).join('|')]).filter(([, l]) => /[^\s.|]/.test(l))); }); return o; };
// four-four, two to the bar: bass, chord, bass, chord
const OOM = { bass: c => `${LOW[c][0]} . . . ${LOW[c][1]} . . .`, walk: c => `${LOW[c][0]} . . . ${LOW[c][1]} . ${LOW[c][0]} .`, pah: c => `. . ${c} . . . ${c} .`, skip: c => `. . ${c} . . . ${c} ${c}`, kick: () => 'x . . . x . . .', brush: () => '. . x . . . x .', march: (c, i) => i % 4 === 3 ? 'x . x x/x x . x/x x/x' : 'x . x x/x x . x .', off: c => { const n = NOTES[c]; return `. ${n[1]}4 . ${n[2]}4 . ${n[1]}4 . ${n[0]}4`; }, roll: c => { const n = NOTES[c], o = [n[0] + 3, n[2] + 3, n[0] + 4, n[1] + 4, n[2] + 4, n[1] + 4, n[0] + 4, n[2] + 3]; return o.join(' '); }, wood: () => '. o . . . o . o' };

const SETOUT = { up: 'C5:3 F5 F5:2 G5:2 | G5:3 E5 C5:4 | D5:3 F5 A5:2 G5:2 | E5:6 -:2 | D5:2 F5:2 A5:3 G5 | A5:3 G5 F5:4 | D5:2 F5:2 A5:2 C6:2 | B5:4 G5:2 A5 B5', A: 'C Em F G Am F Bb C', a: 'G4:2 C5:2 D5 E5:3 | E5 F5 G5:4 E5:2 | A5:3 G5 F5:2 A5:2 | G5:4 F5 E5 D5:2 | E5:3 F5 E5:2 C5:2 | A4:2 B4 C5 D5:2 C5:2 |', A2: 'C Em F G Am F G C' };
const JOURNEY = { a: 'E5:3 F5 G5:4 | F5 E5 D5:4 B4:2 | C5:3 D5 E5:4 | D5 C5 A4:4 C5:2 | G5:3 A5 G5:2 E5:2 | F5:3 G5 A5:4 |' };
const BOILER = { a: 'C5 C5 E5:2 G5:3 E5 | A5:2 F5:2 C6:4 | G5 G5 E5:2 C5:3 D5 | E5:2 D5:2 D5:4 | C5 C5 E5:2 A5:3 G5 | F5:2 E5 F5 A5:4 |', lift: 'A5:3 G5 F5:2 A5:2 | G5:3 F5 E5:4 | D5:2 E5 F5 A5:3 G5 | E5:6 -:2 | A5:3 B5 C6:2 A5:2 | G5:2 C6:2 E5:4 | F5:2 A5 G5 F5:2 E5:2 | D5:4 G5:4' };
const LAUNDRY = { a: 'G4:2 C5:2 E5:2 | D5:3 C5 A4:2 | A4:2 C5:2 F5:2 | E5:3 D5 B4:2 |' };
// the Bathroom's tune, which is the climb's: also in the Hand's music (`home`) and all out in the finale
const BATH = { a: 'E5:3 F5 G5:2 C6:2 | B5:3 A5 G5:4 | A5:3 G5 F5:2 A5:2 | G5:3 F5 E5:4 |', end: ' A5:3 B5 C6:2 A5:2 | G5:3 E5 C5:2 E5:2 | F5:2 D5:2 B4:2 D5:2 | C5:6 -:2', up: 'C6:4 B5:2 A5:2 | B5:3 G5 E5:4 | A5:3 B5 C6:2 F5:2 | G5:6 -:2 | D5:2 F5:2 A5:4 | C6:3 B5 A5:2 E5:2 | F5:2 A5:2 C6:4 | B5:4 G5:4' };
const THEMES = [
{ // Setting out: a whistled march in D, uke and tuba two to the bar, a bell on top, a horn when the view opens.
  file: 'climb-setout', tempo: 252, up: 2, backdrop: 'forest', drop: ['trike', 'fox'], cuts: { whistle: [1, 3], horn: [2, 4] }, gains: { whistle: .68, glock: .55, horn: .75, uke: .85, tuba: 1.1, mbox: .8, pizz: .8 },
  sounds: { trike: ['kick-thump', .7], fox: ['snare-brush', 1.3], raccoon: ['hat-tss', .5], hedgehog: ['shaker-tamb', .4] },
  parts: (() => {
    const A = SETOUT.A, A2 = SETOUT.A2, end = ' D5:2 F5:2 E5 D5 B4:2 | C5:6 -:2', end2 = ' D5:2 F5:2 D5 E5 F5 B4 | C5:6 -:2', B = 'F C Dm Am Bb F Dm G', C = 'Am F C G Am F Fm G';
    const fill = T(8, '-:8 | -:8 | -:8 | -:5 D6 E6 F6 | -:8 | -:8 | -:8 | -:3 G5 C6 E6 G6:2'), band = ch => ({ tuba: per(ch, OOM.bass), uke: per(ch, OOM.pah), trike: per(ch, OOM.kick) });
    return {
      ...sec('a', 8, 4, { whistle: T(8, SETOUT.a + end), ...band(A), glock: fill, fox: per(A, OOM.brush), pizz: per(A, OOM.off) }),
      ...sec('b', 8, 4, { whistle: T(8, SETOUT.a + end2), ...band(A2), glock: up8(T(8, SETOUT.a + end2)), fox: per(A2, OOM.march), horn: T(8, '-:8 | -:8 | F4:4 A4:4 | B4:4 -:4 | C5:4 -:4 | A4:4 -:4 | -:4 G4:4 | -:4 E4:4') }),
      ...sec('lift', 8, 4, { whistle: T(8, SETOUT.up), horn: down8(T(8, SETOUT.up)), ...band(B), uke: per(B, OOM.skip), fox: per(B, OOM.brush), glock: T(8, '-:8 | -:4 E6 D6 C6:2 | -:8 | -:2 E6 G6 A6 G6 E6:2 | -:8 | -:4 C6 F6 A6:2 | -:8 | -:8') }),
      ...sec('quiet', 8, 4, { mbox: T(8, 'E5:4 D5:2 C5:2 | C5:3 D5 A4:4 | E5:4 F5:2 E5:2 | D5:6 -:2 | E5:2 A5:4 G5:2 | F5:3 E5 C5:4 | F5:2 C6:4 G5 F5 | G5:4 F5 E5 D5 B4'), tuba: per(C, c => `${LOW[c][0]} . . . . . . .`), pizz: per(C, OOM.off), uke: per(C, c => `. . . . ${c} . . .`), fox: per(C, (c, i) => i < 4 ? '. . . . . . . .' : OOM.wood()) }),
    };
  })(),
  order: ['a1', 'a2', 'b1', 'b2', 'lift1', 'lift2', 'b1', 'b2', 'quiet1', 'quiet2', 'a1', 'a2', 'lift1', 'lift2', 'b1', 'b2'],
},
{ // The quiet stretch of the road, in G: a recorder over rolled guitar, a melodica that answers, a music box remembering.
  file: 'climb-journey', tempo: 216, up: -5, backdrop: 'forest', drop: ['trike', 'fox'], cuts: { recorder: [1, 3], melodica: [2, 4], pad: [8] }, gains: { recorder: .66, melodica: .6, mbox: .9, nylon: .7, contra: 1.1, pad: .5 },
  sounds: { trike: ['kick-thump', .6], fox: ['snare-brush', 1], raccoon: ['hat-tss', .4], hedgehog: ['shaker-tamb', .35] },
  parts: (() => {
    const A = 'C G Am F C F G C', A2 = 'C G Am F C F Fm C', B = 'F G Em Am F C Dm G', C = 'C Bb F C Am F Bb G', pad = c => `${c} . . . . . . .`, low = { ...LOW, Bb: ['Bb2', 'F2'] }, bass = c => `${low[c][0]} . . . . . ${low[c][1]} .`, bed = ch => ({ contra: per(ch, bass), nylon: per(ch, OOM.roll) });
    const t1 = JOURNEY.a + ' F5:2 E5:2 D5:2 B4:2 | C5:6 -:2', t2 = JOURNEY.a + ' F5:3 G5 F5:2 D5:2 | E5:6 -:2';
    return {
      ...sec('a', 8, 4, { recorder: T(8, t1), ...bed(A), pad: per(A, pad), melodica: T(8, '-:8 | -:8 | -:8 | -:8 | -:8 | -:8 | -:8 | -:2 F4:2 E4:4') }),
      ...sec('b', 8, 4, { recorder: T(8, t2), ...bed(A2), melodica: T(8, 'C5:4 B4:4 | B4:4 G4:4 | A4:4 G4:4 | F4:4 A4:4 | C5:4 -:4 | A4:4 C5:4 | C5:4 -:4 | -:2 A4:2 G4:4'), fox: per(A2, OOM.brush), trike: per(A2, OOM.kick), hedgehog: per(A2, () => '. x . x . x . x') }),
      ...sec('lift', 8, 4, { recorder: T(8, 'A5:4 G5:2 F5:2 | B5:3 A5 G5:4 | E5:2 F5:2 G5:4 | A5:2 B5:2 C6:4 | A5:3 G5 F5:2 A5:2 | G5:3 F5 E5:4 | F5:2 E5:2 D5:2 F5:2 | D5:4 B4:2 D5:2'), ...bed(B), pad: per(B, pad), fox: per(B, OOM.brush), trike: per(B, OOM.kick) }),
      ...sec('box', 8, 4, { mbox: T(8, 'E5:2 G5:2 E5:4 | D5:2 F5:2 D5:4 | C5:2 F5:2 A5:4 | G5:6 -:2 | E5:2 A5:2 G5:2 E5:2 | F5:3 E5 C5:4 | D5:4 F5:4 | G5:4 F5:2 D5:2'), contra: per(C, c => `${low[c][0]} . . . . . . .`), pad: per(C, pad), fox: per(C, () => '. . o . . . o .') }),
    };
  })(),
  order: ['a1', 'a2', 'b1', 'b2', 'lift1', 'lift2', 'b1', 'b2', 'box1', 'box2', 'a1', 'a2', 'lift1', 'lift2', 'b1', 'b2'],
},
{ // Skipping through a meadow, six-eight in F: ocarina and xylophone, plucked strings, uke, tuba.
  file: 'climb-meadow', tempo: 180, up: 5, pairs: true, backdrop: 'forest', drop: ['trike', 'fox'], cuts: { ocarina: [1, 2, 3], melodica: [2, 5] }, gains: { ocarina: .66, melodica: .75, xylo: .7, mbox: .85, pizz: .8, uke: .7, tuba: 1.1 },
  sounds: { trike: ['kick-thump', .7], fox: ['snare-brush', 1.2], raccoon: ['hat-tss', .5], hedgehog: ['shaker-tamb', .4] },
  parts: (() => {
    const A = 'C C F C Dm Am G C', A2 = 'C C F C F C G C', B = 'F F C C Dm Bb G G', C = 'Am Em F C F C Fm G', six = { bass: c => `${LOW[c][0]} . . ${LOW[c][1]} . .`, pah: c => `. . ${c} . . ${c}`, kick: () => 'x . . x . .', brush: () => '. . x . . x', trot: (c, i) => i % 4 === 3 ? 'x . x x x x' : 'x . x x . x', off: c => { const n = NOTES[c]; return `. ${n[1]}4 . . ${n[2]}4 .`; } };
    const low = 'C5:2 D5 E5:2 F5 | G5:3 E5:3 | A5:2 G5 F5:2 A5 | G5:3 E5:2 - |', t1 = low + ' F5:2 E5 D5:2 F5 | E5:2 D5 C5:3 | B4:2 C5 D5:2 B4 | C5:5 -', t2 = low + ' A5:2 B5 C6:2 A5 | G5:2 F5 E5:3 | D5:2 E5 F5 D5 B4 | C5:5 -', band = ch => ({ tuba: per(ch, six.bass), uke: per(ch, six.pah), trike: per(ch, six.kick) });
    return {
      a: { ocarina: T(6, t1), ...band(A), pizz: per(A, six.off), fox: per(A, six.brush), xylo: T(6, '-:6 | -:3 G5 A5 B5 | -:6 | -:3 C6 B5 G5 | -:6 | -:6 | -:6 | -:2 G5 C6 E6 G6') },
      b: { ocarina: T(6, t2), ...band(A2), xylo: up8(T(6, t2)), fox: per(A2, six.trot) },
      lift: { melodica: T(6, 'A5:2 F5 C5:2 F5 | A5:3 G5:2 F5 | G5:2 E5 C5:2 E5 | G5:5 - | F5:2 D5 A4:2 D5 | F5:3 D5:2 F5 | G5:2 A5 B5:2 A5 | G5:3 F5:2 D5'), ...band(B), pizz: per(B, six.off), fox: per(B, six.trot), xylo: T(6, '-:6 | -:6 | -:6 | - C6 D6 E6 F6 G6 | -:6 | -:6 | -:6 | -:6') },
      quiet: { mbox: T(6, 'E5:5 C5 | D5:2 C5 B4:3 | C5:2 D5 A4:3 | G4:5 - | A4:2 C5 F5:3 | E5:2 D5 C5:3 | C5:2 D5 F5:3 | D5:5 -'), tuba: per(C, c => `${LOW[c][0]} . . . . .`), pizz: per(C, six.off), fox: per(C, (c, i) => i % 2 ? '. . o o . o' : '. . . . . o') },
    };
  })(),
  order: ['a', 'b', 'lift', 'b', 'quiet', 'a', 'lift', 'b', 'a', 'quiet', 'lift', 'b'],
},
{ // The monkey as a romp: a galloping chase in B minor that keeps climbing out into D major. Cornet, xylophone, strings, kettledrums.
  file: 'boss-chase', tempo: 304, up: 2, backdrop: 'volcano', drop: ['trike', 'fox'], cuts: { cornet: [1, 2, 4], horn: [2, 4] }, gains: { cornet: .9, horn: .6, xylo: .8, stacc: .75, tuba: 1, timp: 1.2, pah: .6 },
  sounds: { trike: ['kick-thump', 1], fox: ['snare-pop', .9], raccoon: ['hat-tss', .5], hedgehog: ['shaker-tamb', .5] },
  parts: (() => {
    const A = 'Am Am F G Am F Dm E', B = 'C G Am F C G Bb C', C = 'F G Em Am F G E E', D = 'Am Am Dm Am F F E E', gal = c => { const n = NOTES[c], r = n[0] + 4, q = n[2] === n[0] ? 'B4' : n[2] + 4, t = c === 'E' ? 'G#4' : q; return `${r} ${r}/${r} ${r} ${t}/${t} ${r} ${r}/${r} ${t} ${r}/${r}`; }, snare = (c, i) => i % 4 === 3 ? '. . x . x/x x x/x x/x' : '. . x . . . x x/x', kick = () => 'x . . x x . . .', low = c => `${LOW[c][0]} . . . ${LOW[c][1]} . . .`, drum = c => c === 'Dm' ? 'D3 . . . . . A2 A2' : c === 'F' ? 'F2 . . . . . C3 C3' : c === 'G' ? 'G2 . . . . . D3 D3' : c === 'C' ? 'C3 . . . G2 . G2 C3' : c === 'E' ? 'E3 . E3 . E3 E3/E3 E3/E3 E3/E3' : 'A2 . . . . . E3 E3';
    const tune = 'A4 E5:3 D5 C5 B4:2 | C5 D5 E5:4 -:2 | A5:3 G5 F5 E5 F5:2 | G5:3 F5 D5:4 | E5 A5:3 G5 F5 E5:2 | F5 E5 C5:4 A4:2 | D5:2 F5:2 A5:2 F5:2 | E5:4 B4:2 D5:2';
    return {
      ...sec('a', 8, 4, { cornet: T(8, tune), stacc: per(A, gal), tuba: per(A, low), trike: per(A, kick), fox: per(A, snare) }),
      ...sec('a_', 8, 4, { cornet: T(8, tune), stacc: per(A, gal), timp: per(A, drum), xylo: T(8, '-:8 | -:6 C6/B5 A5/G5 | -:8 | -:4 B5/C6 D6/C6 B5/A5 G5/F5 | -:8 | -:6 A5/B5 C6/A5 | -:8 | -:4 E5/F5 A5/B5 C6/D6 E6'), fox: per(A, snare) }),
      ...sec('band', 8, 4, { cornet: T(8, 'G5:3 E5 C5:2 G5:2 | F5:3 E5 D5:4 | E5:3 F5 G5:2 A5:2 | A5:4 F5:2 C5:2 | G5:3 E5 C5:2 G5:2 | F5 G5 A5:2 B5:4 | F5:2 D5:2 F5:2 A5:2 | G5:6 -:2'), pah: per(B, c => `. . ${c} . . . ${c} ${c}`), tuba: per(B, low), horn: T(8, 'E4:4 G4:4 | B4:4 G4:4 | C5:4 E5:4 | C5:4 A4:4 | E4:4 G4:4 | D5:4 G4:4 | D5:4 F4:4 | E4:4 -:4'), trike: per(B, kick), fox: per(B, OOM.march) }),
      ...sec('run', 8, 4, { xylo: T(8, 'A5/G5 F5/G5 A5/B5 C6 A5 F5 A5 C6 | B5/A5 G5/A5 B5/C6 D6 B5 G5 B5 D6 | G5/F5 E5/F5 G5/A5 B5 G5 E5 G5 B5 | C6/B5 A5/B5 C6/D6 E6 C6 A5 C6 E6 | F6/E6 D6/C6 B5/A5 G5/F5 A5 C6 F6 C6 | G6/F6 E6/D6 C6/B5 A5/G5 B5 D6 G6 D6 | E6 B5 E6 B5 E6/D6 C6/B5 A5/B5 C6/D6 | E6:2 B5:2 E5:4'), pah: per(C, c => `${c} . . ${c} . . ${c} .`), timp: per(C, drum), fox: per(C, snare) }),
      ...sec('tiptoe', 8, 4, { tuba: per(D, c => `${LOW[c][0]} . ${LOW[c][1]} . ${LOW[c][0]} . ${LOW[c][1]} .`), stacc: per(D, c => c === 'E' ? '. E4 . G#4 . E4 . B4' : `. ${NOTES[c][1]}4 . ${NOTES[c][2]}4 . ${NOTES[c][1]}4 . ${NOTES[c][0]}4`), xylo: T(8, 'E5 - C5 - A4 - - - | -:4 E5/F5 E5 C5:2 | F5 - D5 - A4 - - - | -:4 E5/D5 C5 A4:2 | A5 - F5 - C5 - - - | -:4 A5/G5 F5 C5:2 | E5 - B5 - E6 - B5 - | E5/F5 G5/A5 B5/C6 D6/E6 F6/E6 D6/C6 B5/A5 G5/F5'), fox: per(D, (c, i) => i < 6 ? 'o . . o . . o .' : 'x x x x x/x x/x x/x x/x') }),
    };
  })(),
  order: ['a1', 'a2', 'band1', 'band2', 'a_1', 'a_2', 'run1', 'run2', 'band1', 'band2', 'tiptoe1', 'tiptoe2', 'a_1', 'a_2', 'band1', 'band2'],
},
{ // The monkey is down and the road goes on: a small brass band with bells, in C, where the fanfare ends.
  file: 'victory-triumph', tempo: 232, backdrop: 'forest', drop: ['trike', 'fox'], cuts: { cornet: [1, 2, 4], horn: [2, 4], pad: [8] }, gains: { cornet: .95, horn: .6, glock: .5, tuba: 1.1, uke: .7, pad: .5 },
  sounds: { trike: ['kick-thump', .8], fox: ['snare-brush', 1.4], raccoon: ['hat-crash', .4], hedgehog: ['shaker-tamb', .4] },
  parts: (() => {
    const A = 'C F C G Am F G C', A2 = 'C F C G Am F Bb C', B = 'F C Dm G F C Fm G', up = 'A5:3 F5 C5:4 | G5:3 E5 C5:4 | F5:2 E5:2 D5:2 F5:2 | G5:4 D5:4 | A5:3 B5 C6:4 | G5:2 F5:2 E5:4 | F5:3 G5 F5:2 D5:2 | D5:4 E5 F5 G5:2', t = 'G4:2 C5:3 D5 E5:2 | F5:3 E5 F5:2 A5:2 | G5:4 E5:2 C5:2 | D5:3 E5 D5:4 | E5:3 D5 C5:2 E5:2 | A5:3 G5 F5:2 A5:2 |', t1 = t + ' G5:2 F5:2 D5:2 B4:2 | C5:6 -:2', t2 = t + ' F5:3 D5 F5:2 G5:2 | E5:2 G5:4 -:2', band = ch => ({ tuba: per(ch, OOM.bass), uke: per(ch, OOM.pah), trike: per(ch, OOM.kick) });
    return {
      ...sec('a', 8, 4, { cornet: T(8, t1), ...band(A), fox: per(A, OOM.march), horn: T(8, 'E4:4 G4:4 | A4:4 C5:4 | -:4 G4:4 | B4:4 G4:4 | C5:4 A4:4 | C5:4 A4:4 | D5:4 G4:4 | E4:4 -:4') }),
      ...sec('b', 8, 4, { cornet: T(8, t2), ...band(A2), glock: up8(T(8, t2)), fox: per(A2, OOM.march) }),
      ...sec('lift', 8, 4, { cornet: T(8, up), horn: down8(T(8, up)), ...band(B), glock: T(8, '-:4 F6 A6 C7:2 | -:4 E6 G6 C7:2 | -:8 | -:4 B6 A6 G6:2 | -:8 | -:4 G6 E6 C6:2 | -:8 | -:8'), fox: per(B, OOM.brush) }),
    };
  })(),
  order: ['a1', 'a2', 'b1', 'b2', 'lift1', 'lift2', 'b1', 'b2'],
},
{ // The Sump, six-eight in E flat, unhurried: a celesta over a rolled guitar and a warm pad; the major chord on the second step is the wonder in it.
  file: 'climb-sump', tempo: 168, up: 3, pairs: true, backdrop: 'cave', drop: ['trike', 'fox'], cuts: { horn: [2, 3, 5], pad: [6] }, gains: { celesta: [1, { reverb: 1 }], mbox: [.5, { reverb: 1 }], pad: .5, nylon: .62, contra: 1.05, horn: .62, uke: .55, glock: .4 },
  sounds: { trike: ['kick-thump', .5], fox: ['snare-brush', .9], raccoon: ['hat-tss', .3], hedgehog: ['shaker-tamb', .3], witch: ['bubble-bloop', .5, { echo: 1 }] },
  parts: (() => {
    const A = 'C Em F G Am Fm C G', A2 = 'C Em F G Am Fm G C', B = 'F G Em Am F D G G', D_ = 'C D F C Am D F G', E = 'Am Em F C Dm Am D G', pad = c => `${c} . . . . .`, bass = c => `${LOW[c][0]} . . . . ${LOW[c][1]}`, two = c => `${LOW[c][0]} . . ${LOW[c][1]} . .`, roll = c => { const n = NOTES[c]; return `${n[0]}3 ${n[2]}3 ${n[0]}4 ${n[1]}4 ${n[0]}4 ${n[2]}3`; }, pah = c => `. . ${c} . . ${c}`, kick = () => 'x . . x . .', brush = () => '. . x . . x';
    const t = 'G4:2 C5 E5:3 | D5:2 E5 B4:3 | C5:2 D5 A4:2 C5 | B4:2 C5 D5:3 | C5:2 E5 A5:3 | G5:2 F5 C5:3 |', a1 = t + ' E5:2 F5 G5:2 E5 | D5:5 -', a2 = t + ' D5:2 E5 F5 D5 B4 | C5:5 -', bed = ch => ({ contra: per(ch, bass), nylon: per(ch, roll) });
    return {
      drip: { celesta: T(6, '-:6 | -:3 B5:3 | -:6 | D5:3 G5:3 | -:6 | -:3 C6:3 | -:3 G5:3 | D6:3 B5:3'), ...bed(A), pad: per(A, pad) },
      a: { celesta: T(6, a1), ...bed(A), pad: per(A, pad) },
      b: { celesta: T(6, a2), glock: high8(T(6, a2)), contra: per(A2, two), uke: per(A2, pah), trike: per(A2, kick), fox: per(A2, brush) },
      lift: { horn: low8(T(6, 'A5:3 G5:2 F5 | B5:3 A5:2 G5 | G5:2 E5 B4:2 E5 | C6:5 - | A5:2 B5 C6:2 A5 | D5:2 A5 D6:3 | B5:3 A5:2 G5 | D5:2 E5 F5:2 B4')), celesta: T(6, '-:3 C6 A5 F5 | -:3 D6 B5 G5 | -:3 B5 G5 E5 | - A5 C6 E6 C6 A5 | -:3 C6 A5 F5 | -:3 A5 F#5 D5 | -:3 D6 B5 G5 | -:6'), contra: per(B, two), pad: per(B, pad), trike: per(B, kick) },
      deep: { celesta: T(6, 'E5:3 G5:3 | F#5:2 E5 D5:3 | C5:2 A5 G5:2 F5 | E5:5 - | C5:2 D5 E5:2 A5 | F#5:2 E5 A4:3 | A4:2 C5 F5:2 E5 | D5:5 -'), contra: per(D_, c => `C3 . . . . .`), pad: per(D_, pad), witch: T(6, '-:6 | -:6 | -:6 | -:6 | -:6 | -:6 | -:6 | -:6').replace(/\. \| \. \. \. \. \. \.$/, 'x | . . . x . .') },
      wander: { horn: low8(T(6, 'A4:2 B4 C5:3 | B4:2 A4 G4:3 | A4:2 C5 F5:2 E5 | E5:3 D5:2 C5 | D5:2 E5 F5:3 | E5:2 D5 C5:3 | A4:2 D5 C5:2 A4 | B4:3 D5:2 -')), ...bed(E), celesta: T(6, '-:6 | -:3 E5 G5 B5 | -:6 | -:3 E6 G5 C6 | -:6 | -:3 A5 C6 E6 | -:6 | -:3 G5 B5 D6') },
    };
  })(),
  order: ['drip', 'a', 'b', 'lift', 'b', 'deep', 'wander', 'a', 'lift', 'b', 'deep', 'lift', 'b'],
},
{ // The Big Mushroom: a six-eight stomp in D minor. A bassoon that is very pleased with itself, plucked spores round it, and a cornet that gets the better of it in F.
  file: 'boss-spore', tempo: 282, up: 5, pairs: true, backdrop: 'swamp', drop: ['trike', 'fox'], cuts: { bassoon: [2, 3], cornet: [1, 2, 3] }, gains: { bassoon: 1.25, cornet: .85, stacc: .7, tuba: .95, timp: 1.1, pah: .5, xylo: .7 },
  sounds: { trike: ['kick-thump', 1], fox: ['snare-pop', .8], raccoon: ['hat-tss', .4], hedgehog: ['shaker-tamb', .45] },
  parts: (() => {
    const A = 'Am Dm E Am Am F E Am', B = 'C G Am F C G F C', B2 = 'C G Am F Dm F G G', C = 'F G Em Am F G E E', D = 'Am Am F F Dm Dm E E', low = c => `${LOW[c][0]} . . ${LOW[c][1]} . .`, pah = c => c === 'E' ? `. ${c} ${c} . ${c} ${c}` : `. ${c} ${c} . ${c} ${c}`, third = c => c === 'E' ? 'G#4' : NOTES[c][1] + '4', pick = c => `. ${NOTES[c][0]}4 ${third(c)} . ${NOTES[c][2] === NOTES[c][0] ? 'B' : NOTES[c][2]}4 ${third(c)}`, gal = c => `${NOTES[c][0]}4 ${NOTES[c][0]}4 ${third(c)} ${NOTES[c][0]}4 ${NOTES[c][0]}4 ${third(c)}`, kick = () => 'x . . x . .', snare = (c, i) => i % 4 === 3 ? '. . x x x x' : '. . x . . x', drum = c => c === 'E' ? 'E3 . E3 E3 E3 E3' : `${LOW[c][0]} . . . . ${LOW[c][1]}`;
    const big = 'A3:2 C4 E4:2 C4 | F4:2 E4 D4:3 | B3:2 D4 F4:2 D4 | E4:2 D4 C4:3 | A3:2 C4 E4:2 A4 | C5:2 A4 F4:3 | E4:2 D4 B3:2 D4 | A3:5 -', brave = 'G5:2 E5 C5:2 E5 | D5:2 G5 B4:3 | C5:2 D5 E5:2 A5 | A5:2 G5 F5:3 |';
    return {
      sway: { bassoon: low8(T(6, big)), stacc: per(A, pick), tuba: per(A, low), trike: per(A, kick), fox: per(A, snare) },
      sway2: { bassoon: low8(T(6, big)), xylo: T(6, '-:6 | -:3 A5 F5 D5 | -:6 | -:3 E5 A5 C6 | -:6 | -:3 C6 A5 F5 | -:6 | -:3 E6 C6 A5'), timp: per(A, drum), stacc: per(A, gal), fox: per(A, snare) },
      brave: { cornet: T(6, brave + ' G5:2 E5 C5:2 G5 | F5:2 E5 D5:2 B4 | A4:2 B4 C5:2 D5 | C5:5 -'), pah: per(B, pah), tuba: per(B, low), trike: per(B, kick), fox: per(B, snare) },
      brave2: { cornet: T(6, brave + ' F5:2 E5 D5:2 F5 | A5:2 B5 C6:3 | B5:2 A5 G5:2 F5 | D5:2 E5 F5:2 G5'), pah: per(B2, pah), tuba: per(B2, low), xylo: high8(T(6, brave + ' F5:2 E5 D5:2 F5 | A5:2 B5 C6:3 | B5:2 A5 G5:2 F5 | D5:2 E5 F5:2 G5')).replace(/7/g, '6'), fox: per(B2, snare) },
      spores: { xylo: T(6, 'A5 G5 F5 A5 C6 A5 | B5 A5 G5 B5 D6 B5 | G5 F5 E5 G5 B5 G5 | A5 B5 C6 E6 C6 A5 | F5 G5 A5 C6 A5 F5 | G5 A5 B5 D6 B5 G5 | E5 B5 D6 E6 D6 B5 | E6:2 B5 E5:3'), pah: per(C, c => `${c} . . ${c} . .`), timp: per(C, drum), fox: per(C, snare) },
      creep: { tuba: per(D, c => `${LOW[c][0]} . . . . .`), stacc: per(D, (c, i) => i < 6 ? `. . ${third(c)} . . ${NOTES[c][0]}4` : gal(c)), bassoon: low8(T(6, 'A4:3 B4:3 | A4:2 E4 C4:3 | F4:3 E4:3 | F4:2 C4 A3:3 | D4:2 E4 F4:3 | D4:2 F4 A4:3 | E4:2 B3 E4:3 | E4:2 B4 D5:3')), fox: per(D, (c, i) => i < 6 ? '. . o . . o' : 'x x x x x x') },
    };
  })(),
  order: ['sway', 'brave', 'sway2', 'brave2', 'spores', 'sway2', 'creep', 'sway', 'brave', 'spores', 'brave2', 'creep', 'sway2', 'brave'],
},
{ // The Boiler Room: a work tune in B flat, two to the bar, over an engine that chuffs along. A whistle you could join in with, low brass going oom-pah, bells doubling it the second time, and the works whistle asking the questions.
  file: 'climb-boiler', tempo: 232, up: -2, backdrop: 'cave', drop: ['fox'], cuts: { whistle: [1, 2, 4], horn: [2, 4] }, gains: { whistle: .7, glock: .5, horn: .8, tuba: 1.15, pah: .62, chuff: .8, chuf: .42, toot: .55 },
  sounds: { fox: ['snare-brush', .9], raccoon: ['hat-tss', .3], hedgehog: ['shaker-tamb', .3] },
  parts: (() => {
    const A = 'C F C G Am F G C', B = 'F C Dm Am F C Dm G', C = 'Am Em F C F C Fm G', D = 'C C G G F C Dm G', on = () => 'x . . . x . . .', off = (c, i) => i % 2 ? '. . x . . . x x' : '. . x . . . x .', all = ch => ({ tuba: per(ch, OOM.bass), pah: per(ch, OOM.pah), chuff: per(ch, on), chuf: per(ch, off) }), lead = BOILER.a + ' C6:2 B5 A5 G5:2 B5:2 | C6:6 -:2';
    return {
      ...sec('a', 8, 4, { whistle: T(8, BOILER.a + ' G5:2 F5 E5 D5:2 B4:2 | C5:6 -:2'), ...all(A), glock: T(8, '-:8 | -:8 | -:8 | -:5 D6 E6 F6 | -:8 | -:8 | -:8 | -:3 G5 C6 E6 G6:2'), fox: per(A, OOM.wood) }),
      ...sec('b', 8, 4, { whistle: T(8, lead), ...all(A), glock: up8(T(8, lead)), fox: per(A, OOM.brush) }),
      ...sec('lift', 8, 4, { whistle: T(8, BOILER.lift), horn: down8(T(8, BOILER.lift)), ...all(B), fox: per(B, OOM.brush) }),
      ...sec('shift', 8, 4, { glock: T(8, 'E5:2 C5:2 A5:4 | G5:2 E5:2 B5:4 | A5:3 G5 F5:2 C6:2 | G5:6 -:2 | A5:2 F5:2 C6:4 | B5:2 G5:2 E5:4 | F5:2 G5 F5 C6:4 | B5:4 G5 A5 B5 D6'), tuba: per(C, c => `${LOW[c][0]} . . . . . . .`), pah: per(C, c => `. . . . ${c} . . .`), chuff: per(C, () => 'x . . . . . . .'), chuf: per(C, () => '. . x . x . x .'), fox: per(C, (c, i) => i < 4 ? '. . . . . . . .' : OOM.wood()) }),
      ...sec('toots', 8, 4, { toot: T(8, 'C5 - C5:2 -:4 | -:8 | G4 - G4:2 -:4 | -:8 | F4 - F4:2 -:4 | C5 - C5:2 -:4 | -:8 | -:4 G4:2 G4:2'), whistle: T(8, '-:4 E5 F5 G5:2 | C6:2 B5 A5 G5:2 E5:2 | -:4 D5 E5 F5:2 | B5:2 A5 G5 F5:2 D5:2 | -:4 C5:2 F5:2 | -:4 C5:2 E5:2 | A5:2 G5 F5 E5:2 F5:2 | G5:4 -:4'), ...all(D), fox: per(D, OOM.wood) }),
    };
  })(),
  order: ['a1', 'a2', 'b1', 'b2', 'lift1', 'lift2', 'b1', 'b2', 'shift1', 'shift2', 'toots1', 'toots2', 'lift1', 'lift2', 'b1', 'b2'],
},
{ // The Stoker: the same engine running too fast. The work tune in G minor at a gallop; when it gets out into B flat it is the tune itself, on a cornet, with the bells flying.
  file: 'boss-stoker', tempo: 320, up: -2, backdrop: 'volcano', drop: ['fox'], cuts: { cornet: [1, 2, 4] }, gains: { cornet: .9, xylo: .7, stacc: .68, tuba: 1.05, pah: .55, chuff: 1, chuf: .5, toot: .55 },
  sounds: { fox: ['snare-pop', .8], raccoon: ['hat-tss', .4], hedgehog: ['shaker-tamb', .45] },
  parts: (() => {
    const A = 'Am Dm Am E Am F Dm E', B = 'C F C G Am F G C', C = 'F G Em Am F G E E', D = 'Am Am F F Dm Dm E E', third = c => c === 'E' ? 'G#4' : NOTES[c][1] + '4', gal = c => `${NOTES[c][0]}4 . ${NOTES[c][0]}4 ${third(c)} ${NOTES[c][0]}4 . ${third(c)} ${NOTES[c][0]}4`, on = () => 'x . . . x . . .', off = () => '. x x . . x x x', snare = (c, i) => i % 4 === 3 ? '. . x . x x x x' : '. . x . . . x .', low = c => `${LOW[c][0]} . . . ${LOW[c][1]} . . .`, eng = ch => ({ tuba: per(ch, low), chuff: per(ch, on), chuf: per(ch, off) });
    const tune = 'A4 A4 C5:2 E5:3 C5 | F5:2 D5:2 A5:4 | E5 E5 C5:2 A4:3 B4 | C5:2 B4:2 B4:4 | A4 A4 C5:2 E5:3 A5 | A5:2 G5 F5 C5:4 | D5:2 E5 F5 A5:2 F5:2 | E5:4 B4:2 D5:2', out = BOILER.a + ' C6:2 B5 A5 G5:2 B5:2 | C6:6 -:2';
    return {
      ...sec('a', 8, 4, { cornet: T(8, tune), ...eng(A), stacc: per(A, gal), fox: per(A, snare) }),
      ...sec('a_', 8, 4, { cornet: T(8, tune), ...eng(A), pah: per(A, c => `. . ${c} . . . ${c} .`), xylo: T(8, '-:8 | -:5 C6 A5 F5 | -:8 | -:4 B5 D6 E6 B5 | -:8 | -:5 A5 C6 F6 | -:8 | -:4 E6 D6 B5 E5'), fox: per(A, snare) }),
      ...sec('band', 8, 4, { cornet: T(8, out), ...eng(B), pah: per(B, c => `. . ${c} . . . ${c} .`), xylo: T(8, '-:8 | -:5 C6 A5 C6 | -:8 | -:5 G5 B5 D6 | -:8 | -:5 A5 C6 F6 | -:8 | - G5 C6 E6 G6 E6 C6:2'), fox: per(B, OOM.brush) }),
      ...sec('race', 8, 4, { xylo: T(8, 'A5 C6 A5 F5 A5 C6 F6 C6 | B5 D6 B5 G5 B5 D6 G6 D6 | G5 B5 G5 E5 G5 B5 E6 B5 | A5 C6 A5 E5 A5 C6 E6 C6 | F6 E6 D6 C6 A5 C6 F6 C6 | G6 F6 E6 D6 B5 D6 G6 D6 | E6 B5 G5 B5 E6 B5 G5 B5 | E6 D6 C6 B5 A5 B5 C6 D6'), toot: T(8, 'F4 - F4:2 -:4 | G4 - G4:2 -:4 | -:8 | -:8 | F4 - F4:2 -:4 | G4 - G4:2 -:4 | -:8 | -:8'), ...eng(C), fox: per(C, snare) }),
      ...sec('press', 8, 4, { cornet: T(8, 'A4:4 C5:4 | E5:6 -:2 | A4:4 C5:4 | F5:6 -:2 | D5:4 F5:4 | A5:6 -:2 | B4:4 D5:4 | E5:4 -:4'), ...eng(D), chuf: per(D, (c, i) => i < 4 ? '. . x . . . x .' : '. x x x . x x x'), stacc: per(D, c => `. ${third(c)} . ${NOTES[c][0]}4 . ${third(c)} . ${third(c)}`), fox: per(D, (c, i) => i < 6 ? OOM.wood() : 'x x x x x x x x') }),
    };
  })(),
  order: ['a1', 'a2', 'band1', 'band2', 'a_1', 'a_2', 'race1', 'race2', 'press1', 'press2', 'a_1', 'a_2', 'band1', 'band2'],
},
{ // The Laundry, a waltz in G: a whistle over a music box, plucked strings, and a drum that slops one way on one bar and the other way on the next.
  file: 'climb-laundry', tempo: 184, up: -5, pairs: true, backdrop: 'kitchen', drop: ['trike', 'fox', 'slosh', 'slop'], cuts: { whistle: [1, 2, 3], melodica: [2, 5] }, gains: { whistle: .68, chime: .8, melodica: .6, contra: 1.1, uke: .75, pluck: .7, slosh: .5, slop: .5 },
  sounds: { trike: ['kick-thump', .5], fox: ['snare-brush', 1], raccoon: ['hat-tss', .35], hedgehog: ['shaker-tamb', .3], witch: ['bubble-bloop', .5] },
  parts: (() => {
    const A = 'C Am F G Em F Dm G', A2 = 'C Am F G Am Dm G C', B = 'F G Em Am F C Dm G', C = 'C Em F C Am Em F G', one = c => `${LOW[c][0]} . . . . .`, pah = c => `. . ${c} . ${c} .`, box = c => { const n = NOTES[c]; return `. ${n[0]}5 . ${n[2]}5 . ${n[1]}5`; }, wash = (c, i) => i % 2 ? '. . . . . .' : 'x . . . . .', wash2 = (c, i) => i % 2 ? 'x . . . . .' : '. . . . . .', brush = (c, i) => i % 4 === 3 ? '. . x . x x' : '. . x . x .', drum = ch => ({ slosh: per(ch, wash), slop: per(ch, wash2) }), band = ch => ({ contra: per(ch, one), uke: per(ch, pah), ...drum(ch) });
    const four = LAUNDRY.a, t1 = four + ' B4:2 E5:2 G5:2 | F5:3 E5 C5:2 | D5:2 F5:2 E5 D5 | D5:5 -', t2 = four + ' A5:3 G5 E5:2 | F5:2 E5:2 D5:2 | B4:2 D5:2 F5 D5 | C5:5 -', up = 'A5:4 G5 F5 | B5:4 A5 G5 | G5:3 F5 E5:2 | C6:5 - | A5:2 G5 F5 A5:2 | G5:3 E5 C5:2 | F5:2 E5:2 D5:2 | G5:5 -';
    return {
      a: { whistle: T(6, t1), ...band(A), chime: per(A, box) },
      b: { whistle: T(6, t2), ...band(A2), chime: up8(T(6, t2)), fox: per(A2, brush) },
      lift: { whistle: T(6, up), melodica: T(6, 'C5:5 - | D5:5 - | B4:5 - | E5:5 - | C5:5 - | C5:5 - | A4:5 - | B4:5 -'), contra: per(B, one), uke: per(B, pah), slosh: per(B, wash), slop: per(B, wash2), fox: per(B, brush) },
      box: { chime: T(6, 'E5:4 G5:2 | B5:4 G5:2 | A5:3 G5 F5 A5 | G5:5 - | E5:4 C5:2 | B4:2 E5:2 G5:2 | F5:4 A5:2 | G5:2 F5 E5 D5:2'), contra: per(C, one), pluck: per(C, c => { const n = NOTES[c]; return `. . ${n[1]}4 . ${n[2]}4 .`; }), ...drum(C), witch: T(6, '-:6 | -:6 | -:6 | -:6 | -:6 | -:6 | -:6 | -:6').replace(/\. \. \.$/, 'x . x') },
    };
  })(),
  order: ['a', 'b', 'lift', 'b', 'box', 'a', 'lift', 'b'],
},
{ // The Washer: the Laundry's waltz in A minor, going round far too fast, on a fairground organ with the xylophone spinning.
  file: 'boss-washer', tempo: 288, up: 0, pairs: true, backdrop: 'kitchen', drop: ['trike', 'fox', 'slosh', 'slop'], cuts: { cornet: [1, 2, 3] }, gains: { calliope: .8, cornet: .85, xylo: .62, tuba: 1.05, pah: .55, slosh: .6, slop: .6 },
  sounds: { trike: ['kick-thump', .9], fox: ['snare-pop', .7], raccoon: ['hat-tss', .4], hedgehog: ['shaker-tamb', .4], witch: ['bubble-burp', .7] },
  parts: (() => {
    const A = 'Am Dm F G Am F Dm E', B = 'C Am F G Am Dm G C', S = 'Am F Dm G C F Dm E', one = c => `${LOW[c][0]} . . . . .`, pah = c => `. . ${c} . ${c} .`, wash = (c, i) => i % 2 ? '. . . . . .' : 'x . . . . .', wash2 = (c, i) => i % 2 ? 'x . . . . .' : '. . . . . .', sn = (c, i) => i % 4 === 3 ? 'x . x x x x' : 'x . x . x .', band = ch => ({ tuba: per(ch, one), pah: per(ch, pah), slosh: per(ch, wash), slop: per(ch, wash2), fox: per(ch, sn) });
    const tune = 'E4:2 A4:2 C5:2 | D5:3 C5 A4:2 | A4:2 C5:2 F5:2 | D5:3 C5 B4:2 | E5:2 A5:2 E5:2 | F5:3 E5 C5:2 | D5:2 F5:2 A5:2 | E5:5 -', bright = LAUNDRY.a + ' A5:3 G5 E5:2 | F5:2 E5:2 D5:2 | B4:2 D5:2 F5 D5 | C5:5 -', whirl = 'A5 B5 C6 E6 C6 B5 | A5 C6 F6 E6 D6 C6 | D6 C6 A5 F5 A5 C6 | B5 A5 G5 B5 D6 B5 | C6 B5 G5 E5 G5 B5 | A5 G5 F5 A5 C6 A5 | F5 G5 A5 B5 C6 D6 | E6 D6 B5 E5 B5:2';
    return {
      round: { calliope: T(6, tune), ...band(A) },
      round2: { calliope: T(6, tune), ...band(A), xylo: T(6, '-:6 | - F5 A5 D6 A5 F5 | -:6 | - G5 B5 D6 B5 G5 | -:6 | - A5 C6 F6 C6 A5 | -:6 | - E5 B5 E6 D6 B5') },
      bright: { cornet: T(6, bright), ...band(B) },
      bright2: { cornet: T(6, bright), ...band(B), xylo: T(6, '-:6 | - C6 E6 C6 A5 C6 | -:6 | - B5 D6 G6 D6 B5 | -:6 | - A5 D6 F6 D6 A5 | -:6 | - G5 C6 E6 C6:2') },
      spin: { xylo: T(6, whirl), ...band(S) },
      wobble: { calliope: T(6, 'E5:5 - | C5:5 - | D5:5 - | B4:5 - | G5:2 E5 G5:2 E5 | F5:2 C5 F5:2 C5 | D5 F5 D5 F5 D5 F5 | E5 B4 E5 B4 E5:2'), tuba: per(S, (c, i) => i < 4 ? `${LOW[c][0]} . . ${LOW[c][1]} . .` : `${LOW[c][0]} . ${LOW[c][1]} . ${LOW[c][0]} .`), slosh: per(S, () => 'x . . . . .'), slop: per(S, () => '. . . x . .'), witch: per(S, (c, i) => i % 4 === 3 ? '. . . . . x' : '. . . . . .'), fox: per(S, (c, i) => i < 6 ? '. . o . . o' : 'x x x x x x') },
    };
  })(),
  order: ['round', 'bright', 'round2', 'bright2', 'spin', 'round2', 'wobble', 'bright2', 'spin', 'round', 'bright2', 'wobble'],
},
{ // The Kitchen Drain, on tiptoe in G minor: a low reed that thinks nobody has seen it, plucked strings, and an ocarina that is not worried at all.
  file: 'climb-drain', tempo: 252, up: -2, backdrop: 'cave', drop: ['trike', 'fox'], cuts: { bassoon: [1, 3], ocarina: [1, 3] }, gains: { bassoon: 1.2, ocarina: .64, pluck: .85, contra: 1.1, uke: .6, xylo: .5 },
  sounds: { trike: ['kick-thump', .5], fox: ['snare-brush', 1], raccoon: ['hat-tss', .35], hedgehog: ['shaker-tamb', .3], witch: ['bubble-bloop', .6, { echo: 1 }] },
  parts: (() => {
    const A = 'Am F Dm E Am Dm E Am', B = 'C C F C F C G C', B2 = 'C C F C F Dm G G', D = 'F C Dm Am F C E E', bass = c => `${LOW[c][0]} . . . ${LOW[c][1]} . . .`, third = c => c === 'E' ? 'B' : NOTES[c][1], tip = c => `. . ${third(c)}4 . . . ${NOTES[c][0]}4 .`, tip2 = c => `. ${third(c)}4 . ${NOTES[c][0]}4 . ${third(c)}4 . ${third(c)}4`, wood = () => '. . o . . . o .';
    const sly = 'A3:2 C4 B3 A3:2 E4:2 | F4 E4 D4 C4 A3:4 | D4:2 F4 E4 D4:2 F4:2 | E4:2 D4 C4 B3:4 | A3:2 C4 B3 A3:2 E4:2 | A4:2 G4 F4 D4:4 | E4:2 D4 C4 B3:2 E4:2 | A3:6 -:2', jolly = 'E5 E5 G5:2 E5:2 C5:2 | D5:2 E5 D5 C5:4 | F5 F5 A5:2 F5:2 A5:2 | G5:2 F5 E5 E5:4 | A5:3 G5 F5:2 A5:2 | G5:3 E5 C5:4 |', j1 = jolly + ' D5:2 E5 F5 D5:2 B4:2 | C5:6 -:2', j2 = jolly.replace('G5:3 E5 C5:4', 'F5:3 E5 D5:4') + ' B4:2 D5:2 G5:2 F5:2 | D5:4 B4:4';
    return {
      ...sec('sly', 8, 4, { bassoon: T(8, sly), contra: per(A, bass), pluck: per(A, tip) }),
      ...sec('sly_', 8, 4, { bassoon: T(8, sly), contra: per(A, bass), pluck: per(A, tip2), xylo: T(8, '-:8 | -:5 C6 A5 F5 | -:8 | -:5 E5 B5 E6 | -:8 | -:5 D6 A5 F5 | -:8 | -:2 A5 C6 E6 C6 A5:2'), fox: per(A, wood) }),
      ...sec('jolly', 8, 4, { ocarina: T(8, j1), contra: per(B, bass), uke: per(B, OOM.pah), trike: per(B, OOM.kick), fox: per(B, OOM.brush), pluck: per(B, OOM.off) }),
      ...sec('both', 8, 4, { ocarina: T(8, j2), bassoon: T(8, 'C4:4 G3:4 | G3:2 A3 B3 C4:4 | A3:4 C4:4 | C4:2 B3 A3 G3:4 | A3:4 C4:4 | A3:2 G3 F3 D4:4 | G3:4 B3:4 | G3:2 A3 B3 D4:4'), contra: per(B2, bass), uke: per(B2, OOM.pah), fox: per(B2, OOM.brush) }),
      ...sec('dark', 8, 4, { bassoon: T(8, 'F3:4 A3:4 | G3:6 -:2 | F3:4 A3:4 | C4:6 -:2 | A3:4 C4:4 | E4:4 C4:4 | B3:4 E4:4 | E4:2 D4 C4 B3:4'), contra: per(D, c => `${LOW[c][0]} . . . . . . .`), pluck: per(D, c => { const n = NOTES[c]; return `. . ${n[0]}4 . ${third(c)}4 . ${n[0]}5 .`; }), witch: per(D, (c, i) => i % 4 === 1 ? '. . . . . . x .' : '. . . . . . . .') }),
    };
  })(),
  order: ['sly1', 'sly2', 'jolly1', 'jolly2', 'sly_1', 'sly_2', 'both1', 'both2', 'dark1', 'dark2', 'sly_1', 'sly_2', 'jolly1', 'jolly2', 'both1', 'both2'],
},
{ // The Disposal: a big comic chase in B flat minor. The basses run up and down stairs all the way (nothing in it goes to and fro on two notes), strings gallop, a cornet gets away in the major.
  file: 'boss-shark', tempo: 352, up: 1, backdrop: 'swamp', drop: ['fox', 'trike'], cuts: { cornet: [1, 2, 4], horn: [2, 4] }, gains: { cornet: .9, horn: .75, stacc: .66, tuba: 1.05, pah: .5, xylo: .66 },
  sounds: { trike: ['kick-thump', 1], fox: ['snare-pop', .8], raccoon: ['hat-tss', .4], hedgehog: ['shaker-tamb', .4] },
  parts: (() => {
    const A = 'Am Am G C F Dm E E', B = 'C G Am Em F C Dm G', R = 'Am G F E Am G F E', RUN = { Am: 'A2 . B2 . C3 . E3 .', G: 'G2 . A2 . B2 . D3 .', C: 'C3 . B2 . A2 . G2 .', F: 'F2 . G2 . A2 . C3 .', Dm: 'D3 . C3 . B2 . A2 .', E: 'E2 . F2 . G2 . B2 .', Em: 'E3 . D3 . C3 . B2 .' }, run = c => RUN[c], third = c => c === 'E' ? 'B' : NOTES[c][1], gal = c => `. ${NOTES[c][0]}4 ${third(c)}4 . . ${NOTES[c][0]}4 ${third(c)}4 .`, sn = (c, i) => i % 4 === 3 ? '. . x . x x x x' : '. . x . . . x x', pah = c => `. . ${c} . . . ${c} .`, kick = () => 'x . . . x . . .';
    const flee = 'A4:2 E5:2 E5 F5 E5 D5 | C5 D5 E5 C5 A4:4 | B4:2 G5:2 G5 A5 G5 F5 | E5 F5 G5 E5 C5:4 | A5:3 G5 F5 E5 F5:2 | D5:2 F5:2 A5:4 | B5 A5 G5 F5 E5:2 D5:2 | E5:6 -:2', brave = 'G5:3 E5 C5:2 E5:2 | D5:3 E5 D5:2 B4:2 | C5:3 D5 E5:2 A5:2 | G5:6 -:2 | A5:3 G5 F5:2 A5:2 | G5:3 F5 E5:4 | F5 E5 D5 E5 F5:2 A5:2 | G5:4 B5:4', legs = 'A5 E5 C6 E5 B5 E5 A5 E5 | G5 D5 B5 D5 A5 D5 G5 D5 | F5 C5 A5 C5 G5 C5 F5 C5 | E5 F5 G5 A5 B5 C6 D6 E6 | A5 C6 E6 C6 A5 C6 E6 C6 | G5 B5 D6 B5 G5 B5 D6 B5 | F5 A5 C6 A5 F5 A5 C6 A5 | E6 D6 C6 B5 A5 G5 F5 E5';
    return {
      ...sec('flee', 8, 4, { cornet: T(8, flee), tuba: per(A, run), stacc: per(A, gal), fox: per(A, sn), trike: per(A, kick) }),
      ...sec('flee_', 8, 4, { cornet: T(8, flee), tuba: per(A, run), stacc: per(A, gal), xylo: T(8, '-:8 | -:4 A5 C6 E6 A6 | -:8 | -:4 G5 C6 E6 G6 | -:8 | -:4 D6 A5 F5 D5 | -:8 | - E6 D6 C6 B5 A5 G5 F5'), fox: per(A, sn) }),
      ...sec('brave', 8, 4, { cornet: T(8, brave), horn: T(8, 'E4:4 G4:4 | G4:4 B4:4 | A4:4 C5:4 | B4:4 -:4 | C5:4 A4:4 | C5:4 G4:4 | A4:4 F4:4 | D4:4 G4:4'), tuba: per(B, run), pah: per(B, pah), fox: per(B, OOM.brush) }),
      ...sec('legs', 8, 4, { xylo: T(8, legs), tuba: per(R, run), pah: per(R, pah), fox: per(R, sn), trike: per(R, kick) }),
      ...sec('mouth', 8, 4, { horn: T(8, 'A3:4 C4:4 | D4:4 B3:4 | C4:4 F4:4 | E4:6 -:2 | A4:4 E4:4 | G4:4 D4:4 | F4:4 A4:4 | B4:4 E4:4'), tuba: per(R, run), stacc: per(R, (c, i) => i < 4 ? `. . ${third(c)}4 . . . ${third(c)}4 .` : `${NOTES[c][0]}4 . ${NOTES[c][0]}4 ${third(c)}4 ${NOTES[c][0]}4 . ${third(c)}4 ${NOTES[c][0]}4`), fox: per(R, (c, i) => i < 4 ? '. . o . . . o .' : i < 7 ? 'x . x . x . x .' : 'x x x x x x x x') }),
    };
  })(),
  order: ['flee1', 'flee2', 'brave1', 'brave2', 'flee_1', 'flee_2', 'legs1', 'legs2', 'mouth1', 'mouth2', 'flee_1', 'flee_2', 'brave1', 'brave2', 'legs1', 'legs2'],
},
{ // The Bathroom, in D: the tune the whole climb has been on its way to. A whistle has it, a cornet takes it up, a music box remembers it.
  file: 'climb-bath', tempo: 240, up: 2, backdrop: 'forest', drop: ['trike', 'fox'], cuts: { whistle: [1, 3], cornet: [1, 3], pad: [8] }, gains: { whistle: .7, cornet: .72, chime: .8, nylon: .66, uke: .8, tuba: 1.05, pad: .5 },
  sounds: { trike: ['kick-thump', .7], fox: ['snare-brush', 1.2], raccoon: ['hat-tss', .4], hedgehog: ['shaker-tamb', .4] },
  parts: (() => {
    const A = 'C Em F C Dm Am F G', A2 = 'C Em F C F C G C', B = 'Am Em F C Dm Am F G', Q = 'Am Em F C F C Dm G', pad = c => `${c} . . . . . . .`, band = ch => ({ tuba: per(ch, OOM.bass), uke: per(ch, OOM.pah), trike: per(ch, OOM.kick) }), hi = 'E6 C6 G5';
    const t1 = BATH.a + ' F5:3 E5 D5:2 F5:2 | E5:2 A5:2 C6:4 | A5:3 B5 C6:2 A5:2 | G5:6 -:2', t2 = BATH.a + BATH.end, up = BATH.up;
    return {
      ...sec('a', 8, 4, { whistle: T(8, t1), tuba: per(A, OOM.bass), uke: per(A, OOM.pah), nylon: per(A, OOM.off) }),
      ...sec('b', 8, 4, { whistle: T(8, t2), ...band(A2), chime: up8(T(8, t2)).replace(/7/g, '6'), fox: per(A2, OOM.brush) }),
      ...sec('lift', 8, 4, { cornet: T(8, up), ...band(B), pad: per(B, pad).replace(/^/, ''), chime: T(8, `-:8 | -:5 ${hi} | -:8 | -:4 G5 C6 E6 G6 | -:8 | -:5 A5 C6 E6 | -:8 | -:4 D6 B5 G5:2`), fox: per(B, OOM.brush) }),
      ...sec('c', 8, 4, { cornet: T(8, t2), whistle: T(8, '-:8 | -:4 E5:2 G5:2 | C6:4 A5:4 | -:4 C6 B5 A5 G5 | F5:4 A5:4 | E5:4 -:4 | -:4 D6:2 B5:2 | C6:6 -:2'), ...band(A2), fox: per(A2, OOM.march) }),
      ...sec('quiet', 8, 4, { chime: T(8, BATH.a + ' A5:3 B5 C6:2 A5:2 | G5:3 E5 C5:4 | F5:4 A5:4 | G5:4 F5:2 D5:2'), pad: per(Q, pad), nylon: per(Q, OOM.roll), tuba: per(Q, c => `${LOW[c][0]} . . . . . . .`) }),
    };
  })(),
  order: ['a1', 'a2', 'b1', 'b2', 'lift1', 'lift2', 'c1', 'c2', 'quiet1', 'quiet2', 'a1', 'a2', 'lift1', 'lift2', 'c1', 'c2'],
},
{ // The Hand: grand and silly. A procession in A minor for horns and drums, and every time it draws itself up, five fingers run about on a xylophone.
  file: 'boss-hand', tempo: 308, up: 0, backdrop: 'castle', drop: ['trike', 'fox'], cuts: { horn: [1, 3], cornet: [1, 3] }, gains: { horn: .9, cornet: .88, timp: 1.15, tuba: 1, pah: .55, xylo: .7, stacc: .66 },
  sounds: { trike: ['kick-thump', 1], fox: ['snare-pop', .8], raccoon: ['hat-crash', .3], hedgehog: ['shaker-tamb', .4] },
  parts: (() => {
    const A = 'Am Em F Dm Am F E Am', F_ = 'C F G C Am Dm G G', B = 'C Em F C F C G C', D = 'Am G F E F G E E', pah = c => `. . ${c} . . . ${c} .`, drum = c => c === 'C' ? 'C3 . . . C3 . C3 C3' : c === 'F' ? 'C3 . . . C3 . C3 C3' : c === 'Dm' ? 'D3 . . . D3 . D3 D3' : c === 'G' ? 'D3 . . . D3 . D3 D3' : 'E3 . . . E3 . E3 E3', low = c => `${LOW[c][0]} . . . ${LOW[c][1]} . . .`;
    const pomp = 'A4:3 A4 A4:2 C5:2 | B4:3 C5 B4:4 | A4:3 B4 C5:2 F5:2 | F5:3 E5 D5:4 | E5:3 D5 C5:2 A4:2 | F5:2 E5 D5 C5:2 A4:2 | B4:2 D5:2 C5 B4 E4:2 | A4:6 -:2', fingers = 'G5 A5 B5 C6 D6 C6 B5 A5 | A5 - C6 - F6:2 C6:2 | B5 C6 D6 E6 F6 E6 D6 B5 | E6 - C6 - G5:4 | A5 B5 C6 D6 E6 D6 C6 B5 | F6 - D6 - A5:2 F5:2 | G5 A5 B5 C6 D6 E6 F6 G6 | D6 - B5 - G5:4', third = c => c === 'E' ? 'B' : NOTES[c][1];
    return {
      ...sec('pomp', 8, 4, { horn: T(8, pomp), tuba: per(A, low), pah: per(A, pah), timp: per(A, drum), fox: per(A, OOM.march) }),
      ...sec('pomp_', 8, 4, { cornet: T(8, pomp), horn: down8(T(8, 'C5:4 E5:4 | G5:4 E5:4 | F5:4 A5:4 | A5:4 F5:4 | C5:4 E5:4 | A5:4 F5:4 | E5:4 B4:4 | C5:6 -:2')), tuba: per(A, low), pah: per(A, pah), fox: per(A, OOM.march) }),
      ...sec('fingers', 8, 4, { xylo: T(8, fingers), tuba: per(F_, low), pah: per(F_, pah), fox: per(F_, OOM.wood) }),
      ...sec('home', 8, 4, { cornet: T(8, BATH.a + BATH.end), tuba: per(B, low), pah: per(B, pah), xylo: T(8, '-:8 | -:4 E6 G6 E6 B5 | -:8 | -:4 G5 C6 E6 G6 | -:8 | -:4 E6 C6 G5:2 | -:8 | -:4 C6 G5 C6:2'), fox: per(B, OOM.brush) }),
      ...sec('press', 8, 4, { horn: T(8, 'A4:4 E4:4 | B4:4 G4:4 | C5:4 A4:4 | B4:6 -:2 | C5:4 F5:4 | D5:4 G5:4 | E5:4 B4:4 | E5:4 -:4'), timp: per(D, (c, i) => i < 6 ? drum(c) : 'E3 E3 E3 E3 E3 E3 E3 E3'), stacc: per(D, c => `. ${third(c)}4 . ${NOTES[c][0]}4 . ${third(c)}4 . ${third(c)}4`), fox: per(D, (c, i) => i < 6 ? OOM.brush() : 'x x x x x x x x') }),
    };
  })(),
  order: ['pomp1', 'pomp2', 'fingers1', 'fingers2', 'pomp_1', 'pomp_2', 'home1', 'home2', 'press1', 'press2', 'pomp_1', 'pomp_2', 'fingers1', 'fingers2', 'home1', 'home2'],
},
{ // Out of the bowl: the Bathroom's tune with everybody playing. Once through, up, and home.
  file: 'finale', tempo: 272, up: 2, backdrop: 'forest', drop: ['trike', 'fox', 'timp'], cuts: { cornet: [1, 2, 4], horn: [2, 4] }, gains: { cornet: .95, horn: .7, glock: .5, tuba: 1.1, uke: .75, pah: .6, timp: 1 },
  sounds: { trike: ['kick-thump', .9], fox: ['snare-brush', 1.4], raccoon: ['hat-crash', .4], hedgehog: ['shaker-tamb', .4] },
  parts: (() => {
    const A2 = 'C Em F C F C G C', B = 'Am Em F C Dm Am F G', E = 'F C G C', t2 = BATH.a + BATH.end, band = ch => ({ tuba: per(ch, OOM.bass), pah: per(ch, OOM.pah), trike: per(ch, OOM.kick) });
    return {
      ...sec('a', 8, 4, { cornet: T(8, t2), ...band(A2), horn: T(8, 'G4:4 E4:4 | G4:4 B4:4 | A4:4 C5:4 | G4:4 E4:4 | C5:4 A4:4 | E4:4 G4:4 | D4:4 G4:4 | E4:6 -:2'), fox: per(A2, OOM.march) }),
      ...sec('lift', 8, 4, { cornet: T(8, BATH.up), horn: down8(T(8, BATH.up)).replace(/\*3/g, '*2'), ...band(B), uke: per(B, OOM.skip), pah: per(B, () => '. . . . . . . .'), glock: T(8, '-:8 | -:4 B5 E6 G6:2 | -:8 | -:4 G5 C6 E6 G6 | -:8 | -:4 A5 C6 E6:2 | -:8 | -:4 G5 B5 D6 G6'), fox: per(B, OOM.brush) }),
      home: { cornet: T(8, BATH.end.replace(/^\s*/, '')), glock: up8(T(8, BATH.end.trim())), horn: T(8, 'C5:4 A4:4 | G4:4 E4:4 | G4:4 B4:4 | E4:6 -:2'), ...band(E), fox: per(E, OOM.march), timp: per(E, (c, i) => i === 3 ? 'C3 . C3 C3 C3 . . .' : i === 2 ? 'D3 . . . D3 D3 D3 D3' : '. . . . . . . .') },
    };
  })(),
  order: ['a1', 'a2', 'lift1', 'lift2', 'home'],
},
{ // Grubby funk in D dorian: a slapped bass, a clavinet, a horn section that stabs. A step is an eighth, the clav plays sixteenths.
  file: 'climb-funk', tempo: 200, backdrop: 'cave', gains: { slap: 1.35, clav: .7, horns: 1.1, bone: 1.1 },
  sounds: { trike: ['kick-thump', 1], fox: ['snare-fat', .8], raccoon: ['hat-tss', .8], trex: ['keytar-wow', 1.6], witch: ['bubble-burp', 1] },
  parts: {
    groove: {
      trike:   'x . . ./x . x . .        | x . . ./x . . . x        | x . . ./x . x . .        | x . . ./x . x . ./x',
      fox:     '. . x . . . x .          | . . x . . . x .          | . . x . . . x .          | . . x . . . x x/x',
      raccoon: 'x x x x x x x x/x        | x x x x x x x x          | x x x x x x x x/x        | x x x x x x x .',
      slap:    'D2 . ./D2 F2 . G2 A2/C3 . | D2 . ./D2 . C3 A2 G2 F2 | G2 . ./G2 B2 . D3 F3/D3 . | A2 . ./A2 G2 . A2 C3 C#3',
      clav:    '. D4/F4 . ./G4 . F4/D4 . C4 | . D4/F4 . ./A4 . G4/F4 . . | . D4/F4 . ./G4 . F4/D4 . B3 | . E4/G4 . ./A4 . G4/E4 . .',
    },
    stabs: {
      trike:   'x . . ./x . x . .        | x . . ./x . . . x        | x . . ./x . x . .        | x . . ./x . x . ./x',
      fox:     '. . x . . . x .          | . . x . . . x .          | . . x . . . x .          | . . x . . . x x/x',
      raccoon: 'x x x x x x x x          | x x x x x x x x          | x x x x x x x x          | x x x x x x x .',
      slap:    'D2 . ./D2 F2 . G2 A2/C3 . | D2 . ./D2 . C3 A2 G2 F2 | G2 . ./G2 B2 . D3 F3/D3 . | A2 . ./A2 G2 . A2 C3 C#3',
      horns:   'D4 . ./F4 . G4 . Ab4/G4 F4 | . . D4 . . . . .        | . . B3/D4 F4 . E4 D4 .    | C4 . ./C#4 . E4 . G4 .',
    },
    wah: {
      trike:   'x . . ./x . x . .        | x . . ./x . . . x        | x . . ./x . x . .        | x . . ./x . x . .',
      fox:     '. . x . . . x .          | . . x . . . x .          | . . x . . . x .          | . . x . . . x .',
      raccoon: 'x x x x x x x x          | x x x x x x x x          | x x x x x x x x          | x x x x x x x x/x',
      slap:    'D2 . ./D2 F2 . G2 A2/C3 . | D2 . ./D2 . C3 A2 G2 F2 | G2 . ./G2 B2 . D3 F3/D3 . | A2 . ./A2 G2 . A2 C3 C#3',
      trex:    '. A4 . G4 F4 . D4 .      | . A4 B4 A4 G4/F4 . . .   | . B4 . A4 G4 . F4 E4     | F4/E4 . . C4 E4 . . .',
      witch:   '. . . . . . . .          | . . . . . . x .          | . . . . . . . .          | . . . . . . . .',
    },
    walk: {      // the bass goes for a walk: B flat, A, B flat, A
      trike:   'x . . . x . . .          | x . . . x . . .          | x . . . x . . .          | x . . . x . x .',
      fox:     '. . x . . . x .          | . . x . . . x .          | . . x . . . x .          | . . x . x/x x x/x x',
      raccoon: 'x . x x x . x x          | x . x x x . x x          | x . x x x . x x          | x . x x . . . .',
      slap:    'Bb2 . D3 . F3 . Ab3 .    | A2 . C3 . E3 . G3 .      | Bb2 . D3 . F3 . G#3 .    | A2 . C#3 . E3 . G3 .',
      horns:   'D4~ . . . . . F4 .       | E4~ . . . . . C4 .       | D4~ . . . F4 . G#4 .     | G4 . E4 . C#4 . Bb3 .',
      clav:    '. . . Bb3/D4 . . . F4    | . . . A3/C4 . . . E4     | . . . Bb3/D4 . . . F4    | . . . . . . . .',
    },
    smear: {     // the trombone has something to say, and the pipes answer
      trike:   'x . . ./x . x . .        | x . . ./x . . . .        | x . . ./x . x . .        | x . . . . . . .',
      fox:     '. . x . . . x .          | . . x . . . x .          | . . x . . . x .          | . . x . . . x x/x',
      raccoon: 'x x x x x x x x          | x x x x x x x x          | x x x x x x x x          | . . . . . . . .',
      slap:    'D2 . . . . . C2/D2 .     | D2 . . . . . F2 .        | G2 . . . . . F2/G2 .     | A2 . . . . . . .',
      bone:    'D3~ . . . . F3 E3 .      | . . . . . . . .          | F3~ . . . . Ab3 G3 .     | E3 . C#3 . A2 . . .',
      witch:   '. . . . . . . .          | . . x . x . . .          | . . . . . . . .          | . . . . . . . x',
      clav:    '. . . . . . . .          | . D4/F4 . ./G4 . Ab4/G4 . F4 | . . . . . . . .       | . . . . . . . .',
    },
    bare: {
      trike:   'x . . ./x . x . .        | x . . ./x . . . x        | x . . ./x . x . .        | x . x . x . x .',
      fox:     '. . x . . ./x x .        | . . x . . ./x x .        | . . x . . ./x x .        | . . x . x/x x/x x x',
      raccoon: 'x/x x x x/x x x x x/x    | x/x x x x/x x x x x/x    | x/x x x x/x x x x x/x    | x x x x . . . .',
      clav:    'D4/D4 ./F4 . D4/. C4 . D4/F4 . | D4/D4 ./F4 . G4/. Ab4 G4 F4/D4 . | D4/D4 ./F4 . D4/. C4 . D4/F4 . | D4 F4 G4 Ab4 A4 . . .',
    },
  },
  order: ['bare', 'groove', 'stabs', 'wah', 'stabs', 'walk', 'smear', 'groove', 'wah', 'walk', 'stabs', 'smear', 'bare', 'stabs'],
},
{ // A New Orleans second line in G, lazy: a step is a third of a beat, so everything swings. Trumpet leads, trombone answers, sousaphone underneath.
  file: 'climb-parade', tempo: 290, drop: ['fox'], backdrop: 'forest', gains: { trumpet: .85, bone: 1.15, piano: .55 },
  sounds: { trike: ['kick-boom', 1], fox: ['snare-brush', 1.8], raccoon: ['hat-ting', .5], bear: ['bass-tuba', 1.4], hedgehog: ['shaker-tamb', .5] },
  parts: (() => {
    const drums = { trike: 'x . . . . x . . . x . .   | x . . . . x . . . x . .', fox: 'x . x . . x x . x . . x   | x . x . . x x . x x x x', hedgehog: '. . . x . . . . . x . .   | . . . x . . . . . x . .' };
    const G = 'G2 . . D2 . . G2 . . B2 . .', C = 'C3 . . G2 . . C3 . . E2 . .', D = 'D3 . . A2 . . D2 . . E2 . .', piano = c => `. . . . . ${c} . . . . . ${c}`;
    return {
      tune1: { ...drums, bear: `${G} | ${C}`, trumpet: 'B4 . D5 . . B4 G4 . A4 Bb4 . B4     | C5 . E5 . . C5 Bb4 . G4 . . .', piano: `${piano('G')} | ${piano('C7')}` },
      tune2: { ...drums, bear: `${G} | ${D}`, trumpet: 'B4 . D5 . . E5 D5 . B4 G4 . E4      | F#4 . A4 . . C5 A4 . F#4 D4 . .', piano: `${piano('G')} | ${piano('D7')}` },
      tune3: { ...drums, bear: 'C3 . . G2 . . C3 . . C3 . . | G2 . . D2 . . G2 . . G2 . .', trumpet: 'E5~ . . . . D5 C5 . A4 . . C5     | B4 . A4 . . F#4 G4~ . . . . .', piano: `${piano('C')} | . . . . . D7 . . . . . G` },
      slide1: { ...drums, bear: `${G} | ${C}`, bone: 'G3~ . . . . B3 D4 . B3 . . G3         | Bb3~ . . . . G3 E3 . C3 . . .', trumpet: '. . . . . . . . . . . .              | . . . . . . . . . E5 . D#5', piano: `${piano('G')} | ${piano('C7')}` },
      slide2: { ...drums, bear: `${G} | ${D}`, bone: 'G3~ . . . . B3 D4 . E4 . . D4         | C4~ . . . . A3 F#3 . D3 . . .', trumpet: '. . . . . . . . . . . .              | . . . . . . . . . D5 . F#5', piano: `${piano('G')} | ${piano('D7')}` },
      both: { ...drums, bear: 'C3 . . G2 . . C#3 . . C#3 . . | D3 . . D2 . . G2 . . G2 . .'.replace(/C#3/g, 'E3'), trumpet: 'G5~ . . . . E5 C5 . E5 . . G5      | F#5 . E5 . . C5 B4~ . . . . .', bone: 'E3 . . . . G3 E3 . . . . .            | C4 . . A3 . F#3 G3~ . . . . .' },
      turn1: { ...drums, bear: 'E2 . . B2 . . E3 . . B2 . . | A2 . . E2 . . A2 . . E3 . .', trumpet: 'E5 . D5 . . B4 G#4~ . . . . .        | E5 . C#5 . . A4 G4~ . . . . .', piano: `${piano('E7')} | ${piano('A7')}` },
      turn2: { trike: 'x . . x . . x . . x . .   | x . . . . . . . . . . .', fox: 'x . . x . . x . . x . .   | . . . . . . x x x x x x', bear: 'D2 . . A2 . . D3 . . F2 . . | D2 . . . . . . . . . . .', trumpet: 'D5 . C5 . . A4 F#4 . A4 C5 . E5     | D5~ . . . . . . . . . . .', bone: '. . . . . . . . . . . .             | . . . D3 . D3 F#3 . A3 C4 . D4' },
      snore: { trike: 'x . . . . x . . . x . .   | x . . . . x . . . x . .', fox: 'x . x . . x x . x . . x   | x . x . . x x . x x x x', bear: 'G2 . . . . G2 B2 . . D3 . . | F2 . . . . F2 F2 . . F2 . .', bone: '. . . . . . . . . . . .             | . . . . . . B3 . D4 F4 . D4', hedgehog: '. . . x . . . . . x . .   | . . . x . . . . . x . .' },
    };
  })(),
  order: ['snore', 'tune1', 'tune2', 'tune1', 'tune3', 'slide1', 'slide2', 'slide1', 'both', 'turn1', 'turn2', 'tune1', 'tune2', 'slide1', 'both', 'tune3'],
},
{ // A circus waltz in A minor with a loose wheel: calliope tune full of wrong-key neighbours, oom-pah-pah. Six steps to the bar of three.
  file: 'climb-waltz', tempo: 312, backdrop: 'kitchen', gains: { calliope: .8, squeeze: .55, bone: 1.1 },
  sounds: { trike: ['kick-thump', .9], fox: ['snare-brush', 1.3], raccoon: ['hat-tss', .7], bear: ['bass-tuba', 1.5], witch: ['bubble-burp', 1.1] },
  parts: (() => {
    const boom = 'x . . . . .', k = `${boom} | ${boom} | ${boom} | ${boom}`, s = '. . x . x .', sn = `${s} | ${s} | ${s} | ${s}`, pah = (...c) => c.map(q => `. . ${q} . ${q} .`).join(' | '), oom = (...n) => n.map(q => `${q} . . . . .`).join(' | ');
    return {
      peek: { trike: k, fox: sn, bear: oom('A2', 'E2', 'A2', 'E2'), squeeze: pah('Am', 'Am', 'E7', 'Am'), witch: '. . . . . . | . . . . . . | . . . . . . | . . . . x .' },
      a1: { trike: k, fox: sn, bear: oom('A2', 'E2', 'E2', 'B2'), squeeze: pah('Am', 'Am', 'E7', 'E7'), calliope: 'E5 . D#5 . E5 . | C5 . . . A4 . | B4 . A#4 . B4 . | G#4 . . . E4 .' },
      a2: { trike: k, fox: sn, bear: oom('E2', 'B2', 'A2', 'E2'), squeeze: pah('E7', 'E7', 'Am', 'Am'), calliope: 'E4 . F4 . E4 . | D5 . C5 . B4 . | A4 . B4 . C5 . | A4 . . . . .' },
      a3: { trike: k, fox: sn, bear: oom('D3', 'A2', 'E2', 'A2'), squeeze: pah('Dm', 'Am', 'E7', 'Am'), calliope: 'F5 . E5 . D5 . | C5 . E5 . A5 . | G#5 . B4 . D5 . | C5 . A4 . . .' },
      b1: { trike: k, fox: sn, bear: oom('C3', 'G2', 'G2', 'D3'), squeeze: pah('C', 'C', 'G7', 'G7'), calliope: 'G5 . F#5 . G5 . | E5 . . . C5 . | F5 . E5 . F5 . | D5 . . . B4 .' },
      b2: { trike: k, fox: sn, bear: oom('G2', 'D3', 'C3', 'G2'), squeeze: pah('G7', 'G7', 'C', 'C'), calliope: 'B4 . C5 . D5 . | F5 . D#5 . D5 . | C5/D5 E5/F5 G5 . E5 . | C5 . . . . .' },
      b3: { trike: k, fox: sn, bear: oom('F2', 'C3', 'B2', 'E2'), squeeze: pah('F', 'C', 'B7', 'E7'), calliope: 'A5 . G5 . F5 . | E5 . G5 . C5 . | D#5 . F#5 . A5 . | G#5 . F5 . E5 .' },
      elephant: { trike: k, fox: sn, squeeze: pah('Am', 'E7', 'E7', 'Am'), bone: 'A2 . C3 . E3 . | D3 . . . B2 . | G#2 . B2 . D3 . | C3 . A2 . . .', witch: '. . . . . . | . . . . . . | . . . . . . | . . . . x x' },
      stagger: { trike: 'x . . . . . | . . . . . . | x . . . . . | x . . . . .', fox: '. . . . . . | . . . . x x | . . . . . . | . . x x x x', bear: 'A2 . . . . . | . . . . . . | F2 . . . . . | E2 . . . . .', calliope: 'E5 . . D#5 . . | E5 . . . . . | . F5 . . E5 . | . D#5 . E5 . .' },
    };
  })(),
  order: ['peek', 'a1', 'a2', 'a1', 'a3', 'b1', 'b2', 'b1', 'b3', 'elephant', 'a1', 'a3', 'stagger', 'elephant', 'b1', 'b3'],
},
{ // Two-tone ska in C: the guitar only ever plays the off-beats, the bass walks, the saxes have the hook.
  file: 'climb-ska', tempo: 304, backdrop: 'swamp', gains: { upright: 1.5, chop: .8, sax: 1, horns: 1.05, bone: 1.1 },
  sounds: { trike: ['kick-thump', 1], fox: ['snare-pop', 1.3], raccoon: ['hat-tss', .8], cat: ['meow-kitten', 1.1] },
  parts: (() => {
    const on = (...c) => c.map(q => `. ${q} . ${q} . ${q} . ${q}`).join(' | '), K = '. . . . x . . .', k = `${K} | ${K} | ${K} | ${K}`, s = `. . . . x . . . | . . . . x . . . | . . . . x . . . | . . . . x . x x`, h = 'x . x . x . x . | x . x . x . x . | x . x . x . x . | x . x . x . . .';
    const bass = 'C2 . E2 . G2 . A2 . | Bb2 . A2 . F2 . D2 . | F2 . A2 . C3 . A2 . | G2 . F2 . D2 . B1 .';
    return {
      chops: { trike: k, fox: s, raccoon: h, upright: bass, chop: on('C', 'Bb', 'F', 'G') },
      hook: { trike: k, fox: s, raccoon: h, upright: bass, chop: on('C', 'Bb', 'F', 'G'), sax: 'E4 . F4 F#4 G4 . . E4 | D4 . F4 . Bb4 . A4 . | A4 . A4 G4 F4 . E4 . | D4 . E4 F4 G4 . B3 .' },
      hook2: { trike: k, fox: s, raccoon: h, upright: bass, chop: on('C', 'Bb', 'F', 'G'), horns: 'G4 . G4 . . . E4 . | F4 . F4 . . . D4 . | C4 . . F4 . . A4 . | G4 . F4 . D4 . . .' },
      bridge: { trike: k, fox: s, raccoon: h, upright: 'A2 . C3 . E3 . C3 . | D2 . F#2 . A2 . C3 . | F2 . A2 . C3 . D3 . | G2 . A2 . B2 . D3 .', chop: on('C', 'D7', 'F', 'G'), bone: 'C3~ . . . . . E3 . | D3 . C3 . A2 . F#2 . | A2~ . . . . . C3 . | B2 . D3 . F3 . D3 .' },
      shout: { trike: 'x . . . x . . . | x . . . x . . . | x . . . x . . . | x . . . x . . .', fox: '. . x . . . x . | . . x . . . x . | . . x . . . x . | . . x . x/x x x/x x', raccoon: 'x x x x x x x x | x x x x x x x x | x x x x x x x x | x x x x . . . .', upright: 'C2 . . . . . . . | . . . . . . Bb1 B1 | C2 . . . . . . . | . . . . . . . .', cat: '. . G4 . G4 . . . | . . . . . . . . | . . G4 . G4 C5 . . | . . . . . . . .', chop: on('C', 'C', 'C', 'G') },
      line: { trike: k, fox: s, raccoon: h, upright: 'F2 . A2 . C3 . A2 . | F#2 . A2 . C3 . A2 . | G2 . C3 . E3 . C3 . | A2 . G2 . E2 . C#2 .', chop: on('F', 'D7', 'C', 'A7'), sax: 'A4 . G4 . F4 . A4 . | C5 . A4 . F#4 . . . | G4 . E4 . C4 . E4 . | G4 . F4 . E4 . C#4 .' },
      line2: { trike: k, fox: s, raccoon: h, upright: 'D2 . F#2 . A2 . C3 . | G2 . F2 . D2 . B1 . | C2 . E2 . F2 . F#2 . | G2 . G2 . B2 . G2 .', chop: on('D7', 'G', 'C', 'G'), sax: 'D4 . F#4 . A4 . C5 . | B4 . A4 . F4 . D4 . | E4 . . E4 F4 . F#4 . | G4 . . . . . . .' },
    };
  })(),
  order: ['chops', 'hook', 'hook', 'hook2', 'bridge', 'hook', 'line', 'line2', 'hook2', 'shout', 'hook', 'bridge', 'hook2', 'line', 'line2', 'shout'],
},
{ // Boss: surf guitar in E, tremolo picking down a dark staircase, spring echo, drums that never let go.
  file: 'boss-surf', tempo: 320, drop: ['fox'], backdrop: 'volcano', gains: { twang: 1.15, tremolo: 1.15, upright: 1.4, sax: 1.05 },
  sounds: { trike: ['kick-thump', 1.1], fox: ['snare-fat', .9], raccoon: ['hat-crash', .7], hedgehog: ['shaker-tamb', .5], bat: ['theremin-whoop', 1.2], cat: ['meow-yowl', 1.3] },
  parts: (() => {
    const k = 'x . . x x . . . | x . . x x . . . | x . . x x . . . | x . . x x . . .', s = '. . x . . x x . | . . x . . x x . | . . x . . x x . | . . x . x/x x x/x x', t = '. x . x . x . x | . x . x . x . x | . x . x . x . x | . x . x . . . .';
    const run = (...n) => n.map(q => `${q}2 . ${q}2 ${q}2 ${q}2 . ${q}2 ${q}2`).join(' | '), tr = q => q.split(/\s+/).map(n => n === '|' || n === '.' ? n : `${n}/${n}`).join(' ');
    return {
      paddle: { trike: k, fox: s, hedgehog: t, upright: run('E', 'E', 'F', 'E'), raccoon: 'x . . . . . . . | . . . . . . . . | x . . . . . . . | . . . . . . . .' },
      wave: { trike: k, fox: s, upright: run('E', 'E', 'F', 'E'), tremolo: tr('E3 E3 F3 G#3 G#3 A3 B3 B3 | C4 C4 B3 A3 B3 B3 G#3 G#3 | A3 A3 G#3 F3 F3 A3 G#3 F3 | E3 E3 F3 E3 D3 D3 E3 E3') },
      wave2: { trike: k, fox: s, upright: run('E', 'E', 'F', 'E'), tremolo: tr('E4 E4 F4 G#4 G#4 A4 B4 B4 | C5 C5 B4 A4 B4 B4 G#4 G#4 | A4 A4 G#4 F4 F4 A4 G#4 F4 | E4 E4 F4 E4 D4 D4 E4 E4') },
      stairs: { trike: k, fox: s, hedgehog: t, upright: run('A', 'G', 'F', 'E'), twang: 'E4 . . D4 . . C4 . | D4 . . C4 . . B3 . | C4 . . B3 . . A3 . | B3 . G#3 . B3 . E3 .' },
      stairs2: { trike: k, fox: s, upright: run('A', 'G', 'F', 'E'), twang: 'A3 . C4 . E4 . A4 . | G4 . . F4 . . D4 . | F4 . . E4 . . C4 . | B3 . D4 . G#4 . . .', sax: '. . . . . . . . | . . . . . . . . | . . . . . . . . | E3 . F3 . G#3 . B3 .' },
      honk: { trike: k, fox: s, hedgehog: t, upright: run('A', 'A', 'D', 'E'), sax: 'A3 . C4 A3 . D#4 D4 C4 | A3 . . . . . . . | D4 . F4 D4 . G#4 G4 F4 | E4 . D4 . B3 . G#3 .' },
      wipeout: { trike: 'x . . x . . x . | x . . x . . x . | x . . x . . x . | x x x x x x x x', fox: 'x/x x x/x x x/x x x/x x | x/x x x/x x x/x x x/x x | x/x x x/x x x/x x x/x x | x/x x/x x/x x/x x/x x/x x/x x/x', bat: '. . . . A4 . . . | . . . . . . . . | . . . . E5 . . . | . . . . . . . .', upright: 'E2 . . . . . . . | F2 . . . . . . . | G2 . . . . . . . | G#2 . . . B2 . . .' },
    };
  })(),
  order: ['paddle', 'wave', 'wave2', 'stairs', 'stairs2', 'honk', 'wave', 'wipeout', 'wave2', 'stairs', 'honk', 'paddle', 'wave', 'stairs2', 'wipeout', 'wave2'],
},
{ // Boss: a dumb heavy riff in A with a flat fifth, fuzz guitar in lumps, then half-time sludge.
  file: 'boss-riff', tempo: 284, backdrop: 'volcano', gains: { fuzz: 1.15, horns: 1.15, bone: 1.2 },
  sounds: { trike: ['kick-stomp', 1.2], fox: ['snare-fat', 1.1], raccoon: ['hat-crash', .7], hedgehog: ['shaker-tamb', .5], bear: ['bass-synth', 1.1], witch: ['bubble-burp', 1.2], cat: ['meow-yowl', 1.5], moose: ['organ-wheeze', .7] },
  parts: (() => {
    const beat = 'x . . x x . . . | x . . x x . x . | x . . x x . . . | x . x . x . x .', sn = '. . x . . . x . | . . x . . . x . | . . x . . . x . | . . x . x x x/x x/x', bell = 'x x x x x x x x', b4 = `${bell} | ${bell} | ${bell} | x x x x . . . .`;
    return {
      riff: { trike: beat, fox: sn, hedgehog: b4, fuzz: 'A2 . A2 . C3 . D3 Eb3 | D3 . C3 . A2 . . . | A2 . A2 . C3 . D3 Eb3 | E3 . Eb3 . D3 . C3 .', bear: 'A2 A2 . A2 A2 . A2 A2 | A2 A2 . A2 G2 . G2 . | A2 A2 . A2 A2 . A2 A2 | A2 A2 . G2 F2 . E2 .' },
      riffhorns: { trike: beat, fox: sn, fuzz: 'A2 . A2 . C3 . D3 Eb3 | D3 . C3 . A2 . . . | A2 . A2 . C3 . D3 Eb3 | E3 . Eb3 . D3 . C3 .', horns: '. . . . . . . . | . . . . E4 . Eb4 . | . . . . . . . . | A4 . Ab4 . G4 . F#4 .', hedgehog: b4 },
      up: { trike: 'x . x . x . x . | x . x . x . x . | x . x . x . x . | x x x x x x x x', fox: sn, fuzz: 'F2~ . . . . . F2 . | G2~ . . . . . G2 . | Bb2~ . . . . . Bb2 . | B2 . C3 . D3 . E3 .', horns: 'A3 . C4 . F4 . A4 . | B3 . D4 . G4 . B4 . | D4 . F4 . Bb4 . A4 . | G#4 . A4 . B4 . D5 .' },
      sludge: { trike: 'x . . . . . . x | . . x . . . . . | x . . . . . . x | . . x . x . x .', fox: '. . . . x . . . | . . . . x . . . | . . . . x . . . | . . . . x . x/x x/x', raccoon: 'x . . . . . . . | . . . . . . . . | x . . . . . . . | . . . . . . . .', fuzz: 'A2~ . . . . . . Eb3 | D3~ . . . . . C3 . | A2~ . . . . . . G2 | G#2~ . . . . . . .', bone: '. . . . . . . . | . . . . . . . . | . . . . E3 . Eb3 D3 | . . . . . . . .', cat: '. . . . . . . . | . . . . . . . . | . . . . . . . . | . . E4 . . . . .' },
      stomps: { trike: 'x . x . x x . . | x . x . x x . . | x . x . x x . . | x . x . x x x x', fox: '. . . . . . x . | . . . . . . x . | . . . . . . x . | . . . . x/x x/x x/x x/x', witch: '. . . . . . . . | . . x . x . . . | . . . . . . . . | . . x . x . x .', horns: 'A3 . . . C4 Eb4 . . | . . . . . . . . | A3 . . . C4 Eb4 D4 . | . . . . . . . .', bear: 'A2 . . . A2 . . . | A2 . . . A2 . . . | A2 . . . A2 . . . | A2 . . . E2 . . .' },
      chase: { trike: 'x . x . x . x . | x . x . x . x . | x . x . x . x . | x . x . x . x .', fox: '. x . x . x . x | . x . x . x . x | . x . x . x . x | . x . x x x x/x x/x', bear: 'A2 A2 B2 C3 D3 C3 B2 G2 | A2 A2 B2 C3 D3 C3 B2 G2 | D3 D3 E3 F3 G3 F3 E3 C3 | E3 E3 D3 B2 G2 F2 E2 E2', horns: 'E4 . . Eb4 . . D4 . | C4 . . B3 . . A3 . | A4 . . Ab4 . . G4 . | G#4 . . . B4 . . .' },
    };
  })(),
  order: ['stomps', 'riff', 'riffhorns', 'up', 'riff', 'chase', 'sludge', 'riffhorns', 'up', 'chase', 'stomps', 'riff', 'riffhorns', 'sludge', 'chase', 'up'],
},
{ // Victory: a doo-wop slow dance in C. Bom bom bom, ooh, and a crooner. Three steps to the beat.
  file: 'victory', tempo: 276, backdrop: 'forest', gains: { bom: 1.5, ooh: .5, croon: .95, piano: .7, sax: .9 },
  sounds: { trike: ['kick-thump', .7], fox: ['snare-clap', .55], raccoon: ['hat-tss', .5] },
  parts: (() => {
    const k = 'x . . . . . x . x . . . | x . . . . . x . x . . .', f = '. . . x . . . . . x . . | . . . x . . . . . x . .', p = (a, b) => `. ${a} ${a} . ${a} ${a} . ${a} ${a} . ${a} ${a} | . ${b} ${b} . ${b} ${b} . ${b} ${b} . ${b} ${b}`, bom = (a, b, c, d) => `${a} . . ${a} . ${b} ${a} . . ${b} . . | ${c} . . ${c} . ${d} ${c} . . ${d} . .`;
    return {
      one: { trike: k, fox: f, bom: bom('C3', 'G2', 'A2', 'E3'), piano: p('C', 'Am'), croon: 'E5 . . . . F5 E5 . . C5 . . | C5 . . . . B4 A4 . . . . .' },
      two: { trike: k, fox: f, bom: bom('F2', 'C3', 'G2', 'D3'), piano: p('F', 'G7'), croon: 'A4 . . . . C5 F5 . . E5 . . | D5 . . . . . B4 . . G4 . .' },
      three: { trike: k, fox: f, bom: bom('C3', 'G2', 'A2', 'E3'), piano: p('C', 'Am'), croon: 'G5 . . . . F#5 G5 . . E5 . . | A5 . . . . G5 E5 . . C5 . .' },
      four: { trike: k, fox: f, bom: 'F2 . . F2 . C3 G2 . . B2 . . | C3 . . C3 . G2 C3 . . C3 . .', piano: '. F F . F F . G7 G7 . G7 G7 | . C C . F F . C C . . .', croon: 'F5 . . D5 . . F5 . E5 D5 . . | C5 . . . . . . . . . . .' },
      ooh1: { trike: k, fox: f, bom: bom('F2', 'C3', 'C3', 'G2'), ooh: 'F . . . . . . . . . . . | C . . . . . . . . . . .', sax: '. . . . . . C4 . D4 F4 . . | E4 . . . . D4 C4 . . . . .' },
      ooh2: { trike: k, fox: f, bom: bom('D3', 'A2', 'G2', 'D3'), ooh: 'D7 . . . . . . . . . . . | G7 . . . . . . . . . . .', sax: '. . . . . . D4 . E4 F#4 . . | G4 . . . . F4 D4 . . B3 . .' },
    };
  })(),
  order: ['one', 'two', 'three', 'four', 'ooh1', 'ooh2', 'one', 'four'],
}];
// --tune: how far each recording is from the note it claims to be, in cents (phase of its fundamental between two moments), and how loud against its peak
function tuning() { for (const [name, V] of Object.entries(VOICES)) for (const q of V.chord ? ['', '7'] : ['']) for (const up of [0, 1]) { seed = 7; const f = hz(midi(V.at) + up), x = V.make(f, q, .6), T = x.length / SR, at = Math.min(.12, T * .45), W = Math.min(T * .4, .12); let best = [0, 0];
  for (let c = -80; c <= 80; c += 1) { const g = f * 2 ** (c / 1200); let e = 0; for (const h of [1, 2, 3]) { let a = 0, b = 0; for (let i = at * SR | 0; i < (at + W) * SR && i < x.length; i++) { const w = .5 - .5 * Math.cos(2 * Math.PI * (i / SR - at) / W), p = 2 * Math.PI * g * h * i / SR; a += x[i] * w * Math.cos(p); b += x[i] * w * Math.sin(p); } e += Math.hypot(a, b); } if (e > best[0]) best = [e, c]; }
  let p = 0, r = 0; for (const v of x) { p = Math.max(p, Math.abs(v)); r += v * v; } console.log(name.padEnd(10), (q || '-').padEnd(2), up ? 'black' : 'white', String(best[1]).padStart(4), 'cents   rms/peak', (Math.sqrt(r / x.length) / p).toFixed(2), Number.isFinite(p) ? '' : 'BROKEN'); } }
// --lead: what the tunes are made of, over one whole loop (as written, before the song's own transposition)
const LEADS = ['bassoon', 'cornet', 'celesta', 'calliope', 'whistle', 'recorder', 'ocarina', 'melodica', 'mbox', 'chime', 'xylo', 'glock', 'horn', 'tuba'];
function leads(t) {
  const bar = t.pairs ? 6 : 8, tot = { n: 0, maj: 0, four: 0, seven: 0, penta: 0, step: 0, moves: 0, strong: 0, fit: 0, lo: 999, hi: 0 }; let rest = 0, longest = 0, last = null; const roots = [];
  for (const k of t.order) { const P = t.parts[k], who = LEADS.find(w => P[w]), low = P.tuba || P.contra || P.upright || P.timp, ch = P.uke || P.pah || P.pad; const L = P[who].split(/[\s|]+/).filter(Boolean).flatMap(x => x.includes('/') ? x.split('/').map(y => [y, .5]) : [[x, 1]]), H = ch && ch.split('|').map(b => b.match(/[A-G][b#]?m?/g)), R = low.split('|').map(b => b.match(/[A-G]b?/)[0]); roots.push(k + ' ' + (H ? H.map(h => h[0]) : R).join(' ')); let at = 0, busy = 0;
    for (const [tok, len] of L) { const m = midi(tok.replace(/[~*].*$/, '')), hold = +(tok.split('*')[1] || 1) * len; if (m != null) { const c = m % 12, q = tot; q.n++; q.maj += [0, 2, 4, 5, 7, 9, 11].includes(c); q.four += c === 5; q.seven += c === 11; q.lo = Math.min(q.lo, m); q.hi = Math.max(q.hi, m); if (last != null) { q.moves++; q.step += Math.abs(m - last) <= 2; } last = m; rest = 0; busy = at + hold; if (H && at % (bar / 2) === 0) { const h = H[Math.floor(at / bar)][0], r = PC[h[0]] + (h[1] === 'b' ? -1 : 0), min = h.endsWith('m'), iv = ((c - r) % 12 + 12) % 12; q.strong++; q.fit += [0, 7, min ? 3 : 4, 9, 10, 11, 2].includes(iv) && !(iv === 11 && min); } } else if (at >= busy - .01) { rest += len; longest = Math.max(longest, rest); } at += len; } }
  const pc = (a, b) => Math.round(a / b * 100) + '%', u = t.up || 0, nm = m => 'C C# D Eb E F F# G Ab A Bb B'.split(' ')[m % 12] + (Math.floor(m / 12) - 1);
  console.log(`${t.file}: ${tot.n} lead notes, major scale ${pc(tot.maj, tot.n)}, fourth ${pc(tot.four, tot.n)}, seventh ${pc(tot.seven, tot.n)}, by step or repeat ${pc(tot.step, tot.moves)}, on the beat and in the chord ${pc(tot.fit, tot.strong)}, sounds ${nm(tot.lo + u)}..${nm(tot.hi + u)}, longest rest ${(longest / bar).toFixed(2)} bars, opening tune ${t.order.filter(k => /^(a|b|a_)1?$/.test(k)).length} times`); if (CHECK) console.log('   ' + [...new Set(roots)].join('\n   '));
}
if (process.argv.includes('--tune')) tuning(); else if (process.argv.includes('--lead')) THEMES.filter(t => t.cuts).forEach(leads); else for (const t of THEMES) if (!only.length || only.includes(t.file)) await band(t);
