// Writes the game's tunes (songs/*.scraggle) as Scraggle Band band files: open them at /music/ to hear or change them there.
//   node dev/audio-make-songs.mjs [name ...]     (no name: all of them; --check lists tune notes that rub against the bass; --lead, what the tunes are made of)
// The recordings and the band writer are copied from the story studio (poostudio/dev/audio-make-songs.mjs); every tune here is new
// (js/audio/music.js knows each one's key). Plain chords and tunes that use the whole scale: the owner turned down pentatonic, funk, surf and ska.
// CAREFUL: running this puts the songs back as they are written here; changes made in the tool live only in the file it saves.
import { readFileSync, writeFileSync } from 'node:fs';
import { soften } from '../js/audio/dsp.js';
const here = new URL('.', import.meta.url), site = new URL('../../', here), CHECK = process.argv.includes('--check'), only = process.argv.slice(2).filter(a => !a.startsWith('-'));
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
// each: at = the note it is recorded at; who = the animal that wears it (that decides where on the stage it stands: music.js); sus = recorded in several lengths; chord = the whole chord
const VOICES = {     // the adventurers: small, warm, nothing driven hard
  whistle: { at: 'C5', who: 'owl', sus: true, make: (f, q, d) => puff(d, glide(f, -70, .05, 16, 5.6, .24), [[1, 1], [2, .07], [3, .03]], .13, .03) },
  recorder: { at: 'C5', who: 'owl', sus: true, make: (f, q, d) => puff(d, glide(f, -25, .03, 9, 5, .3), [[1, 1], [2, .16], [3, .22], [4, .05], [5, .06]], .16, .022) },
  ocarina: { at: 'C5', who: 'owl', sus: true, make: (f, q, d) => puff(d, glide(f, -45, .04, 12, 5.4, .22), [[1, 1], [2, .05], [3, .12]], .1, .02) },
  melodica: { at: 'C5', who: 'snail', sus: true, make: (f, q, d) => { const x = add(wave(d, glide(f, -12, .04, 7, 5, .25), 'square', 7000), wave(d, glide(f * 1.0035, -12, .04, 7, 5, .25), 'saw', 7000), .5); return shape(biquad(biquad(x, 'low', 2700, .8), 'high', 300, .7), .028, .4, .85, .07); } },
  horn: { at: 'C4', who: 'bat', sus: true, make: (f, q, d) => brass(d, f, { open: 1500, dark: 420, scoop: -30, vib: 6, r: .08 }) },
  cornet: { at: 'C5', who: 'trex', sus: true, make: (f, q, d) => brass(d, f, { open: 4200, dark: 1100, scoop: -35, vib: d > .4 ? 14 : 0, r: .05 }) },
  glock: { at: 'C6', who: 'snail', make: f => bars(.9, f, [[1, 1, .32], [2.76, .35, .12], [5.4, .18, .05]], .12) },
  mbox: { at: 'C5', who: 'snail', make: f => bars(1.3, f, [[1, 1, .42], [2, .4, .3], [3.01, .16, .14], [6.27, .2, .05]], .1) },
  xylo: { at: 'C6', who: 'snail', make: f => bars(.4, f, [[1, 1, .085], [3, .4, .04], [6.1, .16, .018]], .3) },
  marimba: { at: 'C5', who: 'snail', make: f => bars(.6, f, [[1, 1, .16], [3.95, .3, .05], [9.2, .08, .015]], .2) },
  pizz: { at: 'C4', who: 'cat', make: f => { const x = string(.42, f, { bright: .45, damp: .85, t60: .62, pick: .3, soft: true }); add(x, biquad(x, 'band', 480, 1.2), .7); return shape(level(x, 1.8), .003, .2, .3, .06); } },
  nylon: { at: 'C4', who: 'cat', make: f => { const x = string(1.1, f, { bright: .5, damp: .6, t60: 1.8, pick: .3, soft: true }); add(x, biquad(x, 'band', 230, 1.5), .5); return shape(level(x, 1.5), .003, .7, .3, .15); } },
  uke: { at: 'C4', who: 'moose', chord: true, make: (f, q) => { const x = buf(.42), v = TRIAD[q], notes = [v[2], v[0] + 12, v[1] + 12, v[2] + 12]; notes.forEach((n, i) => later(x, string(.42, f * 2 ** (n / 12), { bright: .6, damp: .5, t60: .7, pick: .24, soft: true }), i * .011)); return shape(level(biquad(x, 'high', 180, .7), 2), .002, .2, .25, .07); } },
  pad: { at: 'C4', who: 'moose', chord: true, sus: true, make: (f, q, d) => { const x = buf(d + .3); for (const [s, g] of [[-12, .6], ...TRIAD[q].map(k => [k, 1]), [12, .5]]) for (const c of [-7, 6]) add(x, wave(d + .3, glide(f * 2 ** ((s + c / 100) / 12), 0, 1, 5, 4.6 + c * .06, .2), 'saw', 3500), .25 * g); return shape(biquad(x, 'low', 1500, .6), .2, 3, .9, .35); } },
  pah: { at: 'C4', who: 'moose', chord: true, make: (f, q) => { const x = buf(.17); for (const s of TRIAD[q]) add(x, brass(.17, f * 2 ** (s / 12), { open: 2100, dark: 600, scoop: -20, vib: 0 }), .5); return x; } },
  stacc: { at: 'C5', who: 'cat', make: f => { const x = buf(.17); for (const c of [-8, 0, 7]) add(x, wave(.17, () => f * 2 ** (c / 1200), 'saw', 6000), .4); const n = buf(.17); for (let i = 0; i < n.length; i++) n[i] = rnd() * Math.exp(-i / SR / .012); return shape(biquad(add(x, biquad(n, 'band', 2200, 1), .3), 'low', 3200, .7), .006, .07, .35, .05); } },
  tuba: { at: 'C2', who: 'bear', make: f => { const x = brass(.34, f, { open: 900, dark: 260, scoop: -50, vib: 0, r: .08 }), y = buf(.34); for (let i = 0; i < y.length; i++) y[i] = Math.sin(2 * Math.PI * f * i / SR) * .5 + Math.sin(4 * Math.PI * f * i / SR) * .35; return add(x, shape(y, .02, .2, .5, .1), .7); } },
  contra: { at: 'C2', who: 'bear', make: f => { const x = string(.7, f, { bright: .5, damp: .75, t60: 1.6, pick: .3, soft: true }); add(x, biquad(x, 'band', 420, 1), 1); return shape(level(x, 2.2), .004, .5, .4, .08); } },
  timp: { at: 'C3', who: 'bear', make: f => bars(.7, f, [[1, 1, .28], [1.5, .55, .2], [1.99, .35, .14], [2.44, .2, .1]], .4, 500) },
  kazoo: { at: 'C5', who: 'owl', sus: true, make: (f, q, d) => { const g = glide(f, -110, .05, 24, 6.2, .16), x = wave(d, g, 'saw', 6500), y = biquad(x, 'band', 1250, 1.6); add(y, biquad(x, 'band', 2500, 3), .5); add(y, x, .22); return shape(biquad(y, 'low', 3600, .7), .022, .4, .85, .06); } },       // somebody humming through a comb
  bassoon: { at: 'C4', who: 'owl', sus: true, make: (f, q, d) => { const x = wave(d, glide(f, -35, .04, 9, 5, .25), 'square', 4000), y = biquad(x, 'band', 500, 1.6); add(y, biquad(x, 'band', 1150, 3), .45); add(y, x, .2); return shape(biquad(y, 'low', 2200, .7), .02, .35, .75, .06); } },
};
const later = (a, b, t) => { const k = Math.round(t * SR); for (let i = 0; i + k < a.length && i < b.length; i++) a[i + k] += b[i]; return a; };
/** a blown pipe: a few partials, a chiff at the start, breath all along */
function puff(d, g, partials, breath, attack) { const x = buf(d), n = buf(d), f0 = g(1); let p = 0; for (let i = 0; i < x.length; i++) { const t = i / SR; p += g(t) / SR; let s = 0; for (const [h, k] of partials) s += Math.sin(2 * Math.PI * h * p) * k; x[i] = s; n[i] = rnd() * (Math.exp(-t / .022) + .16); } return shape(add(x, biquad(n, 'band', f0 * 2, 1.6), breath * 3), attack, .4, .85, .06); }
/** a struck bar or skin: partials [ratio, loudness, seconds to fall to 1/e] and the knock of the stick */
function bars(d, f, partials, knock, at = 2600) { const x = buf(d), n = buf(d); for (let i = 0; i < x.length; i++) { const t = i / SR; for (const [h, k, tc] of partials) if (h * f < SR * .45) x[i] += Math.sin(2 * Math.PI * f * h * t) * k * Math.exp(-t / tc); n[i] = rnd() * Math.exp(-t / .005); } return shape(add(x, biquad(n, 'band', at, 1), knock), .0012, d, .9, .05); }
function wav(x) { let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] /= p; soften(x, .11); p = 0; for (const v of x) p = Math.max(p, Math.abs(v));        // no steep edges in a recording either: a strummed ukulele has plenty
  const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40); for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.round(x[i] * 30000), 44 + i * 2); return b; }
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
function report(parts) { for (const [name, lanes] of Object.entries(parts)) { const get = w => lanes[w] ? lanes[w].split(/[\s|]+/).filter(Boolean) : null, bass = get('tuba') || get('contra'); if (!bass) continue; let b = null; const rub = []; bass.forEach((t, i) => { const m = midi(t.split('/')[0].replace(/[~*].*$/, '')); if (m != null) b = m; for (const w of Object.keys(lanes)) { if (w === 'tuba' || w === 'contra') continue; if (VOICES[w] && VOICES[w].chord) continue; const k = midi((get(w)[i] || '').split('/')[0].replace(/[~*].*$/, '')); if (k != null && b != null && [1, 11].includes(((k - b) % 12 + 12) % 12)) rub.push(`${i}:${get(w)[i]}/${bass[i]}`); } }); if (rub.length) console.log(`    ${name}: ${rub.join(' ')}`); } }

