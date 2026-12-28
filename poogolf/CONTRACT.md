# Poo Golf: the build contract

An endless golf game for poopfriends.com/poogolf, seen from the side. Your golfer bends over, you drag back and let go, and the poo shoots
out of his butt. Where it stops, he pops up next to it and goes again. The hole is a toilet with a flag in it. Get the poo in, it flushes,
he goes down the pipe and drops out at the next tee. It never ends, it keeps score, and it starts again exactly where you left off.

**This folder is a copy of Angry Poop** (`angrypoop/`, which is finished and must not be touched). `ENGINE.md` is Angry Poop's contract:
it still describes everything this file does not change (units, the physics engine, the draw list, the art atlas, the live clay figures,
the renderer, the audio and UI plumbing). Read it once. Where the two disagree, this file wins.

## 0. The user's words

"Angry poop is already basically golf, I wonder if it could just be tweaked to be a little more golf like, I have a golf game that's just
endless - you hit the ball across procedurally generated levels, if it goes too far to the right, off screen, you start from the beginning.
So - you'd fling the poop from wherever it landed and the levels would just go on and on forever. ... make poo golf - and instead of
putting it in a slingshot, it just shoots right out of your butt - and when the poo lands, you teleport to that spot and you can poo again
(you're not hitting the same poo) - then it will just keep score and just go on and on forever, and whenever you start up it will be at
wherever you left off."

Later: "too far sends you back to the hole's tee." And on the cast (2026-12-27): "characters will be a WIP for a little bit so plan to
swap things out and don't go too crazy designing them - what you've been doing is fine." So: use the eight animals as they are, keep
everything about a character behind its id in `catalog.ANIMALS`, and spend no time redesigning them.

House style, unchanged: everything is clay, photographed; mid-century colours (teals, browns, plums, hot pink, bone white); cute and a
bit disgusting, for trouble-making twelve-year-olds. It is its own game: copy nothing from any existing golf game (names, courses, art,
sounds, words).

## 1. How it plays (the main session's design; the user has not seen it yet)

- **One golfer, one poo at a time.** The player picks one of the eight animals on the title screen and can change at any tee. Animals
  differ only in their poo (size, weight, bounce, roll: `catalog.ANIMALS[id].poo` and the engine's `POO` table). **No mid-air tricks in
  golf**: a tap during flight does nothing.
- **A stroke.** In `aim`, press anywhere and drag: the launch is opposite the drag, as in Angry Poop's round 2 (drag from anywhere, by
  sheet position). Any direction is allowed, backwards too. The golfer turns his back to the target, bends over, strains harder the
  further you pull; the dotted preview shows the first part of the path. Let go: the poo leaves his butt. A drag shorter than the dead
  zone cancels and costs nothing.
- **The lie.** The poo flies, bounces, rolls and stops (`GOLF.rest`). Poo is sticky: it should stop on gentle slopes instead of rolling
  for ever (give it rolling resistance; tune so a full-power drive on flat ground carries about 3300 units and rolls 150 to 400 more).
  The golfer vanishes in a puff where he stood and pops up at the poo (`poof`). The old poo stays where it is as a picture
  (`GOLF.keepOld` of them). His feet stand at the poo's lowest point. He never collides with anything.
- **The cup** is the hole's one goal toilet, with a flag in it. A poo in its sensor: plop, the flag jumps out, flush, the golfer cheers,
  then jumps in after it. The score for the hole is `catalog.scoreName(strokes, par)`.
- **Trouble.** Every stroke counts one, and there are no extra penalty strokes:
  - **too far**: the poo stops beyond `level.far` or leaves the level on the right: back to the hole's **tee**;
  - **water**: the poo's middle goes under a pond's surface: a splash, and back to **where that stroke was played from**;
  - **lost**: it leaves the level on the left or falls out of the bottom: back to where the stroke was played from;
  - still moving after `GOLF.flightMax` seconds: it stops where it is.
- **Supercharges** (the ten foods) lie about the course, some in soap bubbles or carried by critters. A poo that touches one eats it:
  it goes into the tray of three, and the player may feed up to two to the golfer before a stroke, exactly as in Angry Poop solo
  (`magnet` curves toward the cup). The tray is part of the save. Critters are otherwise just things to hit; there are no points.
- **Giving up.** `GOLF.giveUp` strokes over par, the HUD offers "Move on"; taking it scores `par + giveUp + 1`.
- **Endless.** Hole `n` (1, 2, 3...) of a course is `hole(seed, n)`, always the same for the same two numbers. Nine holes in a place,
  then the next place (`catalog.placeOf(n)`); after the fourth place they come round again, harder. The first three holes teach: short,
  flat, a wide pan for a cup.
- **Score.** Strokes against par, as a running total over the whole course ("-3 after 27"), a card of the last holes, the count of holes
  in one, the current and best run of holes at par or better, the best nine.
- **It remembers.** After every stroke that has settled the game is saved: course seed, hole, strokes on it, where the golfer stands,
  the tray, the totals. Opening the page later puts him back on that spot. Blocks he had knocked over are standing again: say nothing
  about it, it is a fresh look at the same hole.

## 2. Files and owners

```
poogolf/
  index.html, css/app.css, js/main.js, js/core/catalog.js, CONTRACT.md, ENGINE.md      main session
  js/phys/       unchanged engine. Nobody edits it; WORLD may, if golf truly needs it (say so in the report)
  js/game/       index.js -> createWorld                 agent WORLD
  js/course/     index.js -> hole, check, estimatePar     agent COURSE   (new folder; delete js/levels/ when you no longer need it)
  js/figure/     index.js -> createFigures               agent FIGURE
  js/art/, js/render/   bakeArt, createRenderer          agent SCENE
  js/ui/, css/ui.css, js/audio/   createUI, createAudio  agent FRONT
  dev/           <module>-* test pages, node tests, notes. Delete the Angry Poop ones your module replaces
```

`js/core/catalog.js` has a new `GOLF` block, `scoreName`, `placeOf`, and three new pictures (`golf.flag.0/1`, `golf.tee`, `golf.pipe`).
The slingshot's pictures and the Take Turns flags are gone from `SPRITES`. `WARS` and the rest stay until WORLD has removed what uses
them; tell me in your report what can go.

## 3. Ground rules for every agent

- Plain ES modules, no build step, no libraries, no network requests except files under `poogolf/` (the audio module may fetch from
  `/music/` at run time as before). WebGL2.
- **Your folders only.** Never edit `angrypoop/` or any other game; `music/` and `poofighter-v1/` are read-only for everyone. No imports
  across games: copy what you need and say where it came from. Other agents are working in the other folders of `poogolf/` right now:
  do not touch their files, and do not "fix" them; put what you need from them in your report.
- **Never leave a module that fails to import**, not even for a minute: build in a side copy (`x.next.js`), swap when it works, delete
  side copies and temp files when done. `node --check` does not catch a duplicate declaration: also import the module for real.
- Defend your inputs: an unknown sprite name, a missing field, a hole with no ponds must not throw.
- Pure logic (`game`, `course`, `phys`) runs under node with no DOM.
- **Test what you claim.** Node tests for logic. For anything on screen, your own browser tab (`tabs_create`, 1280 x 720, close it when
  done): the dev server is already running at `http://127.0.0.1:8377/poogolf/` (never start or stop it; it sends `no-store`, so a plain
  reload gets fresh files). A hidden tab barely runs requestAnimationFrame and freezes CSS animations: step by hand (`?manual`,
  `app.step(n)`), judge by state and screenshots, and keep any scripted loop under about 25 seconds a call.
  **`js/main.js` is being rewritten for golf while you work.** Until `dev/main-ready.txt` exists the real page still boots Angry Poop's
  flow and will be broken: use your module's own dev page (`dev/render-view.html`, `dev/figure-view.html`, `dev/art-view.html`,
  `dev/ui-view.html`, `dev/audio-test.html`) and node tests. When `dev/main-ready.txt` and `dev/game-ready.txt` both exist, try the real
  page before you finish.
