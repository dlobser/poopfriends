# Angry Poop: the build contract

A slingshot game for poopfriends.com/angrypoop. A character waddles out, loads a poo into a slingshot, you pull back and let go.
The poo knocks towers over, hits creatures and flying things, and above all lands in toilets. Three ways to play:

- **Solo**: a campaign of levels that get more elaborate and perilous. A level is cleared when every goal toilet has a poo in it.
  Score decides how many toilet rolls (the stars, 0 to 3) it earns.
- **Take Turns** (2 players, one mouse or one touch screen): the same levels, players alternate shots, each shot scores for whoever fired it.
- **Poo Wars** (2 players, or 1 against the computer): an artillery duel. Two characters on a clay landscape that the poo digs holes in,
  wind, health bars, experience, and every level-up is a choice of three upgrade cards.

The user's words: "an angry birds clone but using poop, a character comes out, and you pull back a poo slingshot and A: knock over obstacles,
B: hit other creatures and flying things, C: land it in toilets for points, D: rack up a nice big score. The levels can become more elaborate
and perilous as you go - some toilets being situated such that the poops have to bounce in elaborate ways to actually make it in. In 2 player
mode - people take turns ... When you get a bonus you can use that to supercharge the poo - in similar ways as the other games. ... 2 player
mode could be like tank wars where you're flinging poo at each other over a landscape and leveling up / getting new kinds of poop variations
as you go."

**It is its own game.** It shares a genre with other slingshot games and nothing else: our own cast (the Poofighter animals), our own goals
(toilets), our own levels, look, sounds and words. Do not copy characters, levels, art, sounds or names from any existing game.

House style: everything is clay, photographed. Mid-century colours (teals, browns, plums, hot pink, bone white), cute and a bit disgusting,
for trouble-making twelve-year-olds. Characters are people in animal suits: big black eyes, a mouth, no nose, bendy rubber-hose limbs.
The poos are ANGRY: each has a furious little face.

## 0. Ground rules for every agent

- Plain ES modules, no build step, no libraries, no network requests except files under `angrypoop/`. WebGL2.
- **Your files only.** Each module has a folder (below). Touch nothing outside it except `angrypoop/dev/<module>-*` (test pages, node tests,
  notes). `js/core/catalog.js`, `js/main.js`, `index.html`, `css/app.css` and this file belong to the main session.
- **Never edit another game.** `poofighter/`, `poofighter-v1/`, `sketches/`, `claycraft/`, `poopainter/`, `music/` are read-only. If you want
  code from them, COPY it into your folder and adapt it (say in a comment where it came from). No imports across games. The one exception is
  the audio module, which may fetch files from `/music/` at run time exactly as `sketches/flushed/climb/music.js` does.
- **The user may open the page at any time.** Never leave a module that fails to import. Build in a side copy (`x.next.js`) if a change takes
  more than one save, then swap. Delete side copies and temp files when you finish.
- The page must still load when another module is missing or throws: defend your inputs (a sprite name you do not know, a missing field).
- Pure logic (`phys`, `game`, `levels`) must run under node with no DOM: no `window`, `document`, `performance` without a guard.
- Test what you claim. Node tests for logic; for anything on screen, open the real page in your own browser tab
  (dev server: `http://127.0.0.1:8377/angrypoop/`, already running, never start or stop it; `tabs_create`, set 1280x720, close your tab when done).
  A hidden tab barely runs requestAnimationFrame: use `?manual` and `app.step(n)`. Scripted loops must finish in under about 25 seconds a call.
- Your final report: what works (with the numbers you measured), what you did not verify, anything you changed that the contract did not ask
  for, and every request you have of another module. Plain words, no cheerleading. If something does not work, say so.
- Performance target: the user's laptop has Intel UHD graphics. A frame (2 physics steps + draw) under 12 ms with 150 bodies.

## 1. Coordinates and time

World units: 1 unit = 1 px on a 1600 x 900 sheet at zoom 1. x right, **y down**. Angles: radians, positive clockwise on screen.
A level is `W` x `H` units (W 2400 to 5200, H 900 to 2000), origin top left. Gravity `PHYS.g` (1400). Physics runs at 120 Hz; `main` calls
`world.step(1/60)` and the world takes two physics steps. Everything is deterministic for a given level, seed and input.

## 2. Files and owners

```
angrypoop/
  index.html, css/app.css, js/main.js, js/core/catalog.js, CONTRACT.md     main session
  js/phys/      index.js -> createPhys            agent PHYS
  js/game/      index.js -> createWorld           agent WORLD
  js/levels/    index.js -> LEVELS, warsMap       agent LEVELS
  js/art/       index.js -> bakeArt               agent ART
  js/figure/    index.js -> createFigures         agent FIGURE
  js/render/    index.js -> createRenderer        agent RENDER
  js/audio/     index.js -> createAudio           agent AUDIO
  js/ui/        index.js -> createUI, css/ui.css  agent UI
  dev/          <module>-* test pages, node tests, notes
```

`js/core/catalog.js` is the list of everything that exists: animals and their poo, supercharges, block materials and shapes, statics,
toilets (with their exact collision boxes), creatures, gadgets, themes, scores, Poo Wars numbers, and `SPRITES`, the name of every picture.
Read it before anything else. If you need a number that is not there, put it in your own module and say so in your report.

