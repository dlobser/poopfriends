// Writes songs/*.scraggle: the game's music as Scraggle Band band files, made with the tool's own model and file code.
//   node dev/audio-make-songs.mjs            write the files
//   node dev/audio-make-songs.mjs --check    also print each part and how its tune sits on the bass
// CAREFUL: running this puts the songs back as they are written here. Changes made in the tool live only in the file it saves.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const here = new URL('.', import.meta.url), site = new URL('../../../../', here);
const build = readFileSync(new URL('music/index.html', site), 'utf8').match(/src="([^"]+)\/js\/main\.js"/)[1], js = p => import(new URL(`music/${build}/js/${p}`, site));
const model = await js('core/model.js'), { PRESETS, FAMILIES, ladderSemis, fxRatio } = await js('audio/presets.js'), { exportBand, importBand } = await js('io/index.js');
const presets = { presetFor: c => FAMILIES[model.familyOf(c)]?.[0] ?? null, isPreset: id => id in PRESETS, presetFamily: id => PRESETS[id]?.family };

// One line per animal, one token per step (a step is an eighth note), `|` between the tool's bars of four.
//   .  rest    x  hit    -4..4  a rung of the C D E G A ladder    a/b  two sixteenths
//   after a rung:  f = a fifth down (0f on the tuba is F)   s = a fifth up (-3s is B)   !  = the lane's other sound
// At most four animals sound at once (the tool's rule); the script stops if a cell has more.
const FX = { f: -1, s: 1 };
function part(tempo, look, lanes, alt = {}) {
  const n = 32, steps = Array.from({ length: n }, () => ({ cells: [[]] }));
  for (const [who, line] of Object.entries(lanes)) {
    const t = line.split(/[\s|]+/).filter(Boolean); if (t.length !== n) throw new Error(`${look} ${who}: ${t.length} steps`);
    t.forEach((tok, i) => { const h = tok.split('/'); if (h.length === 2 && steps[i].cells.length === 1) steps[i].cells.push([]);
      h.forEach((a, c) => {
        if (a === '.') return; const m = a.match(/^(x|-?\d)([fs]?)(!?)$/); if (!m) throw new Error(`${look} ${who}: "${a}"`);
        const note = { inst: `i-${who}`, pitch: m[1] === 'x' ? 0 : +m[1] };
        if (m[2]) note.fx = { ...model.defaultFx(), ...(alt.fx?.[who] || {}), pitch: FX[m[2]] }; if (m[3]) note.preset = alt[who];
        const cell = steps[i].cells[c]; if (cell.length >= 4) throw new Error(`${look} step ${i}: a fifth note (${who})`); cell.push(note);
      }); });
  }
  return { tempo, bars: 8, steps };
}
function band(file, { tempo, backdrop, sounds, alt = {}, parts, order }) {
  const p = model.newProject(presets); p.songs = []; p.backdrop = backdrop;
  for (const [who, s] of Object.entries(sounds)) { const i = p.instruments.find(q => q.id === `i-${who}`); if (s.preset) i.preset = s.preset; Object.assign(i.fx, s.fx || {}); if (s.gain) i.gain = s.gain; }
  const fx = Object.fromEntries(Object.entries(sounds).map(([k, s]) => [k, s.fx || {}])), ids = {};
  Object.entries(parts).forEach(([name, lanes]) => { ids[name] = model.addSong(p, { id: `s-${name}`, ...part(tempo, name, lanes, { ...alt, fx }) }).id; });
  model.addChain(p, { id: 'c-main', links: order.map(k => { if (!ids[k]) throw new Error(k); return ids[k]; }) });
  p.currentSongId = p.songs[0].id; p.currentChainId = 'c-main'; model.setChainOn(p, true);
  return { file, p, parts, order, tempo };
}