- Performance target as before: Intel UHD graphics, a frame under 12 ms; and it must play upright on a phone (`catalog.VIEW` is live:
  1600 x 900 lying down, 900 x 1035..2000 upright; never keep a copy of it).
- Your final report, in plain words: what works with the numbers you measured, what you did not verify, anything you changed that the
  contract did not ask for, every request you have of another module or of the main session. If something does not work, say so.
  The report goes to the main session, not to the user.

## 4. A hole (`js/course/index.js`, agent COURSE)

```js
export function hole(seed, n) -> level           // pure, deterministic, under 30 ms, runs under node. n = 1, 2, 3...
export function check(level) -> [problems]       // overlaps, things in the air, a cup nothing can reach, a tee in the dirt...
export function estimatePar(level) -> 2..6       // the cheap estimate `hole` itself uses for level.par
```
A level is an Angry Poop level (ENGINE.md section 5: `ground`, `lumps`, `holes`, `blocks`, `statics`, `toilets`, `critters`, `food`,
`gadgets`, same rules: blocks rest where they are put, nothing overlaps) without `sling`, `queue` and `rolls`, plus:
```js
{ id: 'hole-<seed>-<n>', n, seed, name: 'The Long Drop', theme: catalog.placeOf(n), W, H,        // GOLF.W, GOLF.H
  par: 3,                                // GOLF.parMin..parMax
  tee: { x: 300, y: 1040 },              // where his feet stand: on the ground, 200 to 420 from the left end, with room above and ahead
  cup: 0,                                // index in toilets of the goal (the only toilet with goal: true; never a lid on it)
  far: W - 80,                           // a poo that stops beyond this x has gone too far. The cup's far side is at least GOLF.edge short of W
  ponds: [{ x0, x1, y }],                // water: a surface at height y from x0 to x1 over a dip in the ground that holds it (the dirt under it is lower than y all the way)
  hint: 'Over the pond, not through it.' }
```
- **Reachable by construction.** From the tee, and from every place a sensible stroke can stop, there must be a stroke that makes
  progress; no pit a poo cannot be shot out of (full power is `PHYS.maxLaunch` = 2300 units/s at `PHYS.g` = 1400: about 3780 units of
  carry on the flat, about 1890 units straight up). Check it inside `hole()` with your own cheap ballistics against the ground line, and
  regenerate (same seed, next attempt number) until it passes: `hole` must always return a good hole.
