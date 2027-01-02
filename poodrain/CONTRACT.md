# Round the Bend: the build contract

A drain race for poopfriends.com/poodrain. You are a poop that has just been flushed. The drain never runs straight, and neither do you.
The owner's words (2026-12-29), all of them:

> "Create a new game for 1 or 2 players (split screen) - in this game, you shoot a poop down the toilet and the toilet is a maze of
> twists and turns and you need to push left and right to rotate your poop and keep it going down the drain. There can be hard mode
> where you only get one hit on the wall, and easy mode where you get three lives. First one down the drain wins. Drains can be
> procedrually generated, loop back around themselves, and have obstacles and power ups as you go, but you're always veering to the
> left or right - ie, you can't just stop controlling it, you always have to be steering."

Everything else in this file is the main session's reading of that, and can change. The name "Round the Bend" is a working title.

**It is its own game.** Our own drain, things, look, sounds and words. Do not copy characters, levels, art, music or names from any
existing game.

House style: everything is clay, photographed. Mid-century colours (teals, browns, plums, hot pink, bone white), cute and a bit
disgusting, for trouble-making twelve-year-olds. Faces are big black eyes and a mouth, no nose. This first pass is about how it
PLAYS: keep pictures simple and readable, no polish rounds. The owner expects to change things.

## 0. Ground rules for every agent

- Plain ES modules, no build step, no libraries, no network requests except files under `poodrain/` and the site's shared
  `/menu/*` files. WebGL2.
- **Your files only** (section 2). Touch nothing outside them except `poodrain/dev/<module>-*`. `js/core/catalog.js`, `js/main.js`,
  `index.html`, `css/app.css` and this file belong to the main session: ask in your report. Never edit another game or anything
  else in the repo (other sessions have unfinished work there). `poorace/` and the rest are read-only: copy what you want and say
  where it came from.
- **The owner may open the page at any time.** Never leave a module that fails to import. Build in a side copy (`x.next.js`) if a
  change takes more than one save, then swap. Delete side copies and temp files when you finish.
- The page must still load when another module is missing, throws, or is not there yet: defend your inputs. Other agents are
  building their modules at the same time as you; this contract and `js/core/catalog.js` are what you can rely on. `js/main.js`
  has stand-ins for a missing stage and a missing renderer (`?render=debug` forces the outline renderer): read them, they show the
  smallest thing that works.
- Pure logic (`js/game`) must run under node with no DOM: no `window`, `document`, `performance` without a guard.
- Test what you claim. Node tests for logic; for anything on screen open the real page in your own browser tab (dev server
  `http://127.0.0.1:8377/poodrain/`, already running, never start or stop it). Browser tools: create YOUR OWN tab with tabs_create
  and pass its tabId on every call; never touch another tab (never the one called `seed`). Set the size BEFORE loading a page and
  reload after any size change. A hidden tab barely runs requestAnimationFrame and does not run CSS transitions: use `?manual` and
  `app.step(n)`. Scripted loops must finish in under about 25 s a call. Always `?mute`: nothing may sound on the owner's machine,
  and never click into a page that could start audio.
