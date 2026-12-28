// Writes the game's tunes (songs/*.scraggle) as Scraggle Band band files: open them at /music/ to hear or change them there.
//   node dev/audio-make-songs.mjs [name ...]     (no name: all of them; --check lists tune notes that rub against the bass; --lead, what the tunes are made of)
// Copied from sketches/flushed/climb/dev/audio-make-themes.mjs (the recordings, the band writer); every tune here is new, and so are the kazoo
// and the bassoon. All in major keys, with plain chords and tunes that use the whole scale: the user turned down pentatonic, funk, surf and ska.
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
  stacc: { at: 'C4', who: 'cat', make: f => { const x = buf(.17); for (const c of [-8, 0, 7]) add(x, wave(.17, () => f * 2 ** (c / 1200), 'saw', 6000), .4); const n = buf(.17); for (let i = 0; i < n.length; i++) n[i] = rnd() * Math.exp(-i / SR / .012); return shape(biquad(add(x, biquad(n, 'band', 2200, 1), .3), 'low', 3200, .7), .006, .07, .35, .05); } },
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
function report(parts) { for (const [name, lanes] of Object.entries(parts)) { const get = w => lanes[w] ? lanes[w].split(/[\s|]+/).filter(Boolean) : null, bass = get('upright') || get('slap') || get('bear') || get('bom') || get('fuzz'); if (!bass) continue; let b = null; const rub = []; bass.forEach((t, i) => { const m = midi(t.split('/')[0].replace(/[~*].*$/, '')); if (m != null) b = m; for (const w of Object.keys(lanes)) { if (['upright', 'slap', 'bear', 'bom'].includes(w)) continue; const k = midi((get(w)[i] || '').split('/')[0].replace(/[~*].*$/, '')); if (k != null && b != null && [1, 11].includes(((k - b) % 12 + 12) % 12)) rub.push(`${i}:${get(w)[i]}/${bass[i]}`); } }); if (rub.length) console.log(`    ${name}: ${rub.join(' ')}`); } }

// ------------------------------------------------------------------ writing by length
/** 'E5:3 F5 G5:4 | ...' -> one token a step ('E5*3 . . F5*1 ...'); every bar is checked. '-' rests. */
const T = (bar, text) => text.split('|').map((b, k) => { const out = []; for (const w of b.trim().split(/\s+/)) { const [n, d = '1'] = w.split(':'); out.push(n === '-' ? '.' : n.includes('/') ? n : `${n}*${d}`, ...Array(d - 1).fill('.')); } if (out.length !== bar) throw new Error(`bar ${k + 1} has ${out.length} of ${bar}: ${b}`); return out.join(' '); }).join(' | ');
const NOTES = { C: ['C', 'E', 'G'], F: ['F', 'A', 'C'], G: ['G', 'B', 'D'], Am: ['A', 'C', 'E'], Dm: ['D', 'F', 'A'], Em: ['E', 'G', 'B'], Fm: ['F', 'C', 'F'], Bb: ['D', 'F', 'A'], E: ['E', 'B', 'E'] }, LOW = { C: ['C3', 'G2'], F: ['F2', 'C3'], G: ['G2', 'D3'], Am: ['A2', 'E3'], Dm: ['D3', 'A2'], Em: ['E3', 'B2'], Fm: ['F2', 'C3'], Bb: ['D3', 'F2'], E: ['E2', 'B2'] };
const per = (chords, f) => chords.split(' ').map((c, i) => f(c, i)).join(' | ');           // a bar for each chord
const oct = (n, o) => n + o, down8 = lane => lane.replace(/([A-G]b?)(\d)/g, (_, a, b) => a + (+b - 1)), up8 = lane => lane.replace(/([A-G]b?)(\d)/g, (_, a, b) => a + (+b + 1)), sec = (name, bar, half, lanes) => { const o = {}; [0, 1].forEach(k => { o[name + (k + 1)] = Object.fromEntries(Object.entries(lanes).map(([w, l]) => [w, l.split('|').slice(k * half, (k + 1) * half).join('|')]).filter(([, l]) => /[^\s.|]/.test(l))); }); return o; };
// four-four, two to the bar: bass, chord, bass, chord
const OOM = { bass: c => `${LOW[c][0]} . . . ${LOW[c][1]} . . .`, walk: c => `${LOW[c][0]} . . . ${LOW[c][1]} . ${LOW[c][0]} .`, pah: c => `. . ${c} . . . ${c} .`, skip: c => `. . ${c} . . . ${c} ${c}`, kick: () => 'x . . . x . . .', brush: () => '. . x . . . x .', march: (c, i) => i % 4 === 3 ? 'x . x x/x x . x/x x/x' : 'x . x x/x x . x .', off: c => { const n = NOTES[c]; return `. ${n[1]}4 . ${n[2]}4 . ${n[1]}4 . ${n[0]}4`; }, roll: c => { const n = NOTES[c], o = [n[0] + 3, n[2] + 3, n[0] + 4, n[1] + 4, n[2] + 4, n[1] + 4, n[0] + 4, n[2] + 3]; return o.join(' '); }, wood: () => '. o . . . o . o' };


