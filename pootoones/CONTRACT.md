# PooToones: contract

PooToones is a copy of the music tool at `/music` ("Scraggle Band"), made on 2026-12-26 from `music/b20261224/`.
`music/` is READ ONLY, for ever: read it to see how the original behaves, never write there.

The owner's brief, word for word:
> poopfriends.com/music should stay as it is. But - make a copy of it, apply the poopfriends clay art style, and
> incorporate many poop sounds. Not everything needs to be a poop or fart sound, but most should be. Otherwise, it can all
> stay the same - and put it under /pootoones You can make more sophisticated dance moves for the characters and in the
> cinema mode, they should poo quite a bit.

And later: "you could do everything except the actual updated characters". The cast is being reviewed by the owner on a
character sheet (`/characters/`, `characters/CAST.md`). Build the band from the figures the games have today; their looks
will be replaced once the sheet is approved, so keep each character's LOOK (shapes, colours) in one place, apart from the
rig, the moves and the renderer.

## What stays exactly as it is
Everything that is not named below: the model, the store, undo, the sequencer, the tools and locks, the chain of parts,
recording a voice and a face, the library, saving and loading, exporting sound, film and sheet, the demo songs, the
layout, and the rule that there are **no words anywhere a kid can see** (aria-labels only). Character ids (`fox`,
`trike`, ... `cat`), sound families and preset ids are INTERNAL NAMES and stay, so a band or song saved in one tool
opens in the other and plays on that tool's instruments (file format and `.scraggle` extension unchanged).
Already done by the integrator: own storage names (`pootoones:v1`, IndexedDB `pootoones`, ...), page title, `main.js`
waits for `art.ready` if the art module exports one.

## Who is in the band
| internal id | family | in /music | in PooToones | sound (default preset of the family) |
|---|---|---|---|---|
| trike | kick | triceratops, bass drum | hippo | deep fart thump |
| fox | snare | fox, snare drum | wombat | wet splat |
| raccoon | hat | raccoon, cymbals | bird | short "pft" |
| hedgehog | shaker | hedgehog, maracas | rabbit | pellets in a tin |
| bear | bass | bear, tuba | elephant | long raspberry, in tune |
| frog | pluck | frog, banjo | penguin | plop in water, in tune |
| owl | flute | owl, flute | goose | squeaky toot, in tune |
| trex | keytar | t-rex, keytar | Kengo (the hero of Flushed) | stays a synth |
| witch | bubble | witch, cauldron synth | soap bubble creature | toilet gurgle |
| bat | theremin | bat, theremin | monkey | whoopee-cushion slide |
| snail | bell | snail, xylophone | rubber duck | porcelain tinks (lid, tiles, bowl), in tune |
| moose | organ | moose, accordion | cow | stays an accordion |
| cat | meow | cat, your recording | sponge | stays your recording |

The Poop Friends are little people in animal suits: the face in the hood's opening is where a photo goes ("photo
animals": any member can wear a recorded voice and a photographed face, exactly as in /music). The sponge is the one
that always is one (as the cat is). Nobody holds an instrument: the sound comes out of them.
Looks: `angrypoop/js/figure/` has the eight friends as clay figures (lumps, a rig, poses); Kengo, the monkey and the
duck exist as baked sprites in `sketches/flushed/climb/sprites.js`; the sponge and the bubble are new;
`characters/CAST.md` and `characters/cast.json` describe all of them (colours, proportions, canon notes).

## Modules and owners
| Files | Owner |
|---|---|
| `index.html`, `js/main.js`, `js/deps.js`, `js/core/*`, `CONTRACT.md`, everything not listed | the integrator. Do not edit. |
| `js/band/*`, `js/art/index.js` (and `art/heads.js`, `art/bodies.js`, to delete when unused) | BAND |
| `js/audio/presets.js`, `js/audio/voices.js`, `js/audio/clips.js` (only as far as new engines need) | SOUND |
| `js/stage/*`, `css/stage.css` | STAGE |
| `css/*` except `stage.css`, `js/art/icons.js`, `js/art/backdrops.js`, `js/art/kit.js` | CHROME |
| `dev/<module>*` | scratch pages and tests, each agent's own |

