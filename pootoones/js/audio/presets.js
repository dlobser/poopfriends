// PooToones sound engine: preset data and pitch helpers.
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
  PRESETS[id] = { id, family, engine, ...spec };
  FAMILIES[family].push(id);
}

// PooToones: most of these are bodily noises. The ids are the ones of the music tool at /music (saved
// bands use them), so a name says what an instrument was there, not what it sounds like here; the
// comment on each says that. The engines and what their numbers mean are described in voices.js
// (fart, splat, plop, gurgle, tink, pellets). `vol` and `crest` are measured, not guessed: each preset
// is within 2 dB of the one with the same id in /music (dev/sounds.html shows the table): dark ones a
// little over it, buzzy ones, which an ear finds louder, a little under.
//
// `rec`: takes that are the owner's recordings (pootoones/sounds/), in turn with the synthesized one (voices.js, recordings.js).
// Four presets, kick-thunder, snare-blast, hat-tiny and bass-real, are recordings only; /music does not know those ids and plays
// the family's default for them.
//
// Presets with `hz` are drums: the note only tunes them. `random: true`: several takes, played in turn,
// so that no two hits in a row are the same one.

/* ------------------------------------------------------------------ drums */

// wombat: splats
// a wet splat: a slap, a chunky smear, droplets
def('snare-pop', 'splat', { rec: [{ file: 'splatter', len: 0.27, thud: [240, 105, 0.03, 0.12, 0.35] }, null],
  vol: 0.477, crest: 9.0, hz: 1, random: true, a: 0.0015, d: 0.17, sweep: [2600, 700, 0.8], wide: 0.12, lp: 7000,
  lump: [70, 0.75], slosh: [28, 0.5], thud: [240, 105, 0.03, 0.12, 0.55],
  drops: { n: 4, from: 0.07, to: 0.22, lo: 500, hi: 1500, d: 0.05, gain: 0.3 } });
// a cow pat: heavy, low, and it keeps dripping
def('snare-fat', 'splat', { rec: [{ file: 'explosive-1', len: 0.4 }, null, { file: 'explosive-2', len: 0.4 }, null],
  vol: 0.723, crest: 7.5, hz: 1, random: true, a: 0.003, hold: 0.02, d: 0.28, sweep: [1700, 350, 0.8], wide: 0.06, lp: 5000,
  lump: [45, 0.85], slosh: [18, 0.8], thud: [190, 62, 0.05, 0.2, 0.9],
  drops: { n: 6, from: 0.1, to: 0.34, lo: 300, hi: 1000, d: 0.07, gain: 0.35 } });
// a cork coming out: a tight, tuned pop
def('snare-tok', 'plop', { rec: [{ file: 'plunger', rate: 1.3, len: 0.11 }, null],
  vol: 0.292, crest: 9.0, hz: 784, tuned: true, root: 67, from: 0.4, rise: 0.012, d: 0.09, track: 0, h2: 0.25,
  puff: { a: 0.001, d: 0.03, hz: 1800, to: 900, q: 1, gain: 0.7 } });
// two cheeks clapping
def('snare-clap', 'splat', { vol: 0.408, crest: 7.4, hz: 1, random: true, a: 0.001, d: 0.15, sweep: [1500, 850, 1.1], wide: 0.05, lp: 5000,
  bursts: [0, 0.018, 0.041], lump: [90, 0.4], thud: [270, 170, 0.02, 0.09, 0.45] });
// a wet spurt
def('snare-brush', 'fart', { rec: [{ file: 'deep-wet-1', rate: 1.5, len: 0.26, hp: 500 }, null],
  vol: 0.237, crest: 6.8, hz: 150, random: true, buzz: 0.25, breath: 1.4, air: 0.5, open: 0.55, edge: 0.3, jit: 0.5, rough: 0.8, flaps: 0.4,
  wob: 200, wobHz: 14, droop: -500, form: [[900, 1900, 1.2, 1], [2600, 3600, 1.2, 0.7]], airHz: 3800,
  wet: { rate: 45, lo: 500, hi: 1600, gain: 0.4 }, amp: { a: 0.02, gate: 0.13, r: 0.1 } });
