# The Runs: the build contract

A rhythm race for poopfriends.com/poorace. Two friends race down a corridor to the only free toilet; the song is the track.
The owner's words:

> "a racing game that could also be a bit like a rhythm game where each player essentially has 3 lanes to move between and you have
> to jump or switch lanes to the rhythm, can be on one screen when runners are close, and split screen when one player gets farther
> away."
> "one tweak to rhythm race - split screen needs to not make things harder - so - to start we'd see things coming all the way from
> the right side of screen - so the split screen needs to be horizontal, or very close to horizontal."

**It is its own game.** It shares a genre with other rhythm runners and nothing else: our own cast, track, obstacles, look, songs and
words. Do not copy characters, levels, art, music or names from any existing game.

House style: everything is clay, photographed. Mid-century colours (teals, browns, plums, hot pink, bone white), cute and a bit
disgusting, for trouble-making twelve-year-olds. The friends are people in animal suits: big black eyes, a mouth, no nose, bendy
rubber-hose limbs. **The characters are work in progress: add poses, do not redesign anybody.**

## 0. Ground rules for every agent

- Plain ES modules, no build step, no libraries, no network requests except files under `poorace/` (the audio module may fetch from
  `/music/` exactly as the copied `js/audio/music.js` does). WebGL2.
- **Your files only** (section 2). Touch nothing outside them except `poorace/dev/<module>-*`. `js/core/catalog.js`, `js/main.js`,
  `index.html`, `css/app.css` and this file belong to the main session. Never edit another game or anything else in the repo
  (`poopuzzle/`, `poostudio/`, `poogolf/`, `music/` ... are read-only; copy what you want and say where it came from).
- **The owner may open the page at any time.** Never leave a module that fails to import. Build in a side copy (`x.next.js`) if a
  change takes more than one save, then swap. Delete side copies and temp files when you finish.
- The page must still load when another module is missing, throws, or is not there yet: defend your inputs. Other agents are
  building their modules at the same time as you; the contract is what you can rely on.
- Pure logic (`js/game`) must run under node with no DOM: no `window`, `document`, `performance` without a guard.
- Test what you claim. Node tests for logic; for anything on screen open the real page in your own browser tab
  (dev server `http://127.0.0.1:8377/poorace/`, already running, never start or stop it; open your own tab, set 1280x720, reset the
  size and close your tab when done; after using a phone-sized viewport in a tab, open a fresh tab before judging screenshots).
  A hidden tab barely runs requestAnimationFrame and does not run CSS transitions: use `?manual` and `app.step(n)`. Scripted loops
  must finish in under about 25 s a call.
- **Run heavy node tests one at a time**, never in parallel, and do not leave anything running. Many agents share this machine.
- Never show or log anything about the owner. Never push, never commit.
- Your final report: what works (with the numbers you measured), what you did not verify, anything you changed that the contract
  did not ask for, and every request you have of another module or of main. Plain words. If something does not work, say so.
- Performance: the owner's laptop has Intel UHD graphics, and phones matter. A whole frame (two floors, two live runners) under
  10 ms at 1280 x 720 there. A rhythm game that stutters is broken.

## 1. The game

### 1.1 The track is the song
Everything along the track is counted in **beats** of the song (`catalog.RACE`, `catalog.SONGS`). A runner who never trips covers one
beat of track in one beat of the song, so every obstacle arrives exactly on a beat or a half-beat. A **trip** stops a runner for a
whole number of beats; a **boost** carries them a whole number of beats further at double speed. So a runner's place on the track
(`pos`, in beats) is always the song's beat plus a whole number once they are moving again, and the obstacles stay on the beat for
both runners however far apart they are. That is the trick the whole game stands on: do not break it.

Each runner has their **own floor** of the same building, one above the other, with the **same** three lanes and the same things
on them (the chart): lane 0 the far one, 1 the middle, 2 the near one.

### 1.2 What a runner can do (`RACE`)
- **up / down**: change to the next lane (takes `switch` beats; counts as in the new lane after half of it).
- **jump**: in the air for `jump` beats; clears jumpable things lying between `jumpClear` beats after the press.
- **boost**: needs a full gut. A fart carries them `boost` beats further in `boost` beats of time (double speed), over and through
  everything. Pressed cleanly on the beat it is `boostClean` beats.
- **drop**: costs `dropCost` of the gut. A poo lands on the OTHER runner's floor, in the lane the dropper is in, at
  `max(their pos + dropAhead, the dropper's pos)` rounded up to a whole beat (moved on a beat if that beat already blocks that lane).

### 1.3 What is on the track (`THINGS`)
`block` (one lane, tall: change lane), `low` (one lane: jump it or change lane), `wall` (all three lanes: jump), `snack` (one lane:
run through it to fill the gut), `poo` (dropped: jump it or change lane; stepping in it is a `slip`, two beats). Running into
something is a `trip`: stopped for `trip` beats, then nothing can hurt them for `tripSafe` beats.

### 1.4 Rhythm
A press within `clean` seconds of a half-beat that does something (a lane change that was possible, a jump from the ground, a boost,
a drop) is **clean**: the gut gains `gutClean` (times `gutBehind` for whoever is behind), the streak grows. Within `near` it is fine
(nothing gained, streak kept). Further off it still happens, but the streak ends. Nothing else punishes a sloppy press: the
obstacles do that. The chart is laid out so that the natural moment to move is a half-beat: the game should feel like dancing down
a corridor.

### 1.5 The chart
Built from the song: where the tune hits hard there is something to do, and the busy parts of the song are the busy parts of the
track. The same chart for both runners. It must always be passable by somebody pressing only on half-beats: never all three lanes
blocked by `block`s on one beat; the free lanes of neighbouring beats reachable in the time between them; never a `wall` in the beat
after a `low` in every free lane; nothing in the first `RACE.lead` beats; the first few bars teach one thing at a time (a block,
then a low, then a wall, then a snack). `level` (1..3, from the song) sets how dense, whether half-beats are used and how soon.

### 1.6 Winning
The finish line is `finishTail` beats before the end of the song. The first across gets the only free toilet; the door slams; the
other arrives, hammers on it, and has an accident on the mat. Level on the line: the better score wins (clean presses), and if that
is level too, whoever was ahead longest. The lead is capped at `maxGap` beats.