- **Every hole should feel like a different idea**, and they get harder. Pick one or two "ideas" per hole from a long list, weighted by
  how far along the course it is, for instance: a plain drive; rolling hills; a pond to carry; a cliff to climb; a plateau cup; a cup
  down in a pit; a cup on a shelf (`statics`) or on a tower; an island green in a long pond; a wall of blocks to smash through or lob
  over; an overhang (`lumps`) that punishes a high lob; a cave (`holes`); a bouncer pad that is the only way up; a fan that carries or
  blocks; a pipe that is a shortcut; a spinner in the way; a cup riding a lift (`mover`), late; critters and bubbles with food off the
  safe line as a temptation. Cups by difficulty: `squat` (wide, the first holes), `toilet`, `potty`, `urinal`, `portaloo` (lob only),
  `throne` (small, rare). Easy "breather" holes now and then even late.
- **Par**: `estimatePar` must agree with a real player. `dev/course-solve.mjs` plays holes with the real world
  (`world.debug.simulate`, section 5; the WORLD agent writes `dev/game-ready.txt` when it exists) using a greedy search over angles and
  powers, and reports over at least 300 holes (several seeds, n from 1 to 150): every hole finished, strokes against par (a good greedy
  player should average about par, within one stroke on nine holes in ten), holes a poo got stuck on, generation time. Fix the generator
  or the estimate until that holds. Until the real world exists, build against this contract with your own ballistics and say plainly
  what has and has not been run for real.
- `dev/course-view.html?seed=&n=` draws a hole as outlines (ground, ponds, cup, tee, far line, things) with next / previous keys, so
  holes can be judged by eye; look at a good sample yourself, lying down and at the upright phone shape.
- Names: two short word lists put together ("The Soggy Dogleg"). Funny, never rude beyond toilet humour.

## 5. The world (`js/game/index.js`, agent WORLD)

