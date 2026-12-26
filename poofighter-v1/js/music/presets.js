// Copied from Scraggle Band (music/b20261224/js/audio/presets.js). Same presets; the
// Poofighter extras are at the end.
// Pure data, no Web Audio here, so it is safe to import anywhere (node included).
//
// Everything melodic lives in C major pentatonic (C D E G A). A preset's `root` is a MIDI note
// that is itself in that scale, and note.pitch walks the pentatonic ladder from there, so any
// combination of presets sounds fine together.

export const PENTA = [0, 2, 4, 7, 9];

export const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

/** Semitone offset from `rootMidi` after walking `n` rungs of the C pentatonic ladder. */
export function ladderSemis(n, rootMidi = 60) {
  n = Math.round(Number(n) || 0);
  const pc = ((rootMidi % 12) + 12) % 12;
  let deg = PENTA.indexOf(pc);
  if (deg < 0) deg = 0;
  const base = rootMidi - PENTA[deg];
  const idx = deg + n;
  const oct = Math.floor(idx / 5);
  return base + 12 * oct + PENTA[idx - oct * 5] - rootMidi;
}

/** fx.pitch -2..+2: octave down, fifth down, normal, fifth up, octave up. */
export function fxRatio(level) {
  switch (Math.max(-2, Math.min(2, Math.round(Number(level) || 0)))) {
    case -2: return 0.5;
    case -1: return Math.pow(2, -7 / 12);
    case 1: return Math.pow(2, 7 / 12);
    case 2: return 2;
    default: return 1;
  }
}

export const CHARACTER_FAMILY = {
  fox: 'snare', trike: 'kick', raccoon: 'hat', hedgehog: 'shaker', bear: 'bass', frog: 'pluck',
  owl: 'flute', trex: 'keytar', witch: 'bubble', bat: 'theremin', snail: 'bell', moose: 'organ',
  cat: 'meow',
};

export const PRESETS = {};
export const FAMILIES = {
  snare: [], kick: [], hat: [], shaker: [], bass: [], pluck: [], flute: [], keytar: [],
  bubble: [], theremin: [], bell: [], organ: [], meow: [],
};

function def(id, engine, spec) {
  const family = id.slice(0, id.indexOf('-'));
  PRESETS[id] = { ...spec, id, family, engine };
  FAMILIES[family].push(id);
}

// Shorthand for drum layers.
const osc = (wave, f, a, d, gain = 1, extra) => ({ src: 'osc', wave, f, a, d, gain, ...extra });
const noi = (filters, a, d, gain = 1, extra) => ({ src: 'noise', filters, a, d, gain, ...extra });

/* ------------------------------------------------------------------ drums */
// f: [startHz, endHz, sweepSeconds] or a fixed number. a = attack seconds, d = time to fade (T60).

// fox: snare drum
def('snare-pop', 'drum', { vol: 0.56, layers: [
  osc('triangle', [260, 185, 0.035], 0.002, 0.13, 0.7),
  noi([['highpass', 1400], ['lowpass', 7500]], 0.002, 0.17, 0.8),
] });
def('snare-fat', 'drum', { vol: 0.623, layers: [
  osc('triangle', [215, 150, 0.05], 0.002, 0.2, 0.8),
  osc('sine', [330, 280, 0.03], 0.002, 0.09, 0.3),
  noi([['bandpass', 2400, 0.8], ['lowpass', 6000]], 0.002, 0.3, 0.9),
] });
def('snare-tok', 'drum', { vol: 0.446, tuned: true, root: 67, layers: [
  osc('sine', 784, 0.002, 0.08, 0.7),
  osc('triangle', 1175, 0.002, 0.05, 0.3),
  noi([['bandpass', 1800, 2]], 0.001, 0.02, 0.5),
] });
def('snare-clap', 'drum', { vol: 1.004, layers: [
  noi([['bandpass', 1250, 1.3], ['highpass', 600]], 0.001, 0.22, 1, { bursts: [0, 0.012, 0.025] }),
  noi([['bandpass', 2600, 1]], 0.002, 0.08, 0.3),
] });
def('snare-brush', 'drum', { vol: 0.374, layers: [
  noi([['bandpass', 3200, 0.6], ['lowpass', 8000]], 0.035, 0.22, 0.8),
  osc('triangle', [200, 170, 0.03], 0.004, 0.07, 0.25),
] });

