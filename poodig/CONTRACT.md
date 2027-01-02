# Poop Dig: the contract

The owner's words (2026-12-31), which outrank everything here:

> how about a dig dug knock off - mechanics can be similar to flushed but the whole world is basically edible and you have to do similar things that one had to do in dig dug - we can call it - poop dig...

And on 2027-01-01, after playing it:

> poop dig: pretty good but needs a lot more variety of things you can do, more different enemies, different kinds of droppig things with different kinds of behavior, maybe some cakes can have maze like layers where the walls take a little longer to eat through, stuff like that.

**What came of that is in "Round two" below; where it and an older paragraph disagree, round two is right.**

**The line.** From the game he names we take only the genre: you tunnel through the ground of one screen, creatures that live in it come after you down your tunnels, you beat them with what you carry or by dropping something heavy on them, and when the last is gone the next, harder screen starts. NOT its creatures, its hero, its pump and the swelling up and bursting, its ghost eyes drifting through the earth, its colours, its level pictures, its tunes, its sounds, its score table, the bonus vegetables, or the last one running away. Everything below is ours. If you know that game well, do not reach for its details: when in doubt, do it differently.

**From Flushed** (`sketches/flushed/climb`, the owner's platformer; read nothing there, another builder is at work in it) we take the heart of it: he **eats** the world, what he eats fills his **gut**, and he fires it out of his **butt** as poop the **colour of what he ate**, which **piles up and sets hard**.

## The game in one paragraph

A giant layer cake, cut open and seen from the side. The hero is inside it. Pushing the stick into cake eats a tunnel as wide as he is, in any direction; there is no gravity for him. Eating fills his gut. Holding Poop fires poop **out of his back**, away from the way he faces, so you run from a creature and poop on it as it chases you down your own tunnel. Each lump that hits a creature stops it for a moment and cakes it one step more; four steps and it sets into a hard nugget and is beaten. Stop too soon and it shakes the coat off step by step. Poop that hits nothing sticks where it stops and fills the tunnel there: a plug, which creatures have to chew through slowly. Big hard sweets sit in the cake; eat the cake out from under one and it wobbles, then drops, and flattens anything under it, him included. Beat every creature and the next cake is served: more of them, faster, new kinds.

## Round two (2027-01-01): verbs, creatures, things that drop, insides

Everything is a number in `js/core/catalog.js` (`PUSH BIG TOOLS FOODS KINDS DROPS FONDANT DOUGH SLICK`), the cakes a table in `js/game/levels.js`, the one-line lessons `WORDS.hints`.

**Two more buttons.** *Push*: a tap (under 0.4 s) is a **dash**, 0.2 s, 620 u/s in the open, 2.3 times faster than eating in cake, through creatures unhurt, 3 lumps, and its wind stops whoever is close behind for 0.6 s. Held until the ring is full (0.75 s) and let go it is the **Big One**: 8 lumps, flies 560, goes through creatures (two steps of coat each), turns a snail over, smashes biscuit, fondant and toffee, leaves a big plug in soft cake. *Use*: with something in his hands, uses it; with nothing, picks up a nugget within reach. One thing at a time; it is drawn over his head.

- **Bell**: rings 5 s; every creature goes to it, sleepers in the cake too. **Sticky toffee**: lies 45 s, the first creature on it is stuck 4.5 s. **Nugget**: let go, it falls from his feet and flattens whom it meets (never him).
- **Food that lasts** (eaten on touch): hot pepper 7 s (speed x 1.35), big mouth 8 s (bites almost twice as wide, 170 u/s through anything), jelly coat (the next bump does not count).

**Creatures** (beside mite, fizzer, borer): **scooter** (188 u/s, never digs: plug the tunnel; it begins to dig only when nobody else is left), **guzzler** (eats what could drop, finds and nuggets first, a little faster with each), **snail** (nothing sticks from the front: behind, or the Big One), **lurker** (two eyes in the cake; within 165 it aims 0.55 s along a red line, jumps, and is tired 1.9 s), **doubler** (the fourth hit makes two halves of it, two hits each), **plasterer** (walks where he walked and fills the tunnel up behind it). `needOf(kind)` is how many hits. `daze > 0`: it lies there and hurts nobody.

**What drops** (`sweets.js`): boiled sweet as before; **gobstopper** rolls on 3.6 s, away from him; **marshmallow** floats at 105 u/s, gathers creatures, never hurts him; **jelly** bounces once to the side; **toffee** stays as a sticky block; **popper** bursts 0.6 s after landing (clears 92 round it, two steps of coat on everybody within 125, hurts him within 78); **sugar glass** leaves a slippery patch 16 s (he slides, they fall over once); **beads** four on a string, one after another. New states `roll hop fuse`.

**Insides** (`INSIDE` in `cake.js`): mousse (225 u/s), biscuit walls as a `maze`, `rings` or `shelves` (46), jam that runs into open tunnels (`flow` in `extras.js`), fondant bricks (the first bite cracks, the second eats), dough that grows back after 8 s but never within 10 of anybody, a hollow with the treats on an island. `grid.base` is the cake as baked, for dough, plasterers and the picture.

| cake | inside | new creature | drops | finds |
|---|---|---|---|---|
| 1 Birthday cake | plain | mite | boiled sweet | pepper |
| 2 Cloud cheesecake | mousse | scooter | gobstopper | pepper |
| 3 Gingerbread maze | biscuit maze | fizzer | marshmallow | bell, pepper |
| 4 Jammy lemon | running jam | guzzler | jelly, gobstopper | trap, pepper |
| 5 Battenberg bricks | fondant, checked | borer | toffee | trap, bell, mouth |
| 6 Rising banana bread | dough | snail | popper, marshmallow | bell, mouth |
| 7 The hole in the road | hollow | lurker | sugar glass, popper | trap, pepper, jelly coat |
| 8 Trembling trifle | jam and mousse | doubler | beads, jelly | trap, bell, jelly coat |
| 9 Blueberry rings | biscuit rings | plasterer | toffee, glass, beads | bell, mouth, jelly coat |
| 10 The works | fondant and jam | eight kinds | six kinds | four |
| 11 on | one of ten mixes, never the same twice running | two mites and four kinds, 7 to 10 in all | four kinds | four |

**Lessons**: one line at the foot of the cake the first time a thing matters, never again (`save.seen['hint ..']`), with the caps of whatever is being played with. Not for the computer player.

**From the end screen** one can start again from the cake he got to (three lives, no points); "Play again" starts at cake 1.

New events: `dash big charge ready blown smash crack bell bellEnd trap pick lift letgo nothing power powerEnd saved daze clink split gulp plaster aim lunge tired stuck thud fuse burst slick flow`. `land` has `what`. `serve` has `name, fresh`. Files: `js/game/levels.js`, `js/game/extras.js` are new. What a browser test leaves behind: `dev/browser.mjs` asks Edge to close, then ends it by its id, then keeps trying to remove the profile.

## What must feel good (the owner asked for the last game's driving to be "very satisfying"; hold this one to the same)

- Tunnelling: an instant answer to the stick, a steady chewing rhythm, a clean round tunnel behind him, a clear slowing in tougher cake (never a stop).
- The chase: running from a creature and hosing it down behind you must work the first time a new player tries it, with no aiming.
- The drop: the wobble gives a clear moment to get out; a flattening is the biggest moment in the game (picture and sound hang on the event's strength).
- Never stuck: he can always eat his way out of anything, plugs and nuggets included.

## Numbers (final, from CORE; where a starting number was changed it says what it was and why. The code's own table is `js/core/catalog.js`)

- **Field**: 1200 x 900 field units, x right, y down. The top 110 is open air above the icing (he can walk there; creatures can too). Below it the cake in four bands, top to bottom: sponge, jam sponge, chocolate, fudge. The world is a fine grid of cells (about 6 units), each cell air or a material; poop is a material too (it keeps the colour it was eaten as). The side walls and the plate at the bottom cannot be eaten: they are the only things that cannot.
- **Hero**: about 44 across. Speed in the open 230 u/s; eating sponge 170, jam 155, chocolate 135, fudge 115, set poop 150, a nugget 90. Free movement by stick (any angle) with a gentle help toward straight lines; he faces the way he last moved (within 14 degrees of a straight line counts as straight, and he is slid into a tunnel whose middle is up to 20 off). **While poop is coming out he goes no faster than 155** (new: at 230 a new player outran what he meant to hit and emptied his gut into nothing; let go of Poop to sprint). Crumbs 190. His mouth is in front, his butt behind.
- **Gut**: holds 30 lumps. A body-length of tunnel eaten gives about 2 in sponge, 2.8 in fudge (was 5: the gut was full after one second of digging and never ran down; now one bite is one lump, digging while pooping about holds level, and pooping in an open tunnel drains it). Eating poop gives back a little over half, a nugget 3 extra, crumbs more than cake. It is a list, oldest first: he fires the oldest colour first; when full the oldest is dropped. Starts each life half full.
- **Poop**: held, 7 lumps a second, each flies backward at 520 u/s for at most 260 units through open space, a little spread, but a creature in plain sight within 40 degrees of straight back is found by itself. **Standing still with Poop held, he turns his back on the nearest creature he can see within 220** (new: it is what saves a beginner from one coming head on). Range reached inside a tunnel: it goes to the nearest wall; in the open air it falls on the icing. Hits a creature: +1 coat, the creature is held still 0.35 s. Hits cake, wall or poop, or reaches its range: it sticks and fills cells there (about a third of a body-width each). With no room behind him he strains too and keeps the lump. With an empty gut he strains and nothing comes: say so on screen.
- **Coat**: 4 steps sets it. One step falls off every 0.9 s without a hit. A caked creature moves slower by 15% a step. After the last step has fallen off it is harmless for 0.4 s more (new: it could turn deadly while he touched it).
- **Nugget**: a set creature. It stays where it set as a hard lump he can eat (slow) for a bonus; it never comes back to life.
- **Hard sweets**: 4 to 6 a cake, about 60 across, each lying in the cake. When under 35% of the cells in the strip just below one are filled it wobbles 0.85 s (was 0.7: from right under one in fudge, with a quarter of a second to notice, he needs 0.67) and then falls straight down at up to 620 u/s until it lands on something, flattening every creature and hero under it. The strip is 48 wide and 18 deep. Packing poop under a wobbling one props it up again. A creature counts as under it a little earlier than he does. After landing it breaks into crumbs he can eat. He can eat a resting sweet from the side or below, very slowly (60 u/s): possible, never a good idea.
- **Creatures** (ours; names are working names, LOOK and SCREENS may improve them):
  - **Mite**: the plain chaser. 150 u/s in tunnels at first. With no open way to him it chews its own narrow tunnel through sponge at 55 u/s, fudge at 44 (a real tunnel that stays), and through a poop plug at 25 u/s.
  - **Fizzer**: slower (120). When he is in line with it along an open run within 300 units it shakes for 0.6 s (a clear warning) and then sprays fizz down the run for 0.8 s: fizz costs him a life and washes one step of coat off every creature it touches. From cake 3.
  - **Borer**: from cake 5. Chews cake nearly as fast as he does (150 in sponge to 102 in fudge; exactly as fast could not be escaped), slow in the open (110). Poop plugs stop it no better than cake.
  - Every creature starts in a pocket (a short hollow) of its own and waits 1.5 to 4 s before setting out, each 2.2 s longer than the one before (new: all at once was a crowd in one tunnel, and a cake was over in ten seconds). Every second creature follows him down tunnels, the others cut straight through cake when that is quicker. None is ever faster than 215. When only one is left it goes 20% faster.
- **Lives**: 3. A touch from an uncaked creature, fizz, or a falling sweet costs one; he comes back at the top with 2 s of safety. A creature with at least one step of coat does not hurt him.
- **Points**: eating cake 1 a bite (10 a body-length); setting a creature 200, 300, 400, 500 by band; eating its nugget 150; flattening with one sweet 800 for one, 2,000 for two, 4,000 for three or more; a hidden treat (3 a cake, a glint in the cake until uncovered) 500. A spare life at 20,000 and every 40,000 after. Best score is kept.
- **Cakes**: cake 1 has 3 mites; each cake adds one creature up to 8 (cake 6; one more for two players), and speeds them 4% a cake up to +40%. Each cake has its own flavours (colours) from a list of at least six, so the poop changes colour from cake to cake as well as band to band. A cake is generated from a seed: pockets apart from each other and from his start, sweets not above his start, nothing over a pocket at the start.
- **Players**: one, or two together on the same cake (own lives and score, shared cake; the cake is won when the creatures are gone, the game ends when both are out of lives). Two heroes nearer than 40 to each other drift apart while they move (new: they stood inside each other and only one could be seen). Lumps fly through the other hero. Two only where the whole field is on screen.
- **Seen**: lying down, the whole field at once with the score in the margins. On an upright phone the camera follows him and shows about 620 units across, with the stick under the left thumb and one big Poop button under the right.
- **Controls**: stick, d-pad, WASD or arrows to move and eat; Poop on Space / Enter, pad A (and X, and either bumper), the touch button. Start or Escape pauses. Player two on the keys: arrows and Enter, player one WASD and Space.

## Who builds what

- **CORE** (first): `js/game/`, `js/core/`, `js/main.js`, `dev/` tests, a plain picture good enough to play by, and the rest of this contract (the interface: state, events, how a frame goes, test hooks).
- **LOOK** (after CORE): `js/stage/`, `js/art/`, `js/render/`, `js/figure/`, `dev/look-test.mjs`, `dev/tile.jpg`.
- **SOUND AND SCREENS** (after CORE): `js/audio/`, `sounds/`, `js/ui/`, `css/`, `index.html`, touch.

Every number, name and word lives in `js/core/catalog.js`.

---

# How it is built (CORE)

Units: `js/game` knows field units only (0, 0 top left, x right, y down, 1200 x 900), radians (0 = right, growing clockwise), seconds. The icing is at y = 110; on it everybody stands with his middle at 110 less his radius, and nobody goes higher.

| file | job |
|---|---|
| `js/core/catalog.js` | every number, name, colour and word; `place()`, `aim()`, `toX`, `toY`, `tintOf`, `colorOf`, `needOf`, `stopOf` |
| `js/core/input.js` | keys, controllers and the finger into `world.hands` |
| `js/game/world.js` | the game: cakes, lives, points, phases, the order of a step |
| `grid.js`, `cake.js`, `rng.js` | the cells; making a cake from a seed and checking it (`faults`); seeded numbers |
| `hero.js`, `poop.js`, `creatures.js`, `sweets.js`, `nav.js` | he, his lumps, the creatures, the sweets, the creatures' way to him |
| `levels.js`, `extras.js` | what is in cake n; finds, tools, food, slicks, jam and dough |
| `bot.js` | the computer player |
| `js/main.js` | boot, save, `app`, the frame loop |

## The state: `createWorld({ players, friends, seed, cake })` from `js/game/index.js`

`world.step()` is 1/60 s; `world.events` holds what happened in that step only. **Nothing outside `js/game` may write to a world** except `world.hands[k] = { x, y, poop, push, use }`, through `js/core/input.js`. Everything that moves has `px, py` (last step) beside `x, y`.

- `phase`: `'serve'` (0.9 s, a new cake is put down, nobody moves) | `'play'` | `'cleared'` (2.4 s, he may go on eating) | `'over'`; `t` seconds in it; `n` which cake; `secs` seconds of play on it; `cake { flavour, pockets, sweets, treats }` as it was baked; `time`, `tick`.
- `heroes[k]`: `friend, x, y, a` (facing, jumps at once: smooth it for the picture), `r, vx, vy, lives, score, state` (`'up' | 'down' | 'out'`), `t` seconds down, `safe` seconds of safety left, `moving`, `eating` (cells this step, 0 = none), `load` (0..1, how much cake is in front), `taste` (material last eaten), `pooping`, `gut` (list of tints, oldest first, at most 30), `stats`.
- `creatures[]`: `id, kind` (`mite | fizzer | borer`), `x, y, a, r, state` (`'wait' | 'go' | 'warn' | 'fizz'`), `t`, `coat` 0..3, `tints` (a colour for each step), `hold` (s, stopped by a hit), `shedT` (s until a step falls off), `grace`, `chewing` (material or 0), `speed`, `fa` (direction of its fizz), `len` (how far the jet reaches now). Harmless while `coat > 0 || grace > 0 || state === 'wait'`.
- `nuggets[]`: `id, kind, x, y, a, r, tints, cells, left`. `sweets[]`: `i, x, y, r, state` (`'rest' | 'wobble' | 'fall'`), `t`, `vy, tint, cells, left` (cells not eaten). `treats[]`: `i, x, y, r, seen`. `lumps[]`: `id, x, y, vx, vy, tint, drift, seed`.
- `grid`: `NX 200, NY 150, C 6`; `mat[]` (`MAT`), `tint[]`, `own[]` (a sweet's or nugget's id), `at(x, y)`, `disc(x, y, r, f)`, `reach(x, y, a, most, wide)`. **`grid.take(f)`** gives the picture the cells that changed since it last asked (one reader only). A new cake marks every cell. Resting sweets and nuggets are cells too (`MAT.SWEET`, `MAT.NUGGET`); a falling sweet is not.
- **Tints**: `flavour * 8 + 1..4` for a band, `+ 5` for a sweet; `colorOf(tint)` gives rgb. Poop from the last cake keeps its colour in the next.
- `debug`: `serve(n)`, `clear()`, `stand(hero)`, for tests.

### Every event

All have `x, y` except `serve, go, cleared, over`. `power` is 0..1.

| type | fields | when |
|---|---|---|
| `serve`, `go` | `n, flavour, creatures`; `n` | a cake is put down; play begins |
| `bite` | `k, a, mat, tint, first, power` | the chewing rhythm: 8 a second in sponge, 5 in fudge; `first`: the first after a pause; `power`: how tough |
| `full` | `k` | the gut has just filled up |
| `poop` | `k, a, tint, left` | one lump leaves; `left` in the gut |
| `strain` | `k, a, why: 'empty' or 'blocked'` | twice a second while he tries in vain |
| `lump` | `k, tint, into, power` | it sticks; `into`: `cake poop nugget sweet crumb wall` |
| `coat` | `c, k, kind, dx, dy, step, tint, power` | a creature is hit; `step` 1..4 (at 4, `set` follows) |
| `shed`, `wash` | `c, step, power`; `c, by, step, power` | a step falls off; is washed off by fizz |
| `set` | `c, i, k, kind, band, pts, power` | it is a nugget now (`i`) |
| `nugget`, `nuggetGone` | `i, k, kind, tint, pts, power`; `i, why: 'chewed' or 'flat'` | he ate it; it went otherwise |
| `wobble`, `settle`, `fall` | `i, k, t, power`; `i`; `i, k, power` | a sweet; `k` who gets its points |
| `flat` | `i, c, kind, count, power` | one creature flattened, while it falls |
| `land` | `i, k, n, heroes, pts, drop, power` | it lands and breaks into crumbs: `n` creatures, `heroes` people under it; the biggest moment |
| `crumble` | `i, k, power` | he has eaten half of one: crumbs |
| `wake`, `last` | `c, kind`; `c` | a creature sets out; only one is left (it hurries) |
| `chew` | `c, kind, a, mat, tint, power` | a creature chews; often |
| `fizzWarn`, `fizz`, `fizzEnd` | `c, a, t, len, power`; `c, a, len, power`; `c` | it shakes; sprays; stops (also when a lump stops it) |
| `hurt` | `k, by: 'touch', 'fizz' or 'sweet', kind, a, lives, power` | a life is lost |
| `back`, `out` | `k, lives`; `k, score` | he is at the top again; has no lives left |
| `treatSeen`, `treat` | `i`; `i, k, pts, power` | uncovered; taken |
| `spare` | `k, lives` | a spare life |
| `cleared`, `over` | `n, secs`; `scores, n` | |

## How a frame goes (`js/main.js`)

At most 60 times a second, only while a game is on screen and not paused: for every step that time asks for (one for a 60th) `app.ui.write(world)` puts the hands in, the computer players (`&auto`) theirs, then `world.step()`; all events in one list; then `stage.step(dt, events, world)`, `audio.handle(events, world, stage)`, `ui.handle(events, world)`, `renderer.draw(stage, world, alpha)`. Draw between `px, py` and `x, y` by `alpha`. The title and the pause draw nothing. `stage.hold` (seconds) stops the game, not the picture; `stopOf(event)` is the recommended length. 1.6 s after `over`, the result screen comes up (`app.result`).

`app`: `start({ players, friends, seed, cake })`, `again()`, `menu(screen)`, `pause(on)`, `setVolume(bus, v)`, `setQuality(q)`, `saveNow()`, `portrait(id, px)`, `world`, `game { players, friends, seed, cake, auto, people }`, `result { scores, stats, n, cakes, best, newBest, winner }`, `save { vol, quality, shake, keys, seen, last, played, best, bestCake }` (localStorage `poodig.save`).

## Where the field lies: `place(upright, players)` and `aim(x, y)`

Both write `LAY`: `x, y, z` (field to sheet: `toX, toY`), `win` (the part of the sheet the field is seen in: clip to it), `whole` (all of it in view), `top` (strip for the score, upright), `foot` (room for thumbs below, upright), `side` (each margin, lying down: at least 150 of the sheet's units). The walls (16) and the plate (34) lie outside the field and are always in the picture. Lying down the whole field shows. Upright, 620 units across; the stage calls `aim()` every frame to move the camera, which never shows more than walls and plate. If a phone is turned upright in the middle of a two-player game, the whole field is shown small. Two players cannot be started upright.

## Controls

| | move and eat | poop |
|---|---|---|
| keys, player 1 | W A S D | Space or F |
| keys, player 2 | arrows | Enter or right Shift |
| controller | left stick or d-pad | A or RB |
| thumbs (one person) | left thumb, wherever it lands | the big button, or anywhere right of it |

Push: E, or `/` (numpad 0), X or LB, the small button. Use: Q, or `.` (numpad .), Y or B, the other small button. One person alone may use everything. With two, controllers go to player 1, 2 in the order they press something on the title; whoever is left gets the keys. Start or Escape pauses.

## Tests, hooks, addresses

Addresses are listed at the top of `js/main.js`: `?manual&start&auto&players=2&cake=5&seed=3&mute&fresh&nohold&slow=4&q=0&drop=1&f=cow,goose&debug`. `app.step(n)` advances n pictures by hand, `app.bench(n)` times them.

- `node dev/feel-test.mjs`: the table below. After any change to a number of the game.
- `node dev/game-test.mjs [N | quick]`: thousands of cakes, every rule, then N whole games of several kinds of computer player.
- `node dev/page-test.mjs`: the page in a headless Edge (a server of the whole site on 8377, or on `PORT`); pictures in `dev/shots/`.
- `node dev/look.mjs <folder> [w h] ["&query"] [steps,..]`: pictures of any moment.

## The feel: targets, and why

| what | target | now | why |
|---|---|---|---|
| stick to movement; to 90% speed | 1 or 2 steps; 0.1 s | 1; 0.07 | He must answer at once: there is no weight in this game. |
| speed in sponge, jam, chocolate, fudge | within 6% of the table | 171, 156, 137, 117 | Four steps you can feel, never a stop. |
| unevenness of it | under 0.35 | 0.02 to 0.04 | Cells must not be felt. |
| bites a second | 4 to 9, steady | 8, 7, 6.3, 5.3 | A rhythm; tougher cake chews slower by itself. |
| 10 degrees off straight | 0 to 1 u of drift | 0 | Straight tunnels without care. |
| into a side tunnel, 15 off its middle | 21 of 21 | 21 | Turning must not need aim. |
| lumps a body-length; full gut lasts | 1.8 to 3; 3.5 to 5.5 s | 2.1 to 2.8; 4.4 s | The gut has to matter, and never run dry while you dig. |
| fresh sponge, eating and pooping 4 s | 8 to 26 left of 15 | 16 | Running and hosing in new cake can go on for ever. |
| a mite two body-lengths behind: set after | 0.5 to 1.3 s | 0.65 to 0.67 | The heart of the game; long enough to see four hits. |
| nearest it gets to touching him | at least 15 u | 59 | He must never feel it was luck. |
| pooping 0.6 s late in fudge; quickest mites; two in a row | always | always | Room for a slow thumb and late cakes. |
| never poops, in fudge: caught after | 0.8 to 4 s | 2 | Running alone must not be an answer. |
| new player: runs roughly away, holds Poop | 90% | 91.5% | First try, no aim. The rest were not caught either: they lost it round a corner. |
| new player: only stands and holds Poop | 90% | 100% | The panic press must work. |
| three steps shaken off | 2.4 to 3 s | 2.7 | Time to come back to it, no more. |
| out from under a sweet, 0.25 s to notice | under 0.85 s | 0.55 to 0.67 | Fair from the worst place in the worst cake. |
| straight across under one | never on him | 20 of 20 | The trick must be safe if you keep going. |
| out of the line of fizz, 0.25 s to notice | under 0.55 s | 0.40 to 0.47 | The warning is 0.6 s. |
| eats out of plug, nugget, enclosure, sweet | under 2 s (3) | 0.75 to 1.2 | Never stuck. |
| every creature reaches him anywhere | 90 of 90 | 90, the last after 28 s | No game that cannot end. |

## What the computer's games look like

`node dev/game-test.mjs 60`: 60 games of each, at most 15 minutes long.

| player | got to cake (a tenth / half / best) | seconds a cake (middle) | set / flattened | lives lost to touch / fizz / sweet | lives a cake |
|---|---|---|---|---|---|
| quick (thinks 12 times a second) | 11 / 23 / 33, 17 games cut off at 15 minutes | 25 | 95% / 5% | 84 / 16 / 0% | 0.21 |
| a person's quarter of a second | 3 / 7 / 14 | 22 | 99% / 1% | 76 / 24 / 0% | 0.60 |
| sleepy (0.43 s) | 2 / 4 / 7 | 20 | 99% / 1% | 92 / 8 / 0% | 0.99 |
| two together, a quarter of a second | 7 / 12 / 21 | 18 | 99% / 1% | 73 / 25 / 2% | 0.61 |

(That table is from before round two.) Since round two the quarter-second one gets to cake 2 / 10 / 15. Started afresh, every cake from 1 to 20 was finished in 12 of 12 tries when given the lives it takes, and with 3 lives in:

| cake | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| % | 100 | 83 | 100 | 100 | 100 | 100 | 100 | 100 | 92 | 83 | 83 | 92 | 100 | 92 | 50 | 83 | 92 | 92 | 75 | 100 |

Scooters, lurkers and plasterers do not hunt while others are left; alone, they come for him (`feel-test`: 90 of 90).

## Sound

`js/audio/index.js`: `createAudio() -> { unlock, handle(events, world), music(name), setVolume(kind, v), play(name), pause, ... }`. Everything is made by the page itself at the start (`sounds.js` from `kit.js` and `voice.js`, in `worker.js`, kept in `bank.js`), but for the two recorded toots in `sounds/`.

- **The tune** (`score.js`, played by `band.js`): "Second Helping", ours, 126 beats a minute. It fills out as the cake empties of creatures; each flavour has its own key and lead instrument; the last creature takes it to 146. Quiet tunes for the title, the end and a new best; short stings for a cake put down, finished, the last one.
- **Chewing is habit, not noise.** Seven kinds of bite by what is eaten, six takes of each. The first bite after a rest is full, going on eating sinks to a murmur (`MUNCH` in `index.js`).
- **Loudness goes by `power`**, and by what it means: a landed sweet is the loudest thing, then a creature set hard. What the hero does is over the tune, chewing is under it. `duck` presses the music down under the big ones.
- The screens may play `'start'` (into a game) and `'click'`.
- `dev/sound-test.mjs`: every take for steps, clipping and length; then the real page, tapped at the output: loudness of tune, chewing and effects, and no jump between samples. `--node` does the first half only, `--wav DIR` writes the takes out to listen to. **Nobody has listened to any of it.**

## Screens and touch

`js/ui/index.js` is the flow (who follows whom, keys, controllers, the mark), `screens.js` the screens, `hud.js` what stands beside the cake, `touch.js` the thumbs, `art.js` the drawn pictures, `logo.js` the logo, `dom.js` small helpers. All words are in `WORDS` in the catalog. A button says what it does in `data-act`: `one two go again title how settings back pause resume full friend0 friend1`.

- **Before the first game** How to play comes up once (`save.seen.how`), its button starts the game. With `?fresh` it does not, unless `?first` is there too: otherwise every test would meet it.
- **Friends**: a face on the title opens `friends`; one press takes that friend and goes back; one the other player has is swapped. Kept in `save.last.friends`. Upright there is one face, for there is one player.
- **The gut** is a tube of 30 places drawn on a canvas, only when `hero.gut` has changed; 0 is at the way out. Lying down it is a coil in the margin, upright one row under the cake.
- **Where the score sits** comes from `LAY` alone (`hud.place()`), in sheet units (`--s`). Nothing but the two big words between cakes is ever over the cake; the narrowest margin it is made for is 150.
- **Thumbs**: the stick stands where the left thumb lands and is not there at rest; the Poop button's ring is the gut; everything right of 0.62 of the width poops too.
- **Heat**: nothing moves on a screen by itself; CSS animations run once, on an event.
- `dev/screens-test.mjs`: every screen at six sizes (cut off, overlapping, over the cake, too small to read), the score against the game, then keys, controllers and thumbs through the whole game. Pictures in `dev/shots/screens/`.

## The look

**The pieces.** `js/art/` models every figure and thing once in the darkroom (`clay.js`) into one sheet (colour and relief, 2000 x 1088) and keeps it in the browser's store `poodig-art` (`?nocache` models afresh). `js/render/cake.js` shades the cake into a texture of its own. `js/render/index.js` draws wall, cake, stand and one batch of sprites, lit there, so the light stays upper left however a figure turns. No program reads more than 4 textures (the cake's reads 5: `uD` is which inside a cell is of); no full-screen pass after the picture. `js/stage/` turns world and events into springs, bits, words and the shake; it never writes to the world.

**The cake.** The cells go up as two small textures; blurring them and cutting at one half makes the round edges. Only squares of 60 units near a changed cell are shaded again. A new cake is shaded from the bottom up, two rows of squares a picture, while it falls in the first half of `serve`. Cells of a sweet or a nugget stay hollow in the picture; the sprite lies in the hollow and is cut by what is left of it.

**What means what.** Him: the face leads and chews on every `bite`; two pale cheeks with a dark hole behind; eyes screwed shut and teeth when he pushes; round cheeks with a full gut. Creatures: angry lids = after you; lids shut and `z` = waiting; wide frightened eyes and 1 to 3 blobs over it from the tail forward, in the eaten colours = covered and harmless; eyes squeezed shut and shaking = held still by a hit. Fizzer: a dotted pale line to a ring at its far end is where it is about to spray; the spray is solid. Sweet: shaking with a white ring and a red `!` = about to fall. Soap bubble round him = safe. Two players: `P1` pink, `P2` teal, a line in that colour round each, and the names for the first seconds.

**Words in the picture** (HUD need not repeat them): points where they are won, "Full!", the reason he strains, "Ouch!", the spare life, `!`, `z`. They are kept inside the part of the field in view.

**What the stage offers.** `toX(x)`, `toY(y)` from the catalogue say where on the sheet something is; `stage.cam { x, y, z }` is the shake on top (sheet = p * z + x or y). `stage.shaking` 0 to 20. `stage.drop { y, s }` how far above its plate the cake is. `stage.eye` where an upright phone looks. `stage.hold` seconds the game stands still. `app.renderer.stats`.

**Numbers** are `LOOK` in the catalogue: `beast` has the creatures' colours for icons; `shake.land [5, 15]` is the start and what `power` adds. The shake is multiplied by the smaller of `FEEL.shake` and `save.shake`; at 0 the picture does not move at all.

**Quality** 0 draws fewer pixels and half the bits, 1 is in between, 2 the screen's own pixels up to a limit.

**The test.** `node dev/look-test.mjs [lying|upright] [moment,..]` sets up every moment in the real page, checks it and saves it to `dev/shots/look/`; `friends`, `cost`, `fresh` (the next cake, shaded bit by bit, ends up the same as one shaded at once) and `tile` (writes `dev/tile.jpg`) are names too.

## Left plain

**For LOOK.** Done: see "The look".

**For SOUND AND SCREENS.** Done: see "Sound" and "Screens and touch". `save.keys` false hides the line about the keys; still no setting writes it.

## Rough or unchecked

- **Nobody has played it.** Whether the chase and the drop are fun needs hands.
- **Dropping a sweet on purpose is the hard way.** The creature has to be about four body-lengths behind (a sweet lands 1.6 s after he starts under it). A lump or two on it while it is under the sweet holds it there. Even the quick computer player hits with well under half its tries, and the slower one hardly ever.
- The computer player with quick wits is much better than a person; the one that thinks four times a second is a guess at a person.
- The mixes stop growing at ten creatures, and the speed at cake 11.
- Two creatures can squeeze past each other in a tunnel; lumps that fly up into the open air fall back on the icing.
- Only made-up controllers and fingers were tried, and no browser but Edge. No real phone.
- `?start` shows the loading screen fading over the first moment.