const CLIMB = band('climb', {
  tempo: 216, backdrop: 'cave',
  sounds: {
    trike: { preset: 'kick-thump', gain: 1 }, fox: { preset: 'snare-tok', gain: 1 }, raccoon: { preset: 'hat-tss', gain: .6 }, hedgehog: { preset: 'shaker-guiro', gain: .6 },
    bear: { preset: 'bass-tuba', gain: 1.2 }, frog: { preset: 'pluck-banjo', gain: 1.4 }, snail: { preset: 'bell-xylo', gain: .8, fx: { reverb: 1 } }, owl: { preset: 'flute-ocarina', gain: 1.2 },
    moose: { preset: 'organ-squeeze', gain: .6 }, witch: { preset: 'bubble-bloop', gain: 1, fx: { echo: 1 } }, bat: { preset: 'theremin-ooo', gain: 1, fx: { reverb: 1 } }, cat: { preset: 'meow-mew', gain: 1 },
  },
  alt: { witch: 'bubble-burp', fox: 'snare-brush' },
  parts: {
    // The tuba tiptoes: A minor, then F and G. Bubbles plop in the gaps.
    tiptoe: {
      trike:    'x . . .   | x . . .   | x . . .   | x . . x     | x . . .   | x . . .   | x . . .   | x . x .',
      fox:      '. . x .   | . . x .   | . . x .   | . . x .     | . . x .   | . . x .   | . . x .   | . x/x . x',
      hedgehog: '. . . x   | . . . .   | . . . x   | . . . .     | . . . x   | . . . .   | . . . x   | . . . .',
      bear:     '-1 . -3 . | -1 . 0 1  | 2 . -1 .  | . -1 -2 .   | 0f . 0 .  | 0f . 0 .  | -2 . 1 .  | -2 . -3s .',
      witch:    '. . . .   | . . . 2   | . . . .   | . . 2/3 .   | . . . .   | . . . 3   | . . . .   | . 1 . .',
    },
    // The hook: the banjo climbs a ladder, misses a rung, looks about, and comes down again.
    hook: {
      trike:    'x . . .   | x . . .    | x . . .   | x . . x     | x . . .    | x . . .   | x . . .    | x . x .',
      fox:      '. . x .   | . . x .    | . . x .   | . . x .     | . . x .    | . . x .   | . . x .    | . . x x',
      raccoon:  '. x . x   | . x . x    | . x . x   | . x . x/x   | . x . x    | . x . x   | . x . x    | . x . x/x',
      bear:     '-1 . -3 . | -1 . 0 1   | 2 . -1 .  | . -1 -2 .   | 0f . 0 .   | 0f . 0 .  | -2 . 1 .   | -2 . -3s .',
      frog:     '-1 0 1 2  | . 3/2 . 2  | -1 0 1 2  | . 4 . .     | 4 . 3/2 .  | 0 . 1 2   | 1 . 1/2 1  | -2 . -3s .',
    },
    // The same again with the xylophone answering in every hole.
    answer: {
      trike:    'x . . .   | x . . .    | x . . .   | x . . x     | x . . .    | x . . .   | x . . .    | x . x .',
      fox:      '. . x .   | . . x .    | . . x .   | . . x .     | . . x .    | . . x .   | . . x .    | . . x x/x',
      bear:     '-1 . -3 . | -1 . 0 1   | 2 . -1 .  | . -1 -2 .   | 0f . 0 .   | 0f . 0 .  | -2 . 1 .   | -2 . -3s .',
      frog:     '-1 0 1 2  | . 3/2 . 2  | -1 0 1 2  | . 4 . .     | 4 . 3/2 .  | 0 . 1 2   | 1 . 1/2 1  | -2 . -3s .',
      snail:    '. . . .   | 2 . . 2/3  | 2 . . .   | 2 . 3/4 3/2 | . 2 . 0    | . -1/0 . . | . 1 . 3   | . 2/1 . 1',
      witch:    '. . . .   | . . . .    | . . . .   | . . . .     | . . . .    | . . . 0!  | . . . .    | . . . .',
    },
    // The sun comes in from above: C major, the ocarina sings, the accordion goes pah.
    skylight: {
      trike:    'x . . .   | x . . x    | x . . .   | x . . x     | x . . .    | x . . x   | x . . .    | x . x .',
      fox:      '. . x .   | . . x .    | . . x .   | . . x .     | . . x .    | . . x .   | . . x .    | . . x x/x',
      bear:     '0 . -2 .  | 0 . -2 .   | -1 . -3 . | -1 . -3 .   | 0f . 0 .   | 0f . 0 .  | -2 . 1 .   | -2 . -1 -3s',
      moose:    '. 2 . 2   | . 2 . 2    | . 0 . 0   | . 0 . 0     | . -1 . -1  | . -1 . -1 | . -3s . -3s | . 1 . 1',
      owl:      '2 . 2/3 2 | 0 . -2 .   | -1 . -1/0 1 | 2 . . .   | 4 . 3/2 .  | 0 . 2 .   | 1 . 2 1    | -2 -1 -3s .',
    },
    // Second time round: the xylophone has the tune with twiddles, the ocarina holds long notes under it, the cat wants in.
    skylight2: {
      trike:    'x . . .   | x . . x    | x . . .   | x . . x     | x . . .    | x . . x   | x . . .    | x . x .',
      fox:      '. . x .   | . . x .    | . . x .   | . . x .     | . . x .    | . . x .   | . . x .    | . . x/x x/x',
      bear:     '0 . -2 .  | 0 . -2 .   | -1 . -3 . | -1 . -3 .   | 0f . 0 .   | 0f . 0 .  | -2 . 1 .   | -2 . -1 -3s',
      snail:    '2 2/3 2 1 | 0 . -2/-1 0 | -1 -1/0 1 . | 2 2/3 2 . | 4 4/3 2 .  | 0 0/1 2 . | 1 1/2 3 2 | 1 . . .',
      owl:      '-2 . . .  | -3 . . .   | -3 . . .  | -1 . . .    | -1 . . .   | 0 . . .   | -2 . . .   | -3s . 1 .',
      cat:      '. . . .   | . . . .    | . . . .   | . . . 4     | . . . .    | . . . 2   | . . . .    | . . . .',
    },
    // A side cave: nearly nobody home. The theremin wonders, the bubbles drip.
    cave: {
      trike:    'x . . .   | . . . .    | x . . .   | . . . x     | x . . .    | . . . .   | x . . .    | . . x .',
      raccoon:  '. . x .   | . . x .    | . . x .   | . . x .     | . . x .    | . . x .   | . . x .    | . . x x',
      bear:     '-1 . . -1 | . . . .    | -1 . . -1 | . . 0 .     | 1 . . 1    | . . 0f .  | -3 . . -3  | . . -3s .',
      bat:      '2 . 1 .   | -1 . . .   | 2 . 3 .   | 4 . . .     | 4 . 3 .    | 1 . . .   | 2 . 1 .    | -3s . . .',
      witch:    '. . . 0   | . 2 . .    | . . . .   | . -1/2 . .  | . . . .    | . 1 . 4   | . . . 2    | . . . 2',
    },
    // An argument: the cat complains, something in the pipes burps back.
    argument: {
      trike:    'x . . .   | x . . .    | x . . x   | x . . .     | x . . .    | x . . .   | x . . x    | x . . .',
      fox:      '. . x .   | . . x .    | . . x .   | . . x .     | . . x .    | . . x .   | . . x .    | x/x . x x/x',
      hedgehog: '. . . .   | . . . x    | . . . .   | . . . x     | . . . .    | . . . x   | . . . .    | . . . .',
      bear:     '-1 . -1/-1 . | 0 . -1 . | -1 . . .  | . . -2 .   | -1 . -1/-1 . | 1 . 0 . | -1 . . .   | -3 . -3s .',
      cat:      '. 1 1/1 1 | 2 . 1 .    | . . . .   | . . . .     | . 1 1/1 2  | 3 . 4 .   | . . . .    | . . . .',
      witch:    '. . . .   | . . . .    | . 1! . 0! | 1! . . .    | . . . .    | . . . .   | . 1! 1! .  | 0! . . .',
      frog:     '. . . .   | . . . .    | . . . .   | . . 2/3 2   | . . . .    | . . . .   | . . . .    | . 2 . 2',
    },
    // Up, up, up: every two bars starts a rung higher (D minor, E minor, F, G) and the xylophone finishes each run.
    ladder: {
      trike:    'x . . .   | x . . .    | x . . .   | x . . .     | x . x .    | x . x .   | x . x .    | x . x .',
      fox:      '. . x .   | . . x .    | . . x .   | . . x .     | . . x .    | . . x .   | . . x x    | x/x x/x x/x x/x',
      bear:     '1 . 1 .   | -4 . 1 .   | 2 . 2 .   | -3 . 2 .    | 0f . 0f .  | 0 . 0f .  | -2 . -2 .  | 1 . -3s .',
      frog:     '-2/-1 0/1 . 1 | . . . . | -1/0 1/2 . 2 | . . . . | 0/1 2/3 . 4 | . . . .  | 1/2 3/4 . 3 | . . . .',
      snail:    '. . . .   | -4/-2 -1/1 . -1 | . . . . | -3/-2 -3s/2 . 1 | . . . . | -1/0 2/4 . 2 | . . . . | -2/-1 1/3 4 3',
      raccoon:  '. x . x   | . x . x    | . x . x   | . x . x     | . x . x    | . x . x   | . x . x    | . . . .',
    },
  },
  order: ['tiptoe', 'hook', 'answer', 'skylight', 'cave', 'hook', 'argument', 'ladder', 'skylight', 'skylight2', 'cave', 'tiptoe', 'answer', 'ladder', 'skylight2'],
});

