// Built-in demo songs for Scraggle Band, as data in the app's own song shape (PLAN.md section 5).
// No DOM, no storage, no audio, and no imports: the model helpers are passed in by the caller.
//
//   DEMOS                      [{ id, name, level, mood, color, emblem, backdrop, song, instruments?, inSet? }]
//   DEMO_SET                   { ids, chain }   four short songs that chain into one tune
//   getDemo(id)                the demo, or null
//   addDemo(project, id, deps)        appends a fresh copy of the song; returns the new song id (or null)
//   addDemoSet(project, deps)         appends the whole set and makes it the chain; returns { songIds, chain } (or null)
//   demoThumbnail(demo)        { bars, levels, bits, cast } for drawing a tile
//   shelfOrder()               what the demo shelf shows, simplest first: [{ kind: 'song', demo } ..., { kind: 'set', demos }]
//   previewProject(project, what, deps)   a throw-away copy of the project with the demo (or 'set') added, for listening
//   startWithDemo(project, deps)      makes the simplest demo the one song of a brand-new project
//   isUntouchedStart(project, deps)   true while the project is still exactly that brand-new project
//
// WHOSE SOUND IS IT. Some demos were written for another sound of the snail, witch, bat or T-rex, and
// an instrument belongs to the whole project. A demo's sound is given to a character only when
//   - the kid has not changed that character's sound (it is the factory one, or one a demo gave it), and
//   - no song that was already in the project uses that character.
// So adding a demo never changes how a song that was there before sounds; at worst the demo plays
// with the sound the kid's own songs have.
//
// Musical ground rules (the same ones the sound engine uses):
//   - a step is one beat of the grid and a bar is 4 steps; `tempo` is steps per minute. Think of a
//     step as an eighth note, so tempo 200 is a tune at 100 beats per minute and a split step is a
//     pair of sixteenths;
//   - `pitch` walks a C major pentatonic ladder (C D E G A) from the preset's root, so every
//     combination is consonant. Demos stay on the eight rungs the picker shows (-3..+4), so a kid can
//     reach every note that is in them;
//   - at most 4 notes sound in one cell.
//
// NOBODY HAS HEARD THESE. They were written on paper from the preset definitions; run
// `node js/demos/demos.test.js --print` to see each one as a grid.

// ---------- lane notation -> song shape ----------
// One line per character, one token per step, `|` between bars (decoration only):
//   .      rest            x      hit (pitch 0)          -2 .. 4   a note on that rung of the ladder
//   a/b    a split step: `a` sounds on the first half and `b` on the second (each is . x or a rung)
// A step is split for everybody as soon as one lane splits it; plain tokens then sit in the first half.
function tune(tempo, bars, lanes) {
  const count = bars * 4;
  const steps = Array.from({ length: count }, () => ({ cells: [[]] }));
  for (const [character, line] of Object.entries(lanes)) {
    const tokens = line.split(/[\s|]+/).filter(Boolean);
    if (tokens.length !== count) throw new Error(`demo lane "${character}" has ${tokens.length} steps, wanted ${count}`);
    tokens.forEach((token, i) => {
      const halves = token.split('/');
      if (halves.length > 2) throw new Error(`demo lane "${character}": bad token "${token}"`);
      if (halves.length === 2 && steps[i].cells.length === 1) steps[i].cells.push([]);
      halves.forEach((half, c) => {
        if (half === '.') return;
        const pitch = half === 'x' ? 0 : Number(half);
        if (!Number.isInteger(pitch)) throw new Error(`demo lane "${character}": bad token "${token}"`);
        steps[i].cells[c].push({ inst: `i-${character}`, pitch });
      });
    });
  }
  return { tempo, bars, steps };
}