```js
createWorld({ level, animal = 'rabbit', seed = 1, resume = null | { lie: { x, y } | null, strokes: n, held: [food ids] }, arrive = 'pipe' | 'pop' }) -> world
```
The same object as Angry Poop's world for everything the renderer, the UI and the audio read: `world.step(dt)`, `world.items/itemN`,
`world.fx`, `world.figures`, `world.cam`, `world.terrain`, `world.events`, `world.pointer(kind, x, y, info)`, `world.key`, `world.wheel`,
`world.pan`, `world.look()`, `world.resize()`, `world.debug`. Take out the slingshot, the queue of shooters, scores and combos, Take
Turns, Poo Wars and the computer player (delete their files), and what only they used.

`arrive: 'pipe'` (a new hole): a `golf.pipe` hangs over the tee, the golfer drops out of it and lands, then `aim`. `'pop'` (coming back
to a saved game): he pops up at `resume.lie` (or the tee) straight away.

### state
```js
{ phase: 'arrive' | 'aim' | 'pull' | 'flight' | 'poof' | 'holed' | 'done',
  n, par, strokes,                       // strokes taken on this hole so far
  lie: { x, y }, from: 'tee' | 'lie',    // where his feet are now
  cup: { x, y },                         // the middle of the cup's mouth
  dist,                                  // units from the lie to the cup, straight
  held: [food ids], fed: [food ids for this stroke],
  last: null | 'water' | 'far' | 'lost' | 'stuck',      // what became of the last stroke, for the HUD's one line; null after a clean one
  canGiveUp: bool,
  result: null | { strokes, par, diff, name, gaveUp },  // set when the hole is over
  done: bool, look: bool, time }
```
`phase` goes `arrive -> aim <-> pull -> flight -> poof -> aim ...` and, when the poo is in the cup, `flight -> holed -> done`
(`done: true` once the flush and the dive are over, about 2.5 s: main then loads the next hole). `world.giveUp()` ends the hole at once
(`result.gaveUp`). `world.snapshot() -> { lie, from, strokes, held }` is what main saves; it must be valid at any moment (during a flight
it describes the stroke as already counted and the golfer where he played from, so closing the page mid-flight costs the stroke).
`world.setAnimal(id)` works at a tee before the first stroke.

### figures
`world.figures` has the golfer (and for a moment his fading double during a poof):
```js
{ id, x, y,                // animal; his feet, world units
  face,                    // 1 looks right, -1 left
  pose, poseT,             // seconds in the pose
  pull, aim,               // 0..1; the angle the poo will leave at (radians, 0 = right, negative = up)
  pop,                     // 1 = there; 0..1 while he pops in or out (the renderer scales him about his feet)
  mood, scale }
```
Poses the figure module knows: `drop` (falling out of the pipe, limbs flailing), `land`, `idle`, `bend` (aiming: bent over, his butt
toward `aim`, looking back over his shoulder at the target; he strains with `pull`), `poop` (the shot: a jolt, relief), `watch`, `cheer`,
`wince` (water, too far), `dive` (headfirst into the cup), `eat`. In `bend` he faces away from where the poo goes: `face = -sign(cos(aim))`.
The poo leaves from `GOLF.butt` (mirrored by `face`).

### pictures and effects
- The cup toilet as before, plus `golf.flag.0/1` standing in it until the plop; `golf.tee` under the tee; `golf.pipe` over it while he
  arrives. Old poos: the poo's sprite, a little flattened, no face needed.
- `world.fx.ponds = [{ x0, x1, y, depth }]` (depth: how far down the water goes at its deepest) for the renderer; splashes as `water.*`
  and `drop.*` particles tinted pale blue-green.
- `world.fx.dots` the preview as before; `world.mark` (the light cross of the last stroke, as in Angry Poop 13.7) is kept per lie: it
  shows again when a hazard sends him back to the same spot.
- Events, on top of the engine's: `arrive`, `land`, `stroke { n, power }` (in place of `fire`; the launch is a fart), `rest`,
  `poof { x, y }` (leaving) and `pop { x, y }` (arriving), `splash { x, y }`, `far`, `lost`, `holed { strokes, par, diff, name }`,
  `dive`, `flag`. `stretch { pull }` stays (a straining sound). Drop the events nothing emits any more and list them in your report.