### 1.7 One screen, then two
The two floors are always drawn one above the other, each the full width of the screen, things coming from the right. While the
runners are close, both floors share one camera and it reads as one picture of a two-storey building, the runners side by side or
one a little behind. When one runner gets so far ahead that the other would leave the picture, the floors come apart: each follows
its own runner, and the slab between them (level, or tilted by a degree or two, never more) carries a tag with the lead in beats.
They close up again when the runners do. **Nothing about the split may make things harder to see**: each floor keeps the full width
and the same scale before and after, and the runner stays at the same place on their floor.

### 1.8 Players
One player against the computer (three levels), or two on one keyboard with the two Poofighter hands (`catalog.KEYS`). On a phone:
one player; swipe up / down to change lane, tap to jump, swipe right to boost, swipe left to drop. Upright the player's own floor
is the large one, low on the screen; the other floor is smaller above it.

## 2. Files and owners

```
poorace/
  index.html, css/app.css, js/main.js, js/core/catalog.js, CONTRACT.md     main session
  js/game/     index.js -> createRace, buildChart          agent RULES   (+ dev/game-*)
  js/stage/    index.js -> createStage                     agent STAGE   (+ dev/stage-*)
  js/art/, js/figure/, js/render/                          agent LOOK    (+ dev/art-*, dev/figure-*, dev/render-*)
  js/ui/, css/ui.css, js/audio/, songs/, sounds/           agent FRONT   (+ dev/ui-*, dev/audio-*)
```
`js/art`, `js/figure`, `js/render`, `js/audio`, `js/ui`, `css/ui.css`, `songs/`, `sounds/` and `dev/` are copies from the puzzle game
"Backed Up" (`poopuzzle/`) to start from. They still talk about the puzzle: making them this game's is the owning agent's job.
Remove what the race does not use. `ENGINE.md` describes the engine those copies came from and `PUZZLE.md` the puzzle's contract
(what the copies do today). Where this file disagrees, this file wins.

## 3. game: the rules (`js/game/index.js`) — agent RULES

Pure logic, node-testable, deterministic for a given track, seed and presses.