// ---------- sounds the demos change ----------
// Instruments belong to the whole project, not to one song, so a character sounds the same in every
// demo that changes it: one entry here per character, and each demo lists the ones it uses.
const SOUND = {
  snail: { preset: 'bell-musicbox', fx: { reverb: 1 } },     // a music box in a big room
  witch: { fx: { echo: 1 } },                                // bubbles that plip again
  bat: { preset: 'theremin-ghost', fx: { reverb: 1 } },      // a wobbly, friendly ghost
  trex: { preset: 'keytar-chip', fx: { echo: 1 } },          // video-game keytar
};
const sounds = (...characters) => Object.fromEntries(characters.map((ch) => [`i-${ch}`, SOUND[ch]]));

// The first preset of each family (js/audio/presets.js); the test checks this table against it.
// Used to tell whether an instrument still sounds the way it came.
export const DEFAULT_PRESET = {
  fox: 'snare-pop', trike: 'kick-boom', raccoon: 'hat-tss', hedgehog: 'shaker-maraca', bear: 'bass-tuba',
  frog: 'pluck-banjo', owl: 'flute-toot', trex: 'keytar-lead', witch: 'bubble-bloop', bat: 'theremin-ooo',
  snail: 'bell-xylo', moose: 'organ-squeeze', cat: 'meow-mew',
};