// trike: big bass drum
def('kick-boom', 'drum', { vol: 0.78, layers: [
  osc('sine', [150, 50, 0.09], 0.004, 0.55, 1),
  osc('sine', [330, 110, 0.06], 0.003, 0.14, 0.35),
  noi([['lowpass', 900]], 0.002, 0.04, 0.25),
] });
def('kick-thump', 'drum', { vol: 0.847, layers: [
  osc('sine', [190, 62, 0.05], 0.003, 0.24, 1),
  osc('triangle', [380, 124, 0.04], 0.002, 0.08, 0.3),
  noi([['lowpass', 1500]], 0.002, 0.02, 0.2),
] });
def('kick-tom', 'drum', { vol: 0.689, tuned: true, root: 55, layers: [
  osc('sine', [196, 98, 0.14], 0.004, 0.42, 1),
  osc('triangle', [196, 98, 0.14], 0.003, 0.2, 0.25),
  noi([['lowpass', 2000]], 0.002, 0.03, 0.15),
] });
def('kick-boing', 'drum', { vol: 0.75, layers: [
  osc('sine', [82, 172, 0.13], 0.004, 0.4, 1, { wob: { rate: 16, cents: 60 } }),
  osc('triangle', [164, 344, 0.13], 0.004, 0.25, 0.2),
] });
def('kick-stomp', 'drum', { vol: 0.726, layers: [
  osc('sine', [120, 38, 0.16], 0.006, 0.75, 1),
  osc('sine', [240, 76, 0.1], 0.004, 0.2, 0.4),
  noi([['lowpass', 320]], 0.006, 0.35, 0.9),
  noi([['lowpass', 1800]], 0.002, 0.03, 0.2),
] });

// raccoon: cymbals
def('hat-tss', 'drum', { vol: 0.362, layers: [
  noi([['highpass', 5000], ['lowpass', 9000]], 0.002, 0.07, 1),
] });
def('hat-shh', 'drum', { vol: 0.234, layers: [
  noi([['highpass', 4500], ['lowpass', 8500]], 0.003, 0.38, 1),
] });
def('hat-crash', 'drum', { vol: 0.163, layers: [
  noi([['highpass', 2600], ['lowpass', 8000]], 0.004, 1.2, 1),
  noi([['bandpass', 4200, 3]], 0.004, 0.5, 0.4),
] });
def('hat-ting', 'drum', { vol: 0.177, tuned: true, root: 60, layers: [
  osc('sine', 1046.5, 0.002, 0.7, 0.6),
  osc('sine', 1568, 0.002, 0.45, 0.3),
  osc('sine', 2637, 0.002, 0.2, 0.1),
  noi([['highpass', 4000], ['lowpass', 8000]], 0.001, 0.02, 0.15),
] });
def('hat-zip', 'drum', { vol: 1.4, layers: [
  noi([['bandpass', 1800, 2.5]], 0.004, 0.12, 1, { sweep: [7500, 0.09] }),
] });

// hedgehog: maracas
def('shaker-maraca', 'drum', { vol: 0.62, layers: [
  noi([['bandpass', 4800, 1], ['highpass', 2500], ['lowpass', 9000]], 0.016, 0.085, 1),
] });
def('shaker-twice', 'drum', { vol: 0.68, layers: [
  noi([['bandpass', 5000, 1.2], ['lowpass', 9000]], 0.012, 0.06, 1),
  noi([['bandpass', 5000, 1.2], ['lowpass', 9000]], 0.012, 0.06, 0.7, { atCell: 0.5 }),
] });
def('shaker-egg', 'drum', { vol: 0.49, layers: [
  noi([['bandpass', 3000, 0.8]], 0.03, 0.13, 1),
] });
def('shaker-tamb', 'drum', { vol: 0.667, layers: [
  noi([['bandpass', 6000, 2.2]], 0.002, 0.25, 0.8),
  noi([['bandpass', 8200, 4]], 0.002, 0.3, 0.4),
  noi([['highpass', 3000], ['lowpass', 8000]], 0.002, 0.05, 0.5),
] });
def('shaker-guiro', 'drum', { vol: 0.316, layers: [
  noi([['bandpass', 2700, 2.5]], 0.01, 0.06, 1, { hold: 0.13, am: { from: 28, to: 55, depth: 0.9 } }),
] });

