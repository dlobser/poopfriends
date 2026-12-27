// Writes the game's tunes (songs/*.scraggle) as Scraggle Band band files: open them at /music/ to hear or change them there.
//   node dev/audio-make-songs.mjs [name ...]     (no name: all of them; --check lists tune notes that rub against the bass; --lead, what the tunes are made of)
// Copied from the site's golf game (the recordings, the band writer); every tune here is new. All in major keys, with plain chords and tunes that use the whole scale: the user turned down pentatonic, funk, surf and ska.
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
  melodica: { at: 'C5', who: 'snail', sus: true, make: (f, q, d) => { const x = add(wave(d, glide(f, -12, .04, 7, 5, .25), 'square', 7000), wave(d, glide(f * 1.0035, -12, .04, 7, 5, .25), 'saw', 7000), .5); return shape(biquad(biquad(x, 'low', 2700, .8), 'high', 300, .7), .028, .4, .85, .07); } },
  horn: { at: 'C4', who: 'bat', sus: true, make: (f, q, d) => brass(d, f, { open: 1500, dark: 420, scoop: -30, vib: 6, r: .08 }) },
  cornet: { at: 'C5', who: 'trex', sus: true, make: (f, q, d) => brass(d, f, { open: 4200, dark: 1100, scoop: -35, vib: d > .4 ? 14 : 0, r: .05 }) },
  glock: { at: 'C6', who: 'snail', make: f => bars(.9, f, [[1, 1, .32], [2.76, .35, .12], [5.4, .18, .05]], .12) },
  mbox: { at: 'C5', who: 'snail', make: f => bars(1.3, f, [[1, 1, .42], [2, .4, .3], [3.01, .16, .14], [6.27, .2, .05]], .1) },
  xylo: { at: 'C6', who: 'snail', make: f => bars(.4, f, [[1, 1, .085], [3, .4, .04], [6.1, .16, .018]], .3) },
  marimba: { at: 'C5', who: 'snail', make: f => bars(.6, f, [[1, 1, .16], [3.95, .3, .05], [9.2, .08, .015]], .2) },
  pizz: { at: 'C4', who: 'cat', make: f => { const x = string(.42, f, { bright: .45, damp: .85, t60: .62, pick: .3, soft: true }); add(x, biquad(x, 'band', 480, 1.2), .7); return shape(level(x, 1.8), .003, .2, .3, .06); } },
  uke: { at: 'C4', who: 'moose', chord: true, make: (f, q) => { const x = buf(.42), v = TRIAD[q], notes = [v[2], v[0] + 12, v[1] + 12, v[2] + 12]; notes.forEach((n, i) => later(x, string(.42, f * 2 ** (n / 12), { bright: .6, damp: .5, t60: .7, pick: .24, soft: true }), i * .011)); return shape(level(biquad(x, 'high', 180, .7), 2), .002, .2, .25, .07); } },
  tuba: { at: 'C2', who: 'bear', make: f => { const x = brass(.34, f, { open: 900, dark: 260, scoop: -50, vib: 0, r: .08 }), y = buf(.34); for (let i = 0; i < y.length; i++) y[i] = Math.sin(2 * Math.PI * f * i / SR) * .5 + Math.sin(4 * Math.PI * f * i / SR) * .35; return add(x, shape(y, .02, .2, .5, .1), .7); } },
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