// ---------- the songs ----------
const LIST = [
  // ===== level 1: a four-year-old could have made these =====
  {
    id: 'stomp-clap', name: 'Stomp Stomp Clap', level: 1, mood: 'bouncy',
    color: 'tangerine', emblem: 'emblem6', backdrop: 'volcano',
    // Stomp, stomp, clap, and the banjo plinks one note in the gap. One sticker on every plate.
    song: tune(170, 4, {
      trike: 'x x . . | x x . . | x x . . | x x . .',
      fox:   '. . x . | . . x . | . . x . | . . x .',
      frog:  '. . . 2 | . . . 3 | . . . 2 | . . . 0',
    }),
  },
  {
    id: 'hello-hello', name: 'Hello, Hello', level: 1, mood: 'gentle',
    color: 'pink', emblem: 'emblem5', backdrop: 'kitchen',
    // The moose says two notes, the owl answers two notes higher up, and the cat has the last word.
    song: tune(150, 4, {
      moose: '0 . 2 . | . . . . | 0 . 1 . | . . . .',
      owl:   '. . . . | 3 . 2 . | . . . . | 2 . 0 .',
      cat:   '. . . . | . . . 0 | . . . . | . . . 0',
    }),
  },

  // ===== level 2: a groove, a bass line and a tune with its own pitches =====
  {
    id: 'bear-walk', name: 'Bear Walk', level: 2, mood: 'groovy',
    color: 'mint', emblem: 'emblem3', backdrop: 'forest',
    // Boom-chick drums with cymbals on the off-beats, a walking tuba (C C G E, A A G A) and a banjo
    // lick that climbs in bar 1 and comes back down in bars 3 and 4.
    song: tune(200, 4, {
      trike:   'x . . . | x . . x | x . . . | x . . x',
      fox:     '. . x . | . . x . | . . x . | . . x .',
      raccoon: '. x . x | . x . . | . x . x | . x . .',
      bear:    '0 . 0 . | 3 . 2 . | -1 . -1 . | -2 . -1 .',
      frog:    '. . 2 3 | 4 . . . | . . 4 3 | 2 . 1 .',
    }),
  },
  {
    id: 'sleepy-snail', name: 'Sleepy Snail', level: 2, mood: 'sleepy',
    color: 'sky', emblem: 'emblem2', backdrop: 'swamp',
    instruments: sounds('snail'),
    // Slow. A music-box tune rocks up and back down to the home note, one tuba note per bar holds it
    // up, the maracas sway, and the owl sighs "mi re do" once the snail has finished.
    song: tune(110, 4, {
      hedgehog: '. . x . | . . x . | . . x . | . . x .',
      bear:     '0 . . . | -1 . . . | -2 . . . | 0 . . .',
      snail:    '2 . 3 . | 4 . 3 . | 2 . 1 . | 0 . . .',
      owl:      '. . . . | . . . . | . . . . | . 2 1 0',
    }),
  },
  {
    id: 'moose-polka', name: 'Moose Polka', level: 2, mood: 'jolly',
    color: 'yellow', emblem: 'emblem0', backdrop: 'kitchen',
    // Oom-pah: the tuba on the beat (C G, C G, G D, C G), maracas on every off-beat, and the
    // accordion on top with the tune.
    song: tune(240, 4, {
      trike:    'x . . . | x . . . | x . . . | x . x .',
      hedgehog: '. x . x | . x . x | . x . x | . x . x',
      bear:     '0 . -2 . | 0 . -2 . | -2 . 1 . | 0 . -2 .',
      moose:    '2 . 2 3 | 4 . 3 . | 1 . 1 2 | 3 2 0 .',
    }),
  },
  {
    id: 'cauldron-creep', name: 'Cauldron Creep', level: 2, mood: 'spooky',
    color: 'lilac', emblem: 'emblem1', backdrop: 'cave',
    instruments: sounds('witch', 'bat'),
    // Spooky but friendly, and it leans on the low A so it sounds a little minor. A slow heartbeat
    // and a ticking cymbal, a tiptoe tuba, the witch's echoing bubbles asking in the odd bars and the
    // bat's ghost theremin answering "woo-oo-OOO" in the even ones, sliding down to the low A at the end.
    song: tune(150, 8, {
      trike:   'x . . . | x . . . | x . . . | x . . . | x . . . | x . . . | x . . . | x . . x',
      raccoon: '. . x . | . . x . | . . x . | . . x . | . . x . | . . x . | . . x . | . . x .',
      bear:    '-1 . . -1 | . . 2 . | -1 . . -1 | . . 0 . | -1 . . -1 | . . 2 . | -2 . . -2 | . . -3 .',
      witch:   '0 . 2 . | . . . . | 0 . 2 0 | . . . . | 0 . 2 . | . . . . | 2 . 0 -1 | . . . .',
      bat:     '. . . . | 2 2 4 . | . . . . | 2 2 1 . | . . . . | 4 4 3 2 | . . . . | 1 0 -1 .',
    }),
  },

  // ===== level 3: show-offs (8 bars, split steps, effects, other sound variations) =====
  {
    id: 'dino-disco', name: 'Dino Disco', level: 3, mood: 'fast and silly',
    color: 'pink', emblem: 'emblem4', backdrop: 'volcano',
    instruments: sounds('trex'),
    // Fast. Kick on every beat, snare on the back-beat, cymbals on the off-beats with a few doubled.
    // The tuba bounces root and fifth (C, A, C, G). The video-game keytar plays a riff, the cat answers
    // "meow meow", and split steps turn the keytar's runs and the last snare fill into sixteenths.
    song: tune(280, 8, {
      trike:   'x . x . | x . x . | x . x . | x . x .   | x . x .     | x . x . | x . x .   | x . . .',
      fox:     '. . x . | . . x . | . . x . | . . x .   | . . x .     | . . x . | . . x .   | . . x/x x/x',
      raccoon: '. x . x | . x . x | . x . x | . x . x/x | . x . x     | . x . x | . x . x/x | . x . .',
      bear:    '0 . 0 3 | 0 . 0 3 | -1 . -1 2 | -1 . -1 2 | 0 . 0 3   | 0 . 0 3 | -2 . -2 1 | -2 . 0 .',
      trex:    '2 2 . 3 | 4 . . . | 2 2 . 3 | 4/3 2/1 0 . | 0/2 3/4 . 3 | 2 . . . | 1 1 . 2   | 3/2 1/0 . .',
      cat:     '. . . . | . . 0 0 | . . . . | . . . .   | . . . .     | . . 0 0 | . . . .   | . . . 0',
    }),
  },
  {
    id: 'big-parade', name: 'Big Parade', level: 3, mood: 'grand',
    color: 'mint', emblem: 'emblem7', backdrop: 'forest',
    instruments: sounds('snail', 'witch'),
    // Nine of the band, so the stage is full. A march: the tune is handed round every two bars. The
    // banjo asks (rising), the flute answers (falling), the accordion asks again while the maracas
    // join in, and the music box finishes with sixteenth-note twinkles. The snare rolls into every
    // second bar, a bubble pops after each first half, and everybody lands together at the end.
    song: tune(220, 8, {
      trike:    'x . . . | x . . .   | x . . . | x . . .   | x . . . | x . . .   | x . . .     | x . x .',
      fox:      '. . x . | . . x x/x | . . x . | . . x x/x | . . x . | . . x x/x | . . x .     | . x/x x .',
      hedgehog: '. . . . | . . . .   | . . . . | . . . .   | . x . x | . x . .   | . x . x     | . x . .',
      bear:     '0 . 3 . | 0 . 3 .   | -1 . 2 . | -1 . 2 . | 0 . 3 . | 0 . 3 .   | -2 . 1 .    | 0 . . .',
      frog:     '0 2 3 . | 2 3 4 .   | . . . . | . . . .   | . . . . | . . . .   | . . . .     | . . . .',
      owl:      '. . . . | . . . .   | 4 3 2 . | 3 2 0 .   | . . . . | . . . .   | . . . .     | . . 2 .',
      moose:    '. . . . | . . . .   | . . . . | . . . .   | 0 2 3 . | 2 3 4 .   | . . . .     | . . . .',
      snail:    '. . . . | . . . .   | . . . . | . . . .   | . . . . | . . . .   | 4/3 2/3 4 . | 3/2 1/2 0 .',
      witch:    '. . . 2 | . . . .   | . . . 2 | . . . .   | . . . 2 | . . . .   | . . . 4     | . . . .',
    }),
  },

  // ===== the set: four short songs at one tempo that chain into one tune =====
  {
    id: 'set-intro', name: 'Set: the band walks on', level: 2, mood: 'groovy', inSet: true,
    color: 'sky', emblem: 'emblem0', backdrop: 'forest',
    // Just the rhythm section: kick, maracas and a two-note tuba figure.
    song: tune(200, 4, {
      trike:    'x . . . | x . . . | x . . . | x . x .',
      hedgehog: '. . x . | . . x . | . . x . | . . x x',
      bear:     '0 . . 0 | 3 . . . | 0 . . 0 | 3 . 2 .',
    }),
  },
  {
    id: 'set-verse', name: 'Set: the tune', level: 2, mood: 'groovy', inSet: true,
    color: 'yellow', emblem: 'emblem3', backdrop: 'forest',
    // Same bass, the snare replaces the maracas, and the banjo brings a tune that ends up in the air.
    song: tune(200, 4, {
      trike: 'x . . . | x . . . | x . . . | x . x .',
      fox:   '. . x . | . . x . | . . x . | . . x .',
      bear:  '0 . . 0 | 3 . . . | 0 . . 0 | 3 . 2 .',
      frog:  '2 . 2 3 | . . 2 . | 2 . 2 3 | 4 . . .',
    }),
  },
  {
    id: 'set-chorus', name: 'Set: everybody', level: 2, mood: 'happy', inSet: true,
    color: 'tangerine', emblem: 'emblem4', backdrop: 'forest',
    // The big bit: the bass moves (A, C, G, C), the flute sings over the top and comes home to C.
    song: tune(200, 4, {
      trike:    'x . . x | x . . . | x . . x | x . . .',
      fox:      '. . x . | . . x . | . . x . | . . x .',
      hedgehog: '. x . x | . x . x | . x . x | . x . x',
      bear:     '-1 . -1 . | 0 . 0 . | -2 . -2 . | 0 . . 0',
      owl:      '4 . 3 2 | 3 . . . | 1 . 2 3 | 2 . 0 .',
    }),
  },
  {
    id: 'set-break', name: 'Set: cat break', level: 2, mood: 'silly', inSet: true,
    color: 'lilac', emblem: 'emblem5', backdrop: 'forest',
    // Everything drops out for the cat, then a snare fill throws the tune back to the chorus.
    song: tune(200, 4, {
      trike:    'x . . . | . . . . | x . . . | . . . .',
      fox:      '. . . . | . . . . | . . . . | x . x x',
      hedgehog: '. x . x | . x . . | . x . x | . . . .',
      cat:      '. . 0 . | . . 2 0 | . . 0 . | . . . .',
    }),
  },
];

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const v of Object.values(value)) deepFreeze(v);
  }
  return value;
}

