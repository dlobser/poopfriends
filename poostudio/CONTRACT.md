# Poop Friends Studio: the build contract

A mini animation studio for poopfriends.com/poostudio. You type a script in plain sentences, the clay friends act it out, and you
save it as a video. The owner's words:

> "Some kind of story creator. I'm thinking of basically a mini animation studio where there are a whole bunch of pre-made sprites
> for all the characters and you can give plain english direction to make it happen such as - unko enters screen from the top left -
> turns to the left - poops to the right - that kind of thing - there would basically be a huge library of various actions that can
> be strung together so you can just type and it will auto complete - though you'd be limited to whatever's already in the library.
> the characters could also speak and think. I'm open to other ideas - I want to be able to create short video content quickly and
> easily and make it easy for others to put things together too."

What matters most, in order: **(1)** somebody who has never seen it types three lines and gets a funny little film in under a
minute; **(2)** the film looks good enough to post (clay, lit, depth, timing with some snap); **(3)** it comes out as a video file a
phone will play, and as a link anybody can open and change.

House style: everything is clay, photographed. Mid-century colours (teals, browns, plums, hot pink, bone white), cute and a bit
disgusting, for trouble-making twelve-year-olds. The friends are people in animal suits: big black eyes, a mouth, no nose, bendy
rubber-hose limbs. **The characters are work in progress: add poses, do not redesign anybody.**

It is its own tool. Do not copy the look, words or layout of any existing animation or video app.

## 0. Ground rules for every agent

- Plain ES modules, no build step, no libraries, no network requests except files under `poostudio/` (the audio module may fetch
  from `/music/` exactly as the copied `js/audio/music.js` does). WebGL2.
- **Your files only** (section 2). Touch nothing outside them except `poostudio/dev/<module>-*`. `js/core/catalog.js`, `js/main.js`,
  `index.html`, `css/app.css` and this file belong to the main session. Never edit another game or anything else in the repo
  (`poopuzzle/`, `poogolf/`, `pootoones/`, `music/` ... are read-only; copy what you want and say where it came from).
- **The owner may open the page at any time.** Never leave a module that fails to import. Build in a side copy (`x.next.js`) if a
  change takes more than one save, then swap. Delete side copies and temp files when you finish.
- The page must still load when another module is missing, throws, or is not there yet: defend your inputs (a sprite name you do
  not know, a missing field, a module that is still the puzzle's copy). Other agents are building their modules at the same time
  as you; the contract is what you can rely on, and what they have on disk at any moment may be half done.
- Pure logic (`js/script`, and `js/stage` as far as it can) must run under node with no DOM: no `window`, `document`, `performance`
  without a guard.
- Test what you claim. Node tests for logic; for anything on screen open the real page in your own browser tab
  (dev server `http://127.0.0.1:8377/poostudio/`, already running, never start or stop it; open your own tab, set 1280x720, reset the
  size and close your tab when done; after using a phone-sized viewport in a tab, open a fresh tab before judging screenshots).
  A hidden tab barely runs requestAnimationFrame and does not run CSS transitions: use `?manual` and `app.step(n)`. Scripted loops
  must finish in under about 25 s a call.
- **Run heavy node tests one at a time**, never in parallel, and do not leave anything running. Many agents share this machine.
- Never show or log anything about the owner. Never push, never commit.
- Your final report: what works (with the numbers you measured), what you did not verify, anything you changed that the contract
  did not ask for, and every request you have of another module or of main. Plain words. If something does not work, say so.
- Performance: the owner's laptop has Intel UHD graphics, and phones matter. A whole frame (four live friends, a few props, one
  fluid) under 16 ms at 720 x 1280 there; under 33 ms at 1080 x 1920 while a film is being recorded.

## 1. What it is

### 1.1 The screen
Two parts: **the frame** (the film, live) and **the script** (a text editor, with everything else around it). On a wide window they
sit side by side; on a phone held upright the frame is on top and the script below it, with the keyboard open more often than not.
The frame has the film's format: `upright` 9:16 (the default), `square`, `wide` 16:9 (`catalog.FORMATS`).

### 1.2 A script
A script is text, one direction a line. Blank lines and lines beginning with `#` or `//` are ignored. Capitals do not matter;
a full stop at the end of a line is ignored. Every line is one of these (the script module owns the exact words and may accept
many more ways of saying each; the list is what must work):