// ------------------------------------------------------------------ The Runs: three races, a title, two stings
// A step is HALF A BEAT, so the tool's tempo is twice the catalog's bpm. A race is: `count` (the count-in, four ticks), then parts of four bars (16 beats).
// The kick is on every beat and is never dropped; the chords answer on every half. The tunes themselves decide where the track is busy: accents() below.
const thump = () => 'x . x . x . x .', tick = () => '. x . x . x . x', chop = c => `. ${c} . ${c} . ${c} . ${c}`, chop2 = c => `. . . ${c} . . . ${c}`;
const BASS = { two: c => `${LOW[c][0]} . . . ${LOW[c][1]} . . .`, trot: c => `${LOW[c][0]} . ${LOW[c][1]} . ${LOW[c][0]} . ${LOW[c][1]} .`, run: c => `${LOW[c][0]} . ${LOW[c][0]} . ${LOW[c][1]} . ${LOW[c][0]} ${LOW[c][1]}` };
const clop = () => '. o . o . o . o', snap = () => '. . x . . . x .', roll = (c, i) => i % 4 === 3 ? '. x . x . x x/x x/x' : '. x . x . x . x', hurry = (c, i) => i % 2 ? '. x x/x x . x x/x x/x' : '. x . x/x . x . x/x';
/** one part of a race. how: { bass, chords, fox, hat, kick } patterns; the other lanes as they are */
const part = (name, energy, chords, how, lanes) => ({ name, energy, chords, lanes: { ...lanes, tuba: per(chords, how.bass || BASS.two), trike: per(chords, thump), ...(how.uke ? { [how.plink || 'uke']: per(chords, how.uke) } : {}), ...(how.fox ? { fox: per(chords, how.fox) } : {}), ...(how.hat ? { hedgehog: per(chords, how.hat) } : {}) } });
const COUNT = { xylo: 'G5 . G5 . G5 . C6 .', fox: 'o . o . o . o .' };
const KIT = { trike: ['kick-thump', 1], fox: ['snare-brush', .5], raccoon: ['hat-crash', .3], hedgehog: ['shaker-egg', .5] };
const RACES = [
{ // The Trot, in G: a bassoon out for a walk, clip-clop, that remembers half way that it needs to go
  id: 'trot', up: -5, backdrop: 'forest', cuts: { bassoon: [1, 2, 4], whistle: [1, 2, 4] }, gains: { bassoon: .8, whistle: .62, xylo: .6, glock: .4, mbox: .85, uke: .7, tuba: 1.05, pizz: .8 },
  parts: () => {
    const A = 'E5:2 G5:2 E5 D5 C5:2 | D5:2 F5:2 D5 C5 B4:2 | C5:2 E5:2 F5 E5 D5 C5 | D5:2 B4:2 G4:4', A2 = 'E5:2 G5:2 E5 D5 C5:2 | D5:2 F5:2 A5 G5 F5:2 | D5 E5 F5:2 B4 C5 D5:2 | C5:2 G4:2 C5:4';
    const calm = { bass: BASS.two, uke: chop2, fox: clop }, walk = { bass: BASS.two, uke: chop, fox: clop }, trot = { bass: BASS.trot, uke: chop, fox: roll, hat: tick };
    return [
      part('intro', .3, 'C G C G', calm, { bassoon: down8(T(8, 'C5:4 G4:4 | B4:4 G4:4 | C5:2 E5:2 G5:4 | G5:2 F5:2 D5:4')) }),
      part('tune', .5, 'C G C G', walk, { bassoon: down8(T(8, A)) }),
      part('tune again', .65, 'C Dm G C', walk, { whistle: T(8, A2), bassoon: down8(T(8, A2)) }),
      part('lift', .85, 'F C Dm G', trot, { whistle: T(8, 'A5:3 G5 F5:2 A5:2 | G5:3 F5 E5:2 G5:2 | F5:2 E5:2 D5:2 F5:2 | G5:4 B5:2 G5:2') }),
      part('shade', .35, 'C Am F G', calm, { mbox: T(8, 'C5:4 E5:4 | A4:4 C5:4 | F5:4 E5:2 D5:2 | B4:4 D5:4') }),
      part('all together', .9, 'C G C G', trot, { whistle: T(8, A), xylo: up8(T(8, A)) }),
      part('home', 1, 'C Dm G C', trot, { whistle: T(8, 'E5:2 G5:2 E5 D5 C5:2 | D5:2 F5:2 A5 G5 F5:2 | G5 F5 E5 D5 B4 C5 D5:2 | C5:2 G5:2 C6:4'), glock: T(8, '-:8 | -:8 | -:8 | -:4 C6:4') }),
    ];
  },
},
{ // The Dash, in F: everything comes in pairs. A melodica in a hurry, plucked strings on tiptoe in the middle
  id: 'dash', up: 5, backdrop: 'cave', cuts: { melodica: [1, 2, 4], horn: [2, 4] }, gains: { melodica: .55, horn: .5, xylo: .6, pizz: .95, uke: .7, tuba: 1.05, glock: .4 },
  parts: () => {
    const A = 'C5 C5 E5:2 G5 G5 E5:2 | F5 F5 A5:2 C6:2 A5:2 | E5 E5 G5:2 C6 B5 A5 G5 | F5 D5 E5 F5 D5:2 G5:2', A2 = 'C5 C5 E5:2 G5 G5 E5:2 | F5 F5 A5:2 C6:2 A5:2 | G5 A5 B5 G5 D6:2 B5:2 | C6:2 G5:2 C6:2 -:2';
    const B = 'A5:2 C6 A5 F5:2 A5:2 | G5:2 C6 G5 E5:4 | F5:2 A5 F5 D5:2 F5:2 | B5:2 A5:2 G5:4', B2 = 'A5:2 C6 A5 F5:2 C6:2 | B5:2 G5 B5 E5:4 | F5 G5 A5 F5 D5 F5 A5:2 | B5:2 D6:2 G5:2 B5:2';
    const go = { bass: BASS.trot, uke: chop, fox: roll }, light = { bass: BASS.two, uke: chop, fox: clop }, all = { bass: BASS.run, uke: chop, fox: hurry, hat: tick };
    return [
      part('intro', .35, 'C F C G', light, { xylo: T(8, 'C5:2 E5:2 G5:2 E5:2 | F5:2 A5:2 C6:4 | C5:2 E5:2 G5:2 E5:2 | D5:2 F5:2 G5:4') }),
      part('tune', .6, 'C F C G', go, { melodica: T(8, A) }),
      part('tune again', .7, 'C F G C', go, { melodica: T(8, A2), xylo: up8(T(8, A2)) }),
      part('lift', .8, 'F C Dm G', go, { melodica: T(8, B), horn: down8(T(8, 'A5:4 F5:4 | G5:4 E5:4 | F5:4 D5:4 | B5:4 G5:4')) }),
      part('tiptoe', .3, 'Am Em F G', { bass: BASS.two, fox: clop }, { pizz: T(8, 'A4 - C5 - E5 - C5 - | G4 - B4 - E5:2 -:2 | F4 - A4 - C5 - A4 - | G4 B4 D5 F5 G5:2 -:2') }),
      part('not long now', .7, 'G Am G G', go, { melodica: T(8, 'G4 G4 B4:2 G4 G4 D5:2 | A4 A4 C5:2 A4 A4 E5:2 | B4 B4 D5:2 B4 B4 F5:2 | G5 F5 E5 D5 B4 D5 F5 G5') }),
      part('all together', .9, 'C F C G', all, { melodica: T(8, A), xylo: up8(T(8, A)) }),
      part('lift again', 1, 'F Em Dm G', all, { melodica: T(8, B2), xylo: T(8, B2) }),
      part('home', 1, 'C F G C', all, { melodica: T(8, A2), glock: T(8, '-:8 | -:8 | -:8 | -:4 C6:2 -:2') }),
    ];
  },
},
{ // The Sprint, in D: a cornet that has to be somewhere, NOW. In the middle everybody holds it in; then nobody can
  id: 'sprint', up: 2, backdrop: 'cave', cuts: { cornet: [1, 2, 4] }, gains: { cornet: .68, marimba: .95, xylo: .55, glock: .4, uke: .68, tuba: 1.05, pizz: .85 },
  parts: () => {
    const A = 'G5 G5 G5 E5 C5:2 E5:2 | F5 F5 F5 D5 B4:2 D5:2 | E5 F5 G5 A5 G5:2 C6:2 | D6 B5 G5 B5 D5:2 G5:2', A2 = 'G5 G5 G5 E5 C5:2 E5:2 | F5 F5 F5 D5 B4:2 D5:2 | F5 G5 A5 F5 C6 A5 G5 F5 | E5 D5 E5 G5 C5:2 -:2';
    const B = 'A5:2 A5 B5 C6:2 A5:2 | G5:2 G5 A5 B5:2 G5:2 | F5:2 F5 G5 A5:2 F5:2 | D5:2 G5:2 B5:2 D6:2', B2 = 'C6:2 C6 B5 A5:2 C6:2 | B5:2 B5 A5 G5:2 B5:2 | A5 G5 F5 G5 A5 B5 C6 A5 | B5:2 D6:2 G5:2 B5:2';
    const go = { bass: BASS.trot, uke: chop, fox: roll, hat: tick }, all = { bass: BASS.run, uke: chop, fox: hurry, hat: tick }, hush = { bass: BASS.two, fox: clop };
    return [
      part('intro', .45, 'C G C G', { bass: BASS.trot, uke: chop, fox: clop }, { marimba: T(8, 'G5:2 E5:2 C5:2 E5:2 | F5:2 D5:2 B4:2 D5:2 | G5:2 E5:2 C5:2 E5:2 | D5:2 G5:2 B5:4') }),
      part('tune', .7, 'C G C G', go, { cornet: T(8, A) }),
      part('tune again', .8, 'C G F C', go, { cornet: T(8, A2), marimba: T(8, A2) }),
      part('lift', .85, 'F Em Dm G', go, { cornet: T(8, B) }),
      part('higher', .95, 'F G Dm G', all, { cornet: T(8, B2), marimba: T(8, B2) }),
      part('hold it in', .35, 'Am Em Dm G', hush, { marimba: T(8, 'E5 - E5 - A4 - A4 - | E5 D5 B4:2 G4:2 -:2 | F5 - F5 - A4 - A4 - | F5 E5 D5:2 B4:2 -:2') }),
      part('not long now', .6, 'C G Am G', { ...go, fox: clop }, { marimba: T(8, 'C5 C5 D5 D5 E5 E5 F5 F5 | D5 D5 E5 E5 F5 F5 G5 G5 | E5 E5 F5 F5 G5 G5 A5 A5 | B5 A5 G5 F5 G5 A5 B5 D6') }),
      part('here it comes', .9, 'C G C G', all, { cornet: T(8, A), xylo: up8(T(8, A)) }),
      part('lift again', .95, 'F Em Dm G', all, { cornet: T(8, B), marimba: T(8, B) }),
      part('higher again', 1, 'F G Dm G', all, { cornet: T(8, B2), xylo: T(8, B2) }),
      part('home', 1, 'C G F C', all, { cornet: T(8, 'G5 G5 G5 E5 C5:2 E5:2 | F5 F5 F5 D5 B4:2 D5:2 | F5 A5 C6 A5 F5 A5 G5 F5 | E5:2 G5:2 C6:4'), glock: T(8, '-:8 | -:8 | -:8 | -:4 C7:4') }),
    ];
  },
}];