## 3. phys: the rigid-body engine (`js/phys/index.js`)

A small 2D engine in the manner of Box2D-lite: convex polygons, boxes and circles, static chains of segments, sequential impulses with warm
starting, friction and restitution, sleeping. Pure JS, no allocation in the step once warm.

```js
createPhys({ gravity = 1400, iterations = 10, positionIterations = 4, sleep = true }) -> phys
phys.addBody(def) -> body
  def: { shape: 'circle' | 'box' | 'poly', r, w, h, pts: [[x, y], ...]   (convex, clockwise on screen, about the origin),
         x, y, a = 0, vx = 0, vy = 0, av = 0,
         type: 'dynamic' | 'static' | 'kinematic', density = 1, friction = 0.5, restitution = 0.1,
         sensor = false, bullet = false, fixedRotation = false, gravityScale = 1, linearDamping = 0, angularDamping = 0,
         cat = 1, mask = 0xffff (collide when (a.cat & b.mask) && (b.cat & a.mask)), user = null }
  body: { id, shape, r, w, h, pts, x, y, a, vx, vy, av, mass, invMass, inertia, type, sensor, bullet, friction, restitution,
          gravityScale, cat, mask, asleep, alive, user }       // x, y, a, vx, vy, av may be written between steps; call phys.wake(body) after
phys.removeBody(body)                 // safe at any time outside step()
phys.addChain(points, { friction = 0.6, restitution = 0.1, loop = false, cat, mask, user }) -> chain     // static two-sided segments; smooth at the joints (no snagging on inner vertices)
phys.removeChain(chain)
phys.addJoint({ type: 'hinge', a, b = null (the world), x, y, min, max (optional limits, radians, relative), motorSpeed, maxTorque }) -> joint
phys.addJoint({ type: 'rope', a, b = null, ax, ay, bx, by (world points at creation), length }) -> joint      // may not get longer than length
phys.addJoint({ type: 'weld', a, b, x, y }) -> joint       // glued together (the cow pat); breakForce optional
phys.removeJoint(joint)
phys.step(dt)                         // one step; the game calls it with 1/120
phys.contacts, phys.contactN          // filled by step: { a, b (body or chain), x, y, nx, ny (from a to b), impulse (normal, this step), began (true the first step they touch), speed (closing speed along the normal when it began) }
                                      // sensors appear here too with impulse 0. Reused objects: read them before the next step.
phys.applyImpulse(body, ix, iy, px, py)      // at a world point (default the centre); wakes it
phys.wake(body), phys.sleepAll()
phys.query(x0, y0, x1, y1, out = []) -> out      // bodies whose box overlaps
phys.pointBody(x, y) -> body | null
phys.raycast(x0, y0, x1, y1, mask = 0xffff) -> { body | chain, x, y, nx, ny, t } | null
phys.bodies (array), phys.stats { bodies, awake, contacts, ms }
```

Must hold, with node tests in `dev/phys-test.mjs`:
- a pyramid of 21 `plank`-sized boxes and a tower of 12 `square` boxes stand still for 20 s (no drift over 2 units, all asleep by 4 s);
- a circle of r 18 flying at 2400 u/s does not pass through a 24-thick static box, a 16-thick dynamic box, or a chain (`bullet: true`);
- restitution 0.85 ball dropped from 400 returns to at least 60% and at most 90% of the height; restitution > 1 gains height;
- a box slides down a 30 degree chain with friction 0.3 and stays on one of 0.7; circles roll, boxes do not;
- hinge with limits, rope and weld hold under load; 150 bodies in a heap: a step under 1.2 ms on a normal laptop, measured in node;
- determinism: the same script twice gives the same positions to the last bit.

## 4. game: the rules (`js/game/index.js`)

```js
createWorld({ level, mode: 'solo' | 'turns' | 'wars', players: [{ animal, name, cpu: 0 | 1 | 2 | 3 }, ...], seed = 1, held = [] }) -> world
world.step(dt)                           // dt = 1/60
world.pointer(kind, x, y, info)          // kind 'down' | 'move' | 'up' | 'cancel'; x, y in WORLD units; info { id, button, touch }
world.wheel(deltaY, x, y)                // zoom about a world point
world.key(code, down)                    // KeyboardEvent.code; see Input
world.useFood(slot)                      // feed held supercharge `slot` (0..2) to the shooter of the turn; returns true if eaten
world.pickCard(i)                        // Poo Wars, phase 'cards': take card i of world.state.cards
world.cam = { x, y, zoom }               // centre of the view in world units; zoom 1 = 1600 units wide. The world moves it (and smooths it).
world.W, world.H, world.theme, world.mode, world.level
world.items, world.itemN                 // the draw list, see below
world.fx                                 // { bands, dots, parts, partN, texts } see below
world.figures                            // [{ id: animal, x, y (feet), face: 1 | -1, pose, poseT, pull (0..1), aim (radians), mood, scale, player }]
world.terrain                            // { w, h (cells), cell, data: Uint8Array (density, row-major), version (bumps on every change), dirty: { x0, y0, x1, y1 } cells changed since the renderer last cleared it (the renderer sets it to null) }
world.events                             // what happened in the last step(); the array is emptied at the start of step(). See Events.
world.state                              // see below
world.debug                              // for tests and the level solver, see below
```