const drumless = c => '. . . . . . . .', kit = ch => ({ tuba: per(ch, OOM.bass), uke: per(ch, OOM.pah), trike: per(ch, OOM.kick) });
const TITLE = 'G4 G4 C5:2 E5 D5 C5:2 | F5:3 E5 D5:2 C5:2 | E5:2 G5:2 E5 F5 G5:2 | D5:6 -:2 | G4 G4 C5:2 E5 D5 C5:2 | A5:3 G5 F5:2 A5:2 | G5 F5 E5 F5 D5:2 B4:2 | C5:6 -:2';
const BATH = 'E5 F5 G5:2 C5:2 G5:2 | A5:2 G5 F5 E5:4 | D5 E5 F5:2 A4:2 F5:2 | G5:2 F5 E5 D5:4 | E5 F5 G5:2 C6:2 G5:2 | A5:2 B5 C6 A5:4 | G5:2 F5:2 D5:2 B4:2 | ', KITCHEN = 'E5 G5 E5 G5 C6:2 G5:2 | E5:2 D5 E5 C5:4 | D5 F5 D5 F5 B5:2 F5:2 | D5:2 C5 D5 B4:4 | C5 E5 C5 E5 A5:2 E5:2 | A5:2 G5 F5 C5:4 | B4 C5 D5 E5 F5:2 D5:2 | C5:2 E5:2 C5:2 -:2';
const SEWER = 'C5 - E5 - G5 - E5 C5 | F5 - A5 - F5:2 -:2 | E5 - G5 - E5 - C5 E5 | D5 - B4 - G4:2 -:2 | C5 - E5 - G5 - E5 G5 | A5 - C6 - A5:2 E5:2 | F5 E5 D5 C5 B4:2 D5:2 | C5:4 -:4';
const THEMES = [
{ // The title: a kazoo leads a very small parade in F, as if it were a very big one. Bells and a whistle join the second time round.
  file: 'title-angrypoop', tempo: 244, up: 5, backdrop: 'forest', drop: ['trike', 'fox'], cuts: { kazoo: [1, 3], whistle: [1, 2, 4], horn: [2, 4] }, gains: { kazoo: .5, horn: .55, whistle: .62, glock: .5, uke: .85, tuba: 1.1, xylo: .7, marimba: .85 },
  sounds: { trike: ['kick-thump', .8], fox: ['snare-brush', .4], raccoon: ['hat-tss', .5], hedgehog: ['shaker-tamb', .4] },
  parts: (() => {
    const A = 'C F C G C F G C', B = 'F C Dm G Em Am Dm G', C = 'C Am Dm G C Am F G', lift = 'A5:3 A5 C6:2 A5:2 | G5:3 E5 C5:4 | F5:3 F5 A5:2 F5:2 | D5:4 G5:2 F5:2 | E5:3 F5 G5:2 B5:2 | C6:4 A5:2 E5:2 | F5:2 E5:2 D5:2 A5:2 | G5:4 B4 C5 D5:2';
    return {
      ...sec('a', 8, 4, { kazoo: T(8, TITLE), ...kit(A), fox: per(A, OOM.march), marimba: T(8, '-:8 | -:8 | -:8 | -:3 G5 A5 B5 C6 D6 | -:8 | -:8 | -:8 | -:3 G5 C6 E6 G6:2') }),
      ...sec('b', 8, 4, { whistle: T(8, TITLE), ...kit(A), fox: per(A, OOM.march), glock: up8(T(8, TITLE)) }),
      ...sec('lift', 8, 4, { whistle: T(8, lift), horn: down8(T(8, lift)), ...kit(B), uke: per(B, OOM.skip), fox: per(B, OOM.brush) }),
      ...sec('toy', 8, 4, { marimba: T(8, 'E5 - G5 - C6 - G5 - | A5 - E5 - C5 -:3 | D5 - F5 - A5 - F5 - | G5 F5 E5 D5 B4 -:3 | E5 - G5 - C6 - G5 - | A5 - C6 - E6 - C6 - | A5 G5 F5 E5 D5 - F5 - | G5 - G5 - G5:2 -:2'), tuba: per(C, OOM.bass), uke: per(C, OOM.pah), fox: per(C, OOM.wood) }),
    };
  })(),
  order: ['a1', 'a2', 'b1', 'b2', 'lift1', 'lift2', 'toy1', 'toy2', 'a1', 'a2', 'b1', 'b2'],
},
{ // The bathroom, in C: an ocarina goes for a splash, xylophone bubbles, plucked strings.
  file: 'level-bathroom', tempo: 236, up: 0, backdrop: 'forest', drop: ['trike', 'fox'], cuts: { ocarina: [1, 2, 4], horn: [2, 4] }, gains: { ocarina: .66, horn: .6, xylo: .7, mbox: .85, pizz: .8, uke: .8, tuba: 1.1 },
  sounds: { trike: ['kick-thump', .7], fox: ['snare-brush', .4], raccoon: ['hat-tss', .5], hedgehog: ['shaker-tamb', .4] },
  parts: (() => {
    const A = 'C Am Dm G C F G C', B = 'F Em Dm C F G Am G', C = 'C F C G Am Em F G', t1 = BATH + 'C5:3 D5 E5:2 -:2', t2 = BATH + 'C5:6 -:2';
    return {
      ...sec('a', 8, 4, { ocarina: T(8, t1), ...kit(A), pizz: per(A, OOM.off), fox: per(A, OOM.brush), xylo: T(8, '-:8 | -:8 | -:8 | -:4 G5 A5 B5 C6 | -:8 | -:8 | -:8 | -:4 E6 D6 C6 G5') }),
      ...sec('b', 8, 4, { ocarina: T(8, t2), ...kit(A), xylo: up8(T(8, t2)), fox: per(A, OOM.march) }),
      ...sec('lift', 8, 4, { horn: down8(T(8, 'C6:4 B5:2 A5:2 | G5:6 E5:2 | F5:4 E5:2 D5:2 | E5:6 -:2 | A5:4 G5:2 A5:2 | B5:4 G5:2 B5:2 | C6:2 B5:2 A5:2 E5:2 | D5:4 G5:4')), ocarina: T(8, 'C6:4 B5:2 A5:2 | G5:6 E5:2 | F5:4 E5:2 D5:2 | E5:6 -:2 | A5:4 G5:2 A5:2 | B5:4 G5:2 B5:2 | C6:2 B5:2 A5:2 E5:2 | D5:4 G5:4'), ...kit(B), uke: per(B, OOM.skip), fox: per(B, OOM.brush), xylo: T(8, '-:8 | -:4 - G5 B5 E6 | -:8 | -:3 G5 A5 G5 E5 G5 | -:8 | -:8 | -:8 | -:8') }),
      ...sec('quiet', 8, 4, { mbox: T(8, 'G5:3 E5 C5:4 | A5:3 F5 C5:4 | G5:2 E5:2 C5:2 E5:2 | D5:6 -:2 | C5 D5 E5:2 A5:2 E5:2 | G5:2 B4:2 E5:4 | F5:2 A5:2 C6:2 A5:2 | B5:4 G5:4'), tuba: per(C, c => `${LOW[c][0]} . . . . . . .`), pizz: per(C, OOM.off), uke: per(C, c => `. . . . ${c} . . .`), fox: per(C, OOM.wood) }),
    };
  })(),
  order: ['a1', 'a2', 'b1', 'b2', 'lift1', 'lift2', 'a1', 'a2', 'quiet1', 'quiet2', 'b1', 'b2'],
},
{ // The kitchen, in D: a polka among the pans. Xylophone and recorder; a little cornet when the oven door opens.
  file: 'level-kitchen', tempo: 272, up: 2, backdrop: 'kitchen', drop: ['trike', 'fox'], cuts: { recorder: [1, 3], cornet: [1, 2, 4] }, gains: { recorder: .6, cornet: .75, xylo: .75, marimba: .85, glock: .5, pah: .6, tuba: 1.1, pizz: .8 },
  sounds: { trike: ['kick-thump', .8], fox: ['snare-brush', .4], raccoon: ['hat-tss', .5], hedgehog: ['shaker-tamb', .4] },
  parts: (() => {
    const A = 'C C G G Am F G C', B = 'F C G C F C Dm G', C = 'C F G C Am Dm G C', polka = c => `. . ${c} . . . ${c} .`, band = ch => ({ tuba: per(ch, OOM.bass), pah: per(ch, polka), trike: per(ch, OOM.kick) });
    const lift = 'A5:2 C6:2 A5:2 F5:2 | G5:4 E5:4 | F5:2 D5:2 B4:2 D5:2 | E5:3 F5 G5:4 | A5:2 C6:2 D6:2 C6:2 | G5:3 A5 G5:2 E5:2 | F5:2 A5:2 G5:2 F5:2 | D5:2 E5:2 F5:2 G5:2';
    return {
      ...sec('a', 8, 4, { recorder: T(8, KITCHEN), ...band(A), fox: per(A, OOM.brush) }),
      ...sec('b', 8, 4, { recorder: T(8, KITCHEN), xylo: up8(T(8, KITCHEN)), ...band(A), fox: per(A, OOM.march) }),
      ...sec('lift', 8, 4, { cornet: T(8, lift), ...band(B), pah: per(B, OOM.skip), fox: per(B, OOM.march), glock: T(8, '-:4 F6 A6 C7:2 | -:4 E6 G6 C7:2 | -:8 | -:4 G6 E6 C6:2 | -:4 F6 A6 C7:2 | -:4 E6 G6 C7:2 | -:8 | -:8') }),
      ...sec('pans', 8, 4, { marimba: T(8, 'C6 - G5 - E5 G5 C6 - | A5 - C6 - F5:2 -:2 | B5 - G5 - D5 F5 G5 - | E5 - G5 - C5:2 -:2 | A5 - E5 - C5 E5 A5 - | F5 - A5 - D5:2 -:2 | B4 C5 D5 E5 F5 G5 A5 B5 | C6 - G5 - C6:2 -:2'), tuba: per(C, OOM.bass), pizz: per(C, OOM.off), fox: per(C, OOM.wood) }),
    };
  })(),
  order: ['a1', 'a2', 'b1', 'b2', 'lift1', 'lift2', 'a1', 'a2', 'pans1', 'pans2', 'lift1', 'lift2', 'b1', 'b2'],
},
{ // The garden, in B flat, six-eight: whistling with a wheelbarrow. Guitar underneath, a music box when the wind drops.
  file: 'level-garden', tempo: 168, up: -2, pairs: true, backdrop: 'forest', drop: ['trike', 'fox'], cuts: { whistle: [1, 2, 3], melodica: [2, 3] }, gains: { whistle: .68, melodica: .55, mbox: .85, nylon: .75, contra: 1.1, uke: .7, glock: .45 },
  sounds: { trike: ['kick-thump', .7], fox: ['snare-brush', .4], raccoon: ['hat-tss', .5], hedgehog: ['shaker-tamb', .4] },
  parts: (() => {
    const A = 'C F C G C F G C', B = 'F F C C Dm G C G', C = 'Am Em F C F C Dm G', six = { bass: c => `${LOW[c][0]} . . ${LOW[c][1]} . .`, pah: c => `. . ${c} . . ${c}`, kick: () => 'x . . x . .', brush: () => '. . x . . x', trot: (c, i) => i % 4 === 3 ? 'x . x x x x' : 'x . x x . x', roll: c => { const n = NOTES[c]; return `. ${n[1]}4 ${n[2]}4 . ${n[1]}4 ${n[0]}4`; } };
    const t = 'E5:2 C5 G4:2 C5 | F5:2 E5 D5:3 | E5:2 F5 G5:2 E5 | D5:5 - | E5:2 C5 G4:2 C5 | A5:2 G5 F5:3 | G5:2 F5 E5 D5 B4 | C5:5 -', lift = 'A5:3 F5:3 | C6:3 A5:3 | G5:2 A5 G5:2 E5 | C5:5 - | D5:2 E5 F5:2 A5 | G5:2 A5 B5:3 | E5:2 G5 C6:2 B5 | B5:2 A5 G5:3', band = ch => ({ contra: per(ch, six.bass), uke: per(ch, six.pah), trike: per(ch, six.kick) });
    return {
      a: { whistle: T(6, t), contra: per(A, six.bass), nylon: per(A, six.roll), fox: per(A, six.brush) },
      b: { whistle: T(6, t), ...band(A), melodica: T(6, 'G4:3 E4:3 | A4:3 F4:3 | G4:3 E4:3 | B4:5 - | G4:3 E4:3 | C5:3 A4:3 | B4:3 G4:3 | E4:5 -'), fox: per(A, six.trot) },
      lift: { whistle: T(6, lift), ...band(B), glock: T(6, '-:6 | -:6 | -:6 | - C6 D6 E6 F6 G6 | -:6 | -:6 | -:6 | -:6'), nylon: per(B, six.roll), fox: per(B, six.trot) },
      quiet: { mbox: T(6, 'C6:3 B5:2 A5 | G5:3 E5:3 | A5:2 G5 F5:2 E5 | G5:5 - | F5:2 A5 C6:2 A5 | G5:2 E5 C5:3 | D5:2 F5 A5:2 F5 | G5:5 -'), contra: per(C, c => `${LOW[c][0]} . . . . .`), nylon: per(C, six.roll), fox: per(C, (c, i) => i % 2 ? '. . o o . o' : '. . . . . o') },
    };
  })(),
  order: ['a', 'b', 'lift', 'b', 'quiet', 'a', 'lift', 'b'],
},
{ // The sewer, in G: a bassoon tiptoes about with a lamp, quite pleased with itself; drips on the bells; then daylight through a grating.
  file: 'level-sewer', tempo: 216, up: -5, backdrop: 'cave', drop: ['trike', 'fox'], cuts: { bassoon: [1, 2, 4], whistle: [2, 4] }, gains: { bassoon: .8, whistle: .6, glock: .5, mbox: .8, pizz: .9, uke: .7, contra: 1.1 },
  sounds: { trike: ['kick-thump', .7], fox: ['snare-brush', .4], raccoon: ['hat-tss', .4], hedgehog: ['shaker-tamb', .4] },
  parts: (() => {
    const A = 'C F C G C Am G C', B = 'F C F C Dm Am F G', C = 'Am F C G F C G C', drip = T(8, '-:5 G6 -:2 | -:3 C7 -:4 | -:6 E6 - | -:4 D6 G6 -:2 | -:5 G6 -:2 | -:7 C7 | -:8 | -:4 C6 E6 G6 C7'), band = ch => ({ contra: per(ch, OOM.bass), pizz: per(ch, OOM.off), trike: per(ch, OOM.kick) });
    return {
      ...sec('a', 8, 4, { bassoon: down8(T(8, SEWER)), ...band(A), glock: drip, fox: per(A, OOM.wood) }),
      ...sec('b', 8, 4, { bassoon: down8(T(8, SEWER)), mbox: T(8, SEWER), contra: per(A, OOM.walk), uke: per(A, OOM.pah), trike: per(A, OOM.kick), fox: per(A, OOM.brush) }),
      ...sec('light', 8, 4, { whistle: T(8, 'A5:6 G5:2 | G5:4 E5:4 | A5:4 C6:4 | G5:6 -:2 | F5:4 A5:4 | E5:4 C5:4 | D5:2 E5:2 F5:2 A5:2 | G5:6 -:2'), contra: per(B, OOM.bass), uke: per(B, OOM.skip), pizz: per(B, OOM.off), trike: per(B, OOM.kick), fox: per(B, OOM.brush), bassoon: T(8, '-:8 | -:8 | -:8 | -:4 E4 F4 G4:2 | -:8 | -:8 | -:8 | -:4 F4 E4 D4:2') }),
      ...sec('sly', 8, 4, { mbox: T(8, 'C5 E5 A5:2 E5:2 C5:2 | A5:2 F5:2 C5:4 | E5 G5 C6:2 G5:2 E5:2 | D5:6 -:2 | F5 A5 C6:2 A5:2 F5:2 | G5:2 E5:2 C5:4 | B4:2 D5:2 F5:2 D5:2 | C5:6 -:2'), contra: per(C, c => `${LOW[c][0]} . . . ${LOW[c][1]} . . .`), pizz: per(C, OOM.off), fox: per(C, (c, i) => i % 4 === 3 ? 'o . o . o o o .' : '. . o . . . o .') }),
    };
  })(),
  order: ['a1', 'a2', 'b1', 'b2', 'light1', 'light2', 'a1', 'a2', 'sly1', 'sly2', 'b1', 'b2'],
},
{ // Poo Wars, in E flat: a duel. The cornet calls, the horn answers, kettledrums and a snare that will not wait; then both creep about, taking aim.
  file: 'wars-duel', tempo: 296, up: 3, backdrop: 'volcano', drop: ['trike', 'fox'], cuts: { cornet: [1, 2, 4], horn: [1, 2, 4] }, gains: { cornet: .85, horn: .75, marimba: .95, stacc: .7, timp: 1.2, tuba: 1, pah: .6 },
  sounds: { trike: ['kick-thump', 1], fox: ['snare-pop', .4], raccoon: ['hat-crash', .3], hedgehog: ['shaker-tamb', .5] },
  parts: (() => {
    const A = 'C C F F G G G C', B = 'Am Em F C Dm Am F G', C = 'C C F C Dm Dm G G', gal = c => { const n = NOTES[c], a = n[0] + 4, b = n[2] + 4; return `${a} ${a}/${a} ${a} ${b}/${b} ${a} ${a}/${a} ${b} ${a}/${a}`; }, snare = (c, i) => i % 4 === 3 ? 'x . x/x x x . x/x x/x' : 'x . x x/x x . x .', drum = c => `${LOW[c][0]} . . ${LOW[c][0]} ${LOW[c][1]} . . .`, kick = () => 'x . . x x . . .';
    const call = 'C5 C5 G5:2 E5 F5 G5:2 | -:8 | F5 F5 C6:2 A5 B5 C6:2 | -:8 | D5 D5 B5:2 G5 A5 B5:2 | -:8 | F5:2 A5:2 G5:2 B4:2 | C5:2 G5:2 C5:2 -:2', reply = '-:8 | C4 C4 G4:2 E4 D4 C4:2 | -:8 | F4 F4 C5:2 A4 G4 F4:2 | -:8 | G4 G4 D5:2 B4 A4 G4:2 | D4:2 F4:2 D4:2 G4:2 | E4:2 G4:2 E4:2 -:2';
    const charge = 'A5:3 G5 A5:2 E5:2 | G5:3 F5 E5:4 | F5:3 E5 F5:2 C5:2 | E5:2 G5:2 C6:4 | D5:3 E5 F5:2 A5:2 | E5:2 A5:2 C6:4 | A5 B5 C6 A5 F5:2 A5:2 | G5 A5 B5 C6 D6:4';
    return {
      ...sec('duel', 8, 4, { cornet: T(8, call), horn: T(8, reply), stacc: per(A, gal), timp: per(A, drum), trike: per(A, kick), fox: per(A, snare) }),
      ...sec('charge', 8, 4, { cornet: T(8, charge), tuba: per(B, OOM.bass), pah: per(B, OOM.skip), trike: per(B, kick), fox: per(B, snare), horn: T(8, '-:4 E4:4 | -:4 B4:4 | -:4 A4:4 | -:4 G4:4 | -:4 A4:4 | -:4 E4:4 | -:4 C5:4 | -:4 B4:4') }),
      ...sec('aim', 8, 4, { marimba: T(8, 'C5 - E5 - G5 -:3 | -:4 G5 E5 C5 - | F5 - A5 - C6 -:3 | -:4 G5 E5 C5 - | D5 - F5 - A5 -:3 | -:4 A5 F5 D5 - | G5 G5 A5 A5 B5 B5 C6 C6 | D6:2 B5:2 G5:4'), timp: per(C, c => `${LOW[c][0]} . . . ${LOW[c][1]} . . .`), stacc: per(C, c => { const n = NOTES[c]; return `. ${n[1]}4 . ${n[2]}4 . ${n[1]}4 . ${n[2]}4`; }), fox: per(C, (c, i) => i < 6 ? 'o . . o . . o .' : i < 7 ? 'x x x x x x x x' : 'x/x x/x x/x x/x x/x x/x x/x x/x') }),
    };
  })(),
  order: ['duel1', 'duel2', 'charge1', 'charge2', 'duel1', 'duel2', 'aim1', 'aim2', 'charge1', 'charge2', 'duel1', 'duel2', 'aim1', 'aim2', 'charge1', 'charge2'],
},
{ // Won: four bars, brass and bells, up the stairs to a high C.
  file: 'sting-won', tempo: 320, backdrop: 'forest', drop: ['trike', 'fox'], cuts: { cornet: [1, 2, 4], horn: [2, 4] }, gains: { cornet: .9, horn: .6, glock: .5, tuba: 1.1, uke: .7 },
  sounds: { trike: ['kick-thump', .9], fox: ['snare-brush', .4], raccoon: ['hat-crash', .3], hedgehog: ['shaker-tamb', .4] },
  parts: { all: { cornet: T(8, 'G4 G4 C5 E5 G5:4 | A5 G5 F5 A5 G5:4 | F5 E5 D5 F5 E5 D5 B4 D5 | C5:2 G5:2 C6:4'), horn: T(8, 'E4:4 -:4 | C5:4 -:4 | B4:4 G4:4 | E4:2 G4:2 E5:4'), tuba: 'C3 . . . G2 . . . | F2 . . . C3 . . . | G2 . . . G2 . B2 . | C3 . G2 . C2 . . .', uke: '. . C . C . . . | . . F . C . . . | . . G . . . G . | . . . . . . . .', glock: T(8, '-:4 E6 G6 C7:2 | -:4 E6 G6 C7:2 | -:8 | -:4 C7:4'), trike: 'x . . . x . . . | x . . . x . . . | x . . . x . . . | x . x . x . . .', fox: 'x . x x/x x . x . | x . x x/x x . x . | x . x x/x x x/x x x/x | x . x . x . . .' } },
  order: ['all'],
},
{ // Lost: three bars. The kazoo sits down with a sigh, and the tuba has the last word; it ends in major, so you try again.
  file: 'sting-lost', tempo: 232, backdrop: 'forest', drop: ['trike', 'fox'], cuts: { kazoo: [1, 2, 4] }, gains: { kazoo: .55, uke: .7, tuba: 1.2 },
  sounds: { trike: ['kick-thump', .7], fox: ['snare-brush', .4], raccoon: ['hat-tss', .4], hedgehog: ['shaker-tamb', .4] },
  parts: { all: { kazoo: T(8, 'A5:2 G5:2 F5:4 | Ab5:2 G5:2 F5:4 | E5 - D5 - C5:4'), tuba: 'F2 . . . C3 . . . | F2 . . . C3 . . . | C3 . G2 . . . C2 C2', uke: '. . F . . . F . | . . Fm . . . Fm . | . . . . C . . .', fox: '. . x . . . x . | . . x . . . x . | . . . . x . . .' } },
  order: ['all'],
}];
// --lead: what the tunes are made of, over one whole loop (as written, before the song's own transposition)
const LEADS = ['kazoo', 'bassoon', 'cornet', 'whistle', 'recorder', 'ocarina', 'melodica', 'mbox', 'xylo', 'marimba', 'horn', 'tuba'];
function leads(t) {
  const bar = t.pairs ? 6 : 8, tot = { n: 0, maj: 0, four: 0, seven: 0, penta: 0, step: 0, moves: 0, strong: 0, fit: 0, lo: 999, hi: 0 }; let rest = 0, longest = 0, last = null; const roots = [];
  for (const k of t.order) { const P = t.parts[k], who = LEADS.find(w => P[w]), low = P.tuba || P.contra || P.upright || P.timp, ch = P.uke || P.pah || P.pad; const L = P[who].split(/[\s|]+/).filter(Boolean).flatMap(x => x.includes('/') ? x.split('/').map(y => [y, .5]) : [[x, 1]]), H = ch && ch.split('|').map(b => b.match(/[A-G][b#]?m?/g)), R = low.split('|').map(b => (b.match(/[A-G]b?/) || ['-'])[0]); roots.push(k + ' ' + (H ? H.map(h => h ? h[0] : '-') : R).join(' ')); let at = 0, busy = 0;
    for (const [tok, len] of L) { const m = midi(tok.replace(/[~*].*$/, '')), hold = +(tok.split('*')[1] || 1) * len; if (m != null) { const c = m % 12, q = tot; q.n++; q.maj += [0, 2, 4, 5, 7, 9, 11].includes(c); q.four += c === 5; q.seven += c === 11; q.lo = Math.min(q.lo, m); q.hi = Math.max(q.hi, m); if (last != null) { q.moves++; q.step += Math.abs(m - last) <= 2; } last = m; rest = 0; busy = at + hold; if (H && at % (bar / 2) === 0) { const h = (H[Math.floor(at / bar)] || ['C'])[0], r = PC[h[0]] + (h[1] === 'b' ? -1 : 0), min = h.endsWith('m'), iv = ((c - r) % 12 + 12) % 12; q.strong++; q.fit += [0, 7, min ? 3 : 4, 9, 10, 11, 2].includes(iv) && !(iv === 11 && min); } } else if (at >= busy - .01) { rest += len; longest = Math.max(longest, rest); } at += len; } }
  const pc = (a, b) => Math.round(a / b * 100) + '%', u = t.up || 0, nm = m => 'C C# D Eb E F F# G Ab A Bb B'.split(' ')[m % 12] + (Math.floor(m / 12) - 1);
  console.log(`${t.file}: ${tot.n} lead notes, major scale ${pc(tot.maj, tot.n)}, fourth ${pc(tot.four, tot.n)}, seventh ${pc(tot.seven, tot.n)}, by step or repeat ${pc(tot.step, tot.moves)}, on the beat and in the chord ${pc(tot.fit, tot.strong)}, sounds ${nm(tot.lo + u)}..${nm(tot.hi + u)}, longest rest ${(longest / bar).toFixed(2)} bars, opening tune ${t.order.filter(k => /^(a|b|a_)1?$/.test(k)).length} times`); if (CHECK) console.log('   ' + [...new Set(roots)].join('\n   '));
}
if (process.argv.includes('--lead')) THEMES.forEach(leads); else for (const t of THEMES) if (!only.length || only.includes(t.file)) await band(t);