If you need a change in a file that is not yours, do not make it: work around it and put it FIRST in your report under
"Changes wanted". The other agents are working at the same time; their modules will be missing or half done. The owner
may open the page while you work: never leave a module unloadable (build in a side copy, swap in when it loads).

## BAND: the clay figures (`js/band/`, and the art contract in `js/art/index.js`)
Start from a COPY of `angrypoop/js/figure/` (do not import across games). It ray-marches clay lumps on WebGL2.

**1. The art contract, unchanged for its callers** (they are `js/ui/sticker.js`, `ui/raster.js`, the stage, the studio,
`export/sheet.js`; read how they use it): `POSE {w:200,h:260}` (feet on y 250, centred on x 100),
`CHARACTERS[id] = { color, face: { head, idle, play1, play2 } }` with each face `{ cx, cy, r, o }` in that picture's
units, `headURL(id, { hue, bare })` (100 x 100, transparent), `poseURL(id, 'idle'|'play1'|'play2', { hue, bare })`,
`faceOverURL(id, where, { hue })` (what is drawn over a photo's edge: the hood's rim; null where nothing is),
`headSVG / poseSVG / faceOverSVG` only if something still calls them. The URLs now point at pictures of the clay
figures (PNG blob or data URLs made in the page). They must be there when asked: bake on demand, synchronously, or bake
the usual ones behind an exported `ready` promise (main.js awaits it) and the unusual ones (a hue, bare) on demand.
`hue` recolours the suit; `bare` is the photo animal: no difference in body now that nobody holds an instrument, but the
face inside the hood is left empty (transparent or a plain disc, as the callers need) for the photo.
Also `propURL(name, px)` for clay props the stage needs: `poo.1` .. `poo.4` (different turds), `pile`, `splat`, `fly`,
`mop`, `roll` (toilet paper), `plunger`; say in `js/band/README.md` what exists.
If WebGL2 is missing every one of these still returns a picture (a flat drawing will do).

**2. The live band**, exported as `band` from `js/art/index.js` (so it is `app.art.band`):
```
band.ok                               false: no live figures on this device; the stage then uses the three poseURL pictures, as /music does
band.MOVES                            { [id]: { beats, loop: bool, energy: 0..1, kind: 'groove'|'accent'|'hold'|'poo'|'enter'|'leave'|'idle' } }
band.actor({ character, hue, bare }) -> actor            one per figure on stage
actor.photo(bitmap | canvas | null)   the face to wear inside the hood (photo animals); band draws it, lit, where the face is
actor.set({ move, phase, energy, face, lean, hit, look })
        move: an id of MOVES. phase: 0..1 through the move (the stage drives it from the music's clock, so the feet land on the beat);
        energy 0..1: how big; face 1|-1; lean -1..1 (toward a neighbour); hit: seconds since this figure's last note (a pulse on top
        of any move: a puff of the cheeks, a jolt of the bum); look: {x,y} -1..1, where the eyes go.
        A change of move blends over about 120 ms; springs (ears, tail, belly) carry on by themselves.
actor.spots                           after render: { head:{x,y,r}, bum:{x,y}, mouth:{x,y}, feet:{x,y} } in figure units from the feet (y up), for poo and puffs
actor.size                            { w, h } in figure units of the box draw() fills, and how tall the figure stands (elephant tallest)
band.render(actors, { time, dt, px, quality })   once a frame, before drawing: px = how many device px tall the tallest figure is drawn; quality 0..2
actor.draw(ctx, x, y, scale)          onto the stage's 2D canvas: feet at (x, y), figure units x scale = canvas px. Includes a soft contact shadow.
actor.release()
```
The dance library is the heart of this job. The owner: "You can make more sophisticated dance moves for the
characters". At least: per character 6 to 8 grooves that read differently (step-touch, hip swing, twerk, spin, the
worm, point, moonwalk, shoulder shimmy, head bang, a shuffle; big ones for the elephant and hippo, quick ones for the
bird and rabbit), 3 accents (jump, clap, kick), 2 holds (a pose for a long note), `enter`, `leave`, `idle` (breathing,
looking about), and the poo moves: `poo.squat` (strain, then relief: `actor.spots.bum` is where it comes out, and the
move says at which phase: `MOVES[id].drop`), `poo.shake` (a wiggle after), `poo.proud` (turns and points at it).
Whatever the rig cannot do today (a turn to show the back, feet that leave the floor, a head that rolls), add to it.
Thirteen figures can be on stage. Budget: a mid-range phone keeps 30 frames a second with eight of them dancing; you
choose how (a size per figure from `px`, every other frame for the back row, baked frames at quality 0) and report
measured numbers (ms a frame for 1, 4, 8 and 13 figures at each quality).
Test page of your own: `dev/band.html` (every character, every move, a tempo slider, the stills next to the live ones).

