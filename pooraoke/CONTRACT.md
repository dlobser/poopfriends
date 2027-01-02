# Pooraoke: the build contract

A karaoke player for poopfriends.com/pooraoke. You pick a song, somebody sings, and on the screen the clay friends put on the
show: one of them is the singer, with a microphone and a mouth that moves, and the rest dance and poop in time with the music.
The owner's words (2026-12-31):

> "you made a cool karaoke player here: C:\_Main\projects\web\karaoke. Can you make a cool poop friends version - kind of similar
> to the poop video studio - but focused on dancing and pooping - can use things from pootoones as well. will want a control
> window and an optional pop out display window that can be full screen and show lyrics and maintain connection. In addition to
> dancing - one poop friend should be the singer."

What matters most, in order: **(1)** the show is a joy to watch for four minutes: dancing that is on the beat and changes with the
song, poop that is liquid and funny, a singer who looks like they are singing; **(2)** it works as a karaoke machine at a party:
load a folder of songs, queue them, words on the screen in time, never a dead screen; **(3)** the second window: a clean stage on a
television, full screen, that never loses the control window (either may be reloaded and they find each other again).

House style: everything is clay, photographed. Mid-century colours (teals, browns, plums, hot pink, bone white), cute and a bit
disgusting, for trouble-making twelve-year-olds. The friends are people in animal suits: big black eyes, a mouth, no nose, bendy
rubber-hose limbs. **The cast is the owner's own redesign (the Studio's `js/figure`): add poses, do not redesign anybody.** The owner
watches for **arms that go through bodies**: a little is fine, a lot is not.

Things the owner has said about earlier work that apply here:
- Poop: "it should be dynamic liquidy sprays like in poo painter or in the game - not little poo emojis."
- Camera: "keep the camera at a wider angle for the most part, maybe with very subtle camera moves, then occasionally zoom in closer -
  but not to full close ups".
- Dancing: "more sophisticated dance moves".
- Music they like in these games: bright, tuneful, bouncy, a little silly; not pentatonic, not funk or jazz.

It is its own thing. The old player at `C:\_Main\projects\web\karaoke` (READ ONLY, the owner's) is where the idea and the two lyric
formats come from; nothing of its AI picture side (ComfyUI, zoom, webcam, parody) is wanted here. There is no server: this is a
static site, every file a visitor plays stays in their browser.

## 0. Ground rules for every agent

- Plain ES modules, no build step, no libraries, no network requests except files under `pooraoke/`. WebGL2 for the picture.
- **Your files only** (section 2). Touch nothing outside them except `pooraoke/dev/<your module>-*`. `js/core/`, `js/link/`,
  `js/main.js`, `js/display.js`, `js/theatre.js`, `index.html`, `stage.html`, `css/app.css`, `dev/browser.mjs` and this file belong
  to the main session. Never edit another game or anything else in the repository (`poostudio/`, `pootoones/`, `music/`,
  `C:\_Main\projects\web\karaoke` ... are read-only; copy what you want and say where it came from).
- **The owner may open the page at any time.** Never leave a module that fails to import. Build in a side copy (`x.next.js`) if a
  change takes more than one save, then swap. Delete side copies and temp files when you finish.
- The page must still load when another module is missing, throws, or is not there yet: defend your inputs. Other agents are
  building their modules at the same time as you; the contract is what you can rely on, and what they have on disk at any moment
  may be half done or still the Studio's copy.
- Pure logic must run under node with no DOM (guard `window`, `document`, `performance`, `indexedDB`).
- Test what you claim. Node tests for logic. For anything on screen, a headless browser through `dev/browser.mjs` (read it; the dev
  server `http://127.0.0.1:8377/pooraoke/` is already running: never start or stop it). `open({ prefix: '<yourmodule>-' })`, always
  `close()` in a `finally`. A headless page gets animation frames only if you ask (`open({ hz: 60 })`) and a hidden one runs no CSS
  transitions: prefer `?manual` and `app.step(n)`. Scripted loops must finish in under about 25 s a call.
- **The disk has 22 GB free and has filled up before.** One browser at a time; your own profile prefix; pictures as JPEG into
  `pooraoke/dev/shots/<yourmodule>-*.jpg` (at most twenty, small); scratch files only in the scratch folder your brief names, under
  300 MB; at the end remove your scratch files and look in `%LOCALAPPDATA%\Temp` for profile folders with your prefix.
- **Run heavy node tests one at a time**, never in parallel, and leave nothing running. Many agents share this machine; timings
  taken while they all work are several times worse than real ones: say when a number was taken under load.
- Never show or log anything about the owner or their files (song names from their library must not end up in code, tests,
  pictures or reports). Never push, never commit.
- Nobody on this build can hear. Say plainly that nothing was listened to; measure instead (clicks, loudness, timing).
- Performance: the owner's laptop has Intel UHD graphics. A whole frame of the show (five live friends, the set, lights, two
  fluids, the words) under 16 ms at 1280 x 720 there and under 33 ms at 1920 x 1080.
- Your final report: what works (with the numbers you measured), what you did not verify, anything you changed that the contract
  did not ask for, and every request you have of another module or of main. Plain words. If something does not work, say so.

## 1. What it is

### 1.1 Two windows
- **The control window** (`index.html`): the song library, the queue, play / pause / seek / volume, who sings and who dances, the
  set, how much poop, the words' size and place, buttons that set things off by hand, and a preview of the stage. On a phone or with
  one screen it is the whole thing: its own stage can go full screen.
- **The stage window** (`stage.html`), optional, opened by "Pop out the stage": nothing but the picture and the words, for a second
  screen, full screen on a double click. The sound stays in the control window. While a stage window is connected the control
  window's own preview rests (one picture pipeline at a time: the laptop has weak graphics).
- They talk over a `BroadcastChannel` (section 3). Either may be closed, reloaded or opened first; within a couple of seconds they
  have found each other again and the stage is at the right place in the song.

### 1.2 A song
A song is a sound file with words beside it: `name.mp3` (or .m4a, .ogg, .wav, .flac) plus `name.lrc` (timed lines of text) or
`name.cdg` (CD+G karaoke graphics), the same two formats the old player reads. A sound file with no words plays too (no words on
screen; it is what jukebox mode is for). Three songs of our own are built in, so the page works before anybody loads anything.
A visitor adds their own folder (it is remembered where the browser allows), or drops files on the page.