// RECORDED: explosions, a splatter and a plunger
def('snare-blast', 'splat', { rec: [{ file: 'explosive-1', len: 0.45 }, { file: 'splatter', len: 0.45 }, { file: 'explosive-2', len: 0.45 }, { file: 'plunger' }],
  vol: 0.477, crest: 9.0, hz: 1, random: true, a: 0.0015, d: 0.17, sweep: [2600, 700, 0.8], wide: 0.12, lp: 7000,
  lump: [70, 0.75], slosh: [28, 0.5], thud: [240, 105, 0.03, 0.12, 0.55],
  drops: { n: 4, from: 0.07, to: 0.22, lo: 500, hi: 1500, d: 0.05, gain: 0.3 } });

// hippo: the deep end
// a deep fart with a thump in it
def('kick-boom', 'fart', { rec: [{ file: 'thunder-1', len: 0.36, thud: [165, 52, 0.06, 0.24, 0.5] }, null, { file: 'thunder-4', len: 0.38, thud: [165, 52, 0.06, 0.24, 0.5] }, null],
  vol: 1.413, crest: 4.3, hz: 66, random: true, open: 0.5, edge: 0.22, jit: 0.16, rough: 0.35, flaps: 0.5, chest: 0.5,
  glide: { cents: 700, time: 0.12 }, droop: -500, wob: 60, wobHz: 9, breath: 0.35,
  form: [[460, 230, 1.8, 1.8], [950, 560, 2.2, 1]], thud: [165, 52, 0.06, 0.24, 0.34],
  amp: { a: 0.003, gate: 0.2, r: 0.18, s: 0.6, d: 0.18 } });
// a tight one: "bup"
def('kick-thump', 'fart', { rec: [{ file: 'fart-2', rate: 0.85, len: 0.17, thud: [200, 66, 0.035, 0.13, 0.5] }, null],
  vol: 1.117, crest: 5.0, hz: 88, random: true, open: 0.4, edge: 0.2, jit: 0.08, rough: 0.25, flaps: 0.2, chest: 0.5,
  glide: { cents: 900, time: 0.06 }, droop: -300, breath: 0.2, form: [[560, 300, 2, 1.8], [1200, 760, 2.2, 1]],
  thud: [200, 66, 0.035, 0.13, 0.4], amp: { a: 0.002, gate: 0.075, r: 0.07 } });
// a tuned "poot", for fills
def('kick-tom', 'fart', { rec: [{ of: ['thunder-4', 'fart-4b', 'thunder-3'], near: 7, len: 0.33 }, null],
  vol: 1.531, crest: 4.1, hz: 98, tuned: true, root: 55, open: 0.42, edge: 0.22, jit: 0.07, rough: 0.2, flaps: 0.3, chest: 1.2,
  glide: { cents: 700, time: 0.09 }, droop: -350, breath: 0.15, form: [[540, 350, 2.4, 1.7], [1150, 850, 2.6, 0.9]],
  thud: [196, 98, 0.08, 0.2, 0.25], amp: { a: 0.003, gate: 0.2, r: 0.13, s: 0.55, d: 0.2 } });
// one that ends in a question mark
def('kick-boing', 'fart', { vol: 1.167, crest: 3.6, hz: 170, random: true, open: 0.42, edge: 0.22, jit: 0.1, rough: 0.25, flaps: 0.2, chest: 1.2,
  glide: { cents: -1250, gate: 0.95, lin: true }, vib: { rate: 15, cents: 70 }, droop: 250, breath: 0.15,
  form: [[260, 700, 2, 1.2], [600, 1500, 2, 0.6]], thud: [95, 75, 0.05, 0.12, 0.25], amp: { a: 0.004, gate: 0.22, r: 0.07 } });
// the big one: a long loose rumble that rattles the pipes
def('kick-stomp', 'fart', { rec: [{ file: 'thunder-3', len: 0.68, thud: [130, 42, 0.1, 0.4, 0.5] }, null, { file: 'deep-wet-3', len: 0.68, thud: [130, 42, 0.1, 0.4, 0.5] }, null],
  vol: 1.503, crest: 3.5, hz: 46, random: true, open: 0.6, edge: 0.2, jit: 0.4, rough: 0.6, flaps: 0.7, chest: 0.5,
  glide: { cents: 900, time: 0.2 }, droop: -600, wob: 140, wobHz: 8, breath: 0.6,
  form: [[380, 190, 1.6, 1.8], [820, 480, 1.8, 1.1]], thud: [130, 42, 0.1, 0.4, 0.4],
  amp: { a: 0.004, gate: 0.36, r: 0.32, s: 0.5, d: 0.35 } });