export const DEMOS = deepFreeze(LIST);

// Intro, the tune twice, everybody, the cat's break, everybody again (and round it goes).
export const DEMO_SET = deepFreeze({
  ids: ['set-intro', 'set-verse', 'set-chorus', 'set-break'],
  chain: ['set-intro', 'set-verse', 'set-verse', 'set-chorus', 'set-break', 'set-chorus'],
});

export const MAX_SONGS = 12;      // same number as js/chain/songs.js; pass opts.maxSongs to change it

export function getDemo(id) {
  return DEMOS.find((d) => d.id === id) ?? null;
}

// ---------- a tile's worth of data ----------
// levels: one number per step, 0-4 = how many stickers sound there (the busier half of a split step)
// bits:   the same as '1'/'0' characters, the format js/chain/songs.js draws its dot maps from
// cast:   character ids in the order they first play
export function demoThumbnail(demo) {
  const song = demo?.song;
  if (!song) return { bars: 0, levels: [], bits: '', cast: [] };
  const levels = song.steps.map((s) => Math.min(4, Math.max(...s.cells.map((cell) => cell.length))));
  const cast = [];
  for (const s of song.steps) {
    for (const cell of s.cells) {
      for (const n of cell) {
        const ch = n.inst.replace(/^i-/, '');
        if (!cast.includes(ch)) cast.push(ch);
      }
    }
  }
  return { bars: song.bars, levels, bits: levels.map((n) => (n ? '1' : '0')).join(''), cast };
}