// ------------------------------------------------------------------ writing by length
/** 'E5:3 F5 G5:4 | ...' -> one token a step ('E5*3 . . F5*1 ...'); every bar is checked. '-' rests. */
const T = (bar, text) => text.split('|').map((b, k) => { const out = []; for (const w of b.trim().split(/\s+/)) { const [n, d = '1'] = w.split(':'); out.push(n === '-' ? '.' : n.includes('/') ? n : `${n}*${d}`, ...Array(d - 1).fill('.')); } if (out.length !== bar) throw new Error(`bar ${k + 1} has ${out.length} of ${bar}: ${b}`); return out.join(' '); }).join(' | ');
const NOTES = { C: ['C', 'E', 'G'], F: ['F', 'A', 'C'], G: ['G', 'B', 'D'], Am: ['A', 'C', 'E'], Dm: ['D', 'F', 'A'], Em: ['E', 'G', 'B'], D: ['D', 'F#', 'A'], E: ['E', 'G#', 'B'] }, LOW = { C: ['C3', 'G2'], F: ['F2', 'C3'], G: ['G2', 'D3'], Am: ['A2', 'E3'], Dm: ['D3', 'A2'], Em: ['E3', 'B2'], D: ['D3', 'A2'], E: ['E2', 'B2'] };
const per = (chords, f) => chords.split(' ').map((c, i) => f(c, i)).join(' | ');           // a bar for each chord
const oct = (n, o) => n + o, down8 = lane => lane.replace(/([A-G][#b]?)(\d)/g, (_, a, b) => a + (+b - 1)), up8 = lane => lane.replace(/([A-G][#b]?)(\d)/g, (_, a, b) => a + (+b + 1)), sec = (name, bar, half, lanes) => { const o = {}; [0, 1].forEach(k => { o[name + (k + 1)] = Object.fromEntries(Object.entries(lanes).map(([w, l]) => [w, l.split('|').slice(k * half, (k + 1) * half).join('|')]).filter(([, l]) => /[^\s.|]/.test(l))); }); return o; };
// four-four, two to the bar: bass, chord, bass, chord
const OOM = { bass: c => `${LOW[c][0]} . . . ${LOW[c][1]} . . .`, walk: c => `${LOW[c][0]} . . . ${LOW[c][1]} . ${LOW[c][0]} .`, pah: c => `. . ${c} . . . ${c} .`, skip: c => `. . ${c} . . . ${c} ${c}`, kick: () => 'x . . . x . . .', brush: () => '. . x . . . x .', march: (c, i) => i % 4 === 3 ? 'x . x x/x x . x/x x/x' : 'x . x x/x x . x .', off: c => { const n = NOTES[c]; return `. ${n[1]}4 . ${n[2]}4 . ${n[1]}4 . ${n[0]}4`; }, roll: c => { const n = NOTES[c], o = [n[0] + 3, n[2] + 3, n[0] + 4, n[1] + 4, n[2] + 4, n[1] + 4, n[0] + 4, n[2] + 3]; return o.join(' '); }, wood: () => '. o . . . o . o' };


const DRUMS = { trike: ['kick-thump', .75], fox: ['snare-brush', .36], raccoon: ['hat-tss', .45], hedgehog: ['shaker-tamb', .35] };
const kit = ch => ({ tuba: per(ch, OOM.bass), uke: per(ch, OOM.pah), trike: per(ch, OOM.kick) });
/** three in a bar (six steps) */
const WALTZ = { bass: (c, i) => `${LOW[c][i % 2]} . . . . .`, nylon: c => { const n = NOTES[c]; return `. . ${n[1]}4 . ${n[2]}4 .`; } };
const TITLE = 'E5:2 G5 F5 E5:2 C5:2 | F5 G5 A5 F5 C6:2 A5:2 | G5:2 E5 F5 G5 F5 E5 C5 | D5:3 E5 D5:2 B4:2 | E5:2 G5 F5 E5:2 C5:2 | F5 G5 A5 B5 C6:2 A5:2 | B5 A5 G5 F5 D5 E5 F5 B4 | C5:2 G4:2 C5:2 -:2';
const BATH = 'G5:2 E5:2 G5 A5 G5:2 | B5:2 G5:2 E5:4 | A5 G5 F5 A5 C6:2 A5:2 | G5:6 -:2 | F5:2 D5:2 F5 G5 F5:2 | B4:2 D5:2 G5:4 | F5 E5 D5 E5 F5 A5 G5 B4 | C5:2 E5:2 C5:2 -:2';
const KITCHEN = 'C5 D5 E5 F5 G5:2 G5:2 | A5 G5 F5 A5 C6:4 | B5 A5 G5 F5 D5:2 B4:2 | D5 E5 F5 D5 G5:4 | C5 D5 E5 F5 G5:2 C6:2 | A5 B5 C6 A5 F5:4 | G5 F5 E5 D5 B4:2 D5:2 | C5:2 E5 D5 C5:2 -:2';
const LAUNDRY = 'A5:3 B5 C6:2 B5 A5 | F5:3 G5 A5:4 | G5:3 A5 B5:2 A5 G5 | E5:6 -:2 | F5:3 G5 A5:2 C6:2 | D6:2 C6 B5 A5:2 F5:2 | E5 F5 E5 D5 B4:2 G#5:2 | A5:6 -:2';
const SHOWROOM = 'A5 B5 C6 B5 A5:2 E5:2 | F5 G5 A5 G5 F5:2 D5:2 | G5 A5 B5 A5 G5:2 D5:2 | E5 F5 G5 F5 E5:2 C5:2 | F5 G5 A5 B5 C6:2 A5:2 | D6 C6 B5 A5 F5:2 D5:2 | E5 F5 G#5 A5 B5 A5 G#5 B5 | A5:2 E5:2 A5:2 -:2';
const BOSS = 'A4:2 A4 B4 C5:2 B4:2 | A4:2 E5:2 C5:2 A4:2 | F5:2 F5 E5 D5:2 C5:2 | B4:2 C5 B4 G#4:4 | A4:2 A4 B4 C5:2 D5:2 | F5:2 E5 D5 A5:4 | G#5:2 F5 E5 D5:2 B4:2 | A4:2 C5:2 A4:2 -:2';
const THEMES = [
{ // Title, in B flat: somebody hums it through a comb, marching up and down in their good shoes.
  file: 'title', tempo: 240, up: -2, backdrop: 'forest', drop: ['trike', 'fox'], cuts: { kazoo: [1, 2, 3], whistle: [1, 2, 4] }, gains: { kazoo: .62, whistle: .5, uke: .8, tuba: 1.05, glock: .4 }, sounds: DRUMS,
  parts: (() => {
    const A = 'C F C G C F G C', B = 'F C Dm C F C F G';
    const lift = 'A5:3 B5 C6:2 A5:2 | G5:3 A5 G5:2 E5:2 | F5 E5 D5 E5 F5:2 A5:2 | G5:6 -:2 | A5:3 B5 C6:2 D6:2 | E6:2 C6:2 G5:4 | F5 G5 A5 B5 C6 B5 A5 F5 | G5:2 D5:2 G5:2 -:2';
    return {
      ...sec('a', 8, 4, { kazoo: T(8, TITLE), ...kit(A), fox: per(A, OOM.brush) }),
      ...sec('b', 8, 4, { kazoo: T(8, TITLE), whistle: T(8, 'C6:4 G5:4 | A5:4 F5:4 | E5:4 G5:4 | B5:4 G5:4 | C6:4 G5:4 | A5:4 C6:4 | D6:4 B5:4 | C6:6 -:2'), tuba: per(A, OOM.walk), uke: per(A, OOM.pah), fox: per(A, OOM.march) }),
      ...sec('lift', 8, 4, { whistle: T(8, lift), ...kit(B), uke: per(B, OOM.skip), fox: per(B, OOM.wood), glock: T(8, '-:8 | -:4 E6 G6 C7:2 | -:8 | -:4 G6 E6 C6:2 | -:8 | -:4 E6 G6 C7:2 | -:8 | -:4 B6 G6 D6:2') }),
    };
  })(),
  order: ['a1', 'a2', 'b1', 'b2', 'lift1', 'lift2'],
},
{ // The Bathroom, in D: tiptoe on wet tiles. A recorder, plucked strings, drips from a music box.
  file: 'bathroom', tempo: 216, up: 2, backdrop: 'forest', drop: ['fox'], cuts: { recorder: [1, 2, 4] }, gains: { recorder: .62, pizz: .8, contra: 1.05, mbox: .72, glock: .36 }, sounds: DRUMS,
  parts: (() => {
    const A = 'C Em F C Dm G G C', B = 'Am Em F C F C Dm G', tip = c => { const n = NOTES[c]; return `. . ${n[1]}4 . . . ${n[2]}4 .`; }, low = ch => per(ch, OOM.bass);
    const lift = 'C6:2 B5 A5 E5:4 | B5:2 A5 G5 E5:4 | A5:2 G5 F5 C5:2 F5:2 | E5 F5 G5 A5 G5:4 | F5 A5 C6 A5 F5:4 | E5 G5 C6 G5 E5:4 | D5 E5 F5 G5 A5:2 C6:2 | B5:4 G5:2 -:2';
    return {
      ...sec('a', 8, 4, { recorder: T(8, BATH), contra: low(A), pizz: per(A, tip), glock: T(8, '-:8 | -:6 G6 - | -:8 | -:4 E6 - C6 - | -:8 | -:6 D6 - | -:8 | -:6 C6 G6') }),
      ...sec('b', 8, 4, { recorder: T(8, BATH), contra: low(A), pizz: per(A, OOM.off), fox: per(A, OOM.wood) }),
      ...sec('lift', 8, 4, { mbox: T(8, lift), contra: low(B), pizz: per(B, tip), fox: per(B, () => '. o . . . o . o') }),
    };
  })(),
  order: ['a1', 'a2', 'b1', 'b2', 'lift1', 'lift2'],
},
{ // The Kitchen, in G: a polka on the pots and pans. A melodica leads, the spoons answer.
  file: 'kitchen', tempo: 248, up: -5, backdrop: 'kitchen', drop: ['trike', 'fox'], cuts: { melodica: [1, 2, 4] }, gains: { melodica: .5, xylo: .62, uke: .8, tuba: 1.0, marimba: .8 }, sounds: DRUMS,
  parts: (() => {
    const A = 'C F G G C F G C', B = 'F F C C D D G G';
    const lift = 'A5:2 C6:2 A5 G5 F5:2 | A5 B5 C6 A5 F5:4 | G5:2 C6:2 G5 F5 E5:2 | G5 A5 G5 F5 E5:4 | F#5:2 A5:2 D6 C6 A5:2 | F#5 G5 A5 F#5 D5:4 | B5:2 D6:2 B5 A5 G5:2 | G5 A5 B5 C6 D6:2 -:2';
    return {
      ...sec('a', 8, 4, { melodica: T(8, KITCHEN), ...kit(A), fox: per(A, OOM.brush), xylo: T(8, '-:8 | -:8 | -:8 | -:4 G6 G6 D6 G6 | -:8 | -:8 | -:8 | -:6 G6 C7') }),
      ...sec('b', 8, 4, { melodica: T(8, KITCHEN), xylo: up8(T(8, KITCHEN)), tuba: per(A, OOM.bass), uke: per(A, OOM.skip), fox: per(A, OOM.march) }),
      ...sec('lift', 8, 4, { marimba: T(8, lift), ...kit(B), uke: per(B, OOM.skip), fox: per(B, OOM.wood) }),
    };
  })(),
  order: ['a1', 'a2', 'b1', 'b2', 'lift1', 'lift2'],
},
{ // The Laundry, in A minor: everything turns. A marimba goes round like a drum, and a horn is worried about it.
  file: 'laundry', tempo: 272, up: 0, backdrop: 'cave', drop: ['trike', 'fox'], cuts: { horn: [1, 3], melodica: [1, 3] }, gains: { horn: .66, melodica: .48, marimba: .66, contra: 1.05, xylo: .7 }, sounds: DRUMS,
  parts: (() => {
    const A = 'Am Dm G C F Dm E Am', B = 'C G Am Em F C E E', spin = c => { const n = NOTES[c], o = [n[0] + 4, n[1] + (n[1] === 'C' ? 5 : 4), n[2] + (['A', 'F', 'D'].includes(n[0]) && n[2] !== 'A' ? 5 : 4)]; if (n[0] === 'G') o[2] = 'D5'; return `${o[0]} ${o[1]} ${o[2]} ${o[1]} ${o[0]} ${o[1]} ${o[2]} ${o[1]}`; };
    const lift = 'G5 C6 E6 C6 G5:2 E5:2 | D5 G5 B5 G5 D5:4 | C5 E5 A5 E5 C6:2 B5:2 | B5 G5 E5 G5 B5:4 | A5 B5 C6 B5 A5:2 F5:2 | G5 A5 B5 C6 G5:4 | G#5 B5 E6 B5 G#5:2 E5:2 | B5:2 D6:2 E6:2 -:2';
    return {
      ...sec('a', 8, 4, { horn: down8(T(8, LAUNDRY)), marimba: per(A, spin), contra: per(A, OOM.bass), trike: per(A, OOM.kick) }),
      ...sec('b', 8, 4, { melodica: T(8, LAUNDRY), marimba: per(A, spin), contra: per(A, OOM.walk), fox: per(A, OOM.march) }),
      ...sec('lift', 8, 4, { xylo: T(8, lift), marimba: per(B, OOM.off), contra: per(B, OOM.walk), trike: per(B, OOM.kick), fox: per(B, OOM.wood) }),
    };
  })(),
  order: ['a1', 'a2', 'b1', 'b2', 'lift1', 'lift2'],
},
{ // The Showroom, in C minor: marble, a string band in powdered wigs, and somebody running through it.
  file: 'showroom', tempo: 296, up: 3, backdrop: 'forest', drop: ['trike', 'fox'], cuts: { cornet: [1, 2, 3, 4] }, gains: { stacc: .74, cornet: .56, timp: .74, contra: 1.0, glock: .4, pizz: .74 }, sounds: DRUMS,
  parts: (() => {
    const A = 'Am Dm G C F Dm E Am', B = 'C G Am E F C Dm E', low = ch => per(ch, OOM.walk);
    const lift = 'E6:3 D6 C6:2 G5:2 | D6:3 C6 B5:4 | C6:3 B5 A5:2 E5:2 | B5:3 A5 G#5:4 | A5:2 C6 B5 A5:2 F5:2 | G5:2 C6 B5 G5:2 E5:2 | F5 G5 A5 B5 D6:2 A5:2 | G#5:2 B5:2 E6:2 -:2';
    return {
      ...sec('a', 8, 4, { stacc: T(8, SHOWROOM), contra: low(A), pizz: per(A, OOM.off), fox: per(A, OOM.brush) }),
      ...sec('b', 8, 4, { stacc: T(8, SHOWROOM), cornet: T(8, 'E5:4 C5:4 | D5:4 A5:4 | B5:4 G5:4 | C5:4 E5:4 | A5:4 F5:4 | F5:4 A5:4 | B5:4 G#5:4 | A5:6 -:2'), contra: low(A), fox: per(A, OOM.march) }),
      ...sec('lift', 8, 4, { cornet: T(8, lift), stacc: per(B, c => { const n = NOTES[c]; return `${n[0]}4 ${n[1]}4 ${n[2]}4 ${n[1]}4 ${n[0]}4 ${n[1]}4 ${n[2]}4 ${n[1]}4`; }), contra: low(B), fox: per(B, OOM.march) }),
    };
  })(),
  order: ['a1', 'a2', 'b1', 'b2', 'lift1', 'lift2'],
},
{ // The boss, in E minor: a bassoon and a tuba stamp about; a xylophone thinks it is funny; then the cornets see a way out.
  file: 'boss', tempo: 320, up: -5, backdrop: 'cave', drop: ['trike', 'fox'], cuts: { bassoon: [1, 2], cornet: [1, 2] }, gains: { bassoon: .84, cornet: .6, xylo: .62, tuba: 1.05, pah: .5, timp: .8 }, sounds: DRUMS,
  parts: (() => {
    const A = 'Am Am F E Am Dm E Am', B = 'F G C Am F G E E', stamp = c => `${LOW[c][0]} . ${LOW[c][0]} . ${LOW[c][1]} . ${LOW[c][0]} .`, stab = c => { const q = c === 'E' ? 'E' : c; return `. . ${q} . . ${q} . .`; };
    const lift = 'A5:2 F5 A5 C6:4 | B5:2 G5 B5 D6:4 | E6:2 D6 C6 G5:2 C6:2 | C6 B5 A5 B5 E5:4 | F5 G5 A5 B5 C6:2 A5:2 | B5 A5 G5 A5 B5:2 D6:2 | E6:2 D6 B5 G#5:2 B5:2 | E5:2 G#5:2 B5:2 -:2';
    return {
      ...sec('a', 8, 4, { bassoon: T(8, BOSS), tuba: per(A, stamp), pah: per(A, stab), trike: per(A, OOM.kick) }),
      ...sec('b', 8, 4, { bassoon: T(8, BOSS), xylo: up8(T(8, BOSS)), tuba: per(A, stamp), fox: per(A, OOM.march) }),
      ...sec('lift', 8, 4, { cornet: T(8, lift), tuba: per(B, OOM.walk), pah: per(B, OOM.skip), fox: per(B, OOM.march) }),
    };
  })(),
  order: ['a1', 'a2', 'b1', 'b2', 'lift1', 'lift2'],
},
{ // The break, in F: a small waltz with its feet up. An ocarina is very pleased with the floor; a bassoon agrees.
  file: 'break', tempo: 212, up: 5, backdrop: 'forest', drop: [], cuts: { ocarina: [1, 2, 3], bassoon: [1, 2] }, gains: { ocarina: .56, bassoon: .7, nylon: .66, contra: .95, mbox: .5 }, sounds: DRUMS,
  parts: (() => {
    const A = 'C Am Dm G C F G C', B = 'Am Em F C Dm Am D G';
    const tune = 'E5:3 D5 C5 D5 | E5:2 C5:2 A4:2 | F5:3 E5 D5 E5 | F5:2 D5:2 B4:2 | G5:3 F5 E5 F5 | A5:2 F5:2 C5:2 | B4 C5 D5 E5 F5 D5 | C5:4 -:2', mid = 'C4:2 B3 A3 C4:2 | B3:2 G3:2 E3:2 | A3:2 G3 F3 A3:2 | G3:2 E3:2 C4:2 | D4 C4 B3 A3 F3 A3 | E3:2 A3:2 C4:2 | F#3 G3 A3 C4 B3 A3 | B3:2 G3:2 -:2';
    return {
      ...sec('a', 6, 4, { ocarina: T(6, tune), contra: per(A, WALTZ.bass), nylon: per(A, WALTZ.nylon) }),
      ...sec('b', 6, 4, { ocarina: T(6, tune), contra: per(A, WALTZ.bass), nylon: per(A, WALTZ.nylon), mbox: T(6, '-:6 | -:6 | -:6 | -:2 G5 F5 D5 B4 | -:6 | -:6 | -:6 | -:2 E5 G5 C6 -') }),
      ...sec('mid', 6, 4, { bassoon: T(6, mid), contra: per(B, WALTZ.bass), nylon: per(B, WALTZ.nylon) }),
    };
  })(),
  order: ['a1', 'a2', 'b1', 'b2', 'mid1', 'mid2'],
},
{ // Won: everybody stands up. Played once.
  file: 'won', tempo: 236, up: -2, backdrop: 'forest', drop: ['trike', 'fox'], cuts: { cornet: [1, 2, 4], horn: [2, 4] }, gains: { cornet: .66, horn: .56, tuba: 1.05, glock: .4 }, sounds: DRUMS,
  parts: { a: { cornet: T(8, 'G4 C5 E5 G5:3 E5 G5 | A5:2 F5 A5 C6:4 | B5 C6 D6 B5 G5 A5 B5 D6 | C6:2 G5:2 E6:4'), horn: T(8, 'E4:2 G4:2 E4:4 | F4:2 A4:2 F4:4 | D4:2 G4:2 F4:4 | E4:2 E4:2 G4:4'), tuba: per('C F G C', OOM.walk).replace(/\| ([^|]*)$/, '| C3 . G2 . C3 . . .'), fox: per('C F G C', OOM.march).replace(/\| ([^|]*)$/, '| x . x x/x x . . .') } },
  order: ['a'],
},
{ // Lost: the plug is out. Played once.
  file: 'lost', tempo: 172, up: -2, backdrop: 'cave', drop: [], cuts: { bassoon: [1, 2, 4] }, gains: { bassoon: .84, contra: 1.05, pizz: .8, xylo: .55 }, sounds: DRUMS,
  parts: { a: { bassoon: T(8, 'G4:2 F#4:2 F4:2 E4:2 | D4:3 C4 B3:2 A3:2 | G3 A3 B3 D4 C4:4'), contra: 'C3 . . . A2 . . . | D3 . . . G2 . . . | G2 . . . C3 . . .', pizz: '. . E4 . . . C4 . | . . F4 . . . D4 . | . . F4 . . . E4 .', xylo: T(8, '-:8 | -:8 | -:6 G5 C6') } },
  order: ['a'],
}];
// --lead: what the tunes are made of, over one whole loop (as written, before the song's own transposition)
const LEADS = ['kazoo', 'bassoon', 'whistle', 'recorder', 'ocarina', 'melodica', 'stacc', 'cornet', 'horn', 'mbox', 'marimba', 'xylo'];
function leads(t) {
  const bar = t.pairs ? 6 : 8, tot = { n: 0, maj: 0, four: 0, seven: 0, penta: 0, step: 0, moves: 0, strong: 0, fit: 0, lo: 999, hi: 0 }; let rest = 0, longest = 0, last = null; const roots = [];
  for (const k of t.order) { const P = t.parts[k], who = LEADS.find(w => P[w]), low = P.tuba || P.contra, ch = P.uke || P.pah; const L = P[who].split(/[\s|]+/).filter(Boolean).flatMap(x => x.includes('/') ? x.split('/').map(y => [y, .5]) : [[x, 1]]), H = ch && ch.split('|').map(b => b.match(/[A-G][b#]?m?/g)), R = low.split('|').map(b => (b.match(/[A-G]b?/) || ['-'])[0]); roots.push(k + ' ' + (H ? H.map(h => h ? h[0] : '-') : R).join(' ')); let at = 0, busy = 0;
    for (const [tok, len] of L) { const m = midi(tok.replace(/[~*].*$/, '')), hold = +(tok.split('*')[1] || 1) * len; if (m != null) { const c = m % 12, q = tot; q.n++; q.maj += [0, 2, 4, 5, 7, 9, 11].includes(c); q.four += c === 5; q.seven += c === 11; q.lo = Math.min(q.lo, m); q.hi = Math.max(q.hi, m); if (last != null) { q.moves++; q.step += Math.abs(m - last) <= 2; } last = m; rest = 0; busy = at + hold; if (H && at % (bar / 2) === 0) { const h = (H[Math.floor(at / bar)] || ['C'])[0], r = PC[h[0]] + (h[1] === 'b' ? -1 : 0), min = h.endsWith('m'), iv = ((c - r) % 12 + 12) % 12; q.strong++; q.fit += [0, 7, min ? 3 : 4, 9, 10, 11, 2].includes(iv) && !(iv === 11 && min); } } else if (at >= busy - .01) { rest += len; longest = Math.max(longest, rest); } at += len; } }
  const pc = (a, b) => Math.round(a / b * 100) + '%', u = t.up || 0, nm = m => 'C C# D Eb E F F# G Ab A Bb B'.split(' ')[m % 12] + (Math.floor(m / 12) - 1);
  console.log(`${t.file}: ${tot.n} lead notes, major scale ${pc(tot.maj, tot.n)}, fourth ${pc(tot.four, tot.n)}, seventh ${pc(tot.seven, tot.n)}, by step or repeat ${pc(tot.step, tot.moves)}, on the beat and in the chord ${pc(tot.fit, tot.strong)}, sounds ${nm(tot.lo + u)}..${nm(tot.hi + u)}, longest rest ${(longest / bar).toFixed(2)} bars, opening tune ${t.order.filter(k => /^(a|b)1?$/.test(k)).length} times`); if (CHECK) console.log('   ' + [...new Set(roots)].join('\n   '));
}
if (process.argv.includes('--lead')) THEMES.forEach(leads); else for (const t of THEMES) if (!only.length || only.includes(t.file)) await band(t);
