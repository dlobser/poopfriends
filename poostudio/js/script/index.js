// Poop Friends Studio, the language (CONTRACT.md section 3). Text in, a timed programme out; and what could be typed next.
//   words.js  every word it knows      parse.js  one line -> what it asks for      time.js  the lines -> cues with times
//   tell.js   the same, said back      fix.js    a line that did not work -> lines that would      complete.js  what can come next
//   starters.js  short films and the gag machine      pack.js  a script in a link
// No DOM, no dependencies: runs under node.
import { ANIMALS, ANIMAL_IDS, PROPS, PROP_IDS, THEMES, TUNES, POOP_IDS } from '../core/catalog.js';
import * as W from './words.js';
import { parseLine, readNames } from './parse.js';
import { perform } from './time.js';
import { teller } from './tell.js';
import { suggest, distance } from './fix.js';
import { completeLine } from './complete.js';
import { STARTERS, surprise } from './starters.js';
import { pack, unpack } from './pack.js';

export function createScript() {
  let sounds = [], soundKeys = new Map(), last = null, lastText = null, names = readNames([]), tell = teller(names.show), read = new Map(), fixes = new Map(), age = '';
  const plain = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  /** A sound by name: exactly, without its spaces, by part of its name, or by a slip of the finger. Any name will do until the sounds are known. */
  function sound(said) {
    const s = plain(said); if (!sounds.length) return s; if (soundKeys.has(s)) return soundKeys.get(s);
    const tight = s.replace(/ /g, ''), all = [...soundKeys]; const hit = all.find(([k]) => k.replace(/ /g, '') === tight) || all.find(([k]) => k.split(' ').includes(s)) || all.find(([k]) => tight.length > 3 && k.replace(/ /g, '') === tight.replace(/s$/, '')); if (hit) return hit[1];
    return { unknown: true, near: all.map(([k, n]) => [distance(s, k) / Math.max(s.length, k.length), n]).sort((a, b) => a[0] - b[0]).slice(0, 4).map((x) => x[1]) };
  }

  /** Lines are read once and remembered: while somebody types only the line they are on is new. */
  function parse(text, n) {
    const naming = names.at.get(n);
    if (naming) return { n, text, kind: naming.error ? 'error' : 'setup', nodes: [{ op: 'name', id: naming.id, name: naming.name }], error: naming.error, fix: naming.fix, speed: 0, dur: 0, times: 0 };
    let p = read.get(text); if (!p) { p = parseLine(text, names, sound); if (read.size > 3000) read.clear(); read.set(text, p); }
    return { ...p, n, text, nodes: p.nodes };
  }

  function compile(text) {
    text = String(text == null ? '' : text).replace(/\r\n?/g, '\n'); if (text === lastText && last) return last;
    const lines = text.split('\n'); names = readNames(lines); if (names.key !== age) { age = names.key; read.clear(); fixes.clear(); tell = teller(names.show); }
    let program; const parsed = lines.map(parse);
    try { program = perform(parsed, names); } catch (err) { program = { ok: false, lines: parsed.map((p) => ({ n: p.n, text: p.text, kind: 'error', error: 'The studio got in a muddle.', fix: [], t0: -1, dur: 0, cues: [] })), cues: [], duration: 1, cast: [], set: 'bathroom', music: 'none', title: '', tooLong: false, snaps: [], crash: String((err && err.stack) || err) }; }
    const ctx = { names, sound, tell, near: [], withName: (l) => readNames([...lines, l]) };
    for (const l of program.lines) if (l.kind === 'error' && !l.fix.length && parsed[l.n].kind === 'error' && !names.at.has(l.n)) {
      const near = (program.snaps[l.n] || { on: [], cast: [] }), k = l.text + '|' + near.on.join() + near.cast.join(); let f = fixes.get(k);
      if (!f) { ctx.near = [...near.on, ...near.cast]; try { f = suggest(parsed[l.n], ctx); } catch { f = []; } if (fixes.size > 400) fixes.clear(); fixes.set(k, f); } l.fix = f.slice();
    }
    Object.defineProperty(program, 'snaps', { value: program.snaps, enumerable: false });      // for complete(); not part of the programme
    last = program; lastText = text; return program;
  }

  /** What some words mean, if they are a line by themselves and not somebody's free words. */
  function understood(words) { const p = parseLine(words, names, sound); return p.kind !== 'cue' || !p.nodes.length || p.nodes.some((n) => n.op === 'say' || n.op === 'card' || n.words) ? null : p.nodes; }

  /** Is this somebody saying something, or a card or a sign with words on it, and are the words there? */
  const spoken = (line) => { const p = parseLine(line, names, sound); return p.kind === 'cue' && p.nodes.some((n) => (n.op === 'say' || n.op === 'card' || n.words) && n.text); };

  function complete(text, caret) {
    text = String(text == null ? '' : text); caret = Math.max(0, Math.min(text.length, caret == null || !isFinite(caret) ? text.length : Math.floor(caret)));
    const from = text.lastIndexOf('\n', caret - 1) + 1; let end = text.indexOf('\n', caret); if (end < 0) end = text.length;
    try {
      const p = compile(text), n = text.slice(0, from).split('\n').length - 1, before = p.snaps[n] || p.snaps[p.snaps.length - 1] || { on: [], props: [], last: [], cast: [], poop: false };
      // the name this very line gives is not taken yet
      const r = completeLine(text.slice(from, end), caret - from, before, { names: names.at.has(n) ? readNames(text.split('\n').filter((_, i) => i !== n)) : names, sounds, understood, spoken }); r.from += from; r.to += from; return r;
    } catch (err) { return { from: caret, to: caret, options: [], expects: '', whole: false, crash: String((err && err.stack) || err) }; }
  }

  function describe(line) { line = String(line == null ? '' : line); const nm = readNames([line]).at.get(0); if (nm) return nm.error ? line.trim() : tell({ nodes: [{ op: 'name', ...nm }] }); const p = parseLine(line, names, sound); return p.kind === 'error' || !p.nodes.length ? line.trim() : tell(p); }

  return {
    compile, complete, describe, surprise: (seed) => surprise(seed), pack, unpack, starters: STARTERS, words: WORDS,
    /** The names the audio module can play: from now on `sound:` is checked and offered.
     *  also: other ways of asking for them, { laughter: 'laugh track' }. */
    setSounds(list, also = null) { sounds = [...new Set([...(list || [])].map(String))]; soundKeys = new Map(sounds.map((s) => [plain(s), s])); for (const k in also || {}) if (sounds.includes(also[k]) && !soundKeys.has(plain(k))) soundKeys.set(plain(k), also[k]); read.clear(); fixes.clear(); last = lastText = null; WORDS.sounds = sounds.slice(); },
  };
}