```
set: bathroom                          the place (catalog.THEMES). Before anybody enters; default bathroom
music: sneaky                          a tune (catalog.TUNES) or none. Default none
title: The Incident                    a title card over the picture for two seconds (later lines wait for it)
Unko is the rabbit                     a name for a friend. Without it the catalog's names work, and so does "the rabbit"

Unko enters from the left              EDGES. Comes to rest at the nearest place inside (left -> 'left'), or: "... to the middle"
Unko runs in from the right            any gait as a verb: walks, runs, sneaks, hops, waddles
Unko drops in from the top left        top / top left / top right: falls in and lands. bottom: rises through the floor
Unko walks to the middle               PLACES, or "to Momo" (stops beside them), or "to the toilet"
Unko runs off to the right             leaves by an edge ("exits right", "leaves", "sneaks off")
Unko turns left                        left / right / around / to face us / away / toward Momo
Unko looks at Momo                     only the head and eyes: at a friend, a thing, us, up, down, left, right
Unko waves at Momo                     every act in catalog.ACTS, with its own words (laughs, cries, faints, dances, farts ...)
Unko poops                             every poop in catalog.POOPS ("does a squirt", "poops pellets", "poops a mountain")
Unko poops to the right                a side: the bum turns that way and it goes that way
Unko poops on Momo                     on a friend or a thing (they walk over first if they are not beside it)
Unko says: not again                   speech bubble.   shouts: / whispers: / thinks: (thought bubble) / sings:
a toilet appears on the right          a prop (catalog.PROPS): appears / drops in / is here (there from the first frame)
the toilet disappears
Unko sits on the toilet                props with `sit`
Unko picks up the plunger              props with `hold`
Unko throws the plunger at Momo        it flies, bonks them (they flinch), and lies where it falls
Unko eats the chili                    props with `eat`; it is gone afterwards
Unko gives the donut to Momo
Unko bonks Momo                        with what they hold, or a fist: Momo is `hurt`.  hugs / shoves / kicks / tickles / slips on <poop>
the sign says: wet floor               words on the sign prop
camera pushes in on Momo               catalog.CAMERA.moves: cuts to / pushes in on / pulls back / pans to / follows / shakes / goes wide
caption: Later that day                words along the bottom of the picture for as long as they take to read
sound: thunder                         one of the audio module's sounds by name
wait a beat                            "wait", "wait 2 beats", "wait 3 seconds", "pause"
```

**Timing.** Lines play one after the other. A line that begins with `meanwhile` (or `while`, `at the same time`, `and`) starts
together with the line before it. `slowly` and `quickly` anywhere in a line stretch or shrink it (`TIME.slowly`, `TIME.quickly`);
`for 3 seconds` / `for 4 beats` sets the length of an act; `twice` / `three times` repeats it. Looping acts (dances, sleep) go on
until that friend's next line. A bubble stays up for as long as it takes to read (`TIME.word`), and the next line waits for it
unless it says `meanwhile`.

**Kindness.** A line the studio does not understand is never thrown away and never stops the film: it is skipped when playing and
marked in the editor with what was wrong and the nearest things that would work ("Did you mean: Unko walks to the middle"). Somebody
used before they entered simply appears at the nearest edge and walks in. More than `STAGE.maxOnStage` friends: the line is
marked and skipped.

### 1.3 Completion
Typing is how most people will use it, so the completion is the product. At any caret position the script module says what can come
next, best guess first: at the start of a line the friends on stage (and `camera`, `a ...` props, `wait`, `set:`), after a friend the
verbs (most used first: enters, walks to, says:, poops, turns ...), after a verb what it takes (places, edges, friends, props),
and it filters as letters are typed, matching the beginnings of words. Choosing one inserts it. After `says:` there is nothing to
complete (free text), but a few short funny lines may be offered. A line can also be built entirely by tapping choices, which is
how a phone will mostly do it.

### 1.4 What comes out
- **Play** in the frame, from the top or from the line the caret is on; the line being played is lit in the editor. Scrub bar.
- **Video**: the film recorded as it plays, picture and sound, at the format's size (`FORMATS[id].px`), as MP4 (H.264 + AAC)
  where the browser can and WebM where it cannot; then saved or shared (`navigator.share` with the file where it exists).
- **Picture**: the frame as it is now, as a PNG.
- **Link**: the whole script in the address after `#` (compressed), so anybody can open it, watch it, change it and pass it on.
  Nothing is uploaded anywhere.
- **My films**: scripts kept in this browser (`localStorage`), with names; a few **starters** ("The Incident", "Wet Floor", ...);
  and **Surprise me**, which writes a random three-to-five-line gag (setup, beat, poop) to start from.

## 2. Files and owners

```
poostudio/
  index.html, css/app.css, js/main.js, js/core/catalog.js, CONTRACT.md      main session
  js/script/    index.js -> createScript                       agent SCRIPT   (+ dev/script-*)
  js/stage/     index.js -> createStage                        agent STAGE    (+ dev/stage-*)
  js/figure/    index.js -> createFigures                      agent FIGURE   (+ dev/figure-*)
  js/art/, js/render/                                          agent PICTURE  (+ dev/art-*, dev/render-*)
  js/ui/, css/ui.css                                           agent EDITOR   (+ dev/ui-*)
  js/audio/, js/film/, songs/, sounds/                         agent SOUND    (+ dev/audio-*, dev/film-*)
```
`js/art`, `js/figure`, `js/render`, `js/audio`, `js/ui`, `css/ui.css`, `songs/`, `sounds/` and `dev/` are copies from the puzzle game
"Backed Up" (`poopuzzle/`) to start from. They still talk about the puzzle: making them the studio's is the owning agent's job.
Remove what the studio does not use. `ENGINE.md` describes the engine those copies came from and `PUZZLE.md` the puzzle's contract
(what the copies do today: the draw list, `fluids`, figure fields, the audio and UI shapes). Where this file disagrees, this file wins.

## 3. script: the language (`js/script/index.js`) — agent SCRIPT

Pure logic, node-testable. It knows the words; it does not know what anything looks like.