// ---------- adding a demo to a project ----------
const FX_KEYS = ['echo', 'reverb', 'crunch', 'underwater', 'wobble', 'pitch'];

// What a built-in instrument looks like after `tweak` has been laid over its factory settings.
function stateWith(base, tweak) {
  const fx = Object.fromEntries(FX_KEYS.map((k) => [k, tweak?.fx?.[k] ?? 0]));
  return { preset: tweak?.preset ?? base, fx, gain: tweak?.gain ?? 1 };
}
function sameState(inst, state) {
  if (inst.preset != null && inst.preset !== state.preset) return false;
  if ((Number.isFinite(inst.gain) ? inst.gain : 1) !== state.gain) return false;
  return FX_KEYS.every((k) => (inst.fx?.[k] ?? 0) === state.fx[k]);
}

// "Untouched by the kid": a built-in synth that still has its factory sound, or exactly the sound
// one of the demos gave it. Anything else was set by hand on the instrument card and is left alone.
function untouched(inst, presets) {
  if (!inst || !inst.builtin || inst.kind !== 'synth') return false;
  const base = presets?.presetFor?.(inst.character) ?? DEFAULT_PRESET[inst.character] ?? null;
  if (sameState(inst, stateWith(base, null))) return true;
  return DEMOS.some((d) => d.instruments?.[inst.id] && sameState(inst, stateWith(base, d.instruments[inst.id])));
}

// True when a song other than the ones in `mine` (ids) has a note for the instrument.
function usedElsewhere(project, instId, mine) {
  return project.songs.some((song) => !mine.has(song.id) &&
    song.steps.some((s) => s.cells.some((cell) => cell.some((n) => n.inst === instId))));
}