### The flow of a shot (solo and Take Turns)
`intro` (camera sweeps the level, 2 s, any input skips) -> `walk` (the next shooter of `state.queue` waddles out to the slingshot,
squats and loads a poo into the pouch) -> `aim` (waiting for a pull; the held food may be fed now) -> `pull` (pointer down within reach of
the pouch, drag back; the band stretches up to `PHYS.maxPull`; a dotted preview of the first part of the path; release under 20 units
cancels) -> `flight` (one trick on tap / click / Space, twice with coffee; the camera follows) -> `settle` (the poo has stopped, burst
or left the level, and everything has come to rest or 6 s have passed) -> next shooter, or `won` (every goal toilet used: spare
shooters are counted off for points one by one) or `lost` (queue empty, toilets left). Launch speed runs from `PHYS.minLaunch` to
`PHYS.maxLaunch` with the length of the pull.

The shooter stays by the slingshot, watching, until the next one comes: cheers when a toilet is hit, winces at a miss.

### What scores
- Breaking a block: its material's score. Knocks are measured from contact impulse; a block shows damage (`dmg` 0..1) before it breaks
  into `chunk` pieces. Glass shatters at once; iron and rubber never break.
- A creature knocked out: its points. Bubbles carrying food give the food to the shooter's tray (three places; a fourth is turned to points).
  Food lying or floating in the level is collected by touching it with poo or by knocking something into it.
- **A toilet**: a poo (or a piece of one) whose middle enters the `sensor` box has landed: `points x (1 + bounces, at most 5)`, plus
  `swish` if it touched no part of that toilet first; a splash, a flush, the lid drops and the toilet is `used`. Pieces arriving while it
  flushes (1.2 s) score `extraPlop`. A bounce is a contact with something other than the toilet itself, counted once per thing.
- Scores within `comboWindow` of each other chain, each link worth `comboStep` more, to x2.
- Every score is an event with a place, so the screen can show the number there.

### Supercharges
Collected into `state.held[player]` (at most three). In `aim`, `useFood(slot)` feeds one to the shooter (gulp), up to two a shot; the poo
shows it (tint, glow, a trail). What each does is in `catalog.FOOD`; make each clearly visible and clearly useful.

### Take Turns
Two players alternate. Each has the level's queue to themselves (so twice the shots), their own score and tray; a used toilet carries the
flag of whoever used it. The level ends when every goal toilet is used or both queues are empty. `state.winner` is 0, 1 or -1 (a draw).

### Poo Wars
`level` is a wars map (see levels). Two figures stand on the dirt, each with a small slingshot planted next to them. Turns alternate:
optional shuffle (A / D or the on-screen arrows, up to `WARS.walk` units a turn), then pull and fire as above; the wind (`state.wind`,
shown on screen) changes each turn. A poo that hits ground or a figure bursts: damage falls off from `WARS.direct` at a direct hit through
`WARS.blast` within `WARS.blastR`, a crater of `WARS.craterR` is dug out of the terrain, and loose blocks are thrown. Figures stand on the
dirt and fall when it goes; falling out of the bottom, or 0 health, loses the round. Toilets on the map heal 25 and give experience;
creatures and floating food give experience and a one-shot supercharge. Experience (`state.xp[p]`, thresholds `WARS.xp`) -> at a level-up
the phase becomes `cards` before that player's next shot: `state.cards` holds three different supercharge ids, `pickCard(i)` takes one for
the rest of the match (`state.perks[p][id]` = 1..3, each level stronger; `catalog.FOOD[id].wars` says what it does). First to win two
rounds (`WARS.rounds` = best of three) wins the match; perks carry over between rounds. `players[i].cpu > 0` is played by the computer:
it searches shots with `debug.simulate` and adds error by level (1 clumsy, 3 sharp); it must wait about a second so its turn can be seen.

### state
```js
{ phase: 'intro' | 'walk' | 'aim' | 'pull' | 'flight' | 'settle' | 'cards' | 'won' | 'lost' | 'over',     // 'over': Take Turns or Poo Wars has finished
  turn: 0 | 1, shot: n, time,
  queue: [[animal ids left], [..]], shooter: animal id | null,
  score: [n, n], combo: n, held: [[food ids], [..]], fed: [food ids for this shot],
  toilets: { total, used }, stars: 0..3 (solo; from level.rolls), best: n,
  trick: { ready: bool, left: n }, canSkip: bool,
  winner: -1 | 0 | 1 | null,
  // Poo Wars
  hp: [n, n], xp: [n, n], rank: [n, n], perks: [{}, {}], cards: [ids] | null, wind: n, round: n, rounds: [wins, wins], walkLeft: n }
```