```js
createScript() -> script
script.compile(text) -> program
script.complete(text, caret) -> { from, to,             // the span of `text` a choice replaces (from the start of the word being typed to the caret)
                                  options: [{ text,     // what to insert (with a trailing space when more must follow)
                                              label,    // what to show (may be longer: "walks to ...")
                                              kind: 'friend' | 'verb' | 'place' | 'edge' | 'prop' | 'act' | 'poop' | 'camera' | 'word' | 'line',
                                              hint }],  // a few words on what it does, or ''
                                  expects }             // a few words for an empty editor line: "a friend, camera, a thing, wait ..."
script.describe(line) -> string                         // one line of the script in the studio's own tidy words (what it understood)
script.starters -> [{ id, name, text }]                 // at least six short films that show off different things
script.surprise(seed?) -> text                          // a random little gag, always valid
script.pack(text) -> Promise<string>, script.unpack(string) -> Promise<text | null>      // for the link: compressed, URL-safe, no '#'
script.words -> { acts: { [actId]: [phrases] }, ... }   // the vocabulary, for the How-to screen
```

```js
program = {
  ok,                          // no line had an error
  lines: [{ n,                 // 0-based line number in the text
            text, kind: 'blank' | 'comment' | 'setup' | 'cue' | 'error',
            error,             // '' or what is wrong, in a few plain words
            fix: [text, ...],  // lines that would work instead (nearest first), may be empty
            t0, dur,           // when it plays (seconds); -1 for lines that do not play
            cues: [index] }],  // into program.cues
  cues: [cue, ...],            // in order of t0
  duration,                    // seconds, including a second of tail
  cast: [{ id: 'rabbit', name: 'Unko' }],       // everybody the script uses
  set: 'bathroom', music: 'none' | tune id, title: '' | text,
  tooLong: bool }              // over TIME.maxFilm
```
A **cue** is one thing for the stage to do. `i` (its index), `line`, `t0`, `dur` always; then by `kind`:
```
enter   { who, from: edge, to: place x (0..1), gait }
exit    { who, to: edge, gait }
go      { who, to: x (0..1) | { who } | { prop }, gait }             // the script has already worked out dur from the distance and TIME.cross
turn    { who, face: 'left' | 'right' | 'front' | 'back' | { who } | { prop } }
look    { who, at: 'us' | 'up' | 'down' | 'left' | 'right' | { who } | { prop } }
act     { who, act: ACTS id, target: null | { who } | { prop }, times }
poop    { who, poop: POOPS id, dir: 'left' | 'right' | 'down', on: null | { who } | { prop } }
say     { who, how: 'say' | 'shout' | 'whisper' | 'think' | 'sing', text }
prop    { prop: instance id ('toilet', 'toilet 2' ...), type: PROPS id, do: 'appear' | 'drop' | 'vanish' | 'here', at: x (0..1), text (the sign) }
take    { who, prop }     give { who, prop, to: { who } }     throw { who, prop, at: { who } | { prop } | x }     eat { who, prop }
sit     { who, on: { prop } | null }
touch   { who, how: 'bonk' | 'hug' | 'shove' | 'kick' | 'tickle', target: { who } }
slip    { who }                                                       // on whatever poop is nearest: feet go up, they land on their back
camera  { move: 'cut' | 'push' | 'pull' | 'pan' | 'follow' | 'shake' | 'wide', on: null | { who } | { prop } | x, zoom }
card    { how: 'title' | 'caption', text }
sound   { name }
wait    { }
```
`who` is always an animal id; the script resolves names. To give lengths the script keeps its own simple account of where everybody
is (a fraction of the width) as it reads, and that account is what the cues say; the stage follows the cues, not the other way round.
`{ who }` / `{ prop }` targets are resolved by the stage at the moment they play.

Must hold, with node tests in `dev/script-test.mjs`: every example line in 1.2 compiles; every starter and a thousand `surprise()`
scripts compile with no errors; a misspelt line gives a sensible `fix`; `complete` at every prefix of every example line offers the
word that was typed next; `pack` / `unpack` round-trip any text (including emoji and other alphabets in bubbles) and a 30-line script
packs to under 900 characters; compiling a 60-line script takes under 5 ms.

## 4. stage: the performance (`js/stage/index.js`) — agent STAGE

Turns a program into the things the renderer draws, with all the life. This is where the comedy is: anticipation before a move,
a squash on landing, a beat of stillness before a poop, eyes that go to whoever is speaking.

```js
createStage({ point }) -> stage         // point(figure, 'head' | 'eyes' | 'butt' | 'top' | 'hand' | 'mouth') -> { x, y } world units, from the figure module (may be missing: have defaults)
stage.load(program)                     // a new or changed program: back to time 0
stage.step(dt)                          // advance (dt = 1/60). Deterministic: the same program and steps give the same film
stage.seek(t)                           // be as the film is at t (replay silently from 0; must take under 50 ms for a 60 s film)
stage.resize()                          // VIEW changed (another format): lay out again, keeping the time
stage.time, stage.duration, stage.done  // done: time has passed duration
stage.line                              // the line number being played now (the latest cue that has started), or -1
stage.events                            // what happened in the last step(), for sound: emptied at the start of step(); none during seek()
// what the renderer reads, as the engine's world (ENGINE.md section 4 "The draw list", PUZZLE.md section 4):
stage.W, stage.H (= VIEW.w, VIEW.h), stage.theme, stage.cam = { x, y, zoom }      // zoom 1: the whole frame
stage.items, stage.itemN                // { s, x, y, a, k, kx, ky, fx, al, tint, glow, layer }, reused objects
stage.fx = { bands, dots: { n, xy }, parts, partN, texts: [] }
stage.figures                           // [{ id, x, y (feet), face: 1 | -1, turn, pose, poseT, mood, scale, look, lookY, talk, layer, al, ... }] section 5
stage.fluids                            // liquid poop, as PUZZLE.md section 4: density grids on the floor and in the air
stage.bubbles                           // [{ how, text, shown (letters so far), x, y (world units: the point it grows from, by the speaker's mouth or head), side: -1 | 1, who, al, age }]
stage.cards                             // [{ how: 'title' | 'caption', text, al }]
stage.signs                             // [{ x, y, w, h (world units, the board of a sign prop), text, a }]
```
- The floor is at `STAGE.floor * VIEW.h`; friends are `STAGE.figure * min(VIEW.w, VIEW.h) * size` tall. Everything scales with the
  frame so one script looks right in all three formats.