### camera
In `aim` the golfer sits about a third of the way in from the side the poo starts on, the ground about 68 % down, zoomed so about
1900 units are across when lying down (about 1300 upright); it follows the poo in flight, looking a little ahead of it, and settles on
the lie. `world.look()` (the eye button, `KeyV`) shows the whole hole and back. Dragging with two fingers / the right button and the
wheel look around as before. On `arrive` it starts on the cup for a second (so the player sees where he is going), then glides to the tee.

### debug (the course solver and the tests live on this)
```js
world.debug.fire(angle, power, { food: [] })               // as if dragged and released: angle of flight, power 0..1
world.debug.run(seconds) -> { settled, time }
world.debug.simulate(angle, power, { from: { x, y } | null, food: [] }) -> { end: { x, y }, holed, out: null | 'water' | 'far' | 'lost' | 'stuck', time, bounces }
   // one stroke played on a copy from `from` (default: the present lie): the world is unchanged afterwards. Fast: the solver calls it thousands of times
world.debug.place(x, y)                                    // put the golfer there, as a lie
world.debug.toilets(), world.debug.bodies(), world.debug.give(food)
```
`dev/game-test.mjs`: node tests for every rule in section 1 (use small hand-made holes in `js/game/devholes.js`, which the page can
also play with `?dev=<i>` before the real course exists). Write `dev/game-ready.txt` (one line: what is ready) when golf plays under
node with the API above; the COURSE agent is waiting for it.

## 6. The golfer (`js/figure/`, agent FIGURE)

The eight animals stay as they are. New: the poses of section 5 (`drop`, `land`, `bend`, `poop`, `dive`; keep `idle`, `watch`, `cheer`,
`wince`, `eat`; the slingshot poses `walk`, `squat`, `pull`, `fire` and the `grip` on the pouch can go) and `pop`.
- `bend` is the picture of this game: seen from the side, he stands with his back to the target, bent well over, bum up and out
  toward `aim` (it should follow `aim` through a good range: a flat drive, a high lob, straight up), tail or no tail as the animal has
  it, head turned to look back at the target, cheeks puffing and the body trembling more as `pull` goes to 1. Each animal shows its
  butt clearly: that is the joke, and the user asked for a pooping pose with the butt showing for every character.
- `poop`: a sharp jolt forward from the recoil, eyes wide, then relief. `dive`: a hop and headfirst down, feet last.
- Blend between poses; nothing may pop except `pop` itself, which the renderer does by scaling the quad.
- `figures.stills()` now needs only what the UI wants (`cheer` and `bend` of each animal for the title and the picker; say what you
  made); `figures.portrait(animal, px)` stays.
- `dev/figure-view.html`: every animal in every pose, with sliders for `aim` and `pull`. Look at all eight in `bend` at three angles.
- It must still cost what it did: one or two figures a frame.

## 7. The scene (`js/art/`, `js/render/`, agent SCENE)

- **New pictures**: `golf.flag.0/1`, `golf.tee`, `golf.pipe` as the catalog describes them, in clay like the rest. Take the slingshot
  and the claim flags out of the bake. The atlas cache has a new name already (`poogolf-art`); bump its version when the pictures change.
- **Water** (`world.fx.ponds`): a body of water sitting in the dip, drawn over the dirt and behind the things in play: a soft bright
  surface line that wobbles slowly, the water darker with depth, the bed showing through near the top, a little sky reflection, in the
  place's own colour (a garden pond, bath water with a few suds, washing-up water, sewer green). It should look like resin or gel on a
  clay model, not like a blue rectangle. Cheap: one pass over the ponds' boxes.
- **`pop`** on a figure: scale its quad about the feet (a quick squash-and-stretch as it goes from 0 to 1 is welcome).
- **Golf dressing, quiet**: the garden is the first place anyone sees. If the backdrops need a small lift to read as a course (a mown
  stripe in the crust, far hills, a few clay trees or pin flags in the far, soft layers), do it; nothing target-like in a backdrop, and
  the play must read on top. The other three places can stay as they are.
- Holes are up to 5600 x 1800 units: check the terrain texture and the backdrop tiling at that size, and at the upright phone shape.
- Everything else in the renderer stays (ENGINE.md section 8). `dev/render-view.html` should draw a made-up golf scene: a tee, a pond,
  a cup with its flag, a bending figure if the figure module gives one.