const BOSS = band('boss', {
  tempo: 300, backdrop: 'volcano',
  sounds: {
    trike: { preset: 'kick-stomp', gain: 1.2 }, fox: { preset: 'snare-fat', gain: 1 }, raccoon: { preset: 'hat-crash', gain: .8 }, hedgehog: { preset: 'shaker-tamb', gain: .6 },
    bear: { preset: 'bass-synth', gain: 1.3 }, trex: { preset: 'keytar-lead', gain: 1.3 }, moose: { preset: 'organ-circus', gain: .75 }, snail: { preset: 'bell-xylo', gain: .65 },
    bat: { preset: 'theremin-whoop', gain: 1.4 }, cat: { preset: 'meow-yowl', gain: 1.6 }, witch: { preset: 'bubble-burp', gain: 1.2 }, frog: { preset: 'pluck-pizz', gain: .9 },
  },
  alt: { trike: 'kick-tom', raccoon: 'hat-tss' },
  parts: {
    // He wakes up: stomps and the gallop on a low A.
    stomp: {
      trike:   'x . . .   | x . . .    | x . . .   | x . x .     | x . . .    | x . . .   | x . x .    | x x x x',
      fox:     '. . x .   | . . x .    | . . x .   | . . x x/x   | . . x .    | . . x .   | . . x .    | . . x/x x/x',
      raccoon: 'x . . .   | . . . .    | . . . .   | . . . .     | x . . .    | . . . .   | . . . .    | . . . .',
      bear:    '-1 . -1/-1 -1 | 0 . -1 -2 | -1 . -1/-1 -1 | 1 . 0 -2 | 0f . 0f/0f 0f | 0f . 0 . | -3 . -3/-3 -3 | -3 . -3s .',
      bat:     '. . . .   | . . . .    | . . . .   | . . 2 .     | . . . .    | . . . .   | . . . .    | . . 4 .',
    },
    // The riff: the T-rex stamps up from A to G and falls over at the end.
    riff: {
      trike:   'x . . x   | x . . .    | x . . x   | x . . .     | x . . x    | x . . .   | x . . x    | x . x .',
      fox:     '. . x .   | . . x .    | . . x .   | . . x .     | . . x .    | . . x .   | . . x .    | . . x x/x',
      hedgehog: '. x . x  | . x . x    | . x . x   | . x . x     | . x . x    | . x . x   | . x . x    | . x . .',
      bear:    '-1 . -1/-1 -1 | 0 . -1 -2 | -1 . -1/-1 -1 | 1 . 0 -2 | 0f . 0f/0f 0f | 0f . 0 . | -3 . -3/-3 -3 | -3 . -3s .',
      trex:    '-1 . -1/0 . | 1 . 2 .  | 3 2 . 1   | 0 1/0 -1 .  | 4 . 4/3 .  | 2 . 0 .   | 2 . 2/3 2  | -3s . 1 .',
    },
    // The riff with a xylophone falling down the stairs behind it.
    riff2: {
      trike:   'x . . x   | x . . .    | x . . x   | x . . .     | x . . x    | x . . .   | x . . x    | x . x .',
      fox:     '. . x .   | . . x .    | . . x .   | . . x .     | . . x .    | . . x .   | . . x .    | . . x x/x',
      bear:    '-1 . -1/-1 -1 | 0 . -1 -2 | -1 . -1/-1 -1 | 1 . 0 -2 | 0f . 0f/0f 0f | 0f . 0 . | -3 . -3/-3 -3 | -3 . -3s .',
      trex:    '-1 . -1/0 . | 1 . 2 .  | 3 2 . 1   | 0 1/0 -1 .  | 4 . 4/3 .  | 2 . 0 .   | 2 . 2/3 2  | -3s . 1 .',
      snail:   '. 4/3 . 2/1 | . 2 . 2/3 | . 4/3 . 2/1 | . 2 . 2   | . 4/3 . 2/0 | . 4 . 2/4 | . 2/1 . 2 | . 2/3 . 2',
    },
    // The circus: he juggles. C, G, A minor, E, with the wheezy organ.
    circus: {
      trike:   'x . . .   | x . . .    | x . . .   | x . . .     | x . . .    | x . . .   | x . . .    | x x x x',
      fox:     '. . x .   | . . x .    | . . x .   | . . x x     | . . x .    | . . x .   | . . x .    | x/x x/x x/x x/x',
      bear:    '0 . -2 .  | 0 . -2 .   | -2 . 1 .  | -2 . 1 .    | -1 . -3 .  | -1 . -3 . | -3 . -3s . | -3 . -2 .',
      frog:    '. 2 . 2   | . 3 . 3    | . 1 . 1   | . 3 . 3     | . 0 . 0    | . 2 . 2   | . -3s . -3s | . 2 . .',
      moose:   '2/3 2/1 0 . | 2 . 3 .  | 1/2 1/0 -2 . | 1 . 2 .  | 0/1 0/-1 -3 . | 0 . 1 . | 2 . -3s .  | 2/3 2/3 2/3 2',
    },
    // The chant: tom-toms, whoops, a yowl, and his answer from the other end.
    chant: {
      trike:   'x . 0! 0!/0! | x . 2! . | x . 0! 0!/0! | x . 3! 2! | x . 0! 0!/0! | x . 2! . | x . 0! 0!/0! | x x x x',
      fox:     '. . x .   | . . x .    | . . x .   | . . x .     | . . x .    | . . x .   | . . x .    | . . x x',
      bear:    '-1 . . -1 | . -1 . .   | -1 . . -1 | . -1 -2 .   | -1 . . -1  | . -1 . .  | -3 . . -3  | . -3 -3s .',
      bat:     '-1 . -1 . | 2 . 2 .    | . . . .   | . . . .     | -1 . -1 .  | 4 . 4 .   | . . . .    | . . . .',
      witch:   '. . . .   | . . . .    | 1 . 1 .   | 0 . . .     | . . . .    | . . . .   | 1 . 1/1 1  | 0 . . .',
      cat:     '. . . .   | . . . .    | . . . .   | . . . .     | . . . .    | . . . .   | . . . .    | . 1 . .',
    },
    // The big tune, over A minor, F, G and E.
    charge: {
      trike:   'x . x .   | x . x .    | x . x .   | x . x .     | x . x .    | x . x .   | x . x .    | x . x x',
      fox:     '. . x .   | . . x .    | . . x .   | . . x x     | . . x .    | . . x .   | . . x .    | . x/x x x/x',
      bear:    '-1 -1 . -1 | -1 -1 . -1 | 0f 0f . 0f | 0f 0f . 0 | -2 -2 . -2 | -2 -2 . -2 | -3 -3 . -3 | -3 -3 . -3s',
      trex:    '4 . . 4   | 3 . 2 .    | 4 . . 3   | 2 . 0 .     | 3 . . 3    | 2 . 1 .   | 2 . 1 2    | -3s . . .',
      moose:   '2 . . 2   | 0 . 0 .    | 0 . . 0   | -1 . -1 .   | 1 . . 1    | -3s . -2 . | -3s . -3s . | -3s . . .',
    },
    // He has lost sight of you. Tiptoe.
    sneak: {
      trike:   'x . . .   | . . . .    | x . . .   | . . . .     | x . . .    | . . . .   | x . x .    | x . x .',
      raccoon: '. . x! .  | . . x! .   | . . x! .  | . . x! x!   | . . x! .   | . . x! .  | . . x! .   | x! x! x! x!/x!',
      frog:    '-1 . -1/0 . | 1 . 2 .  | 3 2 . 1   | 0 1/0 -1 .  | 4 . 4/3 .  | 2 . 0 .   | 2 . 2/3 2  | -3s . 1 .',
      bear:    '-1 . . .  | . . -1 .   | -1 . . .  | . . -2 .    | 0f . . .   | . . 0f .  | -3 . . -3  | -3 . -3s .',
      witch:   '. . . .   | . . . 1    | . . . .   | . . . 0     | . . . .    | . . . 1   | . . . .    | . . . .',
    },
    // Up the ropes: sixteenths that climb over a rolling snare.
    ropes: {
      trike:   'x . x .   | x . x .    | x . x .   | x . x .     | x . x .    | x . x .   | x x x x    | x x x x',
      fox:     '. . x .   | . . x .    | . . x .   | . . x x     | . x . x    | . x . x   | x/x . x/x . | x/x x/x x/x x/x',
      bear:    '1 . 1 1   | -4 . 1 .   | 0f . 0f 0f | 0 . 0f .   | -2 . -2 -2 | 1 . -2 .  | -3 . -3 -3 | -3 . -3s .',
      trex:    '-2/-1 0/1 2 1 | -1/0 1/2 3 . | -1/0 1/2 3 2 | 0/1 2/3 4 . | 0/1 2/3 4 3 | 1/2 3/4 3 . | 2/3 2/1 2 . | 2 3 4 .',
      raccoon: '. . . .   | . . . .    | . . . .   | . . . .     | . . . .    | . . . .   | . . . .    | . . . .',
    },
  },
  order: ['stomp', 'riff', 'riff2', 'circus', 'riff', 'charge', 'chant', 'ropes', 'charge', 'circus', 'riff2', 'sneak', 'chant', 'ropes', 'charge', 'riff2'],
});