// RECORDED: thunder, four of them
def('kick-thunder', 'fart', { rec: [{ file: 'thunder-3', len: 0.5 }, { file: 'thunder-1', len: 0.36 }, { file: 'thunder-2', len: 0.55 }, { file: 'thunder-4', len: 0.55 }],
  vol: 1.413, crest: 4.3, hz: 66, random: true, open: 0.5, edge: 0.22, jit: 0.16, rough: 0.35, flaps: 0.5, chest: 0.5,
  glide: { cents: 700, time: 0.12 }, droop: -500, wob: 60, wobHz: 9, breath: 0.35,
  form: [[460, 230, 1.8, 1.8], [950, 560, 2.2, 1]], thud: [165, 52, 0.06, 0.24, 0.34],
  amp: { a: 0.003, gate: 0.2, r: 0.18, s: 0.6, d: 0.18 } });

// bird: air
// a short "pft"
def('hat-tss', 'fart', { rec: [null, { file: 'tiny-2', rate: 1.9, len: 0.085, hp: 1500 }, null, { file: 'tiny-1', rate: 1.8, len: 0.085, hp: 1500 }],
  vol: 0.170, crest: 9.0, hz: 115, random: true, buzz: 0.05, breath: 1.2, air: 0.6, airHz: 6000, open: 0.6, jit: 0.4, rough: 0.5, flaps: 0.1,
  glide: { cents: -900, time: 0.05 }, form: [[2400, 5200, 0.9, 1], [6500, 7500, 1.2, 0.8]], amp: { a: 0.002, gate: 0.035, r: 0.04 } });
// a slow leak: "pfffffft"
def('hat-shh', 'fart', { rec: [null, { file: 'petite', rate: 1.8, len: 0.37, hp: 1100 }],
  vol: 0.234, crest: 7.2, hz: 42, random: true, buzz: 0.04, breath: 0.9, air: 0.8, airHz: 5200, open: 0.7, jit: 0.4, rough: 0.6, flaps: 0.4,
  glide: { cents: 1300, time: 0.4 }, droop: -900, form: [[5200, 2600, 1, 1], [7000, 5200, 1.2, 0.7]], amp: { a: 0.004, gate: 0.2, r: 0.17 } });
// the flush
def('hat-crash', 'splat', { vol: 0.254, crest: 6.0, hz: 1, random: true, a: 0.03, hold: 0.22, d: 0.95, sweep: [2600, 1100, 0.6], wide: 0.35, lp: 7000,
  lump: [26, 0.45], slosh: [9, 0.9], drops: { n: 12, from: 0.45, to: 1.05, lo: 320, hi: 900, d: 0.09, gain: 0.35 } });
// a chain pull tapping the cistern
def('hat-ting', 'tink', { vol: 0.272, crest: 4.3, hz: 1046.5, tuned: true, root: 60, hits: [[0, 1], [0.07, 0.35], [0.115, 0.15]], click: { hz: 5200, d: 0.012, gain: 0.5 },
  part: [[1, 0.6, 0.5, 9], [2.32, 0.35, 0.3, 14], [4.25, 0.16, 0.12]] });
// paper tearing off the roll
def('hat-zip', 'fart', { vol: 0.310, crest: 9.0, hz: 210, random: true, buzz: 0, breath: 1.6, open: 0.4, edge: 0.6, jit: 0.4, rough: 0.7, flaps: 0,
  glide: { cents: -1500, gate: 1, lin: true }, form: [[1700, 6200, 1.6, 1], [3400, 8000, 1.6, 0.7]], amp: { a: 0.004, gate: 0.09, r: 0.03 } });
// RECORDED: tiny ones and a petite one, a little faster than life
def('hat-tiny', 'fart', { rec: [{ file: 'tiny-1', rate: 1.3, len: 0.2 }, { file: 'tiny-2', rate: 1.3, len: 0.2 }, { file: 'petite', rate: 1.3, len: 0.2 }, { file: 'fart-2', rate: 1.5 }],
  vol: 0.170, crest: 9.0, hz: 115, random: true, buzz: 0.05, breath: 1.2, air: 0.6, airHz: 6000, open: 0.6, jit: 0.4, rough: 0.5, flaps: 0.1,
  glide: { cents: -900, time: 0.05 }, form: [[2400, 5200, 0.9, 1], [6500, 7500, 1.2, 0.8]], amp: { a: 0.002, gate: 0.035, r: 0.04 } });