### The draw list
`world.items[i]` for `i < world.itemN`, objects reused between frames, drawn in order of `layer`, then of position in the list:
```js
{ s: 'b.wood.plank',     // a name from catalog.SPRITES, or 'fig.<animal>.<pose>' for a still of a character (the queue waiting in line)
  x, y, a,               // middle of the sprite, world units; angle
  k: 1,                  // uniform scale
  fx: 1,                 // -1 mirrors it
  al: 1,                 // opacity
  tint: 0,               // 0, or 0xRRGGBB multiplied in (poo colours, white splats and puffs)
  dmg: 0,                // 0..1: cracks
  glow: 0,               // 0..1: lit from inside (supercharged poo, a toilet about to flush)
  layer: 1 }             // 0 behind (props, splats on the wall), 1 the world, 2 poo and what flies, 3 in front (toilet fronts, the sling's near arm), 4 effects
```
The live characters (`world.figures`) are drawn by the renderer between layers 1 and 2 from the figure module's picture.

`world.fx`:
- `bands`: `[{ x0, y0, x1, y1, w, color: 0xRRGGBB }]` the slingshot's rubber, strings of balloons, ropes;
- `dots`: `{ n, xy: Float32Array }` the dotted preview of the path;
- `parts`, `partN`: particles, reused objects `{ s, x, y, a, k, al, tint, layer }` (droplets, puffs, chunks, splashes); up to 600;
- `texts`: `[{ x, y, text, kind: 'score' | 'combo' | 'toilet' | 'trick' | 'damage' | 'heal', t (0..1 of its life), player }]` for the UI to draw.

### Events (`world.events[i] = { type, x, y, ... }`)
`walk`, `squat`, `load`, `stretch { pull }` (while it changes), `fire { power 0..1, animal }`, `trick { id }`, `bounce { speed, material }`,
`hit { speed, material, damage }`, `break { material }`, `crumble`, `splat { size }`, `critter { id, points }`, `food { id }`, `gulp { id }`,
`plop { toilet, points, bounces, swish }`, `flush`, `lid`, `explode { radius }`, `fan`, `pipe`, `combo { n }`, `score { points, player }`,
`shooterOut`, `won { stars }`, `lost`, `turn { player }`, `crater { radius }`, `hurt { player, damage }`, `heal { player }`, `levelup { player }`,
`card { player, id }`, `roundover { winner }`, `over { winner }`, `cheer`, `groan`, `wind`.

### Input (the world decides what a press means)
Pointer down within 110 units of the pouch in `aim` starts the pull (in Poo Wars: of the pouch of the player whose turn it is).
Pointer down anywhere in `flight` is the trick (for `flap`, toward that point). Otherwise a drag pans the camera and the wheel zooms
(limits: the whole level in view at most, zoom 1.6 at least). Keys: `Space` trick / skip, `KeyR` retry (main handles), `ArrowLeft/Right/Up/Down`
pan, `Digit1..3` feed food, `KeyA` / `KeyD` shuffle in Poo Wars, `Equal` / `Minus` zoom.

### debug (also what the level solver and the computer player use)
```js
world.debug.fire(angle, power, { trickAt: seconds | null, trickX, trickY, food: [] })    // as if pulled and released: angle of flight (radians, 0 = right, negative = up), power 0..1
world.debug.run(seconds)                  // step until settled or the time is up -> { settled, time }
world.debug.simulate(angle, power, opts) -> { plops: [toilet index], score, hits, end: { x, y }, time, damage }     // on a copy or with full restore: the world is unchanged afterwards
world.debug.give(food), world.debug.setQueue([...]), world.debug.bodies(), world.debug.toilets()
```

Node tests in `dev/game-test.mjs`. Ship three small levels of your own in `js/game/devlevels.js` so the game can be played before the real
levels arrive: one flat with a toilet and a tower, one with a bouncer shot, one wars map.

## 5. levels (`js/levels/index.js`)

```js
export const LEVELS = [ level, ... ]              // the solo campaign, in order: at least 16, in four places (catalog.THEMES)
export function warsMap(seed, theme) -> level     // a new Poo Wars landscape each time
export function check(level) -> [problems]        // overlaps, things in the air, toilets nothing can reach
```
A level:
```js
{ id: 'bathroom-3', name: 'Second Floor', theme: 'bathroom', W: 3200, H: 1200,
  ground: [[0, 1060], [900, 1060], [1300, 980], ...],        // the top of the dirt from x = 0 to x = W; filled below
  lumps: [[[x, y], ...], ...],                               // more dirt: closed polygons (overhangs, islands, walls)
  holes: [[[x, y], ...], ...],                               // dirt taken out again (caves, tunnels)
  sling: { x: 420, y: 880 },                                 // where the pouch rests; the fork stands on the ground below it
  queue: ['rabbit', 'rabbit', 'wombat'],
  blocks: [{ m: 'wood', s: 'plank', x, y, a }],              // middles; they must rest where they are put
  statics: [{ s: 'shelf320', x, y, a }],
  toilets: [{ t: 'toilet', x, y, face: 1, a: 0, goal: true, lid: false, on: gadgetIndex (rides a mover) | null, hang: { x, y } (swings on a rope from there) | null }],
  critters: [{ t: 'bat', x, y, x2, y2 (the other end of its beat), food: 'chili' (in a bubble) | null }],
  food: [{ id: 'gum', x, y }],
  gadgets: [{ t: 'bouncer', x, y, a }, { t: 'fan', x, y, a }, { t: 'pipe', x, y, a, x2, y2, a2 }, { t: 'spinner', x, y, speed },
            { t: 'mover', x, y, x2, y2 }, { t: 'seesaw', x, y }, { t: 'beans', x, y }, { t: 'lever', x, y, gate: gadgetIndex }, { t: 'gate', x, y, a },
            { t: 'balloon', x, y, holds: { kind: 'block' | 'toilet' | 'food', index } }],
  rolls: [8000, 14000, 21000],                               // score for one, two, three toilet rolls
  hint: 'Bounce it off the pink pad.',
  // Poo Wars maps add:
  spawns: [{ x, y }, { x, y }] }
```
The campaign teaches one idea at a time and gets elaborate: straight lobs; towers to topple onto things; lids; bounces off pads and walls;
fans; pipes; moving and hanging toilets; chain reactions (beans, levers, balloons); late levels where a toilet needs two or three bounces.
Every level must be proved clearable by a solver in `dev/levels-solve.mjs` that searches shots with `world.debug.simulate`, and its `rolls`
set from what the solver finds (one roll: clear it; three: a very good run). `dev/levels-view.html?i=<n>` shows a level as outlines.
Until the real world exists, build against the contract and say plainly what has and has not been run.