- **Run heavy node tests one at a time**, and leave nothing running. Many agents share this machine, so timings wobble.
- Scratch files: your own subfolder of `C:\Users\david\AppData\Local\Temp\claude\s\712389835437\scratchpad\` (named after your
  module). Delete nothing outside it.
- Never show or log anything about the owner. Never push, never commit.
- Your final report: what works (with the numbers you measured), what you did not verify, anything you changed that the contract
  did not ask for, and every request you have of another module or of main. Plain words. If something does not work, say so.

### 0.1 Heat
The same day this game was asked for, the owner said of another game on the site: "It ran fine basically but my phone got hotter
than i wanted to." So this one is built cool from the start. These are rules, not hopes:
- main draws at most 60 frames a second and only while a race is on screen; menus are still pictures. Do not start loops, timers
  or intervals of your own that run when nothing moves. No CSS animation that runs for ever on anything large, blurred or shadowed.
- One pass to the screen. No full-screen post-processing, no offscreen targets redrawn every frame, no texture or large buffer
  uploaded every frame (the drain's mesh is built once a race). Overdraw of a view under about 2.5 layers.
- No allocation in `step()` or `draw()` after the first second (reuse arrays and objects).
- Budget on the owner's laptop (Intel UHD), 1280 x 720, two views: rules + stage under 1 ms a frame, the renderer under 4 ms of
  JavaScript, and the picture cheap enough that a phone is idle most of each frame. Measure with `app.bench(n)` and report it.

## 1. The game

### 1.1 Always veering
**Since 2027-01-01 there is one button, not two: section 10 wins over every left / right button named below.**

A poop moves by itself, forward, at the speed of the zone it is in. It always has a lean: left or right. Pressing left makes it
lean left until right is pressed; there is no straight ahead and nothing happens when a button is let go. To go straight you
waggle; to take a bend you hold its side and tap the other to stop yourself spiralling into the inside wall. That is the whole
control: **two buttons a player** (`catalog.TUNE`, and the note on signs there).

### 1.2 The drain
A long pipe from the toilet bowl to the outfall, cut away and seen from above, generated from a number (`seed`): the same number
is the same drain, so two players race the same pipe and a drain can be played again ("Drain No. 48213"). It falls through five
zones (`catalog.ZONES`): each a different pipe in different ground, a little faster than the one before. It is made of:
- **bends** of every size down to `TUNE.bend`, S-bends, U-bends (the trap under the bowl is one), long sweeps;
- **loops**: the pipe goes right round and crosses OVER itself on a short **bridge** ("loop back around themselves");
- **forks**: the pipe splits in two and joins again a little later; one arm is usually shorter and tighter or has something nasty
  in it, the other longer, wider or with a pickup. Never a dead end;
- **squeezes** and **chambers**: the pipe narrows for a stretch, or opens into a wide room with things in it;
- **things** in the pipe (`catalog.THINGS`): solid ones (a hit, like a wall), soft ones (slime slows, a side jet shoves) and
  pickups, which work the moment they are touched.
A drain never asks for the impossible: section 3 says how that is proved.

### 1.3 Hits and lives
Touching a wall or a solid thing is a **hit**: a life goes. Easy has three lives, hard has one (`catalog.DIFFS`). With lives
left the poop is put back in the middle of the pipe, stalls a moment and then cannot be hurt for a moment (`TUNE.stall`, `safe`),
so a hit costs time as well. With none left it is **stuck** for good.

### 1.4 Winning
"First one down the drain wins": the first poop out of the outfall wins and the race is over. A stuck poop cannot win unless
the other gets stuck too: then whoever got further down wins. While one poop is stuck the other swims on until it is out or stuck.

### 1.5 The start and the end
The start is the flush: the poops circle the toilet bowl on rails for the count (3, 2, 1), and at GO they are in the mouth of
the drain. The end is the outfall: the winner shoots out into open water.

### 1.6 Players and the screen
- **Two players**: split screen, one view each, each with its own camera. Lying down: side by side. Upright: one above the other.
- **One player**: against the computer's poop (three levels of sharpness), on the same drain. Lying down the computer's view is
  shown beside the player's, exactly like a second player; upright (a phone) the player has the whole screen and the computer's
  poop is seen only when it is near, and on the gauge.
- **Since 2026-12-29 the camera stands still by default.** The owner: "round the bend rotating camera makes it too hard". The world keeps its
  own way up (a drain runs down it about 70% of the time, sideways 26%, up 4%) and the camera only slides, keeping more picture ahead of
  the poop than behind it, and standing back a little where the pipe runs across a narrow view. LEFT still turns the poop the same way
  as before (towards the left of the screen while it heads down it), so on a sideways stretch it is the wall that WAS on the left.
  Settings has "Camera: Steady / Turning" (`save.cam`, `app.setCamera`, `stage.setSteady`); what follows describes Turning.
- **A person stuck against the computer has lost** (the same day: "when I lose against the CPU I don't want to wait for it to finish"):
  the race ends there (`state.why === 'stuck'`) and the result is up about a second later. Two people, or the computer stuck, play on.
- **The camera turns with the drain** so the pipe ahead always runs DOWN the screen and LEFT is always the left of the screen. It
  turns smoothly: a U-bend swings the whole world round, as being flushed should.
- Between (or beside) the views a **gauge**: the drain as a straight strip, the zones marked, a pip for each poop.
- Controls: **section 10 (one button)**. As first built: keyboard (`catalog.KEYS`), touch (the left and right halves of a player's own view), controllers (stick or d-pad left
  and right, also the two bumpers; controller 1 is player 1; with only one controller player 2 has the keyboard).

## 2. Files and owners

```
poodrain/
  index.html, css/app.css, js/main.js, js/core/catalog.js, CONTRACT.md     main session
  js/game/     index.js -> buildDrain, createRace           agent RULES   (+ dev/game-*)
  js/stage/    index.js -> createStage                      agent STAGE   (+ dev/stage-*)
  js/art/, js/render/                                       agent LOOK    (+ dev/art-*, dev/render-*)
  js/ui/, css/ui.css, js/audio/, songs/, sounds/            agent FRONT   (+ dev/ui-*, dev/audio-*)
```
`js/art`, `js/render`, `js/audio`, `js/ui`, `css/ui.css`, `songs/`, `sounds/` and the pages in `dev/` are copies from The Runs
(`poorace/`) to start from. They still talk about that game: making them this game's is the owning agent's job. Remove what
this game does not use (there are no live clay figures here: nothing imports a `figure` module). `ENGINE.md` describes the engine
those copies came from and `RUNS.md` is The Runs' contract (what the copies do today). Where this file disagrees, this file wins.

## 3. game: the rules (`js/game/index.js`) — agent RULES

Pure logic, node-testable, deterministic for a given seed, size and presses.

```js
buildDrain({ seed, size }) -> drain                 // the shape in catalog.js ("what a drain is made of"); under 60 ms
createRace({ drain, players: [{ friend, name, cpu: 0..3 }, { ... }], diff: 'easy' | 'hard', seed }) -> race
race.step(dt)                      // any dt up to 0.1: fixed steps of 1 / TUNE.hz inside, the remainder carried over
race.steer(p, dir)                 // dir -1 (left) or +1 (right). Ignored for a computer's poop, during the count, and once stuck or out
race.drain, race.diff, race.time   // seconds since GO; negative during the count
race.poops[p] = { friend, name, cpu, x, y, a (heading), v (speed now), turn (turn rate now), steer (-1 | 1), r (radius now),
                  seg, i (the nearest point of that seg, a float), s (course distance), depth (s / drain.length, 0..1), side,
                  zone (index), lives, shield: bool, safe (seconds left), boost, small, flush (seconds left of each), slow: bool,
                  state: 'bowl' | 'swim' | 'stall' | 'flush' | 'out' | 'done', stateT (seconds in it),
                  hits, picks, time (seconds at the outfall, 0 until then), place: 1 | 2 }