## 8. The front (`js/ui/`, `css/ui.css`, `js/audio/`, agent FRONT)

`createUI(app)` as before; `app` (from main) now gives:
```js
app.catalog, app.art (icons), app.figures (portraits, stills), app.world, app.toScreen(x, y) -> [sx, sy], app.view,
app.save = { seed, hole, animal, total: { holes, strokes, par }, aces, run, bestRun, bestNine, card: [{ n, par, strokes, gaveUp }] (newest last, up to 36), vol, quality },
app.golf = { hole: n, par, name, place, level } | null,        // the hole being played
app.play(),              // start or go on from the save
app.newCourse(),         // a new seed, hole 1, totals to zero (records stay). Ask "sure?" first if the course has holes on it
app.setAnimal(id), app.giveUp(), app.pause(bool), app.menu(), app.setVolume(bus, v), app.setQuality(q), app.saveNow()
```
The look since 2026-12-28 is the site's clay menu kit (`/menu/CLAY-UI.md`): `pf-` classes in the markup, and `css/ui.css` only places and sizes things.
Screens (`ui.show(screen, data)`): `loading`, `title`, `play`, `pause`, `card`, `how`, `settings`.
- **Title**: the name as a clay logo (a poo on a tee, a flag in a toilet; not an angry poo any more), one big button that says
  "Play" on a new save and "Hole 14: go on" otherwise, the golfer picker (eight portraits, name and one line about the poo), New course,
  Card, How to play, Settings. The score so far in a line.
- **Play HUD**, light and small (the user wants thin overlays on a phone): the hole number, its name and par; strokes on this hole;
  the running total against par; the distance to the cup; when the cup is off screen, an arrow at the edge pointing to it; the tray of
  three foods (tap or 1 2 3 to feed); the eye (look at the whole hole), pause. One line of words that says what just happened or what
  to do ("Drag back and let go", "In the water: play it again from here", "Too far: back to the tee"). "Move on" when
  `state.canGiveUp`. Nothing may sit where the drag usually starts.
- **A hole is over**: no screen in the way. A banner in the HUD for the two and a half seconds of the flush: the score's name large
  ("Flusher!"), "2 on a par 3", the total; `Hole in one` gets the full treatment. Then main asks for the wipe:
  `ui.wipe(true) -> Promise` covers the sheet with a swirl of water going down a drain in about 0.6 s (resolve by timer, not by
  `animationend`: a hidden tab never fires it), main swaps the hole, `ui.wipe(false)` opens on the new hole with its number, name and
  par shown large for a moment.
- **Card**: the last nine (or eighteen) holes as a golf card, pars and strokes, the totals, holes in one, runs, best nine. From the
  title, from pause, and offered for a few seconds after every ninth hole ("Next: the bathroom").
- **How to play**: one screen, pictures over words: drag back, let go; he goes where it lands; the toilet with the flag; water and too
  far. **Settings**: sound, quality.
- `ui.update(world, dt)`, `ui.overlay(ctx, world, view)` (the arrow to the cup, the distance, floating words), `ui.handle(events, world)`,
  `ui.key(e)`, `ui.resize()`, `ui.progress(f, label)` as before. Works with mouse and touch, lying down and upright.
- **Audio** (`audio.handle(events, world)`, `audio.music(scene, theme)` with scenes `title`, `level`, `card`): the stroke is a fart
  that grows with `power` (a squeak for a tap, a ripper for a full drive; several variants, never the same twice running), a strain on
  `stretch`, a pop for `poof` / `pop`, a whistle of wind while the poo is high, the plop and the flush (still the best sounds in the
  game), a splash, a sad slide-whistle for `far`, a rattle of the flag, a short fanfare for the score (brighter the better the score,
  a raspberry for `Call a plumber`), a clunk and a whoosh for the pipe. There are seventeen real fart recordings the user gave us in
  `pootoones/sounds/*.wav`: copy the ones you use into `poogolf/sounds/` (see `pootoones/js/sound/` for how that game loads and mixes
  them with synthesis) and mix them in for the strokes. **Nothing may click or pop**: render sounds offline and count sample steps over
  0.15 as before. Music: the place tunes that are here already (`songs/level-*.scraggle`, `title-poogolf.scraggle`, the two stings);
  no new songs needed. Take out the Poo Wars scene and what only it used.