## STAGE: dancing and the film (`js/stage/*`)
Today a figure is one of three bitmaps (idle, play1, play2) that hops. With `app.art.band.ok` each figure on stage is a
live `actor` instead; without it everything stays as it is in /music (keep that path working: it is the fallback).
- **Dancing follows the music.** Read the score as `rare.js` / `director.js` already do. A busy part gets a quick groove,
  sparse notes get accents on the notes themselves, a long note or a rest gets a hold or `idle`; the drummers move with
  the bar, the tune players with their phrase. Everybody keeps one groove for a few bars and changes on a part boundary
  or every 4 or 8 bars, not every beat. When most of the band plays (a chorus) neighbours fall into the SAME groove, in
  step, mirrored left and right. Phases come from the audio clock (`step` events carry `time` and `dur`), so feet land on
  beats at any tempo and while the tempo changes. `actor.set({ hit })` on every note the figure plays.
- **The film (movie mode).** The owner: "in the cinema mode, they should poo quite a bit." A figure now and then goes
  into `poo.squat` in time (the drop on a strong beat, more often in loud parts, never two neighbours at once unless it
  is the finale); a clay turd (`art.propURL('poo.N')`) drops from `actor.spots.bum`, bounces a little, and STAYS on the
  stage; piles grow where people stand, wobble on the kick; by the last part flies circle the biggest pile; between
  parts a mop sweeps the stage clean (or most of it). A puff comes with every bodily note (small, from the bum; the
  bird's from under the tail), in the film and on the small stage. Outside the film: puffs, and a rare single turd.
  Everything is drawn in the one canvas; the director's camera may cut to a squat. It must all be in the exported film
  (`js/export/video.js` records the canvas: check `holdPicture`).
- Theatre (curtains, floor, audience, lights): make them sit with clay figures (soft shading in place of ink lines and
  hatching). The backdrops themselves are CHROME's.
- Keep the adaptive quality (`quality.js`) and pass its level to `band.render`.

## SOUND: mostly poop (`js/audio/presets.js`, `voices.js`)
"incorporate many poop sounds. Not everything needs to be a poop or fart sound, but most should be."
Preset ids, families and the engine's interface stay; what a preset SOUNDS like changes. Every family's default preset
(the first of the family) is the sound in the table above. The other presets of a family: most become variations in the
same bodily vein (dry, wet, squeaky, long, tight, echoing in a tiled room, under water), a few stay musical so that a
tune can still be a tune; `keytar`, `organ` and `meow` (the recording) stay as they are. Target: of everything a kid can
pick, well over half is bodily or bathroom.
- Everything is synthesised in the page: no samples, no files. Add engines to `voices.js` as needed (a fart is a pulse
  train through a wobbling formant with a loose, slightly chaotic pitch and a flappy start and end; a splat is a burst
  of filtered noise with a low thud and droplets after; a plop is a sine chirp up with a bubble's resonance; a gurgle is
  a train of those through a pipe), each with enough parameters to make the variations.
- **In tune.** Melodic families follow `note.pitch` on the pentatonic ladder exactly as before: a raspberry bass must
  land on its notes (measure it: fundamental within 30 cents at the sustain), slides arrive on the note. Drums keep
  their loudness relative to today's (measure RMS and peak of each preset before and after; stay within 2 dB unless you
  say why), nothing clips, nothing clicks at note start or end, a held note can be held and released (gate), notes of
  every length the sequencer makes work, and the offline render (`mix.js`, `clips.js` pre-rendered clips and its
  self-test) gives the same sound as the live one.