/* ------------------------------------------------------------- tone engine */
// oscs: [type, ratio, gain, detuneCents, partialFade]   amp.s > 0 means the note is held for a
// share of the step (gateSteps) and then released; otherwise it is a struck sound fading over amp.d.
// Low-pass `q` is resonance in dB (Web Audio convention); band-pass q is a plain Q.

// bear: tuba
def('bass-tuba', 'tone', { root: 48, vol: 0.5,
  oscs: [['sawtooth', 1, 0.6], ['sine', 0.5, 0.3]],
  filter: { mult: 3, min: 250, max: 1400, q: 1, env: 1.8, envA: 0.04, envD: 0.25 },
  amp: { a: 0.03, d: 0.25, s: 0.8, r: 0.12, gateSteps: 0.85, gateMin: 0.16, gateMax: 0.6 } });
def('bass-pluck', 'tone', { root: 48, vol: 0.779, track: 0.3,
  oscs: [['triangle', 1, 0.8], ['sine', 2, 0.2, 0, 0.25]],
  filter: { mult: 5, max: 1800, q: 0, env: 2, envD: 0.12 },
  amp: { a: 0.005, d: 0.6 } });
def('bass-synth', 'tone', { root: 48, vol: 0.579,
  oscs: [['square', 1, 0.4], ['sawtooth', 1, 0.3, 6]],
  filter: { mult: 1.6, max: 1200, q: 6, env: 5, envD: 0.16 },
  amp: { a: 0.006, d: 0.45 } });
def('bass-boing', 'tone', { root: 48, vol: 0.6,
  oscs: [['sine', 1, 0.8], ['triangle', 1, 0.25]],
  glide: { cents: 1200, time: 0.07 },
  vib: { rate: 8, cents: 45, delay: 0.05, fade: 0.05 },
  amp: { a: 0.005, d: 0.55 } });
def('bass-wub', 'tone', { root: 48, vol: 0.417,
  oscs: [['sawtooth', 1, 0.5], ['square', 0.5, 0.25]],
  filter: { mult: 2.2, max: 900, q: 8, lfo: { perCell: 2, cents: 1300 } },
  amp: { a: 0.012, d: 0.1, s: 0.9, r: 0.08, gateSteps: 0.9, gateMin: 0.15, gateMax: 0.7 } });

// frog: banjo. The 'ks' engine renders a plucked string (Karplus-Strong) into a buffer.
def('pluck-banjo', 'ks', { root: 60, vol: 0.445, bright: 0.9, damp: 0.3, t60: 0.9, pick: 0.18,
  body: [['highpass', 200, 0], ['peaking', 1100, 1.2, 6], ['lowpass', 6500, 0]] });
def('pluck-uke', 'ks', { root: 60, vol: 0.488, bright: 0.45, damp: 0.5, t60: 0.8, pick: 0.3,
  body: [['highpass', 150, 0], ['peaking', 420, 1.2, 4], ['lowpass', 5000, 0]] });
def('pluck-harp', 'ks', { root: 60, vol: 0.337, bright: 0.28, damp: 0.45, t60: 2.2, pick: 0.5,
  body: [['highpass', 120, 0], ['lowpass', 4500, 0]] });
def('pluck-boing', 'tone', { root: 60, vol: 1.75,
  oscs: [['sawtooth', 1, 0.6]],
  filter: { type: 'bandpass', mult: 2.5, max: 2500, q: 5, lfo: { rate: 7, cents: 1100 } },
  vib: { rate: 7, cents: 35, delay: 0, fade: 0.02 },
  amp: { a: 0.004, d: 0.7 } });
def('pluck-pizz', 'tone', { root: 60, vol: 0.8,
  oscs: [['triangle', 1, 0.7], ['sawtooth', 1, 0.25]],
  filter: { mult: 2, max: 3000, q: 2, env: 3, envD: 0.08 },
  amp: { a: 0.003, d: 0.25 } });

// owl: flute
def('flute-toot', 'tone', { root: 72, vol: 0.147,
  oscs: [['sine', 1, 0.8], ['triangle', 1, 0.25], ['sine', 2, 0.1]],
  noise: { gain: 0.12, mult: 3, max: 5000, q: 1.5, a: 0.01, d: 0.08, s: 0.25, r: 0.08 },
  vib: { rate: 5.2, cents: 14, delay: 0.12, fade: 0.12 },
  amp: { a: 0.035, d: 0.2, s: 0.8, r: 0.1, gateSteps: 0.8, gateMin: 0.14, gateMax: 0.55 } });