## 9. Main (`js/main.js`, the main session)

Boots as before, then: reads the save (`localStorage['poogolf.save']`), `app.play()` builds `hole(save.seed, save.hole)` and the world
(`resume` from the save, `arrive: 'pop'` when there is a lie, `'pipe'` otherwise), saves after every `rest`, `poof`, hazard and food
change (`world.snapshot()`), and when `state.done`: adds the result to the card and the totals, saves, `ui.wipe(true)`, next hole with
`arrive: 'pipe'`, `ui.wipe(false)`. URL: `?manual` (`app.step(n)`), `?debug`, `?seed=`, `?hole=<n>` (jump there, nothing saved),
`?dev=<i>` (the world's dev holes), `?animal=`, `?mute`, `?q=0|1|2`, `?fresh` (ignore the save, save nothing).

## 10. Settled while building (the main session adds to this; newest last)

- **2026-12-27, from FIGURE (done):** `GOLF.butt.up` is now 72 (at 58 the wide animals sat on the ground). In `bend` and `poop` the
  figure takes its direction from `aim` itself. The visible bum is further along the flight line than `GOLF.butt` when he aims up
  (0 to 44 units, the elephant up to about 75): WORLD draws the poo behind the figure or hides it for those first units;
  `figures.spots[i].bum` is the bum's world position each frame. Timings for WORLD: `land` settles in about 0.6 s; hold `poop` at least
  0.9 s before `watch`; `dive` crouches until 0.16 s, hops, head down from 0.56 s (the world moves x, y across then down).
  `figures.stills()` gives `fig.<animal>.bend` and `fig.<animal>.cheer` only: SCENE's `figName` fallback must not ask for `.sit`.
  `figure/cast.js` `BACK` is used only by `game/warsim.js`.
- **2026-12-27, from SCENE (done):** the flag is drawn about 80 x 215 (anchor still the pole's foot): WORLD puts the foot inside the
  bowl (for `toilet.toilet` about x + 18, y + 22 from the toilet's middle), on layer 1, listed after the toilet, and swaps the two frames
  about 5 times a second. The tee goes at the feet (the mat hangs about 22 units below that line, the balls stand 21 above). The pipe's
  flange reaches about 85 units right of the mouth's middle and 170 above it. Ponds: `x0`, `x1` are where the bank meets the surface (the
  water fades out 8 to 24 units past them); `depth` runs from the surface to the lowest point of the dip (120 is assumed without it).
  Any `sling.*` or old `flag.*` sprite still drawn shows as a pink box. The renderer keeps a backdrop on the card when the next hole
  passes the same backdrop object.
- **2026-12-27, from FRONT (done):** `world.step()` must not lose what the pointer or `useFood` emitted since the last step (`stroke`,
  `gulp`, `stretch`): WORLD queues those for the next step. `state.poo = { x, y } | null` (the poo in flight) for the wind sound and the
  HUD. The gold nugget in golf is a free stroke: a stroke fed with it does not count (catalog text changed; coffee, gum and magnet
  texts no longer mention tricks or scoring). Main saves on a change of phase, strokes or tray as well as on events.
- **2026-12-27, the gimme (WORLD).** A poo that comes to rest right beside the cup, where the porcelain would jam the next one, is a
  gimme: he pops there, hops onto the bowl and uses it, for one more stroke. Event `gimme { x, y }` before the usual `holed`;
  `result.gimme = true`; `state.strokes`, `state.result` and `snapshot()` have the extra stroke the moment the poo stops (main banks
  then). `simulate()` returns `gimme` and `strokes` (2 for a gimme, 1 with a nugget). The zone depends on how high the porcelain stands
  over his feet (see `js/game/sim.js`), reaches about 175 to 190 units from `state.cup` beside a standing toilet, and is never through
  dirt or a block, nor from more than 75 below the toilet's foot. A gimme is never an ace. The course solver and the pars do not know
  about gimmes yet (pars may be a touch generous).
