# Round 8: lamps, the run on the screen, the music that answers

Nobody has listened to any of this. What was measured is at the end.

Files: `js/game/lights.js` (lamps), `js/game/bling.js` (what lights what, what sounds when), `js/ui/overlay.js` (the count beside the poo), `js/audio/jazz.js` (the music that answers),
`js/audio/toysounds.js` (the toys' sounds and the four instruments), `js/audio/parts.js` (helpers, moved out of `sounds.js` unchanged), `js/shaft/lab/bling.js`, `dev/toy-bling.mjs`.
None of it acts on a level without `runs`, `lamps`, `toys` or `lab`: levels 1 and 2 are as they were.

## Lamps in a level

`lamps(id, points, n, { color })`. A line whose last point is its first is a ring. About 90 lamps a table at most. 35 to 55 units apart looks right; under 28 they melt together.

    const ring = (x, y, r, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const a = (i % n) / n * Math.PI * 2 - Math.PI / 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
    lamps('z.C', [[560, 300], [590, 215], [660, 170], [735, 200], [765, 290]], 11, { color: 0x8fe6ff });      // an arc over a target or a chute: give it the chute's (gate's, toy's) own id
    lamps('left', [[52, 860], [52, 300]], 12); lamps('right', [[788, 860], [788, 300]], 12);                  // up each wall, from the bottom: a run climbs with the lick
    lamps('wheel1', ring(280, 470, 78), 14, { color: 0xffb46a });                                            // round a wheel or a bumper, 40 or more outside what moves

- The id is the link: an event with `id: 'wheel1'` lights the strings called `wheel1`. A string may have several: `'wheel1 z.g'`. Everything else good lights the nearest string within 420.
- Good colours: 0xfff0a0 (none given), 0xffb46a, 0x8fe6ff, 0xb8f07a. Not pink (flippers), bone (bottom ways out) or gold (chutes).
- Keep them 30 away from a number plate. They lie under the poo and the walls but ON TOP of a chute's pipe and its number, so lead a string round those.
- From a toy: `world.lights.run(id, { how, times, color, reach, k, speed, wait })`, `.near(x, y, o)`, `.all(table, o)`. how: run back bounce fill flash chase out sparkle.

## A new event

One line in `WHEN` in `js/game/bling.js`: `{ lamps: 'id' | 'near' | 'all', o, music: 'turn', sound, mutes }`. An event not listed lights its strings if it has an `id`; with `big: true` the whole table runs and a turnaround plays.
Every `sim.good()` lights the nearest string and plays the next note by itself. For the split poo: `sim.emit('split', x, y)` and `sim.emit('split-gone', x, y)` are listed already.

## The tune of a level

`tune: 'sewer'` in the level's head (`level.tune`). Nothing else is needed: `js/audio/index.js` reads `world.L.tune` at the first frame. Leave `world.theme` alone, the picture uses it.
Level 3 `sewer` (G), level 4 `kitchen` (a polka in D), level 5 `garden` (B flat, in six). `bathroom` when none is named.

## What the music does

Each good thing: the next higher note of the chord of that bar, on the next sixteenth (0.085 to 0.135 s at most), six steps up at least; then it arches. Third: four notes, a horn stab, brushes. Sixth: walking bass, three stabs, eight notes, drums.
Run over: two soft notes down. Chute, gate, cleared group, unblocked, hair open, full wheel, swarm: a turnaround that lands on the next bar.

## Sounds

`world.emit('<name>', x, y, { gain })`. Those with a star are already made by `bling.js` when the toy's event comes: do not ask again.

pegdown* pegkick* pegsoft* gunkoff* brickoff* unblock* hairtear* trampin* tramp* ropehit* ropebell* jelly* cupcatch* cupdrop* wheeldone* pocketin* hood* beetlegrab* beetletoss* spidergrab* spiderthrow* flyhit* pillhit* split* splitgone*
beetleroll (half a second of it: ask every half second while he rolls), whip (the end of a whip flipper).
And: lick { n, fill }, runend { n }, turnaround.

## Measured

`node dev/toy-bling.mjs`, and `node dev/toy-bling.mjs page` for the pictures (`dev/shots/r8-bling-*.jpg`) and the run rendered with the tune into memory.
Loudest 40 ms of the new sounds 0.050 to 0.130 RMS; old ones: chain 0.085 to 0.109, knock 0.129, spring 0.150.