mkdirSync(new URL('../songs/', here), { recursive: true });
for (const { file, p, parts, order, tempo } of [CLIMB, BOSS]) {
  const blob = await exportBand(p, async () => null), bytes = Buffer.from(await blob.arrayBuffer());
  const back = await importBand(new Blob([bytes]), { model, presets }); if (back.error || back.warnings.length) throw new Error(`${file} does not read back: ${JSON.stringify(back.error || back.warnings)}`);
  const count = q => q.songs.reduce((n, s) => n + s.steps.reduce((m, t) => m + t.cells.reduce((k, c) => k + c.length, 0), 0), 0); if (count(p) !== count(back.project) || !back.project.chainOn) throw new Error(`${file}: notes were lost`);
  writeFileSync(new URL(`../songs/${file}.scraggle`, here), bytes);
  console.log(`${file}.scraggle  ${bytes.length} bytes, ${p.songs.length} parts, ${order.length} links, ${count(p)} notes, ${(order.length * 32 * 60 / tempo).toFixed(1)} s a loop`);
  if (process.argv.includes('--check')) check(p, parts);
}
// what a tune does against the bass: how many of its notes on the beat are a semitone (or a major seventh) from the note the bass holds
function check(p, parts) {
  const midi = n => { const i = p.instruments.find(q => q.id === n.inst), pr = PRESETS[n.preset || i.preset], r = pr.root ?? 60; return r + ladderSemis(n.pitch, r) + Math.round(12 * Math.log2(fxRatio((n.fx || i.fx).pitch))); };
  const NAMES = 'C C# D D# E F F# G G# A A# B'.split(' '), tunes = ['frog', 'snail', 'owl', 'bat', 'trex', 'moose', 'cat'];
  for (const s of p.songs) {
    let bass = null, clash = [], on = 0, lo = 99, hi = 0; const names = [];
    s.steps.forEach((t, i) => t.cells.forEach((c, k) => { const b = c.find(n => n.inst === 'i-bear'); if (b) bass = midi(b); const m = c.filter(n => tunes.includes(n.inst.slice(2))).map(midi);
      for (const x of m) { on++; lo = Math.min(lo, x); hi = Math.max(hi, x); const d = bass == null ? 0 : ((x - bass) % 12 + 12) % 12; if (d === 1 || d === 11 || d === 6) clash.push(`${i}${k ? '+' : ''}:${NAMES[x % 12]}/${NAMES[bass % 12]}`); }
      for (let a = 0; a < m.length; a++) for (let e = 0; e < a; e++) if ([1, 11].includes(Math.abs(m[a] - m[e]) % 12)) clash.push(`${i}:${NAMES[m[a] % 12]}-${NAMES[m[e] % 12]}`); }));
    console.log(`  ${s.id.padEnd(12)} tune notes ${String(on).padStart(3)}  range ${lo}-${hi}  rubs: ${clash.join(' ') || 'none'}`);
  }
}