- Funny matters more than realistic: these are cartoon farts, round and comic, each one clearly a different character.
- `dev/sounds.html`: every preset on a button and on keys, a held note, a scale, a drum pattern with the whole kit, the
  three demo songs, and a table of the measurements. The integrator cannot hear: the numbers and this page are how the
  owner judges, so make it easy to go through everything in two minutes.

## CHROME: the sticker look becomes clay (`css/*`, `js/art/icons.js`, `js/art/backdrops.js`)
"apply the poopfriends clay art style". Same layout, same sizes and hit areas, same wordless buttons, same motion; the
material changes from die-cut paper stickers with wobbly ink to modelling clay: soft rounded slabs with thumb-smoothed
edges, a faint fingerprint grain, a key light from the upper left, soft contact shadows, pressed-in icons or icons that
sit on the slab as little clay pieces. House palette: mid-century teals, browns, purples and hot pinks on warm paper
(look at `/angrypoop/` and the site's main menu at `/` for the look that is already live, and reuse what works there).
- Icons (`iconSVG(name)`, same names, same viewBox): clay versions. The instrument and tool glyphs that named real
  instruments now show what the sound is (a puff, a splat, a drop into water, pellets, a roll of paper, a plunger ...).
- Backdrops (`BACKDROPS`: same ids so saved projects keep their scene, `url` 1600 x 900 with the floor's top edge at
  y 640, `night`): the same number of scenes, as clay sets from the Poop Friends' world (a bathroom stage, a sewer
  cavern with glowing mushrooms, a garden with an outhouse, a rooftop water tank at night, ...). Made in the page.
- No words. Performance as before: nothing that animates may carry an expensive filter; the raster cache
  (`js/ui/raster.js`) turns drawings into bitmaps and must keep working with whatever URLs you hand it.
- Phones first: the page is used on a phone, upright and lying down. Check 390 x 844 and 844 x 390 and a desktop size.

## Testing
A dev server is running at `http://127.0.0.1:8377` (repo root): never start or stop one. Page:
`http://127.0.0.1:8377/pootoones/`. Open your OWN browser tab (never use or close another), reset the viewport and close
the tab when done. The hidden pane throttles animation frames and timers: do not wait on them, drive what you test
directly (`window.__app` is the app: `__app.audio`, `__app.store`, `__app.art`), and say in your report which checks ran
in a throttled page. Sound cannot be heard by an agent: measure (OfflineAudioContext renders, FFT, RMS, peak, zero
crossings at the ends). No git commands that change anything. No network: everything is made in the page.

## Reports
Short and plain: what you built, what you checked and how (numbers), what you did NOT check, what is unfinished,
"Changes wanted" in files of others. A claim like "looks good" needs a screenshot you looked at; say what you saw.

## Cool mode (2026-12-29)
The owner: "my phone got hotter than i wanted to", "The characters don't necessarily need to be full motion". `js/core/cool.js`, `app.cool.on()`: on by
itself on phones and in the Android app, switched by the snowflake at the end of the row of padlocks, `?cool=1` / `?cool=0` for tests. Rules for whatever is added:
- No animation that never ends (CSS `infinite`, a frame loop) on the board or the stage: move on a `step`, or stop.
- One frame loop in the stage: ask for a frame with `wake()`, never with `requestAnimationFrame`.
- The sound engine's clock and the pictures' never wait for each other. Something else that uses the AudioContext holds it awake with `audio.stayAwake()`.
- `node pootoones/dev/heat.mjs` says what a second costs; compare two runs on the same machine, one at a time.