## 6. art (`js/art/index.js`)

Every sprite in `catalog.SPRITES`, sculpted in clay and baked once at load, unlit, with relief, the way `sketches/flushed/climb/sprites.js`
does it (copy and adapt its machinery: signed-distance lumps, ray-marched, albedo + normal + height; kept in IndexedDB between visits).
```js
bakeArt({ progress(fraction, label), cache = true }) -> Promise<{
  atlas: { albedo: ImageData, relief: ImageData },         // relief: normal in rgb (the renderer turns it with the sprite), height in a
  frames: { [name]: { x, y, w, h, ax, ay, s } },           // px in the atlas; ax, ay the anchor (the middle of the physical shape); s: world units per atlas px (1 unless it says so)
  icons: { [name]: canvas },                               // finished, lit 96 x 96 pictures for the UI: every food, every poo, 'star', 'toilet'
  backdrop(theme) -> Promise<{ layers: [{ canvas, depth (0 the far wall .. 1 just behind play), y (units from the level's bottom), tile: bool }], sky: [top, bottom] }>
}>
```
- A sprite's outline must match its physical shape in the catalog (a `plank` is 160 x 24 with slightly soft corners; a toilet's bowl is
  where its boxes say). `toilet.<id>.front` is only the near wall of the bowl and the rim, drawn over the poo so it drops inside.
- Blocks should read as bathroom, kitchen and garden things where the outline allows (a cardboard ball is a toilet roll, a glass plank a
  shelf, a soap square a bar of soap with a stamp) but never at the cost of reading the material at a glance.
- The poos: `poo.<animal>` in the catalog's colour and size, facing right, furious face. White sprites (`splat`, `drop`, `puff`, `water`) are tinted.
- Backdrops: per theme two or three wide layers, lit and finished (baked with a light, as `poofighter/js/look/clay.js` does), the far ones
  softly out of focus (the user loves depth of field), tileable sideways, quiet enough that the play reads on top.
- `dev/art-view.html` shows every sprite on a grid with its physical outline over it, and each backdrop. Total bake under 15 s cold on
  integrated graphics, under 0.5 s from the cache; the atlas no larger than 4096 x 4096.

## 7. figure (`js/figure/index.js`)

The cast, live: modelled in clay and ray-marched every frame like Poofighter's fighters (copy from `poofighter/js/clay/` and
`poofighter/js/art/poses.js`; `sketches/flushed/climb/live.js` shows the same idea feeding an atlas).
```js
createFigures(gl) -> figures                      // on the renderer's own WebGL2 context
figures.update(list, time, dt)                    // list = world.figures (0 to 2 of them): march them into a texture
figures.tex                                       // WebGLTexture, premultiplied, lit; null if there is nothing to draw
figures.quads                                     // [{ x, y, w, h (world units, the box to draw, y down), u0, v0, u1, v1 }] one per figure, same order
figures.stills() -> Promise<{ canvas, frames: { 'fig.<animal>.<pose>': { x, y, w, h, ax, ay, s } } }>     // lit stills for the waiting queue: poses 'sit', 'cheer'
figures.portrait(animal, px) -> canvas            // for menus
figures.ok, figures.stats
```
A figure is about 150 units tall (elephant 185, rabbit 135). Poses (`world.figures[i].pose`, with `poseT` seconds in it):
`walk` (waddling in), `squat` (straining over the pouch, the poo arrives), `idle`, `pull` (both hands on the pouch, leaning back;
`pull` 0..1 is how far, `aim` which way: the whole body follows), `fire` (the snap forward), `watch` (hand over the eyes), `cheer`, `wince`,
`hurt`, `eat` (a supercharge goes in), `fall`, `lose`. Blend between poses; nothing may pop. If the context cannot do it, `ok` is false and
the renderer falls back to the stills.

## 8. render (`js/render/index.js`)