```js
buildChart(track, { level, seed }) -> chart          // [{ id, beat (a multiple of 0.5), lane: 0 | 1 | 2 | -1 (all), kind: THINGS id, snack: 'beans' | 'chili' | 'donut' }] in order of beat
createRace({ track, players: [{ friend, name, cpu: 0..3 }, { ... }], seed = 1, level }) -> race
race.step(dt)                      // advance the race clock (seconds; any dt up to 0.1: take smaller steps inside)
race.press(p, key, t)              // key 'up' | 'down' | 'jump' | 'boost' | 'drop'; the down edge only. t: the race time the key really went down (optional; default now). It may be a little in the past: judge the rhythm by t
race.time, race.beat               // seconds and beats since beat 0; negative during the count-in
race.track, race.chart, race.length (the finish line, in beats)
race.runners[p] = { friend, lane (the one they count as in), from, to, laneT (0..1 through a change), y (0..1 height of a jump), air,
                    state: 'wait' | 'run' | 'jump' | 'trip' | 'slip' | 'boost' | 'done', stateT (seconds in it),
                    pos (beats of track covered, a float), speed (beats of track per beat of song: 0, 1 or 2), safe (beats of safety left),
                    gut (0..1), streak, best, clean, near, off (counts), score, trips, snacks, finished: bool, finishBeat }
race.things[p]                     // what is on p's floor: the chart's things plus poos dropped for p: [{ id, beat, lane, kind, snack, by, state: 'there' | 'hit' | 'taken' | 'passed' }]
race.state = { phase: 'count' | 'run' | 'finish' | 'over',      // finish: somebody is over the line and the other is still coming (at most `finishTail` beats); over: nothing more will change
               leader: 0 | 1 | -1, gap (beats, >= 0), winner: 0 | 1 | null, count (4, 3, 2, 1 during the count-in) }
race.events                        // what happened in the last step() or press(); emptied at the start of step()
race.debug = { auto(p, level), run(seconds), text() (a few lines of the track ahead as letters), set(...), finish(p) }
```
A **track** (from the audio module, or `defaultTrack(songId)` which you provide for when it is missing):
```js
{ id, bpm, beats,                  // as catalog.SONGS
  accents: [0..1, ...],            // one per HALF-beat, how hard the tune hits there (2 * beats entries)
  sections: [{ from, to (beats), energy: 0..1, name }] }
```
Events (`{ type, p, ... }`, `p: -1` when nobody's): `count { n }`, `go`, `beat { n, bar: bool }` (every whole beat of the song),
`move { p, from, to, judge: 'clean' | 'near' | 'off' }`, `jump { p, judge }`, `land { p }`, `bump { p }` (a lane change into the edge),
`clear { p, id, kind }` (went over or past something close), `trip { p, id, kind }`, `slip { p, id }`, `up { p }` (moving again),
`snack { p, id, snack }`, `gut { p, full: true }` (it just filled), `boost { p, beats, judge }`, `boostend { p }`,
`drop { p, to: other, id, beat, lane }`, `streak { p, n }`, `lead { p }` (the lead changed hands), `gap { p, beats }` (whole-beat
changes), `finish { p, place: 1 | 2 }`, `over { winner }`.

The computer (`cpu` 1..3) reads its own floor ahead and presses like a person: level 1 late and sloppy, sometimes fooled by walls;
level 3 clean, boosts on the beat, drops poos where they hurt. It must lose to a person who is good and beat one who is not.

Node tests `dev/game-test.mjs`: the grid holds (after any trip, slip or boost, `pos - beat` is a whole number again once running);
every chart for every song and 200 seeds is passable by half-beat presses (prove it with a solver); a level-3 computer finishes
every song with few trips; determinism; a press judged by its `t`; drop placement; the finish and tie rules; `step` under 0.05 ms.

## 4. stage: what is on the screen and when (`js/stage/index.js`) — agent STAGE

Turns the race into what the renderer draws, with all the life. World units are sheet units (`VIEW.w x VIEW.h`).

```js
createStage({ race, players, theme, point }) -> stage         // point(figure, 'head' | 'butt' | 'feet' | 'top') -> { x, y } from the figure module (may be missing)
stage.step(dt)                      // after race.step: reads race.runners, things, state, events
stage.resize()                      // VIEW changed
stage.skip()                        // a key or tap during the finish scene: jump to its end
stage.state = { busy: bool (the finish scene is playing: main waits for false before the result), scene: 'count' | 'run' | 'finish' | 'result', split: 0..1 }
stage.layout                        // where things are, for the UI: { upright, strips: [{ x, y, w, h, runnerX, beatPx, laneY: [y0, y1, y2] }, ..], names: [{ x, y, align }], guts: [{ x, y, w, h }], gap: { x, y } }
stage.events                        // sounds and cues the stage itself makes; emptied at the start of step()
// what the renderer reads (ENGINE.md section 4 "The draw list", PUZZLE.md section 4), plus `strips`:
stage.W, stage.H, stage.theme, stage.cam = { x: W / 2, y: H / 2, zoom: 1 }
stage.strips                        // NEW: the two floors. [{ x, y, w, h (the rectangle on the sheet), scroll (units the floor has moved left: its camera), beatPx (units a beat is long), laneY: [y0, y1, y2] (sheet y of each lane's ground line), laneK: [k0, k1, k2] (scale of things in each lane: the far lane a little smaller), theme, beat (the song's beat now, for pulsing) }]
stage.items, stage.itemN            // { s, x, y, a, k, kx, ky, fx, al, tint, glow, layer, strip: 0 | 1 | -1 }  strip: clipped to that floor's rectangle; -1: not clipped (the divider, the tag)
stage.fx = { bands, dots: { n, xy }, parts, partN (each with `strip`), texts }
stage.figures                       // the two runners: [{ id, x, y (feet), face: 1, pose, poseT, scale, strip, layer, lean, air, mood, tint, ... }] section 5
stage.fluids                        // optional (the accident on the mat), as PUZZLE.md section 4, each with `strip`
```
- **The renderer draws each floor's scenery itself** from `strips` (far wall, the three lanes, foreground), scrolled by `scroll`.
  You place everything that is ON the floors: things, snacks, beat studs (`beat`, `beat.bar`, pulsed on the beat), runners, shadows,
  dust, the finish arch and stall, the divider and its tag.
- A thing at track beat `q` on runner p's floor is at `x = strip.x + runnerX + (q - cam_p) * beatPx`, where `cam_p` is that floor's
  camera in beats (the runner's `pos`, smoothed only in ways that keep things landing on the runner exactly on the beat).
  About 7 beats of track ahead of the runner lying down (`beatPx` about 180), 4 to 5 upright.
- **One screen, then two** (1.7) is yours. While together, both floors use one camera and the runner behind is simply further left.
  Apart, each floor's camera follows its own runner. `state.split` 0..1 eases between; the divider tilts a degree or two and shows
  the lead ("+3"). Hysteresis so it does not flicker. Never change a floor's scale or the runner's place on it at the split.
- **Runners are alive and on the beat**: the run cycle is locked to the song (two footfalls a beat: set `poseT` from `race.beat`),
  lane changes lean and skid, jumps have anticipation and a squash on landing, a trip is a proper tumble with stars and a get-up in
  time for the next beat, a slip is feet-in-the-air, a boost is a fart-rocket with a gas trail and a held grin, a full gut shows
  (cheeks, a wobble, a glow), a streak shows. Depth: a thing in a nearer lane is drawn over the runner, a further one under.
- The count-in, big on the beat. The finish (1.6): the winner through the arch and into the stall, the door, "occupied"; the loser
  arrives, hammers, and the accident. Short (about 5 s), skippable, funny.
- `fx.texts`: kinds `count`, `go`, `clean`, `streak`, `trip`, `boost`, `lead`, `finish` with `x, y, text, t (0..1 of its life), player`.
- Events of your own: `step { p }` (a footfall), `skid`, `tumble`, `door`, `knock`, `accident`, `finale`, `split { on }`.

Test page `dev/stage-view.html`: the stage alone as outlines on a 2D canvas, driven by a computer-played race, with buttons to force
a trip, a boost, a big lead (the split) and the finish. Both shapes of the sheet. Node test `dev/stage-test.mjs`: whole races for
every song with no NaN and nothing outside the catalog's names.

## 5. look: art, figures, renderer (`js/art`, `js/figure`, `js/render`) — agent LOOK

The engine as copied, made this game's.
- **art**: bake every name in `catalog.SPRITES` (sizes and anchors in its comments), `icons` (the three snacks, `star`, a small
  `poo`, 96 x 96, lit), and for each theme the **corridor**: what the renderer needs to draw a floor that scrolls for ever: a far
  wall that tiles sideways (softly out of focus: the owner loves depth of field), the floor with three clear lanes in perspective
  (far lane higher and a little narrower), and a sparse foreground layer (out of focus, passing fast). Four themes, each plainly its
  own place (hallway, kitchen, garden, sewer), quiet enough that things on the lanes read at a glance. Own IndexedDB cupboard
  (`poorace-art`). Drop the puzzle's sprites.
- **render**: draws a stage as it drew the puzzle's, plus **`stage.strips`**: for each floor, clipped to its rectangle, the corridor
  scrolled by `scroll` (with parallax for the wall and the foreground), then that floor's items, figure, particles and fluids
  (`strip` on each), then what has `strip: -1` over everything. Lanes pulse faintly with `strip.beat`. Either shape of the sheet;
  the two floors may be of different heights (upright). Motion must be smooth: sub-pixel scrolling, no seams between tiles, no shimmer.
  Unknown sprite: a pink box, never an error. Being asked to draw before a stage exists: fine.
- **figure**: the same cast, two live at once. New poses, blended like the others, seen side-on running to the right:
  `run` (a cycle: `poseT` is in BEATS, two footfalls a beat, so the stage can lock it to the song; it must loop perfectly and read
  as running at 100 to 140 beats a minute), `wait` (on the start line, jogging on the spot), `jump` (`poseT` 0..1 across it: crouch,
  tuck, land), `lean` (-1..1 on the entry: into a lane change), `trip` (0..1: over they go), `down` (flat, stars), `getup`, `slip`
  (0..1: feet up, on their back), `boost` (rocketing bum-first... or head-first with the bum as the engine: make it funny), `full`
  (a blend 0..1 on any pose: gut full, cheeks puffed, bursting), `win`, `lose`, `knock` (hammering on a door), `accident` (the
  crossed-legs dance, then relief and shame), `squat` (in the stall).
  `figures.point(entry, 'head' | 'butt' | 'feet' | 'top')`, `figures.portrait(animal, px)`.
- `dev/art-view.html`, `dev/figure-view.html`, `dev/render-view.html`, each able to be judged alone (the render page with a made-up
  stage: two floors scrolling at 120 beats a minute, things on the lanes, two runners, together and split).

## 6. front: screens, input, sound (`js/ui`, `css/ui.css`, `js/audio`, `songs`) — agent FRONT

**audio** (`createAudio()`, as the engine's: `unlock`, `handle(events, race, stage)`, `music(scene)` for the menus, `setVolume`), plus
**the song is the clock**:
- `audio.TRACKS` and the same thing exported from `js/audio/tracks.js` (plain data, importable under node): for each `catalog.SONGS` id
  a track (section 3) with the song's real accents and sections. `songs/<id>.scraggle` is the tune, made by `dev/audio-make-songs.mjs`
  together with the track data, at exactly the catalog's `bpm` and `beats`, with a `RACE.countIn`-beat count-in before beat 0.
- `audio.startSong(id) -> Promise` starts it (count-in first); `audio.songTime()` -> seconds since beat 0 **as the player hears it**
  (the audio clock minus the output latency), negative during the count-in, or `null` when no song is running (muted, locked, or
  not there): main then keeps its own clock. `audio.pauseSong()`, `audio.resumeSong()`, `audio.stopSong()`. It must stay within a
  few milliseconds over two minutes; a song that drifts against the track is the worst fault this game can have. Say how you checked.
- The songs: three tunes with a beat you cannot miss (a kick or a thump on every beat, something on the half), tuneful, bouncy, a
  little silly, a little urgent, each with quiet and busy parts for the chart to follow. The owner's direction for music on this
  site: bright and tuneful; not pentatonic, not funk or jazz. A title tune and stings for winning and losing.
- Sounds for the events of sections 3 and 4, **in time and in key with the song where it helps**: footfalls are soft and locked to
  the beat; a clean press gets a small bright note of the song's scale; a streak, a run of them; a trip, a clatter; a slip, a squeal
  and a splat; a snack, a gulp; a full gut, a rumble that will not stop until it is spent; the boost, a mighty fart (the owner's own
  recordings in `sounds/` belong here) with a doppler tail; a drop, a plop on the other floor; the finish: the door slam, the knock,
  the accident (long and dreadful), a flush from behind the door.
- **Nothing may click or pop.** Render each sound offline and count sample steps over 0.15.
- Nobody on this build can hear: say plainly that nothing was listened to. `dev/audio-test.html` plays everything from buttons.

**ui** (`createUI(app)`, as the engine's, sized in `--u`, upright layouts for everything: `.is-upright`):
- Screens: `loading`, `title` (the name as a clay logo, **One player**, **Two players**, How to play, Settings), `setup` (pick your
  friend; one player: how sharp the computer is; two players: one each; pick the song: three, by name and how hard), `play`
  (the HUD), `pause`, `result` (who got the toilet, the lead, clean presses, best streak, trips; again / another song / menu),
  `how` (one screen, pictures over words), `settings` (volumes, change the keys, **the timing check**).
- HUD: both names, each gut as a meter that plainly says when a boost is ready (and which key), the lead in beats, a small pulse on
  the beat, the judge words from `stage.fx.texts` on the overlay ("clean!", streaks), pause. In a first race, say what to do at the
  moment it matters, in a few words: the first block, the first low, the first wall, the first full gut, the first poo.
  Whose keys are which must be on screen at the start of a two-player race.
- **Input is yours** (`js/ui/input.js`): keys from `catalog.KEYS` / `KEYS_SOLO`, changeable in settings (`app.save.keys`). Touch
  (one player): swipe up / down a lane, tap jump, swipe right boost, swipe left drop; decide a swipe within about 60 ms or 24 px so
  a lane change still lands on the beat, and hand main the time the finger went down. Everything reaches the game as
  `app.press(p, key, timeStampMs)` with the event's own `timeStamp`. A key or tap in the finish scene calls `app.skip()`.
- **The timing check**: sound and picture are late by different amounts on different phones and headphones. A screen that plays the
  beat and asks for eight taps, then sets `app.save.offset` (milliseconds, added to every press's time) and says what it found;
  also a slider. Offer it once, lightly, after a first race with many presses consistently early or late.
- `app` (from main): `catalog`, `art`, `figures`, `save` (`{ best: { [song]: { won, clean, streak } }, vol, keys, seen, offset, last }`,
  `saveNow()`), `start({ mode: 'one' | 'two', friends: [id, id], cpu, song })`, `again()`, `menu()`, `pause(bool)`,
  `press(p, key, timeStampMs)`, `skip()`, `setVolume(bus, v)`, `race`, `stage`, `view`.
  `ui.show(screen, data)`, `ui.update(race, stage, dt)`, `ui.overlay(ctx, race, stage, view)`, `ui.handle(events)`, `ui.resize()`,
  `ui.progress(fraction, label)`, `ui.key(event)`.

## 7. main (`js/main.js`, the main session)

Loads the modules (a missing one is replaced by a stand-in), shows loading, lays the sheet out (ENGINE.md 13.1), saves
(`localStorage['poorace.save']`), owns `app`. **The clock**: every frame it asks `audio.songTime()`; while that is a number the
race is stepped up to it (so the picture follows the sound); when it is `null` main counts time itself. Presses are given the race
time of their own `timeStamp`, plus `save.offset`. Events of a frame: `race.events` then `stage.events`, to `audio.handle` and
`ui.handle`. Shows `result` when the phase is `over` and the stage is not busy.
URL: `?manual` (no loop, no song clock: `app.step(n)` advances n sixtieths), `?start` (straight into a race: `&mode=one|two`,
`&f=rabbit,cow`, `&cpu=2`, `&song=dash`, `&seed=`), `?auto[=1..3]` (the computer runs for player 1 too), `?mute`, `?q=0|1|2`,
`?fresh`, `?render=debug`, `?debug`.
`window.app`: `{ race, stage, renderer, audio, ui, art, figures, step(n), start(opts), bench(n), press, skip }`.

## 8. Settled while building (the main session adds to this; newest last)

- **main's facts (2026-12-27).** At the start of a race main calls `audio.music('play', song)` (meaning: the menu music stops),
  then `await audio.startSong(song)`. From then on, each frame, the race is stepped by `audio.songTime() - race.time` (0 to 0.1 s),
  so `race.step(dt)` and `stage.step(dt)` get **uneven dt**: nothing may assume 1/60. With no song clock (`null`, `?manual`,
  `?mute`) main steps by the frame's own time. `audio.pauseSong()` / `resumeSong()` on pause; `stopSong()` on leaving.
  `app.press(p, key, timeStampMs)`: main turns the event's `timeStamp` into race time (the last tick's race time plus how long
  ago that tick was) and adds `save.offset`. `app.trackOf(song)` gives the audio module's track or a plain stand-in.
  `ui.show('play', { mode, players, friends, cpu, song, seed, theme, track })`; `ui.show('result', { mode, players, friends, song,
  cpu, winner, won, gap, runners: [{ clean, near, off, best, trips, snacks, score, finishBeat }], best })`.
  main shows the result 0.6 s after the phase is `over` and the stage is not busy (at the latest after 14 s).
  `save.best[song] = { won (the sharpest computer beaten, 0..3), clean, streak }`.
- **The stage is in (STAGE, 2026-12-27).** `js/stage/`: index, layout, track, runner, finale, puddle, parts.
  `node dev/stage-test.mjs` (531,753 checks, 2 s), `dev/stage-view.html`. Step 0.05 ms; peaks 165 items, 188 particles.
  - **The split rule.** Together: both floors use the leader's camera; the leader stands at `runnerX`, the other
    `gap * beatPx` to the left; the slab is level, no tag. Apart as soon as the gap passes 1.3 beats; together again under
    1.2 beats and at least 2 beats after coming apart. Only the camera of the one behind slides (a critically damped spring,
    about 2 beats). Things and runner always use the same camera, so timing at the feet is exact. Tilt 1.4 degrees lying
    down, 1.8 upright.
  - **Layout.** 1600 x 900: strips 450 high, `runnerX` 340, `beatPx` 180, 7 beats ahead. Upright: player 1's floor the large
    one below (642 of 1035, 1210 of 1950), `runnerX` 255, `beatPx` 150, 4.3 beats ahead. Far and middle lanes are 0.88 and
    0.94 of the near lane's scale.
  - **`laneX` (new, on strips and `layout.strips`)**: a sideways shift per lane (at most 44 units), so a tall block in a near
    lane does not hide what lies beside it on the same beat. A thing in lane l, and the runner, are at the contract's x plus
    `laneX[l]`; the renderer slants its floor from it. Also on strips: `top`, `man` (runner scale), `runnerX`, `cam`.
  - **Layers in a strip:** 0 studs, marks, shadows, the mat; 1, 2, 3 things in lanes 0, 1, 2 (a runner on 1 + their lane);
    4 stars, flying bits, the arch. Strip -1: slab 3, tag 4.
  - **`layout.gap` is live**: `x, y, a, k, al, text ("+3"), lead, leader`. `layout.slab`, `layout.count {x, y, size}`.
  - Figures carry `player, full, gut, streak, look, lookY, squash (-1..1), glow, al`. Texts carry `size, life, strip`
    (`player` -1 for the count and "go"). Fluids carry `strip`.
  - A block one lane nearer than the runner goes partly see-through as it passes. Each floor has its own stall; both doors
    slam when the winner's does.
  - Events: `step {p}`, `skid {p, long?}`, `tumble {p, kind}`, `split {p, on}`, `door {p, shut}` (false when it opens again:
    no slam), `knock {p, n}`, `accident {p, friend, time}`, `finale {p, winner}`.
  - `finish.mat` is in the catalog now (it used a stretched `beat.bar`).
  - Not verified: live motion at speed against the song clock; every friend; the kitchen theme.
- **The front is in (FRONT, 2026-12-27).**
  - **The song clock.** Each race song, count-in included, is rendered offline into one buffer (2 to 2.6 s, begun when the
    setup screen opens or a song is picked: `audio.prepare(id)`, `audio.waiting`) and played once from an exact moment of
    the audio clock. `songTime()` = the audio time being heard now (`getOutputTimestamp()`, else `currentTime` minus the
    latencies, smoothed against `performance.now()`) minus beat 0's moment minus 6 ms (the limiter). It is minus the
    count-in while the song is being made, and `null` when sound is locked or stalled (the song then joins the race where
    it is). `songTime(stamp)` gives the song time of an event's `timeStamp`: main uses it for presses.
    Measured: drift inside a song 0.0001 ms; live against the browser's output timestamp within 1.3 ms over 63 s;
    song lengths within 0.02 s of the catalog. Nobody has heard it.
  - Tracks also carry `key`, `chords`, `tune`. Footfalls are scheduled by the audio clock on the half-beat (the stage's
    `step` is not used; no song clock, no footfalls). `count` and `go` only sound with no song (the ticks are in the song).
    A clean press plays a note of the bar's chord. `door` slams only with `shut` not false, once.
  - The lead is written only on the stage's tag (from `layout.gap`). Touch: 24 px is a swipe; 7 px or less after 60 ms, or
    a lift, is a tap; at most 110 ms to decide; the game always gets the time the finger went down. A tap that becomes a
    swipe within 260 ms sends both. The timing check: `startCheck`, `checkTime`, `stopCheck`; offered once ever.
  - `result.runners[]` has `slips` as well as `trips`.
  - `dev/audio-test.html` (every sound, and each race with a metronome), `dev/ui-view.html`.
  - Not verified: any sound by ear; main's frame loop against the song in a visible window; real phones; changing a key;
    skipping the finish; the short upright layout.
- **The rules are in (RULES, 2026-12-27).** `js/game/`: index, play, chart, cpu, tune, rng. `node dev/game-test.mjs` (19 tests,
  28 s), `dev/game-tune.mjs` (win rates), `dev/game-look.mjs` (a chart as letters).
  - **Positions.** Running: `pos = beat + off`, `off` a whole number. A trip or slip holds `pos` at the thing for 1 or 2
    beats from the exact beat it was met, then `off` drops by that much. A boost adds the beats since it began (2 if
    clean, 1 if not), then `off` rises by that much. The race is decided at fixed moments 120 times a second; between them
    only `pos`, `y`, `laneT`, `speed`, `stateT` move, for show. Worst error in `pos - beat`: 1.4e-14.
  - **Events: read them after `step` only.** Events made by `press()` survive into the next `step()` (main steps, then reads).
    Extra fields: `move` and `jump` have `idle` (a clean press at nothing); `clear` has `how`; `trip` and `slip` have
    `beats`; `bump` has `dir`; `drop` has `judge`. Runners also have `slips`, `place`, `boostBeats`, `carried`.
  - **The finish line moves.** It follows the leader's `off` so the leader arrives about 8 beats before the song ends, and
    locks 12 beats ahead of the leader (before anybody can see it). `race.length` changes during a race: no progress bar
    may assume it fixed. `race.chart` runs up to 40 beats past the song until the line locks.
  - **Added rules.** Each thing pays gut and streak once (a clean press at nothing gives 0.015 gut and no streak).
    Between two lanes you are in neither (unless both are blocked, or it is a second change within 0.45 beat). A press made
    in time but delivered up to 0.05 s after the hit still saves you. A press in the last half-beat of a fall is kept until
    the runner is up. 1.05 beats safe after a boost; you can steer during one. Falls break the streak. A poo is moved on
    up to 6 beats until it is fair, or the press does nothing and costs nothing. Past the 16-beat cap the one behind is
    carried at double speed (`carried`: a hurry, not a fart). Presses in the count-in are ignored. The computer's attention
    slips when it leads and sharpens when it is behind.
  - Catalog numbers changed at its request: `jump` 0.86, `jumpClear` [0.06, 0.84], `dropAhead` 2.
  - Measured with its own bots, not people: a child beats computer 1 in 86% of races on the gentlest song, computer 2 in 3%;
    a casual player 99% and 45%; a good one beats computer 3 in half. Equal players finish 1 to 4 beats apart and the lead
    changes 3 to 9 times. Drops are weak (stepped in at most 1 time in 4).
- **Follow-ups (2026-12-27, evening).** `audio.seatSong(raceTime)`: when the picture has stood still and the race is more
  than 0.4 s behind the song, main puts the song back where the race is (it does not fast-forward the race). Checked with a
  forced 1.5 s stall: back within 10 ms. With frames from a timer the race follows the song within a frame (1 to 25 ms at
  33 frames a second). `?timer` drives frames from a timer: tests only. `runner.carried` shows as a scared double-speed
  sprint with blur streaks, no gas. `skip()` puts the cameras at rest. Upright: a rougher puddle, stink lines beside the
  loser, the big floor's runner grows with the lane depth. At exactly 900 x 1035 (height = 1.15 x width) the sheet is the
  wide one.
- **Fun Run (2026-12-27).** A third mode, `'solo'`: one friend runs alone, nobody to beat. Asked for by the owner.
  - **There is truly one runner**, not a hidden second one: `createRace({ ..., players: [one], solo: true })`; `race.solo` is what
    the other modules look at. `runners`, `things`, `stage.strips`, `stage.figures`, `layout.names` and `layout.guts` have one entry.
    Without `solo: true` a missing player is still filled in, as before.
  - **game**: `leader` stays -1 and `gap` 0; `winner` is 0 at the end. No `lead`, `gap`, `drop` or `slip` events; `drop` does nothing
    and costs nothing. The line follows the runner's own `off`. Once it stands still (the last 12 beats) somebody who falls too
    often is hurried home (`carried`, `TUNE.home`), so the line is always crossed 3 to 12 beats before the song ends. The phase
    goes straight from `run` to `over`.
  - **stage**: `createLayout(true)`: one floor over the whole sheet, deeper lanes, bigger things. Lying down `beatPx` 200, 6.5
    beats ahead; upright 155, 4.3. `layout.gap` and `layout.slab` are null, no fluids, no `split`, `knock` or `accident`. The end
    is the winner's half of the finish scene, about 5 s.
  - **audio**: the runner is in the middle and at full strength; the flush follows the door. The result plays the winning sting.
  - **ui**: Fun Run is on the title beside Two players. No sharpness, no second name or gut, no mark at half a gut, nothing about
    dropping (card, pause, lessons, How to play from inside a fun run). The result shows this run beside the best.
  - **main**: `start({ mode: 'solo', friends: [id], song })`, `?start&mode=solo`. `save.best[song].solo = { score, clean, streak }`,
    each the highest so far; `result.solo = { best, fresh }`, `fresh` true for each number this run has just raised.

## 9. ROUND 2 (2026-12-28): more poop, more kinds of thing, a hard mode you can read. Overrides anything above that disagrees.

**The owner, after playing:** "the racing game is ok - but i wish there were more poop dynamics, and it would be cool if i could maybe
poop on the other person or if things were spraying poo from outside the race ... it's a little dry gameplay wise - and in hard mode,
the way it reads when it's really dense - it just seems impossible - i think that the running needs to be faster and things need to be
a little more spread out and maybe some things can come flying toward you from the front or behind." And: "there's a lot of toilet
paper towers - more variety in obstacles please".

What main picked (all in `catalog.js` already: `THINGS`, `LOOKS`, `spriteOf`, `SONGS[..].pace`, `RACE.lobHit / splat / smear`, new `SPRITES`).
The trick of section 1.1 still holds for every one of these: do not break it.

### 9.1 Faster, and further apart (the Sprint above all)
- `SONGS[id].pace`: a beat of track is drawn `pace` times as long (1, 1.15, 1.35). STAGE: `beatPx = usual * pace` lying down;
  upright use `1 + (pace - 1) * 0.5` (a phone sees too little ahead otherwise). Nothing else scales: runners, things and lanes keep
  their size, so things stand further apart and the floor goes by faster. The run cycle may lengthen its stride with pace.
- RULES thins the charts so density never reads as a wall: level 3 at most about 5.6 things to do in any 8 beats (it was 7.9) and
  level 2 about 5.4; never more than three things needing a press inside any 2 beats; half-beats only as a pair that is ONE idea
  (the same move twice, or lane then jump), never three half-beats running. The difficulty that density used to give now comes from
  the moving things of 9.2. Measure before and after with `dev/game-tune.mjs` and say what a level-2 and a level-3 computer and
  your "novice / child / good player" bots do on each song (trips, win rates). The Sprint must be hard and fair, not a wall:
  target a good player finishing it with 3 to 8 trips, and the level-3 computer still beating a middling one.

### 9.2 Three new kinds of thing (`THINGS.jet`, `flyer`, `roller`)
- **`rate`** (new): a thing is drawn `(beat - pos) * rate` beats from its floor's runner (absent = 1, standing still). It meets the
  runner at `beat` and is judged there exactly as a standing thing is, in that lane, with the same jump rule. So `flyer` (2.2) comes
  in fast from the front, and `roller` (-1.6) comes up from BEHIND, passes through the runner's place at `beat` and carries on ahead
  until it leaves the floor. `race.things[p]` items carry `rate` (copied from THINGS) so STAGE need not look it up.
- **`flyer`**: head-high, one lane, cannot be jumped (a jump puts you in its way): change lane. Seen for less time than a standing
  thing, so the chart always leaves a free neighbouring lane the runner can reach and nothing else to do within a beat of it.
- **`roller`**: from behind, one lane, low: jump it or change lane. `warn` beats before it arrives a `warn` sign shows in its lane at
  the LEFT edge of that floor and RULES sends `warn { p, id, lane, kind }`; it is never the first thing of a song and never within
  2 beats after a wall. Rule for tripped runners: a thing that reaches `beat` while the runner is down or safe passes harmlessly, as now.
- **`jet`**: poo sprayed into the race from outside it: a burst pipe (or a floor drain) fills ONE lane from `beat` for `len` beats
  (each chart item has its own `len`, a multiple of 0.5 within `THINGS.jet.len`). In that lane on the ground or in the air at any
  moment of it, and not safe: a `splat` (stopped `RACE.splat` beats, pushed back to the jet's start as a trip does, `runner.smear`
  up by `RACE.smear`, then safe as after a trip, and that jet cannot hurt them again). A jet never has blocks beside its whole length
  on both sides, and its lane is never the only free lane at any beat it covers.
- How often (RULES decides, these are the aim): level 1 none of the three in the first half and then a few rollers and one jet;
  level 2 some of each; level 3 about a quarter of everything is one of the three. The first of each kind in a song stands alone
  with 2 quiet beats before it (it is a lesson: FRONT shows a hint the first time, `save.seen`).
- The computer reads them like a person: level 1 is often caught by flyers and rollers, level 3 hardly ever.
- The solver that proves every chart passable must know all three (200 seeds, every song).

### 9.3 Poop on the other runner (`drop` becomes a throw; `THINGS.lob`)
- `drop` (half a gut, as before) now THROWS: the poo leaves the thrower, flies over the slab and comes down on the OTHER floor in
  the lane the other runner counts as in at the moment of the throw, `dropAhead` beats ahead of where they are (a whole beat; moved
  on by a beat, at most `dropTries`, until it is fair: a neighbouring lane they can reach is free there, and no wall, flyer or
  roller meets them within a beat of it). While it flies it is a `lob` in `race.things[other]` (`state: 'there'`, `by`, `beat`,
  `lane`, `from: the beat of track it was thrown at`), and a `target` ring lies where it will land.
- When the other runner reaches that beat: in that lane (ground or air) and not safe = a direct hit, `splat { p, id, by, lob: true }`:
  stopped `RACE.lobHit` beats, `smear` up, then safe. Otherwise it lands beside them and stays as an ordinary `poo` on the floor
  (the lob item turns into `kind: 'poo'`, `state: 'there'`) for anyone who comes that way again (nobody does, but it is seen), with
  `miss { p, id, by }`. Events: `drop { p, to, id, beat, lane }` as before at the throw.
- A fun run has nobody to throw at: `drop` does nothing there, as now.
- The computer throws more often than it dropped (it is the fun of the thing): level 1 now and then, level 3 when it hurts; and it
  dodges throws at it the way it dodges anything else it notices late (`react`).

### 9.4 Poop that stays (STAGE and LOOK)
The game should end with both floors and both runners in a state. All of this is looks, none of it changes the rules:
- A boost sprays poo out of the back in the booster's colour; it lands on the lane behind and STAYS (`smear.*` on the floor, at
  track beats, scrolled away like anything else).
- Every splat, slip, trip into a poo and landed lob leaves a smear or a puddle where it happened, and a burst of drops.
- A jet is a readable brown curtain the whole `len` of its lane: STAGE makes it from `drop.*` parts streaming from the source
  sprite (`thing.jet` hangs over the lane at the jet's start and every beat along it, or `thing.jet.drain` on the floor), with a
  puddle the length of it. It must be obvious at a glance which lane it is in and where it ends.
- `runner.smear` (0..1) shows on the runner for the rest of the race: `figures[p].smear` for LOOK to dab brown over the figure
  (LOOK: any way that is cheap; dabs that follow the body are enough), plus `stink` rising now and then.
- Flyers bob and flap or spin; rollers spin and squash; a warn sign pulses on the beat; the target ring shrinks as the lob comes down.
- Budget: no more than 60 smears kept per floor (the oldest go), and the frame cost of section 0 still holds on the Sprint.

### 9.5 More looks (`LOOKS`, `spriteOf`)
- Every chart item carries `look` (an index into `LOOKS[kind]`). RULES deals them so that no look comes twice running for a kind,
  no look is more than a third of its kind over a song, and each song leans to its place (garden: cactus, hose, gnome-free; hallway:
  mop, sign, basket, soap, duck; sewer: barrel, brush, vac, drain) without ever using fewer than three looks of a kind that has them.
- STAGE draws `spriteOf(kind, look, hit)`. LOOK makes every new name in `SPRITES` in the house clay style, each plainly readable
  as its KIND at a glance by its silhouette: tall and narrow = go round; low = jump; right across = jump; a `flyer` has motion
  lines and faces left; a `roller` is round. The toilet-roll stack is now one look in six.

### 9.6 Who does what (two agents this round)
- **RUN-GAME** owns `js/game/*`, `js/stage/*`, `dev/game-*`, `dev/stage-*`: 9.1 (charts, beatPx), 9.2, 9.3 rules, the stage side of
  9.4 and 9.5. Tests: the old ones still pass; add the grid test for rate things, the solver over all kinds, lob fairness, jets,
  looks dealing, fun run unchanged, `stage-test` whole races with no NaN and only catalog names.
- **RUN-SHOW** owns `js/art/*`, `js/figure/*`, `js/render/*`, `js/ui/*`, `css/ui.css`, `js/audio/*`, `sounds/`, `dev/art-*`,
  `dev/figure-*`, `dev/render-*`, `dev/ui-*`, `dev/audio-*`: every new sprite, `figures[p].smear`, the first-time hints
  ("It is coming up behind you!", "Change lane: it is flying", "Keep out of the spray", "Incoming! Change lane", and on the first
  full half-gut "Throw one at them" with the key or swipe), the how-to-play page, the drop button's name ("Throw"), and a sound
  for each new event (`warn`, `splat`, `miss`, a flyer's whoosh, a roller's rumble, a jet's hiss, the throw's whistle and landing),
  proved offline: NOTHING may sound on the owner's machine (`?mute`, never click into a page that could start audio).
- Until the other's work exists: RUN-GAME's stage must draw with names that may not exist yet (the renderer skips unknown names,
  check that it does and say so), RUN-SHOW must work from the names in the catalog alone.
- main: `catalog.js`, `main.js`, `index.html`, this file. Ask in your report for anything there.
- Everything in section 0 holds: your files only, side copy then swap, the page loads at every moment, heavy node runs one at a
  time (many other agents are busy on this machine, so timings wobble), your own browser tab and never the tab called `seed`, set the
  pane's size BEFORE loading a page and reload after any size change (otherwise screenshots can be a 1.5x crop of the top-left),
  never push or commit, keep helpers in your own scratch subfolder and delete nothing outside it, characters are work in
  progress (add poses, redesign nobody).

### 9.7 From RUN-SHOW (2026-12-28)
- **Pictures.** Every name of round 2 is made (`js/art/things2.js`). A roller's middle is 40 units above its lane: spin `thing.roller.roll` and
  `thing.roller.dung` about that point (`a`), never `thing.roller.vac` (it glides). `thing.jet` hangs from its mouth, `thing.jet.drain` sits on its middle.
  `dev/render-stage.js` places all of them, with a jet, a lob, a ring and a warn sign, as an example.
- **Smears on a runner.** `figures[p].smear` 0..1, every frame, read by `js/figure`; it eases by itself and more dabs come out as it grows. Leave it out for none.
- **Renderer.** A name it does not know is skipped, never an error, and listed in `renderer.missing` (a Set).
- **Hints** (`js/ui/lessons.js`) read `race.things[p]`: `kind`, `beat`, `lane`, `state`, `len`, `rate` (from THINGS if absent). `save.seen` has `jet`, `flyer`,
  `roller`, `lob` and `throw` (which replaces `half`), one time each.
- **Sound** (`js/audio/index.js`) takes `warn`, `splat` (`lob: true` is the heavier one), `miss` and `drop`. The whistle needs the lob to be in
  `race.things[to]` with the event's `id` when `drop` is handled; without it the old plop plays. Rolling, spray and fly-past have NO events: they are
  read off `race.things[p]` (`kind`, `beat`, `len`) against `runners[p].pos`, and only for a floor a person plays. They stop looking at the first thing more than 12 beats ahead.

### 9.8 From RUN-GAME (2026-12-28)
- **Things** (`race.things[p]`) also carry `look`, `rate` (if not 1) and `len` (jets). A lob is a thing: `{ kind: 'lob', beat, lane, by, from, born, id }` (`from`: where they
  were when it was thrown; `born`: the song beat). It is in the list, with its id, before `drop` is sent. It ends as `state: 'hit'`, or its `kind` becomes `'poo'` and it stays.
- **Runners** have `splats`, `smear` 0..1, `down` (beats this stop lasts), `thrown`, `hits`. New state `'splat'`, `down` beats long. A jet washes them back to where it begins.
- **Events**: `warn { p, id, lane, kind }`; `splat { p, id, kind: 'jet'|'lob', beats, by, lob }` (`by` -1 for a jet); `miss { p, id, by, beat, lane }` (p: whose floor);
  `drop { p, to, id, beat, lane, judge }` is sent at the throw.
- **Aim**: a throw goes for the lane they are in, or already changing to, `dropAhead` beats on; it is moved further on, at most `dropTries` times, until the track there stays fair.
- **Debug** (`race.debug`): `put(p, { kind, beat, lane, len, look })`, `clear(p, from, to)`, `drop(p)` (a throw whatever the gut holds), `splat(p)`.
- **Stage.** No new kinds of fx or text. `createLayout(solo, pace)`. Upright, `beatPx` grows by half as much as `pace`. Spilt poo is a list on each floor, 60 at most.
  After a flyer or roller has been met it goes by the song, not by the runner. The stage flies things LOWER than `THINGS.flyer.high` where lanes are shallow (at most .62 of a
  lane's depth) and gives them a black shadow: at 96 they looked a lane further away. A jet is lower than `THINGS.jet.h` for the same reason (at most 1.75 lanes), always comes out
  of the floor in the far lane, and goes thin in front of whatever stands behind it.
- **Never asked for**: `.hit` pictures of `thing.jet`, `thing.jet.drain`, `thing.lob`; there are none.
- **Controllers (2026-12-29).** Menus and Start: the site's `/menu/pad.js`, set up at the end of `js/ui/index.js`. The beat, and the taps of the timing
  check: `js/ui/pads.js`, which looks at the controllers itself every 4 ms (the helper's made-up keys come once a frame, too late and too uneven for a
  rhythm) and calls `input.pad(k, act, stamp)`. Lanes: d-pad or left stick; jump: A or RB; blast off: X or LB; throw: B, RT or LT. Two players: controller 1 is
  player 1, controller 2 player 2; with only one, player 2 has the keyboard. The names on screen come from `PAD_NAME` through `caps()` in `screens.js`.