// ---- the track: how hard the tune hits on each half-beat, read off the notes above
const LOUD = { cornet: 1, melodica: 1, whistle: 1, bassoon: .95, marimba: .9, xylo: .85, pizz: .85, mbox: .8 }, SCALE = [0, 2, 4, 5, 7, 9, 11], CHORDS = { C: [0, 4, 7], F: [5, 9, 0], G: [7, 11, 2], Am: [9, 0, 4], Dm: [2, 5, 9], Em: [4, 7, 11] };
function track(race, S) {
  const parts = race.parts(), raw = [], tune = [], sections = [], chords = []; let beat = 0;
  for (const p of parts) {
    const L = Object.fromEntries(Object.entries(p.lanes).map(([w, l]) => [w, l.split(/[\s|]+/).filter(Boolean)])), lead = Object.keys(LOUD).find(w => L[w]), n = L.trike.length, hit = (w, i) => !!(L[w] && L[w][i] && L[w][i] !== '.');
    for (let i = 0; i < n; i++) {
      let a = 0, m = 0; if (hit(lead, i)) { const [t, len] = L[lead][i].split('*'); a += .3 * LOUD[lead] + .075 * Math.min(4, +len || 1); m = midi(t) + race.up; }
      for (const w of Object.keys(LOUD)) if (w !== lead && hit(w, i)) a += .1; if (hit('glock', i)) a += .1; if (hit('horn', i)) a += .1;
      a += .12 * hit('trike', i) + .08 * hit('tuba', i) + .04 * hit('uke', i) + (hit('fox', i) ? L.fox[i].includes('/') ? .09 : .04 : 0) + (i % 8 === 0 ? .1 : i % 4 === 0 ? .05 : 0);
      raw.push(a * (.6 + .4 * p.energy)); tune.push(m);
    }
    p.chords.split(' ').forEach(c => chords.push(CHORDS[c].map(k => (k + race.up + 24) % 12))); sections.push({ from: beat, to: beat + n / 2, energy: p.energy, name: p.name }); beat += n / 2;
  }
  if (beat !== S.beats) throw new Error(`${race.id}: ${beat} beats, the catalog says ${S.beats}`);
  const top = Math.max(...raw); return { id: race.id, bpm: S.bpm, beats: S.beats, accents: raw.map(a => +(a / top).toFixed(2)), sections, key: (race.up + 24) % 12, chords, tune };
}