// rabbit: pellets
// a few in a tin
def('shaker-maraca', 'pellets', { vol: 0.315, crest: 9.0, hz: 1, random: true, n: 11, span: 0.085, bunch: 0.4, tick: 0.00025,
  box: [[2350, 14, 0.5], [3900, 18, 0.8], [5600, 16, 0.8], [7900, 10, 0.5]], ring: 0.03 });
// two shakes
def('shaker-twice', 'pellets', { vol: 0.269, crest: 9.0, hz: 1, random: true, n: 9, span: 0.06, bunch: 0.4, tick: 0.00025, again: [0.5, 0.7],
  box: [[2650, 14, 0.5], [4300, 18, 0.8], [6100, 14, 0.8]], ring: 0.03 });
// softer ones, in a paper bag
def('shaker-egg', 'pellets', { vol: 0.282, crest: 8.8, hz: 1, random: true, n: 26, span: 0.13, bunch: 0.45, tick: 0.0006,
  box: [[1300, 2, 0.7], [2700, 2, 1], [4800, 2, 0.6]], ring: 0.03 });
// dropped into the bowl
def('shaker-tamb', 'pellets', { vol: 0.305, crest: 9.0, hz: 1, random: true, n: 9, span: 0.2, even: 1.6, bunch: 0, tick: 0.0002,
  box: [[3150, 60, 0.7], [5300, 70, 1], [7700, 60, 0.7]], ring: 0.09 });
// an empty roll spinning on its holder
def('shaker-guiro', 'pellets', { vol: 0.154, crest: 7.6, hz: 1, random: true, n: 9, span: 0.19, even: 0.75, bunch: 0, tick: 0.0005,
  box: [[900, 5, 0.5], [2600, 6, 1], [4300, 6, 0.5]], ring: 0.03 });

/* -------------------------------------------------------------- the tunes */
// oscs (tone engine): [type, ratio, gain, detuneCents, partialFade]   amp.s > 0 means the note is held for a
// share of the step (gateSteps) and then released; otherwise it is a struck sound fading over amp.d.
// Low-pass `q` is resonance in dB (Web Audio convention); band-pass q is a plain Q.

// elephant: raspberries
// long and proud, right on the note
def('bass-tuba', 'fart', { rec: [null, { of: ['fart-4b', 'fart-4a', 'thunder-3'], near: 7 }],
  vol: 0.821, crest: 3.9, root: 48, open: 0.42, edge: 0.18, jit: 0.07, rough: 0.28, sub: 0.12, flaps: 0.5, chest: 0.7,
  wob: 22, wobHz: 8, glide: { cents: -350, time: 0.07 }, droop: -700, breath: 0.22,
  form: [[330, 480, 2.2, 1.2], [820, 1150, 3, 0.8], [2300, 2000, 3, 0.25]],
  amp: { a: 0.012, d: 0.25, s: 0.85, r: 0.13, gateSteps: 0.85, gateMin: 0.16, gateMax: 0.6 } });
// MUSICAL: a round plucked bass
def('bass-pluck', 'tone', { root: 48, vol: 0.779, track: 0.3,
  oscs: [['triangle', 1, 0.8], ['sine', 2, 0.2, 0, 0.25]],
  filter: { mult: 5, max: 1800, q: 0, env: 2, envD: 0.12 },
  amp: { a: 0.005, d: 0.6 } });
// dry and quick: "brap"
def('bass-synth', 'fart', { rec: [{ of: ['fart-1', 'thunder-1'], near: 7 }, null],
  vol: 0.693, crest: 5.0, root: 48, open: 0.26, edge: 0.15, jit: 0.05, rough: 0.2, sub: 0.2, flaps: 0.3, chest: 0.35,
  wob: 12, wobHz: 9, glide: { cents: 260, time: 0.05 }, droop: -500, breath: 0.1, flut: [30, 20, 0.35],
  form: [[900, 420, 2.5, 1.2], [1900, 1000, 3, 0.7]], amp: { a: 0.004, gate: 0.24, r: 0.1, s: 0.6, d: 0.15 } });