def('flute-pan', 'tone', { root: 72, vol: 0.315,
  oscs: [['triangle', 1, 0.7], ['sine', 3, 0.06]],
  noise: { gain: 0.9, mult: 1, max: 4000, q: 4, a: 0.008, d: 0.12, s: 0.3, r: 0.1 },
  amp: { a: 0.02, d: 0.25, s: 0.35, r: 0.12, gateSteps: 0.6, gateMin: 0.12, gateMax: 0.4 } });
def('flute-ocarina', 'tone', { root: 72, vol: 0.157,
  oscs: [['sine', 1, 0.9], ['sine', 2, 0.08], ['sine', 3, 0.04]],
  noise: { gain: 0.04, mult: 2, max: 4000, q: 1, a: 0.01, d: 0.06, s: 0.3, r: 0.06 },
  glide: { cents: -60, time: 0.04 },
  amp: { a: 0.025, d: 0.2, s: 0.85, r: 0.08, gateSteps: 0.8, gateMin: 0.14, gateMax: 0.55 } });
def('flute-whistle', 'tone', { root: 72, vol: 0.146,
  oscs: [['sine', 1, 0.9], ['sine', 2, 0.03]],
  noise: { gain: 0.05, mult: 2, max: 4500, q: 2, a: 0.02, d: 0.1, s: 0.5, r: 0.08 },
  glide: { cents: -220, time: 0.07 },
  vib: { rate: 6, cents: 25, delay: 0.1, fade: 0.1 },
  amp: { a: 0.03, d: 0.2, s: 0.9, r: 0.09, gateSteps: 0.85, gateMin: 0.16, gateMax: 0.6 } });
def('flute-recorder', 'tone', { root: 72, vol: 0.171,
  oscs: [['square', 1, 0.28], ['sine', 1, 0.5]],
  filter: { mult: 4, max: 3200, q: 0 },
  noise: { gain: 0.15, mult: 3, max: 5000, q: 1, a: 0.003, d: 0.05, s: 0.05, r: 0.05 },
  amp: { a: 0.02, d: 0.2, s: 0.85, r: 0.07, gateSteps: 0.8, gateMin: 0.14, gateMax: 0.55 } });
def('flute-bottle', 'tone', { root: 72, vol: 0.402,
  oscs: [['sine', 1, 0.35]],
  noise: { gain: 2.5, mult: 1, max: 4000, q: 25, a: 0.04, d: 0.3, s: 0.6, r: 0.2 },
  amp: { a: 0.05, d: 0.3, s: 0.6, r: 0.2, gateSteps: 0.8, gateMin: 0.16, gateMax: 0.55 } });

// trex: keytar
def('keytar-lead', 'tone', { root: 60, vol: 0.444,
  oscs: [['sawtooth', 1, 0.4, -7], ['sawtooth', 1, 0.4, 7], ['square', 0.5, 0.2]],
  filter: { mult: 5, max: 3800, q: 1.5, env: 2, envD: 0.25 },
  vib: { rate: 5.5, cents: 10, delay: 0.15, fade: 0.1 },
  amp: { a: 0.008, d: 0.3, s: 0.6, r: 0.1, gateSteps: 0.8, gateMin: 0.12, gateMax: 0.5 } });
def('keytar-chip', 'tone', { root: 60, vol: 0.456,
  oscs: [['pulse', 1, 0.5]],
  filter: { hz: 3200, q: 0 },
  amp: { a: 0.003, d: 0.05, s: 0.7, r: 0.03, gateSteps: 0.6, gateMin: 0.08, gateMax: 0.3 } });
def('keytar-wow', 'tone', { root: 60, vol: 0.273,
  oscs: [['sawtooth', 1, 0.6]],
  filter: { mult: 1.2, max: 3400, q: 9, env: 6, envA: 0.09, envD: 0.3, envS: 2 },
  amp: { a: 0.01, d: 0.2, s: 0.8, r: 0.12, gateSteps: 0.85, gateMin: 0.16, gateMax: 0.55 } });