### 1.3 The show
The picture is the Studio's: a clay set seen through a lens, the friends standing on a floor, liquid poop that pools.
- **The singer** stands in front, a little to one side, holding a microphone. While there are words to sing the mouth moves with
  them (or with the real singer's voice, when the microphone of the computer is switched on) and the body sings: quiet lines are
  crooned, loud ones belted. With nothing to sing (an intro, a solo) the singer nods along, turns to watch the dancers, dances a
  little.
- **The dancers** (none to four) stand behind and beside in a formation that changes now and then. They dance on the beat of the
  music as it was measured: the same move together for a phrase, then another; gentle moves in quiet parts, big ones in loud
  parts; now and then one of them takes a solo while the others keep time. Moves change on bar lines.
- **The poop** comes on the beat too: a spray from a shaking bum on the first beat of a chorus, a neat pile at the end of a phrase,
  pellets on a drum fill, everybody at once on the last chord. How much is a setting (none, a little, plenty, a flood). It stays,
  it pools, the friends dance in it and slip in it, and between songs a mop goes across and takes it away.
- **The lights**: the room goes dim when a song starts, a spot follows the singer, coloured beams sweep in time, a mirror ball in the
  big parts, confetti at the end. Nothing strobes (no flashing above three times a second; the owner's guests include children).
- **The words** sit over the picture, by default across the top, where nobody stands: the line being sung fills with colour from left
  to right, the next line waits underneath, dots count the singer in after a long wait. A card names the song when it starts, and
  when it ends there is a bow, applause, and a score card that is only for fun.
- **Between songs** the stage is never bare: the friends hang about, one practises a move, a card says how to start.
- **Jukebox mode** (the old player's DJ mode): with nobody singing it plays songs from the library one after another without words,
  everybody dances, and it steps aside the moment somebody picks a song.

## 2. Files and owners

```
pooraoke/
  index.html, stage.html, css/app.css, CONTRACT.md, dev/browser.mjs                    main session
  js/core/catalog.js, js/core/pick.js, js/link/, js/theatre.js, js/main.js, js/display.js      main session
  js/songs/       index.js -> createSongs, pulse.js              agent SONGS    (+ dev/songs-*)
  js/lyrics/      index.js -> createLyrics                       agent LYRICS   (+ dev/lyrics-*)
  js/show/        index.js -> createShow                         agent SHOW     (+ dev/show-*)
  js/figure/      index.js -> createFigures                      agent FIGURE   (+ dev/figure-*)
  js/art/, js/render/                                            agent PICTURE  (+ dev/art-*, dev/render-*)
  js/audio/, sounds/                                             agent SOUND    (+ dev/audio-*)
  js/ui/, css/ui.css                                             agent UI       (+ dev/ui-*)
  songs/          the three songs of our own, dev/tunes-*        agent TUNES
  docs/           ENGINE.md, PUZZLE.md, STUDIO.md: the engine and the Studio's contract, for reference. Where this file disagrees, this file wins
```
`js/art`, `js/render`, `js/figure`, `js/audio` and `sounds/` are copies from the Studio (`poostudio/`) to start from. They still talk
about the Studio: making them the karaoke's is the owning agent's job. Remove what is not used. `docs/STUDIO.md` section 10 holds
everything that was settled about those modules while the Studio was built (the draw list, figure entries, `backdrop`, layers):
**read it before you change them.** The Studio's stage (`poostudio/js/stage/`: liquid `goo.js`, piles `poo.js`, particles `parts.js`,
`pooping.js`, `camera.js`) is not copied: SHOW takes from it what it wants.

## 3. main: the two windows (the main session writes these; here so that everybody knows what they get)

### 3.1 The theatre (`js/theatre.js`)
One picture pipeline, used by both windows: art, renderer, figures, show, lyrics, in a `#sheet` element fitted to its place at the
shape of one of the three `FORMATS` (the nearest to the window's shape; black around it). Every frame it builds `now` (below) from
the song's clock, the song's measurements (`pulse`, section 7) and the words (`lyrics`, section 8), steps the show, draws it, and
draws the words and cards on a 2D canvas (`#words`) that lies over the GL canvas.

```js
now = {                    // what the show is told every step. The same object each time: do not keep it, do not change it
  t,                       // seconds into the song as it is being HEARD; 0 with no song
  phase,                   // 'idle' no song | 'intro' before the first words | 'song' | 'outro' after the last words | 'ended' the song is over (bows, the score card)
  phaseT,                  // seconds in this phase
  playing,                 // false: paused (hold still-ish: breathe, blink, look about; no dancing, no pooping)
  left,                    // seconds to the end of the song
  beat,                    // beats gone by, a float that runs smoothly (beat 0 is the first beat of a bar as well as could be told). Before the song is measured: 120 a minute from t = 0
  bpm,                     // the tempo here
  level, bass,             // 0..1: how loud it is now, and how much of that is low. Smoothed over about 100 ms
  energy,                  // 0 quiet .. 1 usual .. 2 big: the part of the song we are in (smoothed over bars: verses against choruses)
  hit,                     // 0..1: a strong onset (a drum, a stab) fell in this step
  measured,                // false while the tempo is still a guess
  singing,                 // true while a line of words is being sung
  mouth,                   // 0..1: how open the singer's mouth should be now (from the words, or from the computer's microphone when it is on)
  wordsIn,                 // seconds until the next line begins (0 while singing, Infinity if there are no more)
  idleFor,                 // seconds the singer has had nothing to sing
  line,                    // index of the line being sung or last sung, -1 before the first
  hasWords,                // the song has words at all
  dj,                      // jukebox mode: nobody sings (no singer on stage: everybody dances)
  jumped,                  // true on the step after time jumped (a seek, another song, a stage that has just connected)
}
```
`phase` for a song with no words is 'song' throughout.

### 3.2 The link (`js/link/index.js`)
A `BroadcastChannel` named `LINK.channel`. Every message is `{ from: 'control' | 'stage', id, type, ...data }`.
- control -> stage: `state` (everything: settings, the song with its words and measurements, the clock; sent when a stage says
  hello and when a song changes), `settings`, `clock { t, playing, at }` (`at` is `Date.now()` when `t` was true; sent on every play,
  pause and seek and every `LINK.beat` ms), `pulse` (the song's measurements, when they arrive after the song has started),
  `cue { name }`, `mouth { v }` (about twenty a second while the computer's microphone is on), `card { ... }`.
- stage -> control: `hello`, `status { fps, w, h, full, format }` once a second, `events [...]` (what the show did, for the sound),
  `bye`.
- The stage runs on its own clock between messages (`t + (Date.now() - at) / 1000` while playing), so a control window that is
  hidden, busy or briefly gone does not make the picture stutter. After `LINK.lost` ms with no word it shows a small "waiting for
  the control window" note, keeps the friends alive, and asks `hello` every second until it is answered.

### 3.3 The control window's `app` (what UI builds on)
```js
app.catalog, app.params, app.save (see below), app.saveSoon()
app.screen                      // 'loading' | 'ready'
app.songs                       // section 7
app.audio                       // section 10
app.figures.portrait(id, px)    // a canvas of a friend's face, for pickers (may be missing: draw a coloured lump with the name)
app.art.thumb(theme, px)        // Promise<canvas> of a set, 4:3 (may reject)
app.now                         // { song: null | { id, title, artist, kind, builtin, by }, t, duration, playing, state: 'idle' | 'loading' | 'playing' | 'paused' | 'ended',
                                //   cast: { singer, dancers: [], set }, measured, dj, djIn (seconds until the jukebox starts, or 0) }
app.queue                       // [{ key, id (song id), by (who is going to sing, typed in; may be '') }], the first is next
app.sing(id, by?)               // play this song now (what was playing stops)
app.enqueue(id, by?), app.dequeue(key), app.move(key, by: -1 | 1), app.next() (skip to the next in the queue; with none, stop)
app.play(), app.pause(), app.toggle(), app.seek(t), app.restart(), app.stop()
app.settings                    // catalog.SETTINGS, as saved. app.set(name, value) changes one (saved, and sent to the stage)
app.cue(name)                   // a CUES id
app.setVolume(bus: 'music' | 'fx', v 0..1), app.save.vol
app.mic(on) -> Promise<bool>    // the computer's microphone moves the singer's mouth
app.setDJ(on)                   // jukebox mode on or off
app.popOut()                    // open (or bring forward) the stage window.  app.stage = { connected, full, fps, w, h }
app.fullscreen(on?)             // this window's own stage, full screen
app.cast(seed?)                 // who 'auto' gives for the song that is on (js/core/pick.js)
```
main calls `ui.handle([{ type, ... }])` with: `song` (another song, or none), `play`, `pause`, `seek`, `end`, `queue`, `library`
(the songs module changed), `stage` (a stage window came or went), `settings`, `dj`, `measured`, `mic`, `error { text }`;
`ui.update(dt)` every frame; `ui.resize()`.
`app.save = { v, settings, vol: { music, fx }, dj, mic, seen: {}, groupsOpen: {} }` in `localStorage[SAVE_KEY]`.
URL: `?manual` (no loop: `app.step(n)` advances n steps of 1/60 s, with a made-up song clock if `?fake` is there too), `?fake`
(a made-up song: a click track's measurements and four lines of test words, no sound, so the show can be judged with no files),
`?fresh` (ignore the save), `?mute`, `?q=0|1|2`, `?bare` (no UI: the stage alone, filling the window), `?debug` (a stats line),
`?set=`, `?singer=`, `?dancers=a,b,c`, `?poop=0..3`, `?t=<seconds>` (the made-up song starts there), `?energy=0..2` (force it).
`window.app` also has `theatre`, `show`, `renderer`, `step(n)`, `bench(n)`.

## 4. show: the performance (`js/show/index.js`) — agent SHOW

The heart of it. Turns `now`, sixty times a second, into what the renderer draws (the Studio's stage shape, `docs/STUDIO.md`
section 4 and 10: `W, H, theme, cam, items, itemN, fx, figures, fluids, bubbles, cards, signs`). It is a live simulation, not a
film: it only ever goes forward, a seek simply carries on from wherever everybody is (`now.jumped` says so: finish what is in the
air quickly, do not replay anything).

```js
createShow({ point, lens }) -> show     // point(figureEntry, 'head' | 'eyes' | 'mouth' | 'butt' | 'top' | 'hand' | 'feet') -> { x, y } world units (may be missing or return null: have defaults)
                                        // lens: js/art/lens.js lensOf (for depth: who stands further back is smaller and higher)
show.set(settings)                      // catalog.SETTINGS shape. Somebody who is no longer wanted walks off and whoever is new walks on (never a pop, except before the first frame)
show.song(info | null)                  // another song (or none): { id, title, artist, duration, seed, dj, hasWords }. `seed` chooses what 'auto' means: use core/pick.js castFor(settings, seed)
show.cue(name)                          // a CUES id, by hand: it happens on the next beat
show.step(dt, now)                      // advance. dt is whatever the frame took (1/120 .. 0.1): take whole 1/60 steps inside and keep the remainder
show.resize()                           // VIEW changed
show.cast                               // { singer: id | null, dancers: [ids], set }: who is on now
show.events                             // what happened in the last step(), for sound: emptied at the start of step()
show.light                              // section 6: { dim, wash, ... } for the renderer
```
What it must do (1.3 says what it should look like):
- **Places.** The singer in front (depth 0 or a little toward us), left or right of the middle, never hiding a dancer for long. Dancers
  behind and beside, at depths of their own (`lens`), in formations (a line, a V, a diagonal, two and two) that change at big changes
  of the song by walking or dancing across, not popping. The big friends (elephant, hippo, cow) at the back or the outside. Nobody
  stands in a pile if they can help it.
- **Dancing.** Everything from `catalog.DANCES`, by `energy` and by what the figure module says it has (`figures.POSES`: a pose it
  lacks falls back to one of the Studio's five, never an error). Put `beat` on the figure entry (and `poseT`); the dances are
  functions of the beat. Fast songs are danced at half time and slow ones at double time so that a round of a move is never
  frantic or dead (keep the danced tempo between about 80 and 150). Plans are made in phrases of 4 or 8 bars: together in the big
  parts (neighbours mirrored), each to their own in the quiet ones, a solo now and then (the soloist comes forward a step, the
  others drop to a `bop` and watch). An accent (`catalog.ACCENTS`) on a strong `hit` at a bar line. While `measured` is false keep
  to the gentle moves, and when it turns true do not jerk: change at the next bar.
- **The singer.** `catalog.SINGING` by what is being sung: `sing` as a rule, `croon` when `energy` is low, `belt` when it is high and
  the line is long, `singout` now and then at the start of a line, `mictap` with nothing to sing (and after eight seconds of
  nothing: turns to the dancers, joins a gentle move, comes back two seconds before the words do: `wordsIn`). `talk` on the entry is
  `now.mouth`. The microphone is the `prop.mic` sprite at `point(entry, 'hand')`. In jukebox mode there is no singer.
- **Pooping.** On the beat, from the 'butt' point of the pose, in the pooper's `poo.color`, at the rate `POOP_LEVELS[settings.poop]`
  scaled by `energy` (more in big parts, almost none in quiet ones, none while paused, never from the singer in the middle of a
  line; the singer may at the end). Kinds by the moment: sprays from `bumshake` and `twerk`, piles at the ends of phrases, pellets
  on fills, a flood or a mountain only in the last quarter of a song or by hand, everybody together on the first beat of a big
  part and on the last chord. **Liquid is real liquid** (the Studio's `goo.js`: jets that arc, hit friends, run down them and pool);
  friends who are hit react for a beat and dance on, messier (`mess`, `messColor` on the entry). Somebody dancing in a pool splashes.
  Keep the cost bounded: cap the fluids and the piles (old piles sink into the pool or are taken by the mop), and say what the caps are.
- **Phases.** `idle`: between songs (1.3). `intro`: the dancers come on (or are there), the singer walks to the spot, light goes
  down, gentle dancing. `ended`: a held pose on the last beat, a bow, confetti, cheering; then at ease. A new song after that: the
  mop first if the floor is a mess (it must not delay the song: the mop crosses while the intro plays).
- **Camera.** `stage.cam`: wide as a rule with a very slow drift; a gentle push toward the singer on a quiet line, toward a soloist,
  toward a big poop; back out before the next part. Never nearer than `CAMERA.near`, never cuts faster than every four bars,
  eases always. `settings.camera` 0 holds it still. Leave the top of the frame calm when words are there (the words are drawn over
  the picture at `settings.lyricPos`): frame the cast in the lower two thirds.
- **Lights** (when `settings.lights`): `show.light` and LIGHT sprites (section 6): dim room during a song, a pool and a beam on the
  singer, two to four coloured beams that sweep in bars and brighten on `bass`, the mirror ball and its glints at `energy` near 2,
  the speakers' cones pumping on `bass`, notes floating from the singer, confetti at the end and on the `cheer` cue. Colours from
  the house palette, changing at phrases. Nothing brighter-darker-brighter faster than three times a second.
- **By hand.** Every `CUES` id, on the next beat, whatever else is going on (not while paused; `mop` any time).
- **Events** (each with `x` 0..1 across the frame, for stereo; names as the Studio's so the sound module's table still fits):
  `step { who }`, `land`, `enter`, `exit`, `strain`, `poop { kind, size, who }`, `splat`, `plop`, `squirt`, `fart`, `bigfart`,
  `slip`, `whoosh`, `boing`, `cheer`, `mop`, `confetti`, `bow`.
- Deterministic for a given seed and the same sequence of `now` (use your own seeded random, never `Math.random`), so tests repeat.
- `dev/show-view.html`: the show alone as outlines on a 2D canvas with a made-up `now` (sliders for bpm, energy, phase; buttons for
  the cues). `node dev/show-test.mjs`: four minutes at 90, 120 and 174 bpm through every phase with every setting at its extremes:
  no NaN, nobody outside the frame, no sprite name outside `catalog.SPRITES`, never more than `STAGE.maxOnStage` figures, item and
  particle counts bounded, a step under 0.3 ms on average; every cue answers within two beats; the poop rate matches the level
  within a factor of two.

## 5. figure: the friends (`js/figure/`) — agent FIGURE

The cast as it is in the Studio (ray-marched clay; `live.js` says how entries work). New here:
- **Five live at once** (`STAGE.maxOnStage`; the Studio had four), at 1920 x 1080 in the `wide` format, inside the frame budget on
  Intel UHD (take them in turns, march the far ones smaller: the Studio's notes in `docs/STUDIO.md` say what it did; PooToones'
  `js/band/` took nine in turns). Measure and say.
- **Every pose in `catalog.POSES`**: the Studio's, plus every NEW one named in `catalog.DANCES`, `ACCENTS` and `SINGING`. The
  comments there say what each should be; make each one read at a glance from across a room, and different from the others.
  How a move is made to read (from `pootoones/js/band/moves.js`, worth reading): the limb arrives ON the beat, having left late and
  fast; it goes a little too far and comes back; the body drops on the beat and rises between; ears, bellies, bums and tails swing
  on springs. Dances read `beat` from the entry (as `dance1`..`dance5` do now). Accents are one-shots: `poseT` in seconds, with
  `beat` there too if you want it; say in your report how long each takes and when it lands (`MOMENTS`).
  `bumshake` and `dance2` are where sprays come from: `point(entry, 'butt')` must be right in them, and the bum must be toward us
  or to a side, never hidden.
- **The singing poses** hold a microphone: the holding hand is near the mouth (`point(entry, 'hand')` is the middle of the grip,
  and say which way the microphone should point), `talk` 0..1 opens the mouth and must read from far away (a big dark open mouth
  at 1), and they move with `beat` a little so the singer is never a statue. `belt` and `croon` are the two that sell it.
- **Arms through bodies**: run the Studio's check (`poostudio/dev/arms-test.mjs`, copy it) over every new pose for all nine
  friends and report the worst; the Studio's own figure is 2.6% of sampled frames.
- `figures.portrait(animal, px)` for the control window's pickers (a face, lit, transparent around).
- `dev/figure-view.html` (copy the Studio's): every friend in every pose with a beat slider and a tempo, five at once with a frame time.

## 6. picture: art and renderer (`js/art`, `js/render`) — agent PICTURE

- **art**: every name in `catalog.SPRITES` (new: `prop.mic`, `prop.speaker`, `prop.speaker.cone`, `prop.mop`, `note.0/1`,
  `confetti.0/1/2`, `ball`, `beam`, `pool`, `glint`; the catalog's comments give sizes and anchors) and `backdrop(theme, format)` /
  `thumb(theme)` for every `catalog.THEMES` id: the Studio's nine and two new ones, **`club`** (the default: a small stage in a
  karaoke bar, a tinsel curtain, a neon sign, little tables in the dark, room for the mirror ball) and **`arena`** (a big concert
  stage at night: truss and lamps overhead, a sea of tiny lights where the crowd is). Sets must look right dimmed (below) and must
  leave the top third calm enough for big words to be read over it. Own IndexedDB cupboard (`pooraoke-art`, not the Studio's).
  Drop what the karaoke does not use (the Studio props that are gone from `catalog.PROPS`). The bake must stay quick: say how long.
- **render**: draws a show as it drew the Studio's stage, at any canvas size, with `stage.cam`, **up to five figures**, each with a
  depth: a figure entry may carry `z` (units behind the stage plane; the show has already scaled and placed it: `z` is for the
  order of drawing among the friends and for shadows, further first). New:
  - **Light.** `stage.light = { dim, wash: [r, g, b], spot: { x, y, r } | null }`: `dim` 0..1 darkens the set (not the friends:
    they stay readable, a little darker) toward a night-club dark at 1; `wash` (0..1 each, may be missing) tints the set; `spot`
    keeps a soft round patch of the set at full brightness (the singer's light on the wall and floor). Items and particles may
    carry **`add: 1`**: drawn added to the picture instead of over it (the LIGHT sprites: beams, pools, glints; tinted by `tint`,
    faded by `al`), after the layer they are on. Friends standing in a beam should catch a little of its colour if that is cheap.
  - The Studio's words (bubbles, cards, signs) are not needed: the karaoke's words are drawn by the lyrics module on a 2D
    canvas over the GL one. Remove `words.js` from the frame if that saves time; `stage.bubbles / cards / signs` may be missing.
  - Unknown sprite: a pink box, never an error.
- `dev/art-view.html`, `dev/render-view.html` (copy the Studio's): every sprite and set; a made-up stage with five friends at
  depths, beams, a pool of light, dim at 0, 0.5 and 1.

## 7. songs: the library and the measuring (`js/songs/`) — agent SONGS

```js
createSongs({ onChange }) -> songs          // onChange(): the list changed (main tells the UI)
songs.restore() -> Promise                  // at start: the built-in songs (songs/index.json) and the folders remembered from last time
songs.groups                                // [{ id, name, count, builtin, locked }]   locked: remembered, but the browser wants permission again (needs a click: songs.unlock(id))
songs.list                                  // [{ id, group, title, artist, kind: 'lrc' | 'cdg' | 'none', builtin }], sorted by artist then title within a group
songs.get(id), songs.search(text) -> [ids]  // words in any order, in title or artist, accents ignored
songs.addFolder() -> Promise<group | null>  // the browser's folder picker where there is one (remembered in IndexedDB); else a hidden <input webkitdirectory>
songs.addFiles(files, name?) -> group       // dropped files or folders (DataTransferItemList too): for this visit only
songs.unlock(groupId) -> Promise<bool>, songs.remove(groupId)       // never deletes a file
songs.open(id) -> Promise<{ song, url, words, release() }>          // url: something an <audio> element can play (an object URL: release() it afterwards). words: null | { kind: 'lrc', text } | { kind: 'cdg', bytes: ArrayBuffer }
songs.measure(id) -> Promise<pulseData>     // the tempo and the loudness of the whole song (below). Slow the first time (decodes the file), instant afterwards (kept in IndexedDB by name, size and date)
songs.random(not?) -> id | null             // for the jukebox: every song gets a turn before any repeats
```
- Pairing: a sound file and the lyric file with the same name (capitals ignored) anywhere in the same group; `.cdg` wins over
  `.lrc`; `name.prompt.lrc` / `name.prompts.lrc` (the old player's picture prompts) are ignored. Sub-folders are scanned. Thousands
  of files must not freeze the page (scan in slices, tell `onChange` as it goes).
- Title and artist from the file name, by its shape: `Artist - Title`, `0001_TitleInCamelCase_Artist`, `SF123-04 - Artist - Title`,
  `Title [Karaoke]` and the like: split CamelCase, drop disc codes, bracketed "karaoke" notes and track numbers. A name it cannot
  read is shown as it is. Tags inside an `.lrc` (`[ti:]`, `[ar:]`) win when they are there.
- **Measuring** (`pulseData`, plain data that survives `structuredClone` and JSON with typed arrays turned to arrays):
  `{ v: 1, duration, bpm, beats: Float32Array (the time of every beat, following the music if its tempo wanders), bar: which of the
  first four beats is a "one", rate: 20, level: Uint8Array, bass: Uint8Array (0..255, `rate` a second), energy: Uint8Array (the part
  of the song: 0 quiet .. 127 usual .. 255 big, smoothed over bars), hits: Float32Array (times of the strong onsets), sure: 0..1 }`.
  Decode with `decodeAudioData`, mix to mono at about 11 kHz, an onset curve, the tempo by autocorrelation (between 60 and 200,
  preferring 90 to 140), the beats by dynamic programming so they stay on the drums through a tempo change. In a Worker, or in
  slices that never hold the page more than 20 ms. Tell how long a four-minute song takes.
  Built-in songs carry their `pulseData` in a file beside them (TUNES makes it with your code: give it a node entry, section 11).
- **`js/songs/pulse.js`** (pure, no DOM; used by both windows): `createPulse(pulseData | null) -> pulse`, `pulse.at(t, out) -> out`
  fills `{ beat, bpm, level, bass, energy (0..2), hit, measured }` as `now` wants them (3.1); with `null` it is 120 a minute, level
  0.5, energy 1, `measured: false`. `beat` must be smooth and never run backward while `t` goes forward.
- Tests (`node dev/songs-test.mjs`): click tracks and drum loops made in code at 70, 96, 120, 128, 150 and 174 bpm, one that speeds
  up, one with a silent bar: tempo within 1% (or exactly double or half, and say which), beats within 30 ms; a quiet-loud-quiet
  song gives low-high-low `energy`; a hundred file names of the shapes above (made up, not the owner's) give the right title and artist.

## 8. lyrics: the words (`js/lyrics/`) — agent LYRICS

```js
createLyrics() -> lyrics
lyrics.load(words | null)                   // what songs.open gave: { kind: 'lrc', text } | { kind: 'cdg', bytes } | null
lyrics.at(t, out) -> out                    // pure: { hasWords, line (index, -1 before the first), singing (a line is being sung now), mouth 0..1, wordsIn, idleFor, first, last (seconds: where the words begin and end) }
lyrics.draw(ctx, W, H, t, opts)             // the words for moment t on a 2D canvas of W x H pixels that the caller has cleared. opts: { size, pos (0 top .. 1 bottom), format }
lyrics.card(ctx, W, H, card)                // one of the cards below, over the same canvas
```
- **`.lrc`**: `[mm:ss.xx]words`, several stamps on a line, `[offset:]`, and word times inside a line (`<mm:ss.xx>word`) where a
  file has them (ours do). Copy the old player's reading (`C:\_Main\projects\web\karaoke\lrc-parser.js`): a line holds the screen
  until the next one, but its sweep runs at a singing pace (not across a long gap); after a gap of 3.5 s or more the coming line
  is shown early with dots that count the singer in. Lines too long for the width shrink, then break in two.
- **`.cdg`**: CD+G packets drawn onto its own 300 x 216 bitmap (copy `C:\_Main\projects\web\karaoke\cdg-parser.js`), then put on the
  canvas big, crisp (no smoothing), with its background colour made clear so only the letters show, and a dark edge so they read
  over any set. `at()` for a CDG song: `singing` and `mouth` from where the highlight is moving (the XOR tile packets that wipe
  the colour across the words), `wordsIn` from when the next ones start; scan the packets once at load to know. Seeking backward
  must be right (replay from the nearest memory point, quickly).
- **The look**: ours, not the old player's yellow on blue. Round heavy letters (the house stack: `"Arial Rounded MT Bold",
  "Trebuchet MS", "Segoe UI", system-ui, sans-serif`, weight 900; nothing downloaded), bone white with a thick dark plum edge and a
  soft shadow so they read over a bright bathroom and a dark club alike; the sung part fills with hot pink or yellow from the left
  as if clay were pressed in; the coming line smaller and paler beneath. Any language, emoji too. Sizes follow the canvas, so it
  is the same picture at 640 wide and at 3840.
- **`mouth`**: an open-and-shut for every syllable while a line is sung (count vowel groups; word times where the file has them), open
  wide on long notes, shut between lines. It must look like singing from across a room, not like a flicker.
- **Cards** (`card.al` 0..1 fades every one of them; all are clay slabs with the house lettering):
  `{ kind: 'title', title, artist, by }` (when a song starts: the name big, the artist, "sung by ..." if somebody typed a name),
  `{ kind: 'score', score, rating, by }` (when it ends: a big number, the rating's name from `catalog.RATINGS`),
  `{ kind: 'idle', next: [{ title, by }] }` (between songs: "Pooraoke", "pick a song", and who is up next if there is a queue),
  `{ kind: 'next', title, by }` (a strip in a corner during the last seconds of a song: who is next),
  `{ kind: 'jukebox', title, artist }` (a small strip: what the jukebox is playing),
  `{ kind: 'lost' }` (a small note on the stage window: waiting for the control window),
  `{ kind: 'paused' }`.
- Tests (`node dev/lyrics-test.mjs` for the reading and `at()`; `dev/lyrics-view.html` for the look: words over three different
  backgrounds at 16:9, 1:1 and 9:16, a time slider, every card): made-up words only.

## 9. ui: the control window (`js/ui`, `css/ui.css`) — agent UI

`createUI(app) -> ui`, built into `#ui`, which fills the window. It must contain one element with id `screen`: main puts the stage
(`#sheet`) into it and fits it there, so lay `#screen` out as the place for the picture (16:9 on a computer; on an upright phone a
16:9 strip across the top). The site's clay kit (`/menu/clay-ui.css`, read `menu/CLAY-UI.md`): buttons, slabs, sliders, lists and
the way back to the main page (`pfClay.home()`, top left) are `pf-*`; `css/ui.css` holds the layout and what the kit has not got.
- **Songs**: a search box; groups that open and close (built-in songs first, then each folder; a locked folder shows "tap to
  reconnect"); each song a row with title and artist; a tap sings it now, a small `+` puts it in the queue (and asks, in place,
  "who is singing?": optional, Enter skips). "Add a folder" and a drop anywhere on the window. A library of five thousand songs
  must scroll and search without a hitch (draw only the rows in view). Empty: say what a song is (an .mp3 with an .lrc or .cdg of
  the same name) in one line.
- **Now playing**: title, artist, who sings; play / pause, restart, skip, a seek bar with times, volume for the music and for the
  poop sounds. Space plays and pauses when nothing has focus.
- **The queue**: who is up, in order; move up, move down, remove. Jukebox mode switch, with its countdown when it is about to start.
- **The show**: the singer (nine faces and "auto"), the dancers (tap faces to choose up to four, or "auto" with a count), the set
  (pictures from `app.art.thumb`), how much poop (four steps), lights, camera (three steps), score card on or off.
- **The words**: on or off, size, place (top to bottom), early / late (a slider in tenths of a second, for late loudspeakers).
- **By hand**: the `CUES` as big buttons (and their keys, shown on them; keys work when no text box has focus).
- **The stage window**: "Pop out the stage" (`app.popOut()`), and once it is connected a line that says so with its size and frames a
  second, and a hint: "double-click it for full screen". "Full screen here" for one-screen use. The microphone switch ("move the
  singer's mouth with my voice") with a small level meter.
- A first visit: the built-in songs are there and one line says what to do. Nothing plays by itself (browsers forbid sound before a tap).
- Works with mouse and with touch (big targets; nothing depends on hover), from 360 px wide to a large monitor: on a computer the
  songs on the left, the stage and transport in the middle, the show's settings on the right; on a phone the stage on top and the
  rest in tabs under it. `ui.handle(events)`, `ui.update(dt)` every frame (the seek bar; cheap), `ui.resize()`, `ui.progress(f, label)`.
- `dev/ui-view.html` shows it with a stand-in app (a made-up library of five thousand songs, a queue, a connected stage).

## 10. sound (`js/audio`, `sounds/`) — agent SOUND

```js
createAudio() -> audio
audio.unlock()                               // on the first tap
audio.load(url) -> Promise<{ duration }>     // a song for the <audio> element (it owns one); the old one stops
audio.play() -> Promise, audio.pause(), audio.seek(t), audio.stop()
audio.time                                   // seconds into the song as it is being HEARD now: smooth (the element's own clock moves in steps: run beside it and correct gently), less the output's delay where the browser tells it
audio.duration, audio.playing, audio.ended
audio.onEnd = fn, audio.onError = fn
audio.setVolume(bus: 'music' | 'fx', v), audio.volumes
audio.handle(events)                         // the show's events (section 4) -> sound effects
audio.sound(name)                            // by name: 'applause', 'cheer', 'flush', 'drumroll', 'rimshot', 'ding' ...
audio.mic(on) -> Promise<bool>               // ask for the computer's microphone (echo cancelling OFF, so the song in the room is heard as it is: the level is taken above it: see below)
audio.micLevel                               // 0..1: how hard somebody is singing into it now, about 30 ms behind at most
```
- The song is the star: it must start within a quarter of a second of `play()`, never stutter, and seek anywhere at once. Its volume
  is its own (`music`); the effects have theirs (`fx`), default low enough to sit under a song (somebody is trying to sing).
- **Effects**: farts, sprays, splats, plops, piles, the mop, footsteps kept very soft or left out, applause and cheering at the end
  (`audio.sound`). The owner's own fart recordings are in `sounds/` (use them; pick by size), with synthesised ones beside them, as
  the Studio does it (`docs/STUDIO.md` section 8 and 10). Each on the beat it is asked for: no more than 30 ms late. Many at once
  must not turn to mush: give way by priority, limit how many of a kind.
- Drop the Studio's films' music (`music.js`, the Scraggle tool) and the babble voices: the karaoke does not use them.
- **The microphone** only ever drives the mouth (`micLevel`): it is never played back and never recorded. The loudspeakers are
  playing the song into the same microphone: follow the voice, not the band (a band-pass about the voice, the level over a slow
  floor that tracks the room, or anything better: test it with made-up signals and say how well it tells them apart).
- **Nothing may click or pop** (render each effect offline and count sample steps over 0.15).
- `dev/audio-test.html`: every effect on a button, a made-up song (a click track made in code) to play, pause and seek, the
  microphone meter.

## 11. tunes: three songs of our own (`songs/`) — agent TUNES

So that the page sings before anybody loads a file: three short original songs (60 to 100 seconds each), **every note and every word
ours** (no melody, hook or line from any existing song, and no parody titles), about the friends and what they do. Different from
each other: a bouncy one (about 120), a slow big ballad (about 76), a fast one (about 140 to 150).
- Each has a clear sung tune played by a lead instrument (there is no voice: the lead plays what the singer should sing), chords,
  bass and drums, an intro of two or four bars, verses and a chorus that comes back, a proper ending.
- Each is three files: `songs/<id>.mp3` (about 128 kb/s stereo, loudness about -16 LUFS, no clipping), `songs/<id>.lrc` with a time
  for every line AND for every word (`[00:12.00]<00:12.00>Hold <00:12.40>it <00:12.80>in`), exactly on the notes of the lead, and
  `songs/<id>.pulse.json` (the measurements, made by SONGS' code from the finished mp3 or straight from your score: beats exactly where
  you put them). `songs/index.json`: `[{ id, title, artist: 'The Poop Friends', file, lrc, pulse, seconds }]`.
- How: the games' tunes are written as Scraggle Band scores by scripts (`poostudio/dev/audio-make-songs.mjs`) and were turned into
  MP3s by `tools/soundtrack/build.mjs` (a headless browser renders them; ffmpeg is at `C:\_Main\batch\ffmpeg.exe`). Read both and
  do the same from `pooraoke/dev/tunes-*.mjs`, or synthesise the songs yourself in node and encode with ffmpeg: your choice, say
  which. `/music/` (Scraggle Band) is READ ONLY.
- Words: funny for a twelve-year-old, singable (one syllable a note, breaths between lines), nothing cruel, nothing adult.
- Measure: every word's time is on a note of the lead within 20 ms; the tune stays inside one octave and a fourth (people have
  to sing it); loudness, peak, length.

## 12. Settled while building (the main session adds to this; newest last)


2026-12-31, as the modules came together:

- **Song ids.** A built-in song's id is `own:<id in songs/index.json>` (`own:turbo-bum`); its record carries `seconds`. A visitor's song is
  `<group id>:<hash of its path>`.
- **Jukebox flags.** `app.now.dj` is the switch; `app.now.song.dj` says the jukebox chose the song that is on.
- **`song` event.** It is told before `app.now.song` changes (one frame later); the UI allows for that.
- **`lyricOffset`** is limited to one second either way (`cleanSettings` and the slider in `js/ui/show.js`): change both or neither.
- **The set is painted before a song starts.** `theatre.setLevel()` returns a promise and `theatre.settle(ms)` waits for it; `createTheatre`
  waits before the veil lifts and `start()` in main.js waits (3 s at most) before `play`. A backdrop takes 0.4 to 2.6 s the first time.
- **The small picture is drawn finer than it is shown** (`fit()` in theatre.js: 1.4 times, up to 960 wide), or the friends' edges go jagged
  in the control window's own preview. A big picture keeps the quality that was asked for.
- **Puddle textures are made ahead of time.** Making a fluid slot's three textures stopped the picture for 300 to 600 ms on the Intel chip
  (all inside `checkFramebufferStatus`), in the middle of a song. `show.fluidGrid` (`{ cols, rows, max }`, from `Goo.grid`) tells the
  renderer the size; `renderer.setLevel` calls `wet.warm`; `js/render/fluid.js` keeps let-go slots in `spare` and never deletes one that
  can be used again.
- **The figure and the show.** `beat` on an entry is smooth and has no lead (the figure looks 35 ms ahead itself). `point(entry, 'hand')`
  also gives `a` (the microphone's direction) and `len` (grip to lip); the mic's scale is `min(1, len / 47)`. The bear never gets
  `skyarms` or `clap` and the elephant never `hips` (arms through bodies: 42 to 56% of moments); `dev/show-test.mjs` checks it.
- **`.lrc` additions the built-in songs use:** one more time after a line's last word (where its last note stops), and an empty stamped
  line that clears the screen before a wait of 3.5 s or more.
- **Cards fade in from 0** (theatre.js does): a card first drawn above 0.5 is made on the spot and stops the page for 5 to 45 ms.
- **Tempo by ear** can be exactly half or double on some music (oom-pah at 132 to 138 found as half, six-eight at 56 to 60 as double,
  174 as 87): the dancers then move at half or double time. The built-in songs carry their own beats and are exact.
- **Tests of the whole page** (the main session's): `dev/main-load.mjs` (loads, made-up song), `dev/main-song.mjs` (a built-in song, pictures
  at chosen times), `dev/main-link.mjs` (both windows: follow, reload, lose, find again), `dev/main-stage.mjs` and `dev/main-live.mjs` (the
  stage window alone: pictures, and frame times in real time), `dev/main-spike.mjs` (step frame by frame, list the long frames).
  Stepping hundreds of frames without `gl.finish()` between them makes one frame look seconds long: that is the test, not the page.
- **Real discs (the owner's test folder, read only).** `dev/main-discs.mjs <folder> [n]` reads pairs in node and `dev/main-drop.mjs` drops one pair on
  the real page; both print numbers only, and pictures go outside the site. They found that `level0` in `js/songs/measure.js` took the root
  of a running sum that had drifted a hair below zero in a song's silent tail: three real songs in four came back with no beats. Fixed.
- **Built-in songs are fetched whole and played from a blob** (`songs.open`): a server that answers no range requests (python's http.server,
  used at home) leaves the player unable to jump about in a plain address. `js/audio/song.js` gives up on a jump after three tries
  and goes on from where the player is, where it used to ask for ever.
- **main.js and the sound module:** `audio.onState` (a headphone button paused or started the song), `audio.room(set)` and
  `audio.cast(ids)` at every change of cast or set, volumes start at music 0.8 and effects 0.6, an `AbortError` from `load` is not a failure.
- **Cards:** the title card leaves before the first line is shown (lines come 3.2 s early) and sits above the friends' heads; the score card is
  smaller and higher for the same reason.
- More whole-page tests: `dev/main-both.mjs` (both windows, real sound, real time), `dev/main-sound.mjs`, `dev/main-pop.mjs` (the pop-out
  button), `dev/main-queue.mjs` (queue and jukebox), `dev/main-phone.mjs`, `dev/main-cards.mjs`, `dev/main-home.mjs` (the main page's tile).
- **The song list is kept** (the owner, 2026-12-31, after a remote drive took "a very llong time": "definitely save the list - and make it
  exportable/importable"; "song organization needs to include artists - i need to be able to search by artist and ideally artist's songs
  are together in folders - but searching would still show all songs that match"). In `js/songs/index.js`:
  - A folder is read from the drive ONCE. Its list goes into the browser with the folder (IndexedDB `folders`, field
    `list: { v, at, partial, songs: [[sound path, words path or '', title, artist], ...] }`, paths from the folder's top). The next visit
    makes the songs from that list and does not touch the drive; a song's file is reached by its path when it is sung.
  - Views gained `saved` (when), `found` (sound files seen while `busy`), `needsFolder` (an imported list with no folder yet),
    `wrongFolder` (the folder picked for it does not hold its songs). `locked` and `needsFolder` groups SHOW their songs; the first one
    opened asks (`open` does it; measuring never asks). The jukebox leaves such groups alone.
  - `refresh(id)` reads the drive again and keeps the old list up meanwhile; a drive that answers with an empty folder does not wipe a list.
  - `exportList(id)` -> `{ name: '<folder>.pooraoke.json', text }`; `importList(text)` -> view, or an Error with a plain sentence. An
    imported list joins the folder of the same name if there is one; else `unlock(id)` (or Add songs on the folder of that name) gives it one.
  - `artists(groupId)` -> `[{ key, name, ids }]`. One artist however spelt (`artistKey`): capitals, accents, "The", "&"/"and", a guest
    after "feat.", and word order ("Surname, First" on discs, "First Surname" on files: one song in nine of the owner's test folder).
  - `search` puts the songs where every word typed begins a word first. An empty search is every song.
  - Reading a folder: six folders at a time, songs shown while it runs (when there was no whole list), what is found kept every 20 s.
    The pauses are `scheduler.yield` or a message, NOT `setTimeout`: a hidden tab slows timers to one a second, and the old code paused
    every 100 files. That was NOT the main cause, though: see the next point.
  - **Why a first read is slow on a network drive (measured on the owner's, 2026-12-31).** The drive lists a folder fast (2,874 names in
    4 s) but answers a question about ONE file slowly (about 280 ms). A browser asks about every file while it reads a folder, with
    handles and with the older entries alike: about one song a second with the new code, so over an hour for 4,801 songs. Node only asks
    for names: the whole library in 46 s. Hence `tools/make-list.mjs "<folder>"`: it writes `<folder>.pooraoke.json`; in the page "Open
    a saved list", then "Choose its folder". Measured in the real page on the real folder (`dev/main-fast.mjs`): import 58 ms, the folder
    linked in 0.7 s without being read, a song opened in 5 s (5 MB over that drive), the list back 0.7 s after a reload.
  - `js/ui/help.js`: the ? beside Add songs ("Where do karaoke songs come from?"): formats, own discs, shops. No links.
  - One folder dropped on the page is remembered like a chosen one where the browser gives its handle (`addHandle`).
  - `js/songs/rescue.js` saved the list of a page that was already open on the older code (run from the console). Kept for the record.
  - Tests: `dev/main-list.mjs` (16 checks in the real page on a made-up folder), `dev/main-rescue.mjs`, `dev/main-real.mjs <folder>`
    (a real folder dropped with the browser's test interface, numbers only), `dev/main-names.mjs <folder>` (how file names give artists).

## 13. What the poop is made of (2027-01-01)

The owner: "the 2d liquidy poo that the characters poop feels less like poop and more like plastic [...] improve the look and consider
that maybe it can be a mix of liquidy and clumpy." Only the poop changed. It had been one flat colour a friend, a clear coat with a window
mirrored in it, a lit rim all round, outlines without a bump, and one thickness moving as one.

- **`?poop=old`** in the address of either window brings the first look back (`js/core/look.js`, `OLD_POO`): old code paths are kept as
  they were in `goo.js`, `fluid.js`, `index.js` (render), `shaders.js`, `figure/shaders.js`. The pop-out button passes it on.
- **Colours.** `earthy(c)`: what comes out is a good part brown, and keeps a tint of whose it is (rosy, olive, pale). `lumpy(c)`: lumps are
  browner still. `solid(c)`: the tint of piles, pellets and cubes (`t.tint` only; `t.color` still says which pool). `catalog.ANIMALS[].poo.color` is not changed.
- **Liquid** (`goo.js`, `paint`): every blob has a `tone` (which brown, 0..1); on the floor tone and age flow with it (`tm`, `am`: times
  the thickness). `fluid.mat`, four bytes a cell: tone, age (0 fresh, 1 stood 20 s), film (what the mop or a sliding lump left on the
  boards), spare. `fluid.from`: the rows above it are empty and are not
  sent again. A fluid without `mat` is drawn as fresh and of one tone. `fluid.floor`: from that y down it is seen from above.
  Drawn by `MUCK_FS` (`render/muck.js`): rough edges, slurry knobs, crumbs, see-through where thin, soaked boards round it, a dark rim and a
  duller middle with age, wet light only in small broken bits. Nothing in it moves by itself: a pattern that scrolls tears where air meets floor.
- **Lumps, drops and sweetcorn** (`show/clods.js`): `stage.clods = { n, buf, layer: 2 }`, 16 numbers each (see `Clods.draw`), one instanced draw
  after the liquid of their layer (`CLOD_FS`). They tumble, stick to somebody and slide with a smear above them, bounce, roll, sit in the
  pool up to a waterline, and fall apart into it after 26 to 60 s. At most 150. They have a chance of their own, not `S.R`.
- **Each cue:** a squirt is thin, streaky, with single drops and few small lumps; a pile comes with crumbs before it, lumps round it and a little
  puddle; a flood is soup with big lumps; pellets, cubes and the mountain have the matt grainy surface (`MUD`, a record whose glow is -1),
  and lumps roll off the mountain; the mop pushes lumps along and leaves streaks on the boards that fade in about 20 s.
- **Somebody who was hit** has matt smears in several browns (`figure/shaders.js`).
- **Look and measure:** `node dev/poop-look.mjs` (sheets old against new: `dev/shots/poop-before-after.jpg`, `poop-before-after-close.jpg`),
  `node dev/poop-look.mjs new <folder>` (single pictures), `node dev/poop-look.mjs time 1920x1080` (frame times at a flood, both windows).