race.things                        // the live things: catalog's `thing`, with x, y, a kept up to date for the ones that move
race.state = { phase: 'count' | 'run' | 'over', count (3, 2, 1 during the count), leader: 0 | 1 | -1, gap (units of course, >= 0),
               winner: 0 | 1 | null, why: 'out' (first out of the outfall) | 'further' (both stuck) | null }
race.events                        // what happened in the last step() or steer(); emptied at the start of step()
race.debug = { auto(p, level 0..3), warp(p, s), hit(p), give(p, kind), finish(p), text() }
```
Events (`{ type, p, ... }`): `count { n }`, `go`, `lean { p, dir }` (a real change of lean), `hit { p, what: 'wall' | kind, id,
x, y, a (the wall's direction there), lives }`, `pop { p }` (a bubble took the hit), `stuck { p, x, y }`, `up { p }` (moving
again after a stall), `pick { p, id, kind }`, `effect { p, kind: 'boost' | 'small' | 'flush' | 'slow', on: bool }`,
`shove { p, id }` (in a jet), `clog { p, to, id, x, y }` (a hairball thrown into `to`'s pipe), `zone { p, zone }`, `fork { p, seg }`,
`bridge { p, seg }`, `lead { p }` (the lead changed hands), `near { p }` (skimmed a wall or a thing without touching, at most one
a second), `out { p, place, time }` (through the outfall), `over { winner, why }`.

**Movement** (per fixed step): `turn` eases to `-steer * TUNE.turn * (v / TUNE.speed)` in `turnEase`; `a += turn * dt`; the poop
moves `v * dt` along `a`. `v` goes to the zone's speed times boost / slow, by `accel`.
**Where it is**: a poop belongs to a seg (`seg`, `i`), found by a short local search each step, never a search of the whole drain.
At a fork it goes to whichever arm's middle line is nearer once the arms have come apart; while they overlap, being inside EITHER
tube is inside. A wall hit is `|side| + r > w` there (and outside every other tube it could be in). Bridges are ordinary segs.
**The bowl**: during the count each poop rides a spiral in `drain.bowl` and arrives at `segs[0]` point 0 at time 0, heading along
the pipe, the two poops with opposite leans. Poops never touch each other.
**The pickups**: `life` +1 (to `TUNE.maxLives`; in hard mode a toilet roll is never placed: bubbles take its place), `shield` (the
next hit pops it instead: no life lost, no stall, `safe` still granted), `boost`, `small`, `flush` (rides the middle line, safe,
no steering; at a fork it takes the arm nearer its side), `clog` (a `hair` thing appears `clogAhead` down the OTHER poop's own
pipe, off to one side with a clear way past, and never within 1.2 s of a bend's tightest part, a fork, or another thing; with
nobody to throw at it is not placed).

**The generator** must give drains that are worth racing and always fair:
- the zones in order with the catalog's shares; the first `TUNE.quiet` units plain and gentle (it is the lesson); density of
  things and tightness of bends rising with depth; every drain of size `normal` has at least 2 loops with bridges, 3 forks,
  2 squeezes and 1 chamber, and uses every thing its zones allow at least once across a few seeds;
- pipes may only cross at a bridge: cleanly (40 degrees or more), never running alongside or through one another otherwise, never
  at a fork, with nothing lying on or under a bridge and no bend tighter than twice `TUNE.bend` there; fork arms stay apart by a
  clear wall thickness once separated; the whole thing keeps trending one way (down) so the drain reads as going somewhere;
- solid things always leave a way past at least 3.2 poop radii wide that a poop can actually swim; movers are slow enough to read;
- **proved passable**: a planner that steers only by leaning left or right, changing its mind no more often than every 0.12 s,
  takes every drain from the bowl to the outfall without a hit, for 300 seeds of each size, and the margin it had is reported.
  A drain that fails is repaired or thrown away inside `buildDrain` (bounded tries, then a simpler drain), never returned.

**The computer** (`cpu` 1..3) steers like a person: it looks a short way ahead, reacts late, and leans with the same two buttons.
Level 1 scrapes walls often (on easy it usually arrives with a life or two gone, sometimes gets stuck), level 3 is clean and takes
the short arms. It must lose to a good player and beat a poor one. It plays by the same lives as the player.

Node tests `dev/game-test.mjs`: determinism; the sign of steering (left moves towards negative `side`); every rule of 1.3 and 1.4;
each pickup; fork membership; a poop under a bridge is not hit by it; the planner over 300 seeds a size; the computer's results by
level over 100 drains; `buildDrain` and `step` times. Also `dev/game-look.mjs <seed> [size]`: a drain as an SVG file or as text,
so a person can look at what the generator makes, and say in your report what a typical one contains.

## 4. stage: what is on the screen and when (`js/stage/index.js`) — agent STAGE

Turns the race into what the renderer draws, with all the life. Everything in the world is in WORLD units; the views say where
the world goes on the sheet (`catalog.toView`).

```js
createStage({ race, drain, mode: 'one' | 'two', players, diff }) -> stage
stage.step(dt)                      // after race.step: reads race.poops, things, state, events. step(0) must work (main calls it after a resize)
stage.resize()                      // VIEW changed
stage.skip()                        // a key or tap during the end scene: jump to its end
stage.state = { busy: bool (the end scene is playing: main waits for false before the result), scene: 'bowl' | 'run' | 'end' | 'result' }
stage.views                         // catalog.js "the views". One for each poop that has a view (1.6): 1 or 2
stage.ghost                         // ghost[v] = ids of the bridges view v must draw see-through, because its own poop is under them or about to be
stage.items, stage.itemN            // things in the world: { s (a catalog.SPRITES name), x, y, a, k, kx, ky, al, tint (0xRRGGBB, 0 none), glow, layer: 0..3, over: bool (on a bridge: drawn after the bridges), view: -1 | v (only in that view) }
stage.parts, stage.partN            // small short-lived things, the same fields; kept apart so the renderer can treat them cheaply. At most 500
stage.texts                         // words on the sheet: { kind, text, x, y (SHEET units), t (0..1 of its life), view, player, size }
stage.layout                        // for the UI: { upright, views: [{ player, x, y, w, h }], gauge: { x, y, w, h, upright: bool, zones: [{ id, from, to (0..1) }], pips: [{ player, f (0..1), stuck }] }, lives: [{ x, y, align }], names: [{ x, y, align }] }
stage.events                        // cues the stage itself makes; emptied at the start of step()
```
- **Layers**: 0 on the pipe's floor (marks, slime, rings), 1 things, 2 poops, 3 over them (bubbles, arrows, drops). The renderer
  draws: the ground, the pipes, items and parts with `over` false by layer, the bridges, items and parts with `over` true.
- **The camera** (1.6): the view's anchor (`ax`, `ay`) is about a third of the way down its rectangle, so most of the view is
  pipe still to come. `cam.x, cam.y` follows the poop closely (it must never leave the view), `cam.rot` follows the direction of
  the pipe a little way AHEAD of the poop (so the turn starts as the bend arrives), through a spring that never snaps and never
  wobbles with the poop's own waggle. At a fork it looks down the arm the poop is in; before the arms part, between them. `zoom`
  so that at least 2 seconds of pipe ahead are in view at that zone's speed, in every layout. A view whose poop is stuck goes
  `dim`; the upright one-player view is always the player's.
- **A poop is alive**: it is two pictures, the body (tinted with its friend's `poo.color`) and a face over it that looks where it
  leans; it wobbles and stretches as it waggles, squashes flat on a hit, shrinks with a prune, streaks with a chili, rides a
  wave with a flush, wears the bubble, flickers while safe. A ring in the player's colour under it and a small arrow showing its
  lean, so nobody loses their poop or forgets which way it is going. Behind it a brown trail in the water that fades.
- **Marks stay**: every hit leaves a splat on the wall where it happened (kept for the race, at most 40, oldest go), so a drain
  both players have been down looks used.
- Things: movers move as the race says; pickups bob and glint; a taken pickup pops; a jet pours drops across the pipe; slime
  wobbles. The bowl scene (the poops circling, the water going round, the count) and the end scene (the winner out of the outfall
  with a splash, about 3 s, skippable). Zone names called out as each view enters one.
- `texts` kinds: `count`, `go`, `zone`, `hit`, `pick`, `lead`, `stuck`, `out`.
- Events of your own (for sound): `swirl`, `plunge` (into the drain), `splash`, `scrape { p }`, `whoosh { p }`.

Test page `dev/stage-view.html`: the stage alone, drawn as outlines on a 2D canvas (borrow main's debug renderer), driven by a
computer-played race or by the keyboard, with buttons for a hit, each pickup, a fork, a bridge, stuck, the end. Both shapes of
the sheet, one and two views. Node test `dev/stage-test.mjs`: whole races with no NaN, nothing outside the catalog's names, the
poop always inside its view, `rot` continuous. Until RULES delivers, drive it with a small made-up drain of your own (a few
bends and a bridge in the catalog's shape) and a poop moved along it; say so, and run again on the real one when it exists.

## 5. look: art and renderer (`js/art`, `js/render`) — agent LOOK

- **art** (`bakeArt({ progress }) -> art`): bake every name in `catalog.SPRITES` (sizes and anchors in its comments), `art.icons`
  (each pickup, a toilet roll for a life, a poop; 96 x 96, lit) for the UI, and for each zone its **pipe** and its **ground**:
  whatever the renderer needs to draw a pipe of any shape (a strip that tiles along the pipe: the wall's cut edge, lit like clay,
  and the wet inside, darker, with a hint of flow) and ground that tiles in both directions and can be turned any way (so it must
  have no grain that looks wrong upside down). Five zones, each plainly its own place at a glance (`ZONES[].pipe`, `.ground`),
  quiet enough that a poop and the things read instantly: the inside of every pipe is darker and calmer than anything in it.
  Own IndexedDB cupboard (`poodrain-art`). Drop The Runs' sprites and corridors.
- **render** (`createRenderer(canvas, { art, quality }) -> { draw(stage, time, dt), setLevel(drain, stage), setQuality(q), resize(), gl, stats, missing }`):
  `setLevel` builds the drain's mesh once: for every seg a ribbon along its middle line as wide as its `w` plus the wall. `draw`
  for each view, cut to its rectangle with the view's camera (`catalog.toView`; the world turns): the ground; the walls of every
  seg that is not a bridge, then their insides (walls first and insides after, so where two pipes meet at a fork there is no
  wall across the opening); items and parts that are not `over`, by layer; the bridges the same way, see-through for the ones in
  `stage.ghost[v]`; items and parts that are `over`; the view's `dim`. Water inside the pipes should seem to run the way the
  poops go (scroll it along the pipe). Pipes far outside a view are not sent to the card.
  `draw(null, ...)` (no stage: the menus) draws one quiet still picture and is called rarely. Unknown sprite: skipped, listed in
  `missing`, never an error. The heat rules of 0.1 are yours above all: one pass, no post-processing, a static mesh.
- `dev/art-view.html` (every picture, every pipe and ground), `dev/render-view.html` (a made-up drain in the catalog's shape with
  a fork and a bridge, two views turning, things and poops in it), each able to be judged alone before the other modules exist.

## 6. front: screens, input, sound (`js/ui`, `css/ui.css`, `js/audio`) — agent FRONT

**ui** (`createUI(app)`), sized in `--u`, upright layouts for everything (`.is-upright`). Menus use the site's clay kit and
nothing else: read `/menu/CLAY-UI.md` (`/menu/clay-ui.css`, `/menu/clay-ui.js`), and for controllers `/menu/PAD.md` (`/menu/pad.js`).
- Screens: `loading`, `title` (the name as a clay logo; **One player**, **Two players**, How to play, Settings; the site's way
  back, `pfClay.home()`, at the top left as on every game), `setup` (Easy or Hard, said in the owner's terms: three lives, or one
  touch; one player: how sharp the computer is; whose poop each player is, shown as the poop in that friend's colour with the
  friend's name; how long a drain; the drain's number, with a button for a new one and a way to type one in), `play` (the HUD),
  `pause` (Resume, Restart, Quit to title), `result` (who won and why in a few words, time, hits, how far the loser got; **Same
  drain again**, **New drain**, menu; the best time for that length and difficulty, and when it was just beaten), `how` (one
  screen, pictures over words: you always lean one way or the other; waggle to go straight; walls cost a life; what each pickup
  does), `settings` (volumes, picture quality).
- HUD: each player's lives as toilet rolls beside their view, what is working on them now and for how long (bubble, chili,
  prune, flush), the gauge from `stage.layout.gauge` drawn on the overlay, the words from `stage.texts`, pause. At the start of
  every race, for the length of the count, each view shows its two buttons (the real keys, or the two halves of the view to
  touch, or the controller's). In a first race say the one thing that matters, once: "You cannot swim straight. Waggle."
- (**Input is section 10 now.**) **Input is yours** (`js/ui/input.js`): everything reaches the game as `app.steer(p, dir)`. Keys from `catalog.KEYS` (one
  player: every key steers player 1). Touch: a finger down in the left half of a player's view is left, the right half right; the
  newest finger wins; lifting does nothing. In one-player the whole sheet is the player's. Controllers as 1.6. A key or tap in the
  end scene calls `app.skip()`. Escape, P or Start pauses.
- `app` (from main): `catalog`, `art`, `save` (`{ best: { [size]: { easy, hard } } (seconds), vol, quality, seen, last }`,
  `saveNow()`), `start({ mode, friends: [id, id], cpu, diff, size, seed })`, `again()` (the same drain), `next()` (a new one),
  `menu()`, `pause(bool)`, `steer(p, dir)`, `skip()`, `setVolume(bus, v)`, `setQuality(q)`, `race`, `stage`, `game`, `result`, `view`.
  `ui.show(screen, data)`, `ui.update(race, stage, dt)`, `ui.overlay(ctx, race, stage, view)` (the 2D canvas, already in sheet
  units), `ui.handle(events, race, stage)`, `ui.resize()`, `ui.progress(fraction, label)`, `ui.key(event)` (true if it used the
  key), `ui.screen`. `ui.show('play', app.game)`; `ui.show('result', app.result)` (see `raceOver` in main for its fields).
- Heat: the menus are still. main draws the canvas only once when a menu is shown; do not animate the DOM endlessly either.

**audio** (`createAudio()`: `unlock()`, `handle(events, race, stage)`, `music(scene, extra)` with scenes `title`, `play`, `result`
(`extra`: 'won' | 'lost'), `setVolume(bus, v)`, `pause(bool)`): the engine as copied, with this game's sounds.
- A flush and the bowl's swirl for the count; rushing water all the way down, faster and brighter with speed, different in each
  zone (tight copper, big hollow sewer); a soft blip for each change of lean (quiet: there are hundreds); a hit is a wet smack
  and a groan; stuck is a long sad gurgle; each pickup its own small sound (the chili's boost is a fart: the owner's own
  recordings in `sounds/` belong here); a bubble pop; a hairball landing; a skim past a wall, a squeak; the outfall, a big
  splash and gulls if you like. A title tune, a race tune that does not tire (bright and tuneful; not pentatonic, not funk or
  jazz), stings for winning and losing.
- Two poops at once: pan each to its side of a split screen; the computer's is quieter.
- **Nothing may click or pop.** Render each sound offline and count sample steps over 0.15. Nobody on this build can hear: say
  plainly that nothing was listened to. `dev/audio-test.html` plays everything from buttons.
- Heat: no audio nodes or workers left running on the menus beyond the tune; suspend the context when the page is hidden.

## 7. main (`js/main.js`, the main session)

Loads the modules (a missing one is replaced by a stand-in), shows loading, lays the sheet out (1600 x 900 lying down; 900 wide
and 1035 to 2000 tall upright), saves (`localStorage['poodrain.save']`), owns `app` and the loop (section 0.1). Each frame:
`race.step(dt)`, `stage.step(dt)`, the events of both to `audio.handle` and `ui.handle`, then `renderer.draw(stage, time, dt)`,
`ui.update`, `ui.overlay`. Shows `result` 0.6 s after the phase is `over` and the stage is not busy (at the latest after 10 s).
`renderer.setLevel(drain, stage)` at the start of each race.
URL: `?manual` (no loop: `app.step(n)` advances n sixtieths), `?start` (straight into a race: `&mode=one|two`, `&diff=easy|hard`,
`&cpu=1..3`, `&size=short|normal|long`, `&seed=`, `&f=rabbit,cow`), `?auto[=1..3]` (the computer steers player 1 too), `?mute`,
`?q=0|1|2`, `?fresh`, `?render=debug`, `?debug`, `?timer`.
`window.app`: `{ race, stage, renderer, audio, ui, art, game, result, step(n), start(opts), bench(n), steer, skip, pause, menu }`.

## 8. Settled while building (the main session adds to this; newest last)

- **First build put together (main, 2026-12-29).** All four modules delivered the same day and the page plays from title to result.
  Checked by main, stepped by hand: a whole one-player race at 1280 x 720 (seed 777, short) to "You win" and a saved best time;
  a two-player race; one view at 412 x 915. Nobody has played it with their hands or heard it.
  - **Numbers changed after RULES' bots** (now in the catalog, `js/game/tune.js` is a plain re-export): `speed` 250 -> 215, `turn`
    2.7 -> 2.2, pipes a little wider, drains a little shorter. `SIZES[].length` is only what the generator aims for: read `drain.length`.
  - **Pace** (main): `save.pace` 0.7..1.3 multiplies the frame's time before `race.step` and `stage.step` (`app.setPace`, `?pace=`,
    Settings: Gentle 0.85 / Normal / Brisk 1.15). It is the whole game's clock, so a drain proved passable stays so. `app.step` ignores it.
  - **First race defaults** to the short drain, easy, the dozy computer. RULES' guess is that a first-timer hits about 9 times in a
    normal drain, so easy may still be too hard for a first go: wait for the owner's own hands before tuning further.
  - The upright one-player view may zoom to 1.35 (it was capped at 1: the poop was 30 CSS px across on a phone).
- **From RULES.** Extra seg fields: `k` (curvature at each point), `twin` (the other arm of a fork, or -1), `tight` (the short arm),
  `part`, `meet` (point indexes where the arms separate and overlap again), `under: [[from, to, bridgeId]]`. `next[0]` is always the
  left arm; neighbouring segs share their end point; use `seg.ds`, it is not exactly 10 on arms. Drain: `zones[].index`, `tries`,
  `mended`, `proof`; `bowl = { x: 0, y: -200, r: 330 }` with the hole at (0, 0); first and last pipes run straight down.
  Things: `brush`, `root`, `jet` have `x, y` at the wall end, `a` pointing inwards, `len` the reach; a `valve`'s `len` is half its bar;
  `by` is who took or threw it; each thing also carries `solid`, `soft`, `pick`, `move`; new things are only added at the end, `id` is
  the index. Poops: `alt` (the other arm while two overlap), `w`, `room`. Shown `x, y` are moved on by the leftover part of a step.
  A stall holds the poop at the wall 0.2 s, then slides it to its restart place. While safe a poop slides along walls. The first poop
  to touch a pickup gets it. A thrown hairball tries 1.2, 0.8 then 0.5 s of clear space; if there is no fair place the pickup does
  nothing and sends no `clog` (so announce on `clog`, not on `pick`). Events from `steer()` or `debug.*` between steps are wiped by
  the next `step()`: read a poop's `steer`, not the `lean` event. Tests: `node dev/game-test.mjs [seeds] [races]` (300 / 100 takes
  about a minute), `node dev/game-look.mjs <seed> [size] [file.svg]`. Computer levels are `LEVELS` in `js/game/cpu.js`.
- **From STAGE.** `items[0..itemN)` come sorted (not `over` by layer, then `over` by layer); `parts` are not. Many items carry
  `view` (own poop on top in its own view; pickups kept upright per view). `over` is also true within 55 units of a bridge's ends.
  The camera rides the pipe's middle line plus 30% of the poop's sideways place. `layout` also has `one` and `pause: { x, y }`;
  `names` and `lives` always have two entries. Texts are `{ kind, text, x, y, size, t, view, player, life }`, centred, already scaled.
  Events: `swirl`, `plunge`, `splash { p }`, `scrape { p }`, `whoosh { p }`. The end scene lasts 3 s. `node dev/stage-test.mjs [drains]`,
  `dev/stage-view.html` (`?real&seed=&size=`, `?mode=`, `?ask`). Not met: 2 s of pipe ahead in under 1% of moments; about 2.4 KB of
  short-lived memory a step.
- **From LOOK.** Sprites point along +x and are drawn at `a + cam.rot`; `k`, `kx`, `ky` (negative `kx` mirrors); `tint` multiplies;
  `glow` 0..1; a layer below 0 lies under the pipes. `outfall` ignores `kx`/`ky` (the sea is endless ground beyond `drain.end`).
  `art.icons`: lit 96 x 96 canvases `roll`, `bubble`, `chili`, `prune`, `flush`, `clog` (each also `pick.<name>`), `life`, `star`,
  `poop`, `poop.<friend>`. `renderer.stats.timing = true` turns on the card timer (`stats.gpu`). Measured on Intel UHD: two views at
  1280 x 720 0.11 ms of JavaScript and about 1 ms on the card a frame; one view at phone shape 0.09 and 0.4. `dev/art-view.html`,
  `dev/render-view.html`.
- **From FRONT.** The start button says Flush; the result also has Change things; pause also has Settings and How to play; a mouse
  click on a view steers; a press ends the end scene only after 0.7 s. "You cannot swim straight. Waggle." shows in the first race
  only (`save.seen.waggle`). The synth is this game's own (no `/music/`); a worker makes the sounds in about 5 s and shuts down; the
  title tune stops after four turns and the audio context sleeps 2 s after a pause. `node dev/audio-test.mjs` (264 pieces, no clicks).
  Nothing was listened to. `dev/ui-view.html` shows every screen with made-up data.
- **Kinder bumps (2026-12-29, after the owner played: "pretty good but a bit hard, in two player maybe hitting the wall just slows you down but you can keep playing for longer, and maybe shallow bumps off the wall count for less damage than hard bumps").** Mine, in `js/game/race.js` and `TUNE`:
  - How hard a bump is = the part of the poop's speed that goes into what it touched, 0 sliding along .. 1 head on (`into` on the `hit` event). Below `TUNE.graze` (0.6, about 37 degrees) it is a **scrape**: `grazeCost` (half) of a life, no stall and no step back, speed times `grazeSlow`, safe for `grazeSafe`. The event is still `hit`, with `soft: true`. A bar across the pipe is always hard. Lives are now fractions: the HUD shows a half roll (`is-half`).
  - Two PEOPLE on easy are never stuck for good: out of lives is `stuck` with `free: TUNE.rescue` (3 s), the poop stays in `stall`, then `up` with `rescued: true` and its lives back. Against the computer and on hard nothing changed (hard is still the owner's "only get one hit").
  - Checked: rules tests (a sweep of approach angles, the rescue), and on the page a scrape (2.5 lives, half roll, still swimming), Stuck!, Plunged free!, three rolls back. Not checked: how it feels, the scrape's sound.
- **Still rough (seen by the builders or main, not yet fixed):** the trail reads as dark twigs; the waggle line and the key
  buttons cover part of the bowl during the count; brown poops on dark pipes rely on their ring; the menu still from `draw(null)`
  is hidden behind the title's own background; `ghost` switches in one step.

## 9. Round: walls that drag, a straight start, slower turns, nobody knocked out (2026-12-30)

The owner, after playing:

> "the down the drain one where you have to steer left and right is kind of funny because if i hit a wall i can basically stop doing anything and i'll just slide
> along the wall to the end with no problem and i'm just as fast if not even a little faster than someone who is trying to ride the middle. So - i think it's fine to
> slide along the wall, but it should be slower than being in the middle. The poops should start off going straight becase right now it's just too easy to immediately
> start by bashing into the side. I also think that the turns could be a little slower - the player's turns that is, not the track. When doing a two player race, no
> player should ever get fully knocked out, they just get slowed down by their bad moves."

Where this disagrees with the sections above (1.1, 1.3, 1.4, "Kinder bumps"), this wins. Numbers in `TUNE`, rules in `js/game/race.js`.

- **Why sliding was free.** The first touch made a poop `safe`, and `safe` was renewed for as long as it touched the wall: no second bump, full speed, straight through
  everything solid, on a line with no waggle in it. A bot that leaned one way for ever was the faster one on about half of all drains (17 of 40 short, 24 normal, 27 long).
- **Walls drag.** `poops[p].rub` (0..1) fills while a poop touches a wall (`rubIn` 0.5 s), to 0.6 for lying along it and up to 1 the harder it presses, and takes `rubOut`
  1.6 s off the wall to empty. Speed is times `1 - drag * rub`: `rubDrag` 0.48, two people on hard 0.62. A scrape starts it off, more for a harder one. Sliding is still
  never a new bump, but solid things on the way are hit again. Muck comes off the poop while it drags.
- **A straight start.** `steer` is 0 (dead ahead) from GO to a player's first press; then the old rule. The computer's poop the same. Presses in the count are no longer kept
  for GO. The first pipe is straight for `TUNE.first` 520 units (it was 170), `quiet` is 1050 (700): each drain is 350 units, 1.6 s, longer. Nobody steering, the first
  wall comes after 3.6 s at the soonest (300 seeds of each size).
- **Slower turns.** `turn` 1.8 (2.2), 18% less: the tightest circle is 119 units (98), the tightest bend still 150. All 900 drains are still swum by the planner, down both
  arms, with the 6 units to spare it had. Pace is the clock of the whole game, so this holds for Gentle, Normal and Brisk alike.
- **Two people have no lives** (`race.pair`), easy or hard. No toilet rolls beside the views, and one in the pipe is a bubble instead. A bump holds a poop for 0.7 s on easy
  and 1.6 s on hard ("Plunged free!"), a scrape leaves it 0.6 or 0.35 of its speed (`TUNE.pair`). `stuck`, `out` and `further` cannot happen between two people; the 3 s
  `rescue` is gone. Against the computer the lives are as they were.
- **Bots** (`node dev/slide-test.mjs [drains]`, 100 of each size, two people; how much longer the wall-slider takes than a bot in the middle, both leans together):

  | | middle | slider, easy | least | slider, hard | least |
  |---|---|---|---|---|---|
  | short | 46 s | 76 s, +66% | +47% | 91 s, +98% | +75% |
  | normal | 72 s | 118 s, +65% | +48% | 142 s, +97% | +74% |
  | long | 108 s | 178 s, +66% | +50% | 212 s, +97% | +75% |

  It always gets out and is never the faster. With nothing in the pipes it is still +58% (least +43%); never pressing at all is +67% on easy.
- **The computer** gained from the slower turns: Dozy bumps 1.6 times a normal drain (it was 2.2).
- **Tests.** `node dev/game-test.mjs` (with the slide bots in it), `node dev/stage-test.mjs`, `node dev/page-test.mjs [picture folder]` (a headless Edge: the real page, real keys,
  the words). Not checked: how any of it feels in the hand. Best times saved before this round were made under the old rules and are kept.

## 10. Round: one button (2027-01-01)

The owner, after playing:

> "Round the bend: any key changes your direction (instead of left for left, right for right)"

Where this disagrees with the sections above (1.1, 1.6, 6), this wins.

- **A press swaps the way the poop is turning.** `race.flip(p)`, `app.flip(p)` (`app.steer` is gone). `race.poops[p].next` (-1 | 1) is where the next press goes. `race.steer(p, dir)`
  stays for the tests and the planner's playback only. The computer swaps with the same one button. Still dead straight from GO to the first press, and presses in the count do
  nothing; the first press goes the way the drain's **first bend** goes, for both players.
- **Keys** (one table, `js/core/catalog.js`): `NOT_KEYS` are never a swap and are left to the browser and the site (Tab, F1 to F12, Shift, Ctrl, Alt, Meta, locks, media keys; also
  anything pressed with Ctrl, Alt or Meta held). `PAUSE_KEYS`: Escape and P, as before. One player: every other key. Two players: `HALVES`, by place on the keyboard: up to
  5 T G B is player 1's, from 6 Y H N on, with the arrows and the number pad, player 2's; the space bar is nobody's. A held key counts once.
  In menus left and right are still left and right (`MENU_KEYS`).
- **Touch and mouse**: one player anywhere; two players each their own view, which are the halves of the screen. Every finger that comes down is a press; sliding is nothing.
- **Controllers**: A B X Y, bumpers, triggers and the d-pad. Not the sticks, Start (pause) or Select. Each controller is its player; with one player all of them are.
- **What is seen**: three arrows in the player's colour along the circle the poop is swimming; they jump over on a press. Before the first press they point ahead and a faint one
  shows the side the first press goes to. During the count one button per view says what to press. The first-race line is kept under `save.seen.flip`.
- A press ends the end scene, and the result takes a press, only after 1.2 s (0.7 and 0.6 before): Enter and Space are in the hands now.
- **Turn rate unchanged (1.8).** After the first press the old rules had no straight ahead either, so the swimming is the same to the letter. `node dev/button-test.mjs [drains]` is a
  person-like bot with one button, late hands and slips (presses it did not mean). Everybody gets down every drain between two people. 60 normal drains, bumps a drain, one button
  against the same hands on two keys: quick 0.5 / 0.4, ordinary 2.4 / 1.0, slow 7.3 / 3.0; the slips are the difference, for a doubled press used to do nothing. Turn 1.65
  changed little (ordinary 2.0, slow 6.2), 1.5 a bit more (2.1, 5.3) but its circle is 143 units against a tightest bend of 150.
- **Tests**: `dev/game-test.mjs`, `dev/button-test.mjs`, `dev/stage-test.mjs`, `dev/page-test.mjs [folder]` (real keys, fingers, made-up controllers). Not checked: a person's hands.