// drops in from an octave up and wobbles
def('bass-boing', 'fart', { vol: 1.065, crest: 3.6, root: 48, open: 0.36, edge: 0.2, jit: 0.05, rough: 0.2, flaps: 0.4, chest: 0.8,
  glide: { cents: 1200, time: 0.1 }, vib: { rate: 8, cents: 45 }, droop: -900, breath: 0.12,
  form: [[1100, 380, 2.4, 1.2], [2100, 900, 3, 0.5]], amp: { a: 0.004, gate: 0.36, r: 0.16, s: 0.6, d: 0.25 } });
// a wet one that says "wubba"
def('bass-wub', 'fart', { vol: 0.877, crest: 3.5, root: 48, open: 0.5, edge: 0.25, jit: 0.13, rough: 0.45, sub: 0.2, flaps: 0.5, chest: 0.5,
  wob: 25, wobHz: 9, droop: -500, breath: 0.4, wah: { perCell: 2, oct: 1.1 }, form: [[480, 480, 3, 1.4], [1050, 1050, 3, 0.7]],
  wet: { rate: 28, lo: 320, hi: 900, gain: 0.35 }, amp: { a: 0.01, s: 1, r: 0.1, gateSteps: 0.9, gateMin: 0.15, gateMax: 0.7 } });
// RECORDED: real ones, held on the note
def('bass-real', 'fart', { rec: [{ of: ['fart-4a', 'thunder-3', 'thunder-4'], near: 9 }, { of: ['fart-4b', 'fart-1', 'thunder-3', 'thunder-2'], near: 9 }],
  vol: 0.821, crest: 3.9, root: 48, open: 0.42, edge: 0.18, jit: 0.07, rough: 0.28, sub: 0.12, flaps: 0.5, chest: 0.7,
  wob: 22, wobHz: 8, glide: { cents: -350, time: 0.07 }, droop: -700, breath: 0.22,
  form: [[330, 480, 2.2, 1.2], [820, 1150, 3, 0.8], [2300, 2000, 3, 0.25]],
  amp: { a: 0.012, d: 0.25, s: 0.85, r: 0.13, gateSteps: 0.85, gateMin: 0.16, gateMax: 0.6 } });

// penguin: into the water
// a plop
def('pluck-banjo', 'plop', { vol: 0.633, crest: 9.0, root: 60, flat: true, from: 0.42, rise: 0.04, d: 0.42, h2: 0.38, puff: { a: 0.002, d: 0.06, hz: 2000, to: 900, q: 0.8, gain: 0.6 },
  after: [[0.13, 2, 0.3], [0.2, 2.9966, 0.2]] });
// MUSICAL: a ukulele
def('pluck-uke', 'ks', { root: 60, vol: 0.488, bright: 0.45, damp: 0.5, t60: 0.8, pick: 0.3,
  body: [['highpass', 150, 0], ['peaking', 420, 1.2, 4], ['lowpass', 5000, 0]] });
// MUSICAL: a harp
def('pluck-harp', 'ks', { root: 60, vol: 0.337, bright: 0.28, damp: 0.45, t60: 2.2, pick: 0.5,
  body: [['highpass', 120, 0], ['lowpass', 4500, 0]] });
// a big one: the bowl answers
def('pluck-boing', 'plop', { vol: 0.497, crest: 5.8, root: 60, from: 0.3, rise: 0.07, d: 0.65, h2: 0.45, wob: [9, 90], thud: [150, 70, 0.04, 0.12, 0.5],
  puff: { at: 0.02, a: 0.01, d: 0.16, hz: 2200, to: 900, q: 0.7, gain: 0.35 },
  drops: { n: 5, from: 0.16, to: 0.42, lo: 700, hi: 1700, d: 0.06, gain: 0.24 } });
// a small neat one
def('pluck-pizz', 'plop', { vol: 0.918, crest: 5.3, root: 60, from: 0.55, rise: 0.018, d: 0.2, h2: 0.3, puff: { a: 0.001, d: 0.02, hz: 2600, to: 1500, q: 1, gain: 0.4 } });