def('keytar-epiano', 'tone', { root: 60, vol: 0.5, track: 0.3,
  oscs: [['sine', 1, 0.8], ['sine', 4, 0.1, 0, 0.12]],
  fm: { ratio: 1, index: 1.6, d: 0.5, s: 0.15 },
  amp: { a: 0.004, d: 1.0 } });
def('keytar-brass', 'tone', { root: 60, vol: 0.419,
  oscs: [['sawtooth', 1, 0.4, -5], ['sawtooth', 1, 0.4, 5]],
  filter: { mult: 1.5, max: 3400, q: 1, env: 4, envA: 0.07, envD: 0.4, envS: 2.5 },
  amp: { a: 0.04, d: 0.3, s: 0.8, r: 0.12, gateSteps: 0.85, gateMin: 0.16, gateMax: 0.55 } });
def('keytar-coin', 'tone', { root: 60, vol: 0.682,
  oscs: [['pulse', 1, 0.5]],
  filter: { hz: 3500, q: 0 },
  seq: [[0.07, 1200]],
  amp: { a: 0.003, d: 0.5 } });

// bat: theremin. glide.slide = start from the last note this instrument played.
def('theremin-ooo', 'tone', { root: 72, vol: 0.148,
  oscs: [['sine', 1, 0.8], ['sine', 2, 0.06], ['triangle', 1, 0.1]],
  glide: { cents: -300, time: 0.09, slide: true },
  vib: { rate: 5.8, cents: 35, delay: 0.08, fade: 0.15 },
  amp: { a: 0.05, d: 0.2, s: 0.9, r: 0.15, gateSteps: 0.95, gateMin: 0.2, gateMax: 0.7 } });
def('theremin-ghost', 'tone', { root: 72, vol: 0.184,
  oscs: [['sine', 1, 0.6], ['sine', 1, 0.4, 7]],
  noise: { gain: 0.35, mult: 1, max: 3000, q: 8, a: 0.1, d: 0.3, s: 0.6, r: 0.3 },
  glide: { cents: -500, time: 0.25, slide: true },
  vib: { rate: 4, cents: 70, delay: 0, fade: 0.1 },
  amp: { a: 0.12, d: 0.2, s: 1, r: 0.3, gateSteps: 0.95, gateMin: 0.25, gateMax: 0.8 } });
def('theremin-saw', 'tone', { root: 72, vol: 0.175,
  oscs: [['sine', 1, 0.7], ['sine', 2, 0.2], ['sine', 3, 0.08]],
  glide: { cents: -200, time: 0.14, slide: true },
  vib: { rate: 6.5, cents: 45, delay: 0.05, fade: 0.1 },
  amp: { a: 0.06, d: 0.9, s: 0.5, r: 0.35, gateSteps: 0.95, gateMin: 0.2, gateMax: 0.7 } });
def('theremin-whoop', 'tone', { root: 72, vol: 0.173,
  oscs: [['sine', 1, 0.7], ['triangle', 1, 0.15]],
  noise: { gain: 0.08, mult: 2, max: 4500, q: 2, a: 0.02, d: 0.1, s: 0.5, r: 0.06 },
  glide: { cents: -1200, gate: 0.8, lin: true },
  amp: { a: 0.03, d: 0.2, s: 0.9, r: 0.06, gateSteps: 0.9, gateMin: 0.18, gateMax: 0.5 } });
def('theremin-drop', 'tone', { root: 72, vol: 0.139,
  oscs: [['sine', 1, 0.7], ['triangle', 1, 0.15]],
  glide: { cents: 1200, gate: 0.9, lin: true },
  vib: { rate: 7, cents: 20, delay: 0.1, fade: 0.1 },
  amp: { a: 0.02, d: 0.2, s: 0.9, r: 0.08, gateSteps: 0.9, gateMin: 0.18, gateMax: 0.5 } });
def('theremin-ufo', 'tone', { root: 72, vol: 0.201,
  oscs: [['sine', 1, 0.6], ['triangle', 2, 0.08]],
  vib: { rate: 11, cents: 120, delay: 0, fade: 0.02 },
  amp: { a: 0.02, d: 0.2, s: 0.9, r: 0.15, gateSteps: 0.9, gateMin: 0.2, gateMax: 0.6 } });