- Walking has weight (the gait's own cycle; feet do not slide: the figure module says how far one cycle travels). Entering from
  the top is a fall and a landing with dust; from the bottom, a rise through the floor.
- **Poop is the star.** A squat, a strain with a little shake, then it comes: piles drop and settle with a wobble, pellets bounce,
  a cube lands with a clack, a squirt is a real jet of liquid (`fluids`: copy `poopuzzle/js/stage/goo.js` and `liquid.js` for the
  machinery) that arcs, hits the floor or a friend and runs down them, a flood pools along the floor and stays, a mountain grows.
  What is left stays for the rest of the film (and flies come). Pooped-on friends react unless their own line says otherwise.
- Friends not busy are alive: they breathe, blink, follow the action with their eyes, flinch at a fart, look at whoever speaks.
- Bubbles grow from the speaker, letters arrive at talking speed, the speaker's mouth moves (`talk` 0..1 on the figure), a thought
  bubble has its trail of little circles. Two bubbles at once do not overlap, and bubbles stay inside the frame (the camera
  may be close: place them in what the camera shows).
- The camera eases (never snaps, except `cut`); `follow` keeps somebody in the middle third; `shake` is quick and small.
  Without camera lines there is still a little life: a very slow drift, a tiny push at a poop.
- Events: `step { who }`, `land`, `enter`, `exit`, each act's `sound`, `strain`, `poop { kind, size }`, `splat`, `plop`, `squirt`,
  `talk { who, how }` (once a syllable while letters arrive), `bubble { how }`, `prop { type, do }`, `throw`, `bonk`, `eat`, `hug`,
  `slip`, `card`, `camera { move }`, `sound { name }`, `music { tune }` (at load), `end`. Each with `x` (0..1 across the frame, for stereo).

Test page `dev/stage-view.html`: the stage alone as outlines on a 2D canvas with a text box and a scrub bar, in all three formats.
Node test `dev/stage-test.mjs`: every starter plays to the end with no NaN, no item outside the catalog's names, `seek(t)` equals
stepping to `t`.

## 5. figure: the friends (`js/figure/`) — agent FIGURE

The cast as they are, live (ray-marched clay, as copied). New here:
- **Up to `STAGE.maxOnStage` (4) live at once**, at any size, in any of the three formats. Measure it. If four cannot be had in the
  frame budget on integrated graphics, take the figures in turns (PooToones did: `pootoones/js/band/` and its notes) or march them
  smaller, and say what you did.
- **Every pose in `catalog.POSES`**, blended like the existing ones; nothing may pop. `poseT` is seconds in the pose except where a
  pose is a single move through the air (`hop`, `jump`, `fall`: 0..1 across it). Walk cycles: export `STRIDE[gait]` (units travelled
  per second of `poseT` at scale 1) so feet do not slide. The dances are worth real effort (PooToones' `js/band/moves.js` has good ones).
- A figure entry may carry: `face` (1 right, -1 left), `turn` (0 side-on .. 1 facing us .. -1 back to us; blended), `look` / `lookY`
  (eyes and head, -1..1), `talk` (0..1: how open the mouth is right now), `mood` ('happy' | 'sad' | 'angry' | 'scared' | 'smug' |
  'gross' | ''), `holding` (a PROPS id or '': where the hand is so the stage can draw the prop there), `tint` / `mess` (0..1: how
  pooped-on they are, in `messColor`), `scale`, `layer`, `al`.
- `figures.point(entry, 'head' | 'eyes' | 'mouth' | 'butt' | 'top' | 'hand' | 'feet') -> { x, y }` world units, right for the pose.
- `figures.portrait(animal, px)` for the editor's cast list; `figures.stills()` if the renderer still wants them.
- `dev/figure-view.html`: every friend in every pose, with sliders for `turn`, `look`, `talk`, and four at once with a frame time.

## 6. picture: art and renderer (`js/art`, `js/render`) — agent PICTURE

- **art**: bake every name in `catalog.SPRITES` (sizes in the catalog's comments and `PROPS`) in the same clay, `icons` for every
  prop (96 x 96, lit) and `backdrop(theme)` for the four sets. A set is a room seen straight on with a floor the friends stand on at
  `STAGE.floor`: wall above, floor below, a few quiet things of the place, the far parts softly out of focus (the owner loves depth
  of field). It must work in all three formats (upright shows more wall and floor; wide shows more room to the sides): say how.
  Own IndexedDB cupboard (`poostudio-art`). Drop the puzzle's sprites.
- **render**: draws a stage as it drew the puzzle's. Any frame shape, any canvas size, `stage.cam` (x, y, zoom about the frame's
  middle), up to four figures with their `layer`, fluids as wet poop (as now), soft contact shadows under feet and props.
  **New: words are part of the picture.** `stage.bubbles`, `stage.cards` and `stage.signs` are drawn by the renderer into the same
  GL canvas (draw them on a 2D canvas you own and put that over the scene as a texture, or any way you like), so that a recording
  of the canvas is the whole film. Bubbles: bone-white clay-ish shapes with a soft shadow, a tail to the speaker (thought: little
  circles), round heavy lettering that fits itself to the bubble (wrap at about 16 letters a line, shrink for long ones), `shout` is
  spiky and bigger, `whisper` small and dashed, `sing` has notes; they pop in with a little overshoot. Cards: a title card is big
  clay lettering across the middle on a soft dark band; a caption is a strip along the bottom. Use a system font stack that looks
  friendly and heavy (the UI's is in `css/ui.css`); nothing may depend on a font that has to be downloaded. Any language, emoji too.
  `renderer.resize()` when the canvas or VIEW changes. `renderer.picture()` -> a canvas or blob of the current frame (for Picture).
  Unknown sprite: a pink box, never an error.
- `dev/art-view.html` (every sprite and set, in each format), `dev/render-view.html` (a made-up stage: three friends, a toilet, a
  pile, a puddle, two bubbles and a caption), each able to be judged alone.

## 7. editor: the page around the frame (`js/ui`, `css/ui.css`) — agent EDITOR

`createUI(app) -> ui`, built into `#ui`, which fills the window. It must contain one element with id `screen`: main puts the frame
(`#sheet`) into it and fits it there at the film's shape, so lay `#screen` out as the place for the picture.
- **The script box.** A real text area (so phones, selection, undo and paste all just work), with: the completion list (1.3) under
  the caret on a computer and as a row of tappable chips above the keyboard on a phone (use `visualViewport` to stay above it); Tab or
  Enter takes the first choice when the list is open, arrows move in it, Escape closes it; lines with an error underlined with what is
  wrong and its `fix` choices one tap away; the line being played lit; line numbers are not needed. Every change calls
  `app.setText(text)` (cheap). Never fight the typist: completion must not steal keys when the list is closed.
- **Build a line by tapping**: a `+` that opens the same choices as big buttons, step by step (who, does what, where), for people
  who would rather not type. It writes ordinary text.
- **Transport**: play / pause (also Ctrl+Enter or Cmd+Enter in the box), from the top, a scrub bar with the time, and "play from
  this line". While playing the frame can go full screen.
- **Around it**: the cast (portraits from `app.figures.portrait`; tap to insert the name; rename a friend, which writes or changes
  the `X is the rabbit` line), set, music, format (three shapes), Surprise me, starters, My films (new, rename, duplicate, delete with
  an undo), Link (copies it), Picture, Video (with honest progress: it takes as long as the film; then Save / Share), a short How-to
  with the vocabulary from `app.script.words`, volume.
- A first visit opens on a starter that is already playing, with the script beside it, and one line of words: change anything.
- Works with mouse and with touch (big targets; nothing depends on hover), upright phone first. `ui.show(screen, data)`,
  `ui.update(dt)` every frame (the lit line, the scrub bar), `ui.resize()`, `ui.progress(fraction, label)` while loading,
  `ui.handle(events)`. House look: `css/ui.css` as copied.
- `dev/ui-view.html` shows it with a stand-in app.

`app` (from main): `catalog`, `script` (section 3), `program`, `text`, `setText(text)`, `play(fromTime = 0)`, `pause()`, `stop()`,
`seek(t)`, `playing`, `time`, `duration`, `line`, `format`, `setFormat(id)`, `art` (icons), `figures` (portraits), `audio`, `film`
(section 8), `save` (`{ films: [{ id, name, text, format, at }], current: id, vol, quality, seen }`, `saveNow()`), `link() ->
Promise<url>`, `picture() -> Promise<blob>`, `setVolume(bus, v)`, `view`, `fullscreen(on)`.

## 8. sound and film (`js/audio`, `js/film`, `songs`, `sounds`) — agent SOUND

**audio** (`createAudio()`, as the engine's: `unlock`, `handle(events)`, `music(tune | 'none')`, `setVolume`, `volumes`, `stats`):
- A sound for every event in section 4 that deserves one; `audio.names` lists what `sound: <name>` may ask for (thunder, drumroll,
  rimshot, sad trombone, applause, crickets, record scratch, ding, boing, whoosh, splat, flush ... at least twenty), each also given
  to the script module's completion through `app.audio.names`.
- **Farts and poops are the heart of it**: the owner's own recordings are in `sounds/` (use them; pick by size), with synthesised
  ones beside them. Every poop kind sounds different. Footsteps are soft clay pats in the gait's rhythm.
- **Babble voices**: when somebody talks, a little run of nonsense syllables at their pitch (`ANIMALS[id].voice`), one per `talk`
  event, shaped by `how` (shout loud and bright, whisper breathy, sing on notes, think: nothing or a soft hum). Charming, not grating.
- Music: `.scraggle` tunes in `songs/` as the copy does it, one per `catalog.TUNES`, each a loop that sits under speech. The owner's
  direction: bright, tuneful, bouncy, a little silly; not pentatonic, not funk or jazz. Remove the puzzle's songs.
- **Nothing may click or pop.** Render each sound offline and count sample steps over 0.15.
- `audio.stream()` -> a `MediaStream` carrying everything it plays (a `MediaStreamAudioDestinationNode` beside the speakers), for the film.
- Nobody on this build can hear: say plainly that nothing was listened to. `dev/audio-test.html` plays every sound from buttons.

**film** (`js/film/index.js`, `createFilm(app) -> film`): records the film as it plays (copy the approach of
`pootoones/js/export/video.js`: the GL canvas's `captureStream` and `audio.stream()` into a `MediaRecorder`, MP4 first).
`film.record({ onProgress(0..1) }) -> Promise<{ blob, ext, mime, seconds }>` sets the canvas to `FORMATS[app.format].px`
(`app.setCanvasSize(w, h)`, and back afterwards with `app.setCanvasSize()`), plays from the top to the end plus a short tail, and
resolves; `film.cancel()`; `film.types` (what this browser can make); `film.busy`. `film.save(result, name)` downloads it;
`film.share(result, name)` uses `navigator.share` where files can be shared. A dropped frame must not desynchronise sound and picture.
Say what you measured: size and length of a 15-second film, and whether it plays back in the page.

## 9. main (`js/main.js`, the main session)

Loads the modules (a missing one is replaced by a stand-in), shows loading, owns `app` and the clock, puts `#sheet` into the editor's
`#screen` and fits it, compiles on every `setText`, drives the stage (fixed 1/60 steps while playing), hands `stage.events` to
`audio.handle` and `ui.handle`, saves (`localStorage['poostudio.save']`), reads a script from the address (`#s=<packed>`).
URL: `?manual` (no loop: `app.step(n)` advances the film n steps), `?play` (start playing at once), `?t=<seconds>` (seek there),
`?f=upright|square|wide`, `?starter=<id>`, `?mute`, `?q=0|1|2`, `?fresh` (ignore the save), `?render=debug` (outlines), `?bare`
(no editor: the frame alone, full window).
`window.app` as in section 7, plus `stage`, `renderer`, `step(n)`, `bench(n)`, `setCanvasSize(w, h)`.

## 10. Settled while building (the main session adds to this; newest last)

- **main's facts (2026-12-27).** `app.time` is the film's time (the stage's); `app.clock` is the wall clock the renderer gets.
  `app.setText(text, { keep = true })` stays at the same moment unless `keep` is false. Also: `app.newFilm(name, text, format)`,
  `app.openFilm(id)`, `app.deleteFilm(id)` (returns it, for an undo), `app.timeOfLine(n)`. main calls `ui.show('edit', { first })`
  once everything is loaded, `ui.update(dt)` every frame, and `ui.handle(events)` with the stage's events and its own:
  `{ type: 'play' | 'pause' | 'stop' | 'end' | 'film' }`. **Music is main's to start and stop**: `audio.music(program.music)` when
  playing starts, `audio.music('none')` on pause, stop and the end; the stage's `music` event is only for the record.
  `audio.handle(events, stage)` is called once a step while playing (and by `app.step`), never while paused or seeking.
  `art.backdrop(theme, format)` gets the format id as its second argument. The GL canvas is `FORMATS[format].px` wide at most and
  otherwise as wide as the frame is on screen (times the quality's 0.6 / 0.8 / 1); `app.setCanvasSize(w, h)` forces a size for a
  recording and `app.setCanvasSize()` gives it back. `#overlay` exists only for the outline stand-in. The page lets text be
  selected and scrolled (only `#sheet` blocks touch gestures), so the editor must keep its own panels from rubber-banding.
- `script.setSounds(names)` (optional): main calls it once with `audio.names` so `sound: <name>` can be checked and completed.
- `app.restoreFilm(film, open = true)` puts back what `app.deleteFilm` returned. The loading veil is `hidden` 0.6 s after loading
  (its fade does not run in a hidden tab).
- **The editor is in (EDITOR, 2026-12-27).** `js/ui/`: `index.js`, `editor.js` (the script box and completion), `panels.js`,
  `lines.js` (reads and rewrites the `set:` / `music:` / `title:` / "X is the rabbit" lines), `dom.js`. Text goes in through
  `execCommand('insertText')` so undo keeps working. On an empty line the list does not open by itself (a grey hint; Ctrl+Space
  opens it). Ctrl+Shift+Enter plays from this line; Space plays or pauses when nothing has focus; tapping the film plays or
  pauses. Surprise me and starters replace the open film only if nobody has changed it. Renaming a friend changes the name
  through the whole script. It relies on the script module's "next line" completion ending in a newline.
  `dev/ui-view.html` (`?first`, `?bad`, `?slow=40`, `?real`, `?manual`). Not verified: any real phone or on-screen keyboard,
  a real recording or share, saving a picture, real full screen, the scrub bar by dragging.
- **The cast is in (FIGURE, 2026-12-27).** Every pose in `POSES` plus `kick` and `tickle`, for all eight. What the others need:
  - `turn` is a real turn of the 3D figure (side-on is 76 degrees off front, with the chest opened toward us). Dances choose their
    own angle; lying poses limit `turn`.
  - **`hop` is a gait in seconds like `walk`** (section 5 said 0..1: wrong). `jump` and `fall` are 0..1.
  - `index.js` exports `STRIDE` (units a second of `poseT` at scale 1: walk 225, run 500, sneak 150, hop 280, waddle 180),
    `MOMENTS` (seconds into a pose when its action lands: the release of a throw, the impact of a bonk) and `POSES`.
    In gaits advance `poseT` by distance / (STRIDE * scale). Scale 1 is right for a 900-unit short side:
    `scale = min(VIEW.w, VIEW.h) / 900` times the friend's size.
  - The figure lifts itself in run, hop, jump, cheer and slip; put `lift: false` on the entry if the stage does the lifting.
    `seat` (units) on the entry when sitting on something. `look` is a direction in the picture; `lookY` positive is down.
    For pooping, face them away from the side the poop goes. The figure draws its own sweat (strain, push, tremble) and tears;
    steam, flies and the rest are the stage's.
  - `figures.update(list, time, dt, pxPerUnit, view?)`: `view = [x0, y0, x1, y1]` in world units (what the camera shows) lets
    it skip friends out of sight. `figures.setFilm(on)`: more time a frame while recording (main calls it from `setCanvasSize`).
    Stills are `fig.<id>.idle` and `.squat`.
  - Cost, figures alone, Intel UHD: four busy friends 7.8 ms at 720 x 1280 and 11.6 ms at 1080 x 1920 at full quality; it
    steps its own quality down over budget, draws close-ups smaller, and redraws calm friends every other frame.
  - Weak spots: `down` and `slip` for the hippo and elephant (a heap; the head lands well behind `x`), hands over faces in
    `hug`, `shove`, `eat`.
- `app.settled()` -> a promise that resolves when the room on screen is the script's (a set never seen takes up to half a
  second to bake). main awaits it before the first play; the film module should await it before recording.
- **The picture is in (PICTURE, 2026-12-27).** `backdrop(theme, format)` -> `{ id, lens, sky, open, gloss, floor, layers, ms, from }`:
  one room in true perspective seen through three windows (upright: the middle and far up the wall; wide: the furniture to the
  sides), wall and floor with parallax, friends' shadows on both, polished floors and pools mirroring them.
  `frames['prop.toilet'].seat` and `frames['prop.sign'].board` are positions from the anchor. Words are `js/render/words.js`:
  bubbles keep their screen size at any zoom, stay in frame, avoid faces, each other and the caption, and shrink back into the
  speaker as `al` falls. Sign words follow the nearest `prop.sign`. Untinted piles, pellets, cubes and splats come out brown.
  Up to 8 fluids. `renderer.setStills` is gone. `renderer.picture()` redraws once. Measured on Intel UHD with four calm
  friends, eight props, a fluid and two bubbles: 6.2 ms at 720 x 1280, 7.8 ms at 1080 x 1920; atlas 2048 x 2272; bake
  1.2 to 1.8 s cold (6.8 s with the shader recompiled; three unexplained bakes of 25 to 36 s while other agents used the
  GPU), 60 to 130 ms cached. `dev/art-view.html?group=props|poop|huge|small|icons|sets|atlas`, `dev/render-view.html`.
  Open: big friends (elephant, hippo) sit awkwardly on the toilet; a wide flood ends in a straight front edge.
- **Sound and the recorder are in (SOUND, 2026-12-27).** main calls `audio.prepare(program)` after every compile (the first
  tune takes 1.1 to 1.5 s to render). A frame runs up to ten steps, so the film keeps its speed down to six pictures a second.
  Beyond the contract: `audio.find(name)` (loose matching), `audio.events`, `audio.stats`; snoring, fly buzz and a dance beat
  follow the stage's state; singing is in the tune's key; a recording's sound is 1.7 times the page's, through a limiter.
  The recorder (`js/film/index.js`, `mp4.js`) watches the whole film and starts over once at 720 wide if it falls behind;
  its result carries `width`, `height`, `fps`, `gap` (ms, the longest picture), `late` (s); `film.canShare`.
  `onProgress(fraction, label)`. Measured with the pane hidden (a timer, not the screen): 1080 x 1920 MP4 at 29.9 fps,
  15 MB for 15 s; but four identical runs gave 29.8, 29.8, 25.7 and 15.6 fps, cause not found.
  `dev/audio-test.html` (everything on buttons), `dev/film-test.html` (`?timer` when hidden).
  Not verified: any sound by ear, a recording with the page visible, save and share, Safari, Firefox, phones.
- **The language is in (SCRIPT, 2026-12-27).** `js/script/`: index, words, parse, time, tell, fix, complete, starters, pack;
  `node dev/script-test.mjs` (7,943 checks; `-v` prints fixes, completions and tidied lines). Compile 1.4 ms for 60 new
  lines, 0.4 ms for one more letter. Far more phrasings than section 1 lists (names in passing: "Bob the wombat enters";
  no name at all means whoever was last; several actions on a line with and / then / while). Timing as settled: body, mouth
  and eyes are separate tracks; "and" in one line is one after the other for the same friend and together for different
  friends; a thing used but never placed was there from the first frame; one `set` and one `music` a film.
  Extra cue fields: `implicit`, `poof` on enter / exit (simply there, or a puff: dur 0.125), `x` on go, `to` on say,
  `with` on bonk, `putdown` on throw, `words` on prop (new words on a sign already there come as another `appear` with the
  same id). `complete` also returns `whole`; on a finished line it offers a "next line" choice ending in a newline; `to`
  reaches the end of the word the caret is in. `script.setSounds(names, also)`: main passes the audio module's `NAMES` and
  `ALSO` (from `js/audio/named.js`, also when muted). Eight starters ("The Incident" first), 13 surprise shapes.
  A `d` link opens without DecompressionStream (its own inflate). Wanted from the catalog some day: `smile`, "washes hands".
- **The performance is in (STAGE, 2026-12-27).** `js/stage/`: index, friends, pooping, acts, poo, goo, props, camera, words,
  parts. `node --expose-gc dev/stage-test.mjs` (944,835 checks), `dev/stage-view.html`. A step 74 µs; load plus seek on a
  54 s film 19 ms; peaks 78 items, 118 particles, 3 fluids.
  - **Correction: scale is `min(VIEW.w, VIEW.h) / 900` and is NOT multiplied by the friend's `size`** (the figure module
    already counts size).
  - The script's `dir` on "poops on X" says where X is. With no camera lines the stage frames everybody and zooms up to 1.34
    (bolder than "a tiny push": friends are small in the upright frame).
  - Layers: 0 shadows, smears, big things; 1 small things, then the friends (small in front of big, anybody lying down in
    front of all); 2 the toilet rim when a small friend is on it, piles, held and worn things, liquid; 3 thrown things and
    anybody on top of somebody; 4 flies and effects.
  - Figure entries also carry `squash`, `lean` (radians), `clip` (hide below this y: sinking through the floor), `seat`,
    `lift`. Items carry `kx`, `ky`. Bubbles carry `bx, by, bw, bh, size, lines` (the renderer places bubbles itself).
  - Extra events: boing, clack, squelch, take, give, sit, relief, fly, poof, and the act sounds (laugh, cry, gasp, cheer,
    whoosh, thud, snore, sniff, fart, bigfart, grr, dance, strain).
  - `figures.snap()`: main calls it whenever the film's time jumps (seek, stop, play from a line, another script).
  - Weak spots: a mountain hides whoever walks behind it; no seated strain pose; the hippo and elephant sit on top of the bowl.
- **Follow-ups (2026-12-27, evening).** `poof` on enter / exit cues is a string: `'there'` (standing there from the first
  frame: `t0` 0, `dur` 0; "X is on the left" before any line that takes time) or `'puff'` (pops in or out, dur 0.125;
  "appears", "vanishes", and "is on the left" later in a film). `figures.snap()` makes the next update exact (main calls it
  on every jump in time). `squash` multiplies height by e^(0.9 * squash) keeping volume; `lean` positive tips to the
  picture's right; `clip` is a hard cut at a world y (figure module and renderer both). `strain` with `seat` is a seated
  strain. `seat` is in world units. Signs, bubbles and cards never break inside a word (letters shrink; squeezed sideways
  only at 30% size). The sound answers `poof`. `?timer` drives frames from a timer (a hidden or covered window gets no
  animation frames at all): tests only.

- **Round 2 (2026-12-27, night): the owner played it.** Their words: "poo studio is good - can you improve auto complete a bit -
  there are things i can do that don't auto complete optionally so it's not clear i can do them. Add 4 more environments, don't
  need to be poop oriented, how about tokyo, forest, magical caves (the ones in mexico with the giant crystals), outer space, a
  regular theatrical stage."
  - **Five new sets** are in `catalog.THEMES` (main added them): `tokyo`, `forest`, `cave`, `space`, `stage`. PICTURE bakes
    them; SCRIPT gives them words (`set: tokyo`, `outer space`, `the crystal cave`, `the theatre` ...); EDITOR's Set panel shows nine.
  - **Completion must show everything that can be said.** Anything `parse.js` understands should be reachable by completion: after
    a phrase that is already a whole line, the optional things that may follow are still offered (how, how long, where to, at whom,
    and so on), marked as optional so the line plainly works without them.

- **Round 2, settled.** The five sets live in `js/art/places.js`; `art.thumb(theme, px = 240) -> Promise<canvas>` (4:3) is what
  the Set panel shows. A completion option is `{ text, label, kind, hint, optional }`: `optional: true` means the line already
  works and this only adds to it (the editor lists those under "You can add"). Speech, title, caption and sign lines with words
  after the colon return `whole: true`, no options, `expects: 'anything you like'` (the editor relies on that wording).
  `WORDS.setWords` holds the words for each set; `TABLES` is exported for the coverage test, which checks that every meaning
  the parser knows can be reached by choices from an empty line. "and camera ..." and "while camera ..." now play together with
  the line. New starter `small-step` (space); `dance-off` plays on `set: stage`. Main: a set's picture is no longer thrown away
  when typing goes on while it bakes.
- **The clay menus (2026-12-28).** The editor wears the site's kit (`/menu/clay-ui.css`, contract `menu/CLAY-UI.md`): buttons, slabs, sliders and
  the way back to the main page (`pfClay.home()`, first in the head) are `pf-*`; `css/ui.css` keeps the layout and what the kit has not got.
  `is-twin` is the head in two rows, where one has no room.