```js
createRenderer(canvas, { art, figures: (gl) => figures | null, quality }) -> renderer        // WebGL2 on `canvas`; calls the figures factory with its own gl
renderer.setLevel(world, backdrop)                // new level: theme, size, terrain, backdrop layers
renderer.draw(world, time, dt)                    // reads world.cam, items, fx, figures, terrain
renderer.setStills(stills)                        // the figure module's lit stills ('fig.*' sprites)
renderer.setQuality(0 | 1 | 2), renderer.stats { ms, draws, sprites }, renderer.figures
```
What is on screen, back to front: sky gradient; backdrop layers with parallax by depth; the wall's shadow of everything in play (soft, down
and to the right, only where the theme has a wall); layer 0; the dirt; layer 1; the live figures; layer 2; layer 3; particles; bands and dots.
- **The dirt** is `world.terrain`, a density grid uploaded as a texture (re-upload only `dirty`): drawn as clay with a soft rounded edge,
  relief shading from its gradient, the theme's `dirt` colour with thumb marks, and `crust` as icing along every upward-facing edge.
  Holes dug in Poo Wars show a darker inside. It must look like the same stuff as the sprites.
- **Sprites** are unlit albedo + relief: light them every frame with one key light from the upper left (the theme's `key` colour), ambient
  from the sky and the ground, a soft rim; the normal turns with the sprite. `dmg` draws cracks (procedural, deeper with damage).
  `glow` lights it from inside. `tint` multiplies. Unknown name: a pink placeholder box, never an error.
- Contact shadows on the dirt under things; a wet shine on poo.
- Bands as soft clay ropes; dots as small white pips; particles batched.
- The camera is `world.cam`; the sheet is 16:9 at any size. Depth of field: far backdrop layers are already soft; add a slight blur to
  layer 0 if it is cheap.
- `dev/render-view.html` draws a made-up scene (no world needed) so it can be judged alone; budget 6 ms a frame at 1280 x 720 on integrated graphics.

## 9. audio (`js/audio/index.js`)

```js
createAudio() -> audio
audio.unlock()                                    // first key or click
audio.handle(events, world)                       // every frame: world.events
audio.music(scene, theme)                         // 'title' | 'level' | 'wars' | 'won' | 'lost' ; theme = a catalog theme
audio.setVolume('music' | 'fx', 0..1), audio.volumes, audio.stats
```
- Effects for every event in section 4, synthesised (see `poofighter/js/audio/` and `sketches/flushed/climb/audio.js`; copy what you need).
  The rubber stretch follows the pull; the launch is a wet twang; every material has its own knock and break; the plop, then the flush,
  is the best sound in the game. Stereo by where it happened on screen.
- **Nothing may click or pop.** The user reads any crackle as a fault. Render each sound offline and count sample steps over 0.15.
- Music: the user's direction, after rejecting earlier attempts in Flushed: "more nostalgia, a little more uplift, and charm ... music for
  an adventure". Not pentatonic ("overly asian sounding"), not funk or jazz ("downbeat ... music for the alleyway"). Bright, tuneful,
  bouncy, a little silly. The user asked that music come from the site's own tool (`/music/`, the Scraggle Band): see how
  `sketches/flushed/climb/music.js` and `dev/audio-make-themes.mjs` make and play `.scraggle` songs, and do the same here with new tunes in
  `angrypoop/songs/`. At least: a title tune, two level tunes, a Poo Wars tune, short stings for won and lost.
- `dev/audio-test.html` plays every sound and tune from buttons.

## 10. ui (`js/ui/index.js`, `css/ui.css`)

```js
createUI(app) -> ui                               // builds into #ui (DOM), sized in --u (CSS px per world unit)
ui.show(screen, data)                             // 'loading' | 'title' | 'levels' | 'setup' (2 players: pick animals, Take Turns or Poo Wars, computer or not) | 'play' | 'pause' | 'result' | 'how' | 'settings'
ui.update(world, dt)                              // every frame in play: the HUD
ui.overlay(ctx, world, view)                      // every frame: world.fx.texts, health bars over heads, the wind, whose turn, drawn on the 2D overlay canvas
ui.progress(fraction, label)                      // while loading
```
`app` (from main) gives: `app.catalog`, `app.art` (icons), `app.figures` (portraits), `app.save` (`{ levels: { [id]: { stars, best } }, vol, quality }`,
`app.saveNow()`), `app.start({ mode, index | level, players })`, `app.retry()`, `app.next()`, `app.menu()`, `app.pause(bool)`,
`app.world`, `app.toScreen(x, y) -> [sx, sy]` (sheet units), `app.levels` (the campaign).
- Title: the name "Angry Poop" as a clay-coloured logo with a furious poo, three big buttons (Play, Take Turns, Poo Wars), How to play, Sound.
- Levels: a map of the campaign by place, rolls earned on each, the next one unlocked when the one before is cleared (`?unlock` opens all).
- Play HUD: score (both in two-player), toilets left, the tray of three supercharges (click or 1 2 3 to feed; shows what each does),
  the trick's name and when it is ready, retry, pause, zoom. In Poo Wars: health, experience bar and rank, perks owned, wind, the
  three-card choice. Whose turn it is must be unmistakable, and "pass the mouse" between turns.
- Result: rolls earned (0 to 3), score, best, next / again / levels. In two-player: who won.
- How to play: one screen, pictures over words.
- Works with mouse and with touch (big targets; nothing depends on hover). The user said of Poofighter: "it's not always clear exactly
  what i can do and when": at every moment the screen should say what to do next, in a few words.
- House look: see `poofighter/css/ui.css` and Flushed's `index.html` (copy what you need). `dev/ui-view.html` shows each screen with made-up data.

## 11. main (`js/main.js`, the main session)

Loads the modules (a missing one is replaced by a stand-in), shows loading, runs the loop (fixed 1/60 steps), turns pointer and wheel into
world coordinates, saves progress (`localStorage['angrypoop.save']`), and owns the app object.
URL: `?manual` (no loop: `app.step(n)`), `?start=<n>` (straight into campaign level n), `?mode=turns|wars`, `?dev` (the world's dev levels),
`?unlock`, `?seed=`, `?mute`, `?q=0|1|2`.
`window.app`: `{ world, renderer, audio, ui, art, figures, levels, step(n), start(opts), bench(n), toWorld(sx, sy), toScreen(x, y) }`.

## 12. Settled while building (the main session adds to this; newest last)

- `world.state.done`: false while the end of a level is still playing out, true once nothing more will change. main shows the result
  when the phase is won / lost / over and `done` is true (it stops waiting after 12 s).
- `js/game/devlevels.js` exports `DEVLEVELS`. `?dev=<n>` starts one; a level with `spawns` starts as Poo Wars.
- Events stay in `world.events` until the start of the next `step()`; main hands the same array to audio (`audio.handle`) and to the UI
  (`ui.handle(events, world)`, optional).
- `ui.overlay(ctx, world, view)`: the context arrives cleared and scaled to sheet units (1600 x 900). `ui.key(event)` (optional) returns
  true if it used the key. `ui.show('play', { mode, index, level, players, seed, theme })`,
  `ui.show('result', { mode, level, index, state, phase, won, score, stars, winner, hasNext, best, isBest })`.
- `app.save.levels[level.id] = { stars, best, cleared }`; `app.setVolume(bus, v)`, `app.setQuality(q)`, `app.menu(screen)`, `app.play`, `app.result`.
- Until the renderer exists (and with `?render=debug`) main draws the draw list as outlines on the 2D canvas.
- Catalog changed on WORLD's measurements: `PHYS.maxLaunch` 2300 (2000 did not carry across a wide level), `GADGETS.fan.push` 2600.
- Poo Wars: `world.figures` always holds both players. A new round emits `newround` (main then calls `renderer.setLevel` again so old
  craters stop reading as fresh). Bands may carry `layer` (the renderer then draws them inside that layer); particles carry `layer` too.

## 13. Round 2 (2026-12-27): the user played it, and asked for changes

The user's words: "angry poop is pretty good. changes: I want to be able to click and drag from anywhere. It needs to work vertically on
a phone. In the original version - you couldn't see the toilets, you could scroll over to see the level, but the camera was much more
focused on the slingshot at the beginning, then the camera would move along with the poop toward the toilet. When a powerup first appears,
make sure it's clear that you can eat it. I need a secret menu or option that will unlock all the levels so i can test them all."

Where this section disagrees with an earlier one, this section wins. Owners are as in section 2; main has already done its part.

### 13.1 The view is live (everybody)
- `catalog.VIEW` is no longer frozen and no longer always 1600 x 900. main sets it in `layout()`:
  **lying down** (window not much taller than wide): `{ w: 1600, h: 900 }`, as before, fitted in the window;
  **upright** (window taller than 1.15 x its width): `{ w: 900, h: 1035..2000 }`, `h = 900 * window height / window width` (a phone: about 1950).
  Read `VIEW.w` / `VIEW.h` at the moment you need them. Never copy them into a constant, never write 1600 or 900 for the view.
- `app.view = { left, top, width, height, scale, dpr, upright }`; `<html class="is-upright">` when upright; `--u` is CSS px per sheet unit
  as before (a phone upright: about 0.43, the same as that phone lying down). "Turn me sideways" and `app.setSideways` are gone.
- When the shape changes main sets the GL canvas to `VIEW * [0.6, 0.8, 1][quality]` pixels and then calls `renderer.resize()` and
  `world.resize()` if they exist, then `ui.resize()` as always. It can happen in the middle of a level (somebody turns the phone).
- The 2D overlay context still arrives in sheet units: now `VIEW.w x VIEW.h`.

### 13.2 Input (main -> world)
- `world.pointer(kind, x, y, info)`: `info` now also has `sx, sy`, the pointer **on the sheet, in sheet units**. They do not change when
  the camera moves. (`x, y` are still world units through the camera at that instant.) Tests that give no `sx/sy` must keep working.
- **Pull from anywhere.** In `aim`, a left press or a finger anywhere on the field starts the pull. The poo follows how far the pointer has
  moved on the sheet since the press (`sx, sy`), for a mouse exactly as for a finger; it never jumps to the pointer. Nothing about the
  shot may depend on where the press began. Because the pull no longer hangs on world coordinates, the camera may move during a pull.
  A full pull should be comfortable on every screen: not more than about a third of the sheet's short side, not less than 75 CSS px
  (`info.px` = CSS px per sheet unit). A press let go without really moving is not a shot. Power and angle for a given pouch offset stay
  exactly as they are (`20 + 170 * p` world units of pouch offset): the levels and the computer player are proved against that.
- `world.pull` is `null` or `{ len, power, angle, ... }`; main reads `pull.len` (world units of stretch): under 14 a second finger
  cancels the pull and becomes looking around; over that the second finger is ignored.
- Looking around: `world.pan(dx, dy)` (world units; main calls it for a two-finger slide), `world.wheel(deltaY, x, y)` as before (wheel and
  pinch), arrow keys as before, and a mouse drag with the right or middle button (`info.button` 2 or 1) pans. In phases other than
  `aim` / `pull` a one-finger or left drag still pans, and a tap is still the trick / skip.
- `world.look(on?)` toggles the overview (the whole level in view); `world.state.look` says whether it is on. The UI has a button for it,
  `KeyV` does it too. Starting a pull or firing ends it.

### 13.3 The camera (world)
- **At aim it sits close on the slingshot**, so that the far toilets are NOT in view: lying down about 1300 to 1500 world units across
  (sling about a quarter in from its own side); upright about 1000 to 1150 across. Whoever is at the sling, the queue behind and the
  first stretch of the flight path must read well.
- **Intro** as now: it opens on the goal toilets and travels back to the sling, long enough to read the level.
- **In flight it goes with the poo** toward the toilets, as now, and comes back to the sling for the next shot.
- A view the player moved by hand stays put until the next pull or shot.
- **Upright the view is far taller than the level.** The camera may then show open air above `y = 0` and ground below `y = H`: put the
  ground line at the sling about 70% of the way down the sheet, so the bottom quarter is dirt (the UI puts the tray and the words
  there) and the air above is where the arcs go. Lying down it must not show below `H` (as now). Sideways it stays inside `0..W`.
- Poo Wars: keep both players in the aim view only while that needs no less than zoom 0.5; otherwise (and upright always) frame the
  one whose turn it is like a solo sling, and go with the shot.

### 13.4 render
- Any `VIEW`, any canvas shape; `renderer.resize()` (or simply look at `canvas.width / height` and `VIEW` every frame).
- Outside the level: above `y = 0` the backdrop's sky / wall simply goes on up (no seam, no stretched smear; up to 2500 units above);
  below `y = H` it is solid dirt of the theme, lit and textured like the dirt in the level (up to 800 units below).
- Nothing may assume 16:9: the shadow mask, the backdrop layers' parallax, depth of field, figures' sharpness.

### 13.5 ui
- **Upright layouts for everything** (`.is-upright`, sheet 900 wide x `VIEW.h` 1035..2000): title, levels, setup, how, settings, pause,
  result, cards, and the HUD. A phone held upright is one-handed: big targets low down, in reach of a thumb. The bottom quarter of the
  field is dirt there (13.3): the tray and the words about what to do belong in it; score, toilets left, pause and retry at the top.
  Lying down nothing changes except what is listed here.
- Remove what belonged to "turn me sideways" (the wiring to `#turnbtn`, the `is-tall` pause, locking the screen to landscape).
- **Look button** in the HUD (`world.look()`, lit while `state.look`), and say in a few words how to look around (two fingers / right drag).
  The teaching words for the pull must match the new rule: drag anywhere.
- **A new power-up must be unmistakably edible.** The first time one lands in the tray (ever: keep it in `app.save.seen`, `app.saveNow()`),
  stop and say so: what it is, what it does, and that tapping it feeds it to the poo before the shot, with something pointing at the very
  slot. Every later time a power-up arrives it should still land in the tray with a flourish, and while the player is aiming with food
  uneaten the tray should invite a tap (it must never read as a status display).
- **A secret menu.** Hidden but reachable with a finger and with a keyboard (suggestion: seven quick taps on the title logo; typing
  `poop` on the title or levels screen). It has: **All levels open** (`app.save.cheat.unlock`, which `isOpen` must honour next to
  `?unlock`), **Full tray on every level** (`app.save.cheat.foods`: main then starts solo and Take Turns levels with three power-ups),
  and **Forget my progress** (asks first). `app.saveNow()` after each. Once it has been found, leave a small way back in.

### 13.6 main (done)
`layout()` as in 13.1; pointer `info.sx/sy`; two-finger pan and pinch; `save.cheat = { unlock, foods }` and `save.seen = {}` are read
and saved; `app.start` gives a full tray when `save.cheat.foods`; `index.html` and `css/app.css` no longer have `#turn`.

### 13.7 The last-shot mark (world)
The user: "a subtle target to appear on screen after i shoot so the next time I can line up the target with that spot [...] a light, small cross".
- When a pull is let go, the world keeps where it held the poo, as an offset from the sling: one per player, the last shot only. Never for
  the computer, and not for `debug.fire`. While that player aims or pulls, a small pale cross on a faint dark edge lies there.
  Put the poo on it again and it is the same shot.
- `world.mark`: `{ x, y }` in world units for whoever is at the sling, or `null` (no shot yet, or the computer's turn). It has a value in every
  phase; the cross is only drawn in `aim` and `pull`.
- In Poo Wars it goes with the player's own sling, and lasts through the rounds of a match. Starting the level played last again (retry) in
  the same mode keeps it; another level, another mode, a reload or a new Poo Wars match clears it.
- It is drawn as four `world.fx.bands` with two optional fields: `al` (0..1) and `under: true` (drawn before everything else of its `layer`; here 2, so
  over the figure and under the pouch and the poo).