// snail: xylophone
def('bell-xylo', 'tone', { root: 72, vol: 0.536, track: 0.5,
  oscs: [['sine', 1, 0.8], ['sine', 3, 0.25, 0, 0.12]],
  noise: { gain: 0.25, hz: 2500, q: 1, a: 0.001, d: 0.03 },
  amp: { a: 0.002, d: 0.45 } });
def('bell-glock', 'tone', { root: 72, vol: 0.268, track: 0.4,
  oscs: [['sine', 1, 0.7], ['sine', 2.756, 0.18, 0, 0.5], ['sine', 5.404, 0.05, 0, 0.2]],
  amp: { a: 0.002, d: 1.4 } });
def('bell-marimba', 'tone', { root: 60, vol: 0.589, track: 0.5,
  oscs: [['sine', 1, 0.9], ['sine', 4, 0.12, 0, 0.1], ['sine', 10, 0.03, 0, 0.04]],
  noise: { gain: 0.2, hz: 900, q: 1, a: 0.001, d: 0.03 },
  amp: { a: 0.003, d: 0.7 } });
def('bell-kalimba', 'tone', { root: 60, vol: 0.576, track: 0.4,
  oscs: [['sine', 1, 0.85], ['sine', 5.9, 0.1, 0, 0.08]],
  fm: { ratio: 2, index: 0.5, d: 0.2, s: 0 },
  amp: { a: 0.003, d: 0.9 } });
def('bell-musicbox', 'tone', { root: 72, vol: 0.253, track: 0.4,
  oscs: [['sine', 1, 0.7], ['sine', 2, 0.15, 0, 0.6]],
  fm: { ratio: 7, index: 0.35, d: 0.12, s: 0 },
  amp: { a: 0.002, d: 1.6 } });
def('bell-chime', 'tone', { root: 60, vol: 0.259, track: 0.3,
  oscs: [['sine', 1, 0.8]],
  fm: { ratio: 3.5, index: 1.2, d: 0.8, s: 0.05 },
  amp: { a: 0.003, d: 2.0 } });

// moose: accordion
def('organ-squeeze', 'tone', { root: 60, vol: 0.444,
  oscs: [['sawtooth', 1, 0.3, 9], ['sawtooth', 1, 0.3, -9], ['square', 2, 0.07], ['sawtooth', 0.5, 0.15]],
  filter: { mult: 6, max: 3400, q: 0 },
  amp: { a: 0.03, d: 0.1, s: 0.9, r: 0.09, gateSteps: 0.92, gateMin: 0.15, gateMax: 0.8 } });
def('organ-pipe', 'tone', { root: 60, vol: 0.258,
  oscs: [['sine', 1, 0.5], ['sine', 2, 0.3], ['sine', 3, 0.12], ['sine', 4, 0.1], ['sine', 0.5, 0.3]],
  noise: { gain: 0.05, mult: 4, max: 4500, q: 1, a: 0.004, d: 0.05, s: 0.1, r: 0.05 },
  amp: { a: 0.025, d: 0.1, s: 1, r: 0.12, gateSteps: 0.92, gateMin: 0.15, gateMax: 0.8 } });
def('organ-toot', 'tone', { root: 60, vol: 0.352,
  oscs: [['square', 1, 0.3], ['sawtooth', 1, 0.2]],
  filter: { mult: 5, max: 3000, q: 2 },
  glide: { cents: -40, time: 0.05 },
  vib: { rate: 5.5, cents: 12, delay: 0.1, fade: 0.1 },
  amp: { a: 0.02, d: 0.15, s: 0.85, r: 0.06, gateSteps: 0.85, gateMin: 0.14, gateMax: 0.6 } });
def('organ-circus', 'tone', { root: 60, vol: 0.357,
  oscs: [['sine', 1, 0.6], ['triangle', 2, 0.2], ['sine', 3, 0.05]],
  noise: { gain: 0.2, hz: 4000, q: 0.8, a: 0.005, d: 0.1, s: 0.3, r: 0.06 },
  vib: { rate: 6, cents: 8, delay: 0.05, fade: 0.1 },
  amp: { a: 0.015, d: 0.1, s: 0.9, r: 0.08, gateSteps: 0.7, gateMin: 0.12, gateMax: 0.5 } });