/* ------------------------------------------------------------------ the vocabulary, laid out for a How-to screen */
const firstOf = (d) => Object.fromEntries(Object.keys(d).map((k) => [k, d[k].slice()]));
const WORDS = {
  acts: firstOf(W.ACT_WORDS), poops: Object.fromEntries(POOP_IDS.map((p) => [p, p === 'poop' ? ['poops', 'does a poop', 'takes a dump'] : p === 'squirt' ? ['does a squirt', 'squirts'] : ['poops ' + W.POOP_NOUNS[p][0]]])),
  gaits: firstOf(W.GAIT_WORDS), speech: firstOf(W.SAY_WORDS), touches: firstOf(W.TOUCH_WORDS), camera: firstOf(W.CAMERA_WORDS),
  places: W.PLACE_IDS.slice(), edges: ['left', 'right', 'top', 'top left', 'top right', 'bottom'], friends: Object.fromEntries(ANIMAL_IDS.map((id) => [id, [ANIMALS[id].name, ...ANIMALS[id].words.map((w) => 'the ' + w)]])),
  props: Object.fromEntries(PROP_IDS.map((p) => [p, PROPS[p].words.slice()])), sets: Object.keys(THEMES), setWords: firstOf(W.SET_WORDS), tunes: [...Object.keys(TUNES), 'none'], sounds: [],
  timing: ['meanwhile', 'slowly', 'quickly', 'for 3 seconds', 'for 4 beats', 'twice', 'three times', 'wait a beat', 'wait 2 seconds'],
  groups: [      // the same as a person would want to read it: a heading, a sentence, and lines that work as they stand
    { id: 'start', title: 'Set it up', note: 'Before anybody comes in.', lines: ['set: kitchen', 'set: space', 'music: sneaky', 'title: The Incident', 'Unko is the rabbit'] },
    { id: 'move', title: 'Coming and going', note: 'Walk, run, sneak, hop or waddle. Places are far left, left, middle, right and far right.', lines: ['Cubby enters from the left', 'Cubby runs in from the right to the middle', 'Cubby drops in from the top', 'Cubby rises through the floor', 'Cubby sneaks to Honk', 'Cubby walks to the toilet', 'Cubby walks to the left of Honk', 'Cubby runs across', 'Cubby runs around', 'Cubby walks past Honk', 'Cubby walks away from Honk', 'Cubby climbs out of the toilet', 'Cubby runs off to the left', 'Cubby vanishes'] },
    { id: 'face', title: 'Turning and looking', note: '', lines: ['Cubby turns left', 'Cubby turns around', 'Cubby turns to face us', 'Cubby looks at Honk', 'Cubby looks up'] },
    { id: 'talk', title: 'Talking and thinking', note: 'Put a colon, then any words at all.', lines: ['Cubby says: not again', 'Cubby shouts: CODE BROWN!', 'Cubby says to Honk: it was you', 'Cubby whispers: act normal', 'Cubby thinks: oh no', 'Cubby sings: plop plop plop'] },
    { id: 'poop', title: 'Pooping', note: 'The important one. To a side, on a friend, on a thing, or just there.', lines: ['Cubby poops', 'Cubby poops to the right', 'Cubby poops on Honk', 'Cubby poops next to the toilet', 'Cubby does a squirt', 'Cubby poops pellets', 'Cubby poops a cube', 'Cubby poops a flood', 'Cubby poops a mountain', 'Honk slips on the poop'] },
    { id: 'act', title: 'Acting', note: 'Dances and sleep go on until that friend\'s next line.', lines: Object.keys(W.ACT_WORDS).map((a) => 'Cubby ' + W.ACT_WORDS[a][0]) },
    { id: 'things', title: 'Things', note: 'Things to sit on, eat, carry and throw.', lines: ['a toilet appears on the right', 'a donut drops in', 'Cubby sits on the toilet', 'Cubby eats the chili', 'Cubby picks up the plunger', 'Cubby throws the plunger at Honk', 'Cubby gives the donut to Honk', 'the sign says: wet floor', 'the toilet disappears'] },
    { id: 'touch', title: 'Each other', note: '', lines: Object.keys(W.TOUCH_WORDS).map((h) => `Cubby ${W.TOUCH_WORDS[h][0]} Honk`).concat('Cubby bonks Honk with the plunger', 'Cubby and Honk hug each other') },
    { id: 'camera', title: 'Camera, words and noises', note: '', lines: ['camera pushes in on Cubby', 'camera pushes in close on Cubby', 'camera cuts to Honk', 'camera follows Cubby', 'camera pans to the left', 'camera shakes', 'camera goes wide', 'caption: Later that day', 'sound: thunder'] },
    { id: 'time', title: 'Timing', note: 'Lines play one after the other unless you say meanwhile.', lines: ['wait a beat', 'wait 2 seconds', 'meanwhile Honk laughs', 'Cubby walks to the middle slowly', 'Cubby dances for 3 seconds', 'Cubby farts twice', 'Cubby laughs while Honk cries', 'Cubby walks to the middle and dances'] },
  ],
};