// goose: toots
// a squeaky toot
def('flute-toot', 'fart', { vol: 0.477, crest: 3.0, root: 72, open: 0.3, edge: 0.4, jit: 0.04, rough: 0.3, sub: 0.3, flaps: 0.3, chest: 0.9,
  wob: 18, wobHz: 10, glide: { cents: -700, time: 0.1 }, droop: 300, breath: 0.12, flut: [34, 24, 0.5],
  form: [[900, 1300, 2.5, 1], [2400, 2900, 4, 0.3]], amp: { a: 0.012, d: 0.2, s: 0.85, r: 0.08, gateSteps: 0.8, gateMin: 0.14, gateMax: 0.55 } });
// mostly air: one that hoped to go unnoticed
def('flute-pan', 'fart', { vol: 0.488, crest: 3.2, root: 72, open: 0.5, edge: 0.6, jit: 0.02, rough: 0.2, flaps: 0.2, chest: 1, buzz: 0.6,
  wob: 15, wobHz: 6, glide: { cents: -200, time: 0.06 }, droop: -300, breath: 0.7, air: 0.5, airHz: 3200,
  form: [[1100, 1500, 1.5, 0.6]], amp: { a: 0.02, d: 0.25, s: 0.5, r: 0.14, gateSteps: 0.7, gateMin: 0.12, gateMax: 0.45 } });
// MUSICAL: an ocarina
def('flute-ocarina', 'tone', { root: 72, vol: 0.157,
  oscs: [['sine', 1, 0.9], ['sine', 2, 0.08], ['sine', 3, 0.04]],
  noise: { gain: 0.04, mult: 2, max: 4000, q: 1, a: 0.01, d: 0.06, s: 0.3, r: 0.06 },
  glide: { cents: -60, time: 0.04 },
  amp: { a: 0.025, d: 0.2, s: 0.85, r: 0.08, gateSteps: 0.8, gateMin: 0.14, gateMax: 0.55 } });
// the neck of a balloon, pinched
def('flute-whistle', 'fart', { vol: 0.443, crest: 3.0, root: 72, open: 0.22, edge: 0.5, jit: 0.012, rough: 0.12, sub: 0.05, flaps: 0.2, chest: 0.6,
  glide: { cents: -900, time: 0.12 }, vib: { rate: 13, cents: 25 }, droop: 700, breath: 0.06,
  form: [[1500, 2300, 3, 1], [3200, 3600, 4, 0.4]], amp: { a: 0.02, d: 0.2, s: 0.9, r: 0.09, gateSteps: 0.85, gateMin: 0.16, gateMax: 0.6 } });
// a honk with a cold
def('flute-recorder', 'fart', { vol: 0.470, crest: 3.0, root: 72, open: 0.45, edge: 0.15, jit: 0.02, rough: 0.15, sub: 0.35, flaps: 0.3, chest: 0.3,
  wob: 10, wobHz: 8, glide: { cents: 160, time: 0.05 }, droop: -400, breath: 0.1,
  form: [[1050, 850, 5, 1], [1900, 1700, 6, 0.8]], amp: { a: 0.008, d: 0.2, s: 0.85, r: 0.06, gateSteps: 0.8, gateMin: 0.14, gateMax: 0.55 } });
// MUSICAL: blowing over a bottle
def('flute-bottle', 'tone', { root: 72, vol: 0.402,
  oscs: [['sine', 1, 0.35]],
  noise: { gain: 2.5, mult: 1, max: 4000, q: 25, a: 0.04, d: 0.3, s: 0.6, r: 0.2 },
  amp: { a: 0.05, d: 0.3, s: 0.6, r: 0.2, gateSteps: 0.8, gateMin: 0.16, gateMax: 0.55 } });

// Kengo: his keytar, as it was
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
// monkey: the whoopee cushion. glide.slide = start from the last note this instrument played.
// sits down slowly: slides from note to note
def('theremin-ooo', 'fart', { vol: 0.441, crest: 3.0, root: 72, open: 0.34, edge: 0.3, jit: 0.04, rough: 0.3, sub: 0.5, flaps: 0.5, chest: 0.8,
  wob: 20, wobHz: 7, glide: { cents: -700, time: 0.13, slide: true }, droop: -1100, breath: 0.15, flut: [26, 17, 0.45],
  form: [[620, 950, 2.2, 1.2], [1700, 2200, 3, 0.5]], amp: { a: 0.02, d: 0.2, s: 0.9, r: 0.16, gateSteps: 0.95, gateMin: 0.2, gateMax: 0.7 } });