def('organ-wheeze', 'tone', { root: 60, vol: 0.687,
  oscs: [['sawtooth', 1, 0.25], ['sawtooth', 1.4983, 0.14], ['sawtooth', 0.5, 0.2]],
  filter: { mult: 4, max: 2800, q: 1 },
  amp: { a: 0.06, d: 0.1, s: 0.9, r: 0.2, gateSteps: 0.95, gateMin: 0.2, gateMax: 0.8 } });

/* ---------------------------------------------------------- witch: bubbles */
// blip.pts: [[seconds, multipleOfNoteFrequency], ...] swept exponentially.
def('bubble-bloop', 'bubble', { root: 60, vol: 0.6, blips: [
  { pts: [[0, 1], [0.07, 2.4]], a: 0.005, d: 0.14 },
  { at: 0.1, pts: [[0, 1.5], [0.05, 3.2]], a: 0.004, d: 0.09, gain: 0.45 },
] });
def('bubble-gloop', 'bubble', { root: 48, vol: 0.674, lp: 2500, blips: [
  { pts: [[0, 1.5], [0.05, 1], [0.2, 3]], a: 0.01, d: 0.3 },
  { at: 0.16, pts: [[0, 2], [0.06, 4]], a: 0.005, d: 0.1, gain: 0.3 },
] });
def('bubble-boil', 'bubble', { root: 60, vol: 0.357, random: 5 });
def('bubble-slurp', 'bubble', { root: 60, vol: 0.672,
  slurp: { q: 9, pts: [[0, 1.5], [0.22, 7]], a: 0.04, d: 0.2, gain: 3 },
  blips: [{ pts: [[0, 0.8], [0.22, 3]], a: 0.04, d: 0.2, gain: 0.5 }] });
def('bubble-pew', 'bubble', { root: 60, vol: 0.561, lp: 3500, blips: [
  { type: 'triangle', pts: [[0, 4], [0.17, 1]], a: 0.004, d: 0.24 },
] });
def('bubble-drip', 'bubble', { root: 72, vol: 0.642, blips: [
  { pts: [[0, 1.5], [0.03, 2.25]], a: 0.003, d: 0.07 },
  { at: 0.12, pts: [[0, 2], [0.03, 3]], a: 0.003, d: 0.06, gain: 0.3 },
] });
// 'vocal' engine: a buzzy source through moving formant filters. Fractions of `dur` in the pts.
def('bubble-burp', 'vocal', { root: 36, vol: 1.49, dur: 0.32, lp: 2500,
  src: [['sawtooth', 1, 0.7]],
  pitch: [[0, 300], [0.3, 0], [1, -500]],
  formants: [{ pts: [[0, 700], [1, 350]], q: 4, gain: 1 }, { pts: [[0, 1200], [1, 750]], q: 5, gain: 0.6 }],
  flutter: { rate: 32, depth: 0.7 },
  amp: [[0, 0], [0.08, 1], [0.6, 0.8], [1, 0]] });

/* -------------------------------------------------------------- cat: meow */
def('meow-mew', 'vocal', { root: 67, vol: 0.56, dur: 0.42, breath: 0.03,
  src: [['sawtooth', 1, 0.7]],
  pitch: [[0, -250], [0.3, 120], [0.6, 60], [1, -450]],
  formants: [
    { pts: [[0, 350], [0.3, 950], [0.65, 800], [1, 450]], q: 5, gain: 1 },
    { pts: [[0, 2300], [0.3, 1900], [0.65, 1300], [1, 900]], q: 7, gain: 0.7 },
    { pts: [[0, 3200], [1, 3000]], q: 8, gain: 0.12 },
  ],
  vib: { rate: 6, cents: 12, delay: 0.2 },
  amp: [[0, 0], [0.12, 0.5], [0.35, 1], [0.7, 0.7], [1, 0]] });
def('meow-kitten', 'vocal', { root: 72, vol: 0.607, dur: 0.22, breath: 0.03,
  src: [['sawtooth', 1, 0.7]],
  pitch: [[0, -100], [0.3, 150], [1, -200]],
  formants: [
    { pts: [[0, 500], [0.4, 1100], [1, 700]], q: 5, gain: 1 },
    { pts: [[0, 2600], [0.4, 2200], [1, 1500]], q: 7, gain: 0.6 },
  ],
  amp: [[0, 0], [0.15, 1], [0.6, 0.7], [1, 0]] });