const { SONGS, RACE } = await import('../js/core/catalog.js'), TRACKS = {};
for (const r of RACES) TRACKS[r.id] = track(r, SONGS[r.id]);
writeFileSync(new URL('../js/audio/tracks.js', here), `// Written by dev/audio-make-songs.mjs, together with songs/*.scraggle: do not edit by hand. Plain data, no DOM.
// accents: how hard the tune hits on each HALF-beat (0..1), read off its own notes. sections: its parts, in beats. Beat 0 comes RACE.countIn beats into the song file.
// Beyond the contract, for the sounds that play along: key (semitones above C), chords (the pitch classes of each bar), tune (the tune's own note on each half-beat, MIDI, 0 none).
export const TRACKS = {\n${Object.values(TRACKS).map(t => `  ${t.id}: { id: '${t.id}', bpm: ${t.bpm}, beats: ${t.beats}, key: ${t.key},\n    sections: ${JSON.stringify(t.sections).replace(/"(\w+)":/g, '$1: ').replace(/"/g, "'")},\n    chords: ${JSON.stringify(t.chords)},\n    accents: ${JSON.stringify(t.accents)},\n    tune: ${JSON.stringify(t.tune)} },`).join('\n')}\n};\n`);

const raceBand = r => { const S = SONGS[r.id], ps = r.parts(), parts = {}, order = [], had = new Map(); const add = (n, lanes) => { const k = JSON.stringify(lanes); if (!had.has(k)) { had.set(k, n); parts[n] = lanes; } order.push(had.get(k)); }; if (RACE.countIn !== 4) throw new Error('the count-in is written for four beats'); add('count', COUNT); ps.forEach((p, i) => add('p' + (i + 1), p.lanes)); return { file: r.id, tempo: S.bpm * 2, up: r.up, backdrop: r.backdrop, drop: ['fox'], cuts: r.cuts, gains: r.gains, sounds: KIT, parts, order }; };
const OTHERS = [
{ // The title, in G: the same bassoon, off to the toilet with its nose in the air, and everybody after it
  file: 'title-theruns', tempo: 232, up: -5, backdrop: 'forest', drop: ['fox'], cuts: { bassoon: [1, 2, 4], whistle: [1, 2, 4], horn: [2, 4] }, gains: { bassoon: .82, whistle: .6, horn: .5, xylo: .6, uke: .75, tuba: 1.05 }, sounds: KIT,
  parts: (() => {
    const A = 'C G Am F C G F C', B = 'F C G Am F C Dm G', t = 'G5:2 E5 G5 C6:2 G5:2 | F5 E5 D5 F5 B4:4 | C5:2 E5 C5 A5:2 G5:2 | F5:2 A5 G5 F5:4 | E5:2 G5 E5 C5:2 E5:2 | D5 E5 F5 D5 G5:2 B4:2 | A5 G5 F5 E5 F5 E5 D5:2 | C5:2 G5:2 C5:2 -:2';
    const lift = 'C6:3 B5 A5:2 F5:2 | G5:3 A5 G5:2 E5:2 | D5:2 G5:2 B5:2 D6:2 | C6:4 A5:4 | C6:3 B5 A5:2 F5:2 | G5:2 C6 G5 E5:4 | F5 E5 D5 E5 F5 G5 A5:2 | B5:2 A5:2 G5:4', kit = (ch, b, f) => ({ tuba: per(ch, b), uke: per(ch, chop), trike: per(ch, thump), fox: per(ch, f) });
    return { ...sec('a', 8, 4, { bassoon: down8(T(8, t)), ...kit(A, BASS.two, clop) }), ...sec('b', 8, 4, { whistle: T(8, t), bassoon: down8(T(8, t)), ...kit(A, BASS.two, roll) }), ...sec('lift', 8, 4, { whistle: T(8, lift), ...kit(B, BASS.trot, roll), horn: down8(T(8, 'A5:4 F5:4 | G5:4 E5:4 | B5:4 G5:4 | A5:4 E5:4 | A5:4 F5:4 | G5:4 E5:4 | F5:4 D5:4 | B5:4 G5:4')) }), ...sec('patter', 8, 4, { xylo: T(8, 'C6 - G5 - E5 - G5 - | B5 - G5 - D5:2 -:2 | C6 - A5 - E5 - A5 - | A5 F5 C5 F5 A5:2 -:2 | C6 - G5 - E5 - G5 - | B5 - G5 - D5:2 -:2 | A5 G5 F5 G5 A5 B5 C6 A5 | G5:2 E5:2 C5:2 -:2'), tuba: per(A, BASS.two), trike: per(A, thump), fox: per(A, clop) }) };
  })(),
  order: ['a1', 'a2', 'b1', 'b2', 'lift1', 'lift2', 'patter1', 'patter2', 'lift1', 'lift2', 'b1', 'b2'],
},
{ // Made it: the cornet, out of breath and very pleased
  file: 'sting-won', tempo: 300, up: 0, backdrop: 'forest', drop: ['fox'], cuts: { cornet: [1, 2, 4] }, gains: { cornet: .85, glock: .45, tuba: 1.1, uke: .7 }, sounds: KIT,
  parts: { all: { cornet: T(8, 'G4 C5 E5 G5 E5:2 G5:2 | A5 G5 F5 A5 C6:2 A5:2 | B5 A5 G5 B5 D6:2 B5:2 | C6:2 E5 G5 C6:4'), tuba: per('C F G C', BASS.trot), uke: per('C F G C', chop), trike: 'x . x . x . x . | x . x . x . x . | x . x . x . x . | x . x . x . . .', fox: '. x . x . x . x | . x . x . x . x | . x . x/x x/x x/x x/x x/x | x . x . x . . .', glock: T(8, '-:8 | -:8 | -:8 | -:4 C7:4') } }, order: ['all'],
},
{ // Too late: the bassoon goes downstairs, sits down in it, and gives a small brave cadence
  file: 'sting-lost', tempo: 224, up: 0, backdrop: 'forest', drop: ['fox'], cuts: { bassoon: [1, 2, 4] }, gains: { bassoon: .85, uke: .7, tuba: 1.15 }, sounds: KIT,
  parts: { all: { bassoon: T(8, 'C5:2 B4:2 A4:2 G4:2 | F4:2 Ab4:2 G4:4 | E4 F4 D4 B3 C4:4'), tuba: 'C3 . . . E3 . . . | F2 . . . C3 . . . | G2 . . . C2 . C2 .', uke: '. . C . . . C . | . . Fm . . . C . | . . G . . . C .', fox: '. . x . . . x . | . . x . . . x . | . . x . x . x .' } }, order: ['all'],
}];
if (process.argv.includes('--tracks')) for (const t of Object.values(TRACKS)) { console.log(t.id, t.bpm, t.beats); for (const s of t.sections) console.log('  ', s.name.padEnd(14), s.energy, Array.from({ length: 4 }, (_, b) => t.accents.slice(2 * s.from + 8 * b, 2 * s.from + 8 * b + 8).map(a => '.123456789#'[Math.floor(a * 10)]).join('')).join(' | ')); }
else for (const t of [...RACES.map(raceBand), ...OTHERS]) if (!only.length || only.includes(t.file)) await band(t);