// MUSICAL: a wobbly, friendly ghost
def('theremin-ghost', 'tone', { root: 72, vol: 0.184,
  oscs: [['sine', 1, 0.6], ['sine', 1, 0.4, 7]],
  noise: { gain: 0.35, mult: 1, max: 3000, q: 8, a: 0.1, d: 0.3, s: 0.6, r: 0.3 },
  glide: { cents: -500, time: 0.25, slide: true },
  vib: { rate: 4, cents: 70, delay: 0, fade: 0.1 },
  amp: { a: 0.12, d: 0.2, s: 1, r: 0.3, gateSteps: 0.95, gateMin: 0.25, gateMax: 0.8 } });
// a wet slide that runs out of air
def('theremin-saw', 'fart', { vol: 0.423, crest: 3.0, root: 72, open: 0.45, edge: 0.3, jit: 0.06, rough: 0.5, sub: 0.5, flaps: 0.8, chest: 0.7,
  wob: 25, wobHz: 9, glide: { cents: 500, time: 0.16, slide: true }, droop: -1900, breath: 0.4, flut: [22, 11, 0.6],
  form: [[900, 600, 2, 1.2], [1900, 1300, 2.5, 0.6]], wet: { rate: 18, lo: 500, hi: 1500, gain: 0.3 },
  amp: { a: 0.02, d: 0.5, s: 0.7, r: 0.35, gateSteps: 0.95, gateMin: 0.2, gateMax: 0.7 } });
// from an octave below, all the way up
def('theremin-whoop', 'fart', { vol: 0.480, crest: 3.0, root: 72, open: 0.35, edge: 0.3, jit: 0.04, rough: 0.3, sub: 0.45, flaps: 0.4, chest: 0.8,
  glide: { cents: -1200, gate: 0.75, lin: true }, droop: 200, breath: 0.15, flut: [18, 34, 0.4],
  form: [[450, 1500, 2.2, 1.2], [1300, 2800, 3, 0.4]], amp: { a: 0.012, d: 0.2, s: 0.9, r: 0.06, gateSteps: 0.9, gateMin: 0.18, gateMax: 0.5 } });
// from an octave above, all the way down
def('theremin-drop', 'fart', { vol: 0.385, crest: 3.0, root: 72, open: 0.35, edge: 0.3, jit: 0.04, rough: 0.3, sub: 0.45, flaps: 0.6, chest: 0.8,
  glide: { cents: 1200, gate: 0.75, lin: true }, droop: -900, breath: 0.15, flut: [36, 16, 0.45],
  form: [[1700, 600, 2.2, 1.2], [3000, 1500, 3, 0.4]], amp: { a: 0.01, d: 0.2, s: 0.9, r: 0.13, gateSteps: 0.9, gateMin: 0.18, gateMax: 0.5 } });
// somebody is bouncing on it
def('theremin-ufo', 'fart', { vol: 0.409, crest: 3.0, root: 72, open: 0.3, edge: 0.35, jit: 0.03, rough: 0.2, sub: 0.15, flaps: 0.4, chest: 0.8,
  vib: { rate: 11, cents: 40 }, droop: -600, breath: 0.12, flut: [11, 11, 0.75],
  form: [[700, 1100, 2.2, 1.2], [2000, 2400, 3, 0.4]], amp: { a: 0.01, d: 0.2, s: 0.95, r: 0.12, gateSteps: 0.9, gateMin: 0.2, gateMax: 0.6 } });

// rubber duck: porcelain
// a tap on the tiles
def('bell-xylo', 'tink', { vol: 0.861, crest: 3.6, root: 72, track: 0.5, click: { hz: 3800, d: 0.014, gain: 0.7 },
  part: [[1, 0.8, 0.4, 5], [2.71, 0.34, 0.16, 12], [5.15, 0.16, 0.07]] });
// a spoon on the rim of the bowl
def('bell-glock', 'tink', { vol: 0.537, crest: 3.4, root: 72, track: 0.4, click: { hz: 5200, d: 0.01, gain: 0.35 },
  part: [[1, 0.7, 1.25, 7], [2.31, 0.26, 0.7, 10], [3.97, 0.14, 0.4, 14], [5.9, 0.06, 0.2]] });
// the seat coming down: "tonk"
def('bell-marimba', 'tink', { vol: 1.250, crest: 3.3, root: 60, track: 0.5, click: { hz: 1100, d: 0.03, gain: 0.8 }, hits: [[0, 1], [0.085, 0.28]],
  part: [[1, 0.9, 0.5], [2.42, 0.3, 0.12], [4.1, 0.12, 0.06]] });