// `mine`: ids of the songs this demo has just added (they do not count as "already there").
function applySounds(project, demo, { model, presets }, mine = new Set()) {
  for (const [instId, tweak] of Object.entries(demo.instruments ?? {})) {
    const inst = model.getInstrument(project, instId);
    if (!untouched(inst, presets) || usedElsewhere(project, instId, mine)) continue;
    const base = presets?.presetFor?.(inst.character) ?? DEFAULT_PRESET[inst.character] ?? inst.preset;
    const want = stateWith(base, tweak);
    if (want.preset && (!presets?.isPreset || presets.isPreset(want.preset))) model.setPreset(inst, want.preset);
    for (const k of FX_KEYS) model.setFx(inst.fx, k, want.fx[k]);
    model.setGain(inst, want.gain);
  }
}

// The demo's own colour and emblem, unless a song in the project already wears that pair.
function freeLook(project, demo, model) {
  const taken = (c, e) => project.songs.some((s) => s.color === c && s.emblem === e);
  if (!taken(demo.color, demo.emblem)) return { color: demo.color, emblem: demo.emblem };
  for (const emblem of model.EMBLEMS) if (!taken(demo.color, emblem)) return { color: demo.color, emblem };
  for (const color of model.SONG_COLORS) for (const emblem of model.EMBLEMS) if (!taken(color, emblem)) return { color, emblem };
  return { color: demo.color, emblem: demo.emblem };
}

function freshSongId(project, makeId) {
  let id = makeId('s');
  for (let i = 0; i < 50 && project.songs.some((s) => s.id === id); i++) id = makeId('s');
  return id;
}

function appendSong(project, demo, { model, uid }) {
  const known = new Set(project.instruments.map((i) => i.id));
  const steps = demo.song.steps.map((s) => ({
    cells: s.cells.map((cell) => cell.filter((n) => known.has(n.inst)).map((n) => ({ inst: n.inst, pitch: n.pitch }))),
  }));
  return model.addSong(project, {
    id: freshSongId(project, uid ?? model.uid),
    ...freeLook(project, demo, model),
    tempo: demo.song.tempo,
    bars: demo.song.bars,
    steps,
  });
}

// Appends a fresh copy of the demo's song (new id) to `project`, and gives the characters the sounds
// the demo was written for wherever the kid has not changed that character's sound. Mutates `project`
// (call it inside store.update). Returns the new song's id, or null when the demo is unknown or the
// project is full.
//   deps.model     js/core/model.js (required)
//   deps.uid       (prefix) => id; defaults to model.uid
//   deps.presets   the { presetFor, isPreset } object main.js builds; optional
//   deps.maxSongs  defaults to MAX_SONGS
//   deps.open      true = also switch to the new song and to the demo's backdrop
export function addDemo(project, demoId, deps = {}) {
  const demo = getDemo(demoId);
  const { model } = deps;
  if (!demo || !model || !project || !Array.isArray(project.songs)) return null;
  if (project.songs.length >= (deps.maxSongs ?? MAX_SONGS)) return null;
  const song = appendSong(project, demo, deps);
  applySounds(project, demo, deps, new Set([song.id]));
  if (deps.open) {
    project.currentSongId = song.id;
    project.backdrop = demo.backdrop;
  }
  return song.id;
}

// Appends every part of the demo set and a song that links them, makes it the current song and switches
// link play on (the songs that were there stay). All or nothing: returns null and changes nothing when
// the parts or the song do not fit. Returns { songIds: { [demoId]: partId }, chainId, chain: [partId] }.
// deps as for addDemo, and deps.maxChains; deps.open switches to the song's first part and to the set's backdrop.
export function addDemoSet(project, deps = {}) {
  const { model } = deps;
  if (!model || !project || !Array.isArray(project.songs)) return null;
  if (project.songs.length + DEMO_SET.ids.length > (deps.maxSongs ?? MAX_SONGS)) return null;
  if (project.chains.length >= (deps.maxChains ?? model.MAX_CHAINS)) return null;
  const songIds = {};
  for (const id of DEMO_SET.ids) songIds[id] = appendSong(project, getDemo(id), deps).id;
  const mine = new Set(Object.values(songIds));
  for (const id of DEMO_SET.ids) applySounds(project, getDemo(id), deps, mine);
  const chain = model.addChain(project, { links: DEMO_SET.chain.map((id) => songIds[id]) }, { max: Infinity });
  model.selectChain(project, chain.id);
  model.setChainOn(project, true);
  if (deps.open) {
    project.currentSongId = chain.links[0];
    project.backdrop = getDemo(DEMO_SET.chain[0]).backdrop;
  }
  return { songIds, chainId: chain.id, chain: chain.links.slice() };
}