def('meow-yowl', 'vocal', { root: 60, vol: 0.546, dur: 0.85, breath: 0.03,
  src: [['sawtooth', 1, 0.7]],
  pitch: [[0, -400], [0.25, 0], [0.6, 100], [1, -700]],
  formants: [
    { pts: [[0, 300], [0.25, 700], [0.6, 900], [1, 400]], q: 5, gain: 1 },
    { pts: [[0, 1900], [0.25, 1700], [0.6, 1300], [1, 800]], q: 7, gain: 0.7 },
  ],
  vib: { rate: 6.5, cents: 35, delay: 0.2 },
  amp: [[0, 0], [0.2, 0.6], [0.5, 1], [0.8, 0.8], [1, 0]] });
def('meow-purr', 'vocal', { root: 43, vol: 0.993, dur: 0.5, lp: 1800, breath: 0.05,
  src: [['sawtooth', 1, 0.7]],
  pitch: [[0, 0], [1, -50]],
  formants: [{ pts: [[0, 400], [1, 380]], q: 2, gain: 1 }, { pts: [[0, 900], [1, 850]], q: 3, gain: 0.4 }],
  flutter: { rate: 25, depth: 0.9 },
  amp: [[0, 0], [0.1, 1], [0.8, 0.9], [1, 0]] });
def('meow-robo', 'vocal', { root: 67, vol: 0.518, dur: 0.28, lp: 3800,
  src: [['pulse', 1, 0.6]],
  pitch: [[0, 0], [1, 0]],
  formants: [
    { pts: [[0, 300], [0.25, 400], [0.45, 1000], [1, 900]], q: 5, gain: 1 },
    { pts: [[0, 2500], [0.25, 2400], [0.45, 1500], [1, 1400]], q: 7, gain: 0.6 },
  ],
  vib: { rate: 30, cents: 25, delay: 0 },
  amp: [[0, 0], [0.05, 1], [0.85, 0.9], [1, 0]] });

/** The preset an instrument should use, tolerating unknown ids. */
export function presetFor(inst) {
  if (inst && PRESETS[inst.preset]) return PRESETS[inst.preset];
  const fam = FAMILIES[CHARACTER_FAMILY[inst && inst.character]];
  return PRESETS[(fam || FAMILIES.pluck)[0]];
}

/* ------------------------------------------------------- Poofighter extras */
// The tuba player has had beans. Same 'vocal' engine as the toy's burp, but held on one pitch so it
// can play bass lines in key.
def('bass-parp', 'vocal', { root: 36, vol: 1.25, dur: 0.17, lp: 2000,
  src: [['sawtooth', 1, 0.7], ['sawtooth', 2, 0.25]],
  pitch: [[0, 60], [0.15, 0], [0.75, 0], [1, -160]],
  formants: [{ pts: [[0, 480], [1, 330]], q: 2.5, gain: 1 }, { pts: [[0, 1000], [1, 750]], q: 4, gain: 0.55 }],
  flutter: { rate: 30, depth: 0.6 },
  amp: [[0, 0], [0.06, 1], [0.7, 0.8], [1, 0]] });
def('bass-parrrp', 'vocal', { root: 36, vol: 1.25, dur: 0.62, lp: 2000,
  src: [['sawtooth', 1, 0.7], ['sawtooth', 2, 0.25]],
  pitch: [[0, 80], [0.08, 0], [0.7, 0], [1, -400]],
  formants: [{ pts: [[0, 420], [0.5, 560], [1, 300]], q: 2.5, gain: 1 }, { pts: [[0, 900], [0.5, 1150], [1, 700]], q: 4, gain: 0.55 }],
  flutter: { rate: 24, depth: 0.8 },
  amp: [[0, 0], [0.04, 1], [0.75, 0.75], [1, 0]] });
// The toy cuts notes off after half a second or so; the counter-melody holds for a whole bar.
def('theremin-long', 'tone', { ...PRESETS['theremin-ooo'],
  glide: { cents: -200, time: 0.09 }, amp: { ...PRESETS['theremin-ooo'].amp, gateMax: 1.9 } });
def('keytar-tada', 'tone', { ...PRESETS['keytar-brass'],
  amp: { ...PRESETS['keytar-brass'].amp, gateMax: 1.6, r: 0.3 } });