// MUSICAL: a thumb piano
def('bell-kalimba', 'tone', { root: 60, vol: 0.576, track: 0.4,
  oscs: [['sine', 1, 0.85], ['sine', 5.9, 0.1, 0, 0.08]],
  fm: { ratio: 2, index: 0.5, d: 0.2, s: 0 },
  amp: { a: 0.003, d: 0.9 } });
// MUSICAL: a music box
def('bell-musicbox', 'tone', { root: 72, vol: 0.253, track: 0.4,
  oscs: [['sine', 1, 0.7], ['sine', 2, 0.15, 0, 0.6]],
  fm: { ratio: 7, index: 0.35, d: 0.12, s: 0 },
  amp: { a: 0.002, d: 1.6 } });
// the cistern lid, put down and rattling to rest
def('bell-chime', 'tink', { vol: 0.624, crest: 3.0, root: 60, track: 0.3, rattle: { n: 9, first: 0.15, shrink: 0.8, soft: 0.84 }, click: { hz: 3300, d: 0.012, gain: 0.5 },
  part: [[1, 0.75, 0.9, 8], [2.36, 0.3, 0.35, 12], [3.9, 0.16, 0.18]] });

// cow: an accordion, as it was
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
/* ------------------------------------------------- soap bubble: plumbing */
// a gurgle in the bowl
def('bubble-bloop', 'gurgle', { vol: 0.729, crest: 5.8, root: 60, random: true, train: { n: 4, at: 0.04, span: 0.16, bunch: 0.9, d: 0.13 }, pipe: [1, 0.35, 0.4] });
// the drain, thinking about it
def('bubble-gloop', 'gurgle', { vol: 1.187, crest: 4.1, root: 48, random: true, blips: [{ from: 0.45, to: 1, rise: 0.05, d: 0.3, h2: 0.4 }],
  train: { n: 4, at: 0.09, span: 0.24, bunch: 0.8, d: 0.15, gain: 0.7 }, pipe: [2, 0.5, 0.5] });
// a tummy that had beans
def('bubble-boil', 'gurgle', { vol: 0.576, crest: 7.4, root: 60, random: true, train: { n: 9, span: 0, low: 0.6, d: 0.09 }, pipe: [2, 0.45, 0.5] });
// the last of the bath water
def('bubble-slurp', 'gurgle', { vol: 0.532, crest: 5.5, root: 60, random: true, slurp: { hz: 1.4, to: 7, q: 5, a: 0.05, d: 0.24, gain: 2.2 },
  train: { n: 5, span: 0.22, bunch: 0.6, d: 0.08, gain: 0.5 } });
// a long drop, and the splash
def('bubble-pew', 'gurgle', { vol: 0.722, crest: 5.6, root: 60, random: true, blips: [{ from: 4, to: 1, rise: 0.1, d: 0.32, h2: 0.25 }],
  puff: { at: 0.2, a: 0.004, d: 0.13, hz: 2000, to: 700, q: 0.7, gain: 0.45 },
  drops: { n: 3, from: 0.24, to: 0.36, lo: 600, hi: 1400, d: 0.06, gain: 0.25 } });
// a tap that drips
def('bubble-drip', 'gurgle', { vol: 0.559, crest: 8.3, root: 72, blips: [{ from: 0.62, to: 1, rise: 0.014, d: 0.11 }, { at: 0.12, from: 0.95, to: 1.4983, rise: 0.012, d: 0.07, gain: 0.3 }] });
// 'vocal' engine: a buzzy source through moving formant filters. Fractions of `dur` in the pts.
// a burp, which was already here
def('bubble-burp', 'vocal', { root: 36, vol: 1.49, dur: 0.32, lp: 2500,
  src: [['sawtooth', 1, 0.7]],
  pitch: [[0, 300], [0.3, 0], [1, -500]],
  formants: [{ pts: [[0, 700], [1, 350]], q: 4, gain: 1 }, { pts: [[0, 1200], [1, 750]], q: 5, gain: 0.6 }],
  flutter: { rate: 32, depth: 0.7 },
  amp: [[0, 0], [0.08, 1], [0.6, 0.8], [1, 0]] });

/* ------------------------------------------------------ sponge: recordings */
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