// ---------- the shelf ----------
export const SET = 'set';

// Stand-alone demos, simplest first (the order they are written in settles ties), then the set, which
// needs the chain to make sense.
export function shelfOrder() {
  const songs = DEMOS.filter((d) => !d.inSet).map((demo, i) => ({ demo, i }))
    .sort((a, b) => a.demo.level - b.demo.level || a.i - b.i)
    .map(({ demo }) => ({ kind: 'song', id: demo.id, demo }));
  return [...songs, { kind: 'set', id: SET, demos: DEMO_SET.ids.map(getDemo) }];
}

// A copy of the project with the demo (or, for SET, the whole set and its chain) added and opened, to
// play from without touching the real project: what the kid hears is what taking the demo would
// give them, sounds included. Works on a full project too. Returns
//   { project, mode: 'song' | 'chain', songIds: [id], chain: [id] }   or null for an unknown demo.
export function previewProject(project, what, deps = {}) {
  if (!project || !deps.model) return null;
  const copy = JSON.parse(JSON.stringify(project));
  const roomy = { ...deps, open: true, maxSongs: Infinity, maxChains: Infinity };
  if (what === SET) {
    const out = addDemoSet(copy, roomy);
    return out ? { project: copy, mode: 'chain', songIds: DEMO_SET.ids.map((id) => out.songIds[id]), chain: out.chain } : null;
  }
  const id = addDemo(copy, what, roomy);
  return id ? { project: copy, mode: 'song', songIds: [id], chain: [] } : null;
}

// ---------- the very first song ----------
export const STARTER = 'stomp-clap';

// Turns a project that model.newProject() has just made into the app's real starting point: its one
// song is the simplest demo, on that demo's backdrop. Returns the project (unchanged if that fails).
export function startWithDemo(project, deps = {}) {
  const { model } = deps;
  if (!model || !project || !Array.isArray(project.songs) || !getDemo(STARTER)) return project;
  const keep = { songs: project.songs, currentSongId: project.currentSongId, backdrop: project.backdrop };
  project.songs = [];
  if (!addDemo(project, STARTER, { ...deps, open: true })) Object.assign(project, keep);
  return project;
}

// True while nothing in the project is the kid's: the one song is still the starter note for note,
// no voice has been recorded, no photo taken, no sound or effect changed, no song linked.
export function isUntouchedStart(project, deps = {}) {
  const { model, presets } = deps;
  const demo = getDemo(STARTER);
  if (!model || !demo || !project || project.songs?.length !== 1 || project.chains?.some((c) => c.links?.length)) return false;
  const song = project.songs[0];
  if (song.tempo !== demo.song.tempo || song.bars !== demo.song.bars) return false;
  if (JSON.stringify(song.steps) !== JSON.stringify(demo.song.steps)) return false;
  if (FX_KEYS.some((k) => (project.masterFx?.[k] ?? 0) !== 0)) return false;
  return project.instruments.every((inst) => {
    if (!inst.builtin || inst.kind !== 'synth' || inst.faces?.length) return false;
    const base = presets?.presetFor?.(inst.character) ?? DEFAULT_PRESET[inst.character] ?? null;
    return sameState(inst, stateWith(base, null));
  });
}
