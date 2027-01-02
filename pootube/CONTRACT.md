# Down the Hatch: the build contract

A run down the inside of somebody, for poopfriends.com/pootube. One or two players on one screen. You are swallowed at the top and come
out at the bottom. The owner's words, all of them:

> (2026-12-29) "how about this for an idea - you (and a friend 1-2 players) go down a throat, through a stomach and have to rotate out of
> the way of obstacles, with powerups you can click to flip over to the other side of the tube, first person perspective where 2d layers
> of colon arc out in front of you and come towards you, bits of semi-digested food, parasites, and things that you accidentally ate are
> in the way. 2 players on one screen moving together and can push each other out of the way - or you can just do a run on your own for
> points. then at the end you emerge from the butt as a pile of poo."

> (2026-12-29, later) "start building my one where you go down the colon - it would be a little like the early tempest in that you are
> circling the outside - i think you are just avoiding obstacles though."

Everything else in this file (the name too) is the main session's reading of that, and can change.

**It is its own game.** The owner named an old arcade game only for one idea: you sit on the rim of a tube and go round it. Take that idea
and nothing else: no shapes, colours, enemies, sounds, words or level layouts from that game or from any other. There is **no shooting**:
you only get out of the way.

House style: everything is clay, photographed. Mid-century colours (teals, browns, plums, hot pink, bone white), cute and a bit disgusting,
for trouble-making twelve-year-olds. Faces are big black eyes and a mouth, no nose. This first pass is about how it PLAYS: keep pictures
simple and readable, no polish rounds. The owner expects to change things.

The ground rules, the heat rules and the habits are those of `poodrain/CONTRACT.md` sections 0 and 0.1 (read them; where they say
`poodrain`, read `pootube`; one builder owns every file in `pootube/` this time). The skeleton to copy is `poohockey/` (shell, clay
darkroom, renderer, clay menus, controller, audio engine, headless tests), taken from git (`git archive HEAD poohockey`), because the
working copy of that folder is being changed by the main session today.

## 1. The game

### 1.1 What you see
You look straight down a tube. Its wall is made of flat clay **rings**, one behind the other ("2d layers"), each a little smaller and
dimmer than the one in front, all sliding toward you: the far ones are born small in the middle, the nearest one slides off past the
edges of the screen. The tube sways: the rings' middles follow a slow curve, so the far end drifts left, right, up and down, and bends
are seen coming. **The camera never turns** (the owner, of another game here, the same day: "rotating camera makes it too hard").

The nearest whole ring is the **rim**. The players sit on the rim, on the inside of the wall, and go round it. They never move forward
or back: the tube comes to them.

### 1.2 Going round
- Two buttons a player: LEFT and RIGHT take you round the rim, at `TUNE.spin` (about a full turn in 1.6 s), with a quick ease in and out.
  Let go and you stay where you are (the tube's own slope may let you slide a little toward the bottom in some places: a place's own trick,
  not a rule everywhere).
- LEFT is the way that goes toward the left of the screen when you are at the bottom of the rim, and it keeps going the same way round
  (bottom, left side, top, right side). It never swaps over at the top. Say so once, at the first start, with a picture.
- A third button: **FLIP** (1.4).
- With a stick, Settings may offer "Point": push the stick toward the place on the rim you want and you go there the short way. Default
  is "Round" (left and right). Only if it is cheap; say in your report whether it is there.

### 1.3 What is in the way
Everything in the way rides a ring toward you at a place round it (an angle and a width). It **arrives** when its ring reaches the rim:
if a player is under it then, that is a hit. So the whole game is reading where things will land and being somewhere else.

- **Always readable.** Everything is seen at least `TUNE.warn` (about 1.3 s at the slowest, never under 0.8 s) before it lands, and the
  rim itself shows where: the stretch of rim it will land on lights up or darkens as it comes, strongest in the last half second. A
  player must never be hit by something they could not have seen and placed. (The owner, of another game on this site: "i never know
  where anything is going to wind up". Not here.)
- **Always fair.** The course generator leaves a way through that a player going round at `TUNE.spin` can reach from wherever the last
  safe place was, without a flip. Proved in a node test by a simple bot over 300 courses a pace, as Round the Bend's drains are.
- Three families, as the owner listed them, each with a few kinds (your choice of which; these are suggestions):
  - **half-digested food**: lumps that just sit on their ring (a pea, a sweetcorn kernel, a noodle that covers a long arc, a bone
    that covers nearly half the rim, a flap of lettuce);
  - **parasites**: they move round their ring as it comes (a worm that crawls one way, one that turns back, a pair that close a gap),
    slow enough to read;
  - **things you ate by accident**: a coin, a marble, a button, a key, a toy brick, a lump of chewing gum (gum does not hurt: it holds
    you still for a moment).
- Each part of the journey has something of its own: the **throat** squeezes (a ring that closes down to a gap, the gap seen from far
  off); the **stomach** is wide with a pool at the bottom that hurts while it is in (it rises and sinks slowly, announced); the **small
  intestine** is narrow, fast and bendy with long spirals of things (follow the spiral round); the **colon** is wide and lumpy with the
  biggest things. Five or six stretches in all (`catalog.ZONES`), each plainly its own place by colour at a glance, each called out by
  name as it starts, each a little faster than the one before.
- Things to pick up ride rings the same way and are taken by being under them: a **flip** (1.4), a **heart**, and small things for points.

### 1.4 The flip
"powerups you can click to flip over to the other side of the tube". A player holds up to 3 flips and starts with 1. FLIP throws them
straight across the middle to the opposite place on the rim, in about `TUNE.flip` (0.35 s); in the air nothing can hit them and they pass
over the other player. They land where they land: if something arrives there as they do, it hits.

### 1.5 Hits
A player has 3 hearts. A hit takes one, shakes them and makes them safe for `TUNE.safe` (about 1.5 s, flickering).
- **Alone** ("you can just do a run on your own for points"): no hearts left ends the run where it is, with the score and how far down
  they got. Getting out of the far end is the win.
- **Two players**: nobody is ever out for good and nobody waits (the owner, of another game: "I don't want to wait for it to finish").
  No hearts left: that player is gone for `TUNE.back` (about 3 s), loses some points, and drops back in at a safe place with their hearts.

### 1.6 Two on one rim
"2 players on one screen moving together and can push each other out of the way". Both are on the same rim in the same picture (no split
screen). A player takes up some of the rim and they cannot pass through each other: one going round pushes the other along in front,
more slowly than going alone; both pushing at each other go nowhere. Pushing your friend under something is the fun, so a push must
feel firm and fair, never sticky. A flip is the way past. Player 1 has a hot pink ring, player 2 a teal one, always.

### 1.7 Points
Distance; things picked up; a **near miss** (something lands right beside you); a whole stretch with no hit. Two players each have their
own score and the result says who has more, but both come out. Keep the best score for each pace in the save.

### 1.8 The start and the end
- The start: a mouth. The count (3, 2, 1) is the chew; at Go you are swallowed.
- Who you are: a mouthful with a face. Each player picks whose mouthful they are from the eight friends (`catalog.ANIMALS` as in
  `poohockey/js/core/catalog.js`); it starts as bright food and gets browner stretch by stretch, and is a poo in that friend's colour by
  the colon.
- The end: "then at the end you emerge from the butt as a pile of poo". The last ring opens to daylight and the picture cuts to the
  outside: a clay bottom over a toilet (round and funny, nothing more), and each player plops into the bowl as a pile of poo with their
  ring's colour on it, the bigger pile for the bigger score. About 3 s, skippable, then the result.
- A run is one journey of about 3 minutes at the middle pace. Three paces (`catalog.PACES`: Gentle, Regular, Spicy). A course comes from a
  number (`seed`): the same number is the same course ("Meal No. 48213"), with Same meal again and New meal on the result.

### 1.9 Hands
- Keys: A and D go round, W flips (player 1); the arrows go round, Up flips (player 2). Alone: either set, and Space flips too.
- Controller (`/menu/PAD.md`, `/menu/pad.js?v=3`): stick or d-pad left and right, the bumpers too; A flips; Start pauses; B backs out of
  menus. Controller 1 is player 1; with one controller player 2 has the keyboard.
- Touch, alone: hold the left or right half of the screen; a flip button at the bottom middle. Two on one upright phone: each has their
  own end of the screen with left, right and flip, player 2's turned round for them (as `poohockey` and `poowho` do it).
- At every start, for the length of the count, show each player's real buttons.

## 2. How it is built

Plain ES modules, WebGL2, no libraries. The house layout: `js/core/catalog.js` (every number and name), `js/main.js` (shell, loop, save,
`window.app`), `js/game/` (the rules and the course generator: pure, runs under node, the same seed and hands give the same run),
`js/stage/` (what is on screen and when), `js/art/` and `js/render/` (clay pictures baked once and kept in IndexedDB `pootube-art`; the
renderer), `js/ui/` and `css/ui.css` (screens with the site's clay kit and nothing else: `/menu/CLAY-UI.md`, `/menu/clay-ui.css?v=1`,
`/menu/clay-ui.js?v=1`, `pfClay.home()` at the top left of the title), `js/audio/` and `sounds/`, `dev/`.

```js
createRun({ players: [{ friend, name }, ...] (1 or 2), pace: 'gentle' | 'regular' | 'spicy', seed }) -> run
run.step(dt)             // any dt up to 0.1: fixed steps inside, the rest carried over
run.turn(p, dir)         // -1 left, 0 still, +1 right (held)
run.flip(p)
run.players[p], run.things (what is coming, nearest first), run.state = { phase: 'count' | 'run' | 'out' | 'over', zone, depth 0..1, ... }, run.events
```
`window.app`: `start({ mode: 'one' | 'two', friends, pace, seed })`, `again()`, `next()`, `menu()`, `pause(on)`, `step(n)` (n sixtieths),
`bench(n)`, `skip()`, `screen`, `run`, `stage`, `save`, `setVolume`, `setQuality`, and `window.appBack()` for a phone's Back button.
URL: `?manual` (no loop), `?start` (`&mode= &pace= &seed= &f=rabbit,cow`), `?auto` (a bot plays, for tests and pictures), `?mute`,
`?fresh`, `?render=debug`, `?q=0|1|2`, `?debug`.

**Heat** (`poodrain/CONTRACT.md` 0.1, all of it). This picture is the dangerous kind: a stack of screen-sized layers. So:
- a ring is drawn as a band (a mesh between its own hole and the hole of the ring in front of it), opaque, not as a screen-sized
  see-through quad. Average overdraw of the tube under 2 layers; say what you measured;
- one pass, no post-processing, nothing uploaded each frame; the dimming with distance is a colour sent with each ring;
- the loop runs only during a run, at most 60 pictures a second; title, menus, pause and a settled result draw nothing;
- no allocation in `step()` or `draw()` after the first second.

## 3. How to test, and what to hand back

- `node pootube/dev/game-test.mjs`: the same seed twice; every rule of section 1 (a hit, safe time, the flip, the push, gum, the pool,
  out and back in for two, the end of a run alone); the bot through 300 courses a pace with no hit; how often a careless bot (one that
  reacts 0.35 s late) is hit, by pace, so the paces can be judged; `step` time.
- `node pootube/dev/page-test.mjs <out folder>`: headless Edge (copy `poohockey/dev/browser.mjs`; it must replace `navigator.getGamepads`,
  because a real controller is plugged into this machine) at 1280 x 720 and 412 x 915: title, a run alone, a run for two, pause, the end
  scene, the result; frames and draws counted on the title, in play and on pause at a made-up 120 Hz display; pictures saved. Look at
  the pictures yourself and say what you see, including what looks wrong.
- Every test page is opened with `?mute`. Nothing may sound on the owner's machine, and nobody on this build can hear: say plainly that
  no sound was listened to.
- `dev/tile.jpg`, 480 x 360: one good picture of the game in play, for the site's main page (the main session puts it there).
- Do not touch anything outside `pootube/`. Do not commit, push, or stamp. Do not start or stop the dev server
  (`http://localhost:8377/pootube/`). The main session is running headless tests of another game on the same server this hour: if a
  page fails to load a file, wait a few seconds and load it again before believing it, and run only one browser at a time.
- Scratch files: `C:\Users\david\AppData\Local\Temp\claude\s\712389835437\scratchpad\tube\`.
- Write section 4 of this file as you go ("Settled while building": every choice of yours that this file did not make, newest last),
  and end with a plain report: what works and the numbers you measured, what you did not check, what you would change next.

## 4. Settled while building

- **Angles.** 0 is the bottom of the rim and angles grow the way LEFT goes. A full turn takes 1.6 s. A player is 0.29 rad wide to touch and
  only 0.20 rad wide to be hit, so what looks like a miss is a miss.
- **The whole course is laid out before the run**, in time, from the seed and the pace. Rows are spaced so that from any safe place of one row
  a safe place of the next can be reached at running speed, with a quarter of a second to think. No flip is ever needed.
- **Warning**: a thing's mark is on the rim 1.9 / 1.6 / 1.3 s before it lands (Gentle / Regular / Spicy). Marks start thin and amber and grow
  thick and orange-red, with a glow above them in the last half second. Mint marks are things to pick up, pink marks are gum.
- **Paces** differ in speed, spacing, warning and how wide the ways through are. A run lasts about 196 / 178 / 157 s.
- **Six stretches**: Throat, Stomach, Small Intestine, The Appendix, Colon, The Way Out. The gut is nine metres long.
- **Points**: 17 a second, sweet 20, near miss 25, clean stretch 300, a heart or a flip you have no
  room for 100, 100 for a shove that lands somebody under something within 0.9 s, 250 off for being digested in a run for two.
- **Players start apart** (0.6 rad either side of the bottom) and may move during the count, but not flip. The pool counts as a hit once and
  washes you to its edge. A squeeze is a wall on the ring that closes as it comes.
- **Push**: push somebody who sits still and both of you go at 0.58 of running speed; two that push against each other go nowhere; letting go parts them.
- **A small pip in your colour** across the rim shows where a flip would land. This was not asked for.
- **Landscape touch**: the bottom middle is the rim, so alone there is a flip button in both bottom corners; for two, each has a cluster in
  their own corner. Upright it is as the contract says.
- **The rim sits still**: bends move the far end of the tube, never the rim, so the marks can always be trusted. A hit shakes the picture a
  little for a third of a second and never turns it.
- **Stick "Point"** is in Settings (Round is the default): the stick points at a place on the rim and they go there the short way.
- **"Which way is left"** is shown once, before the first run, whichever number of players; How to play does not repeat the picture.
- **What they look like**: a bitten mouthful in the friend's food colour until 24 % down, a lump to 56 %, then a pile. The poo colours of the
  friends are lightened so that they stand out in the colon. In the menus they are always the bitten mouthful.
- **The end**: the smaller pile plops first. In a run for two the bigger score wins, hits or no hits. A press skips the end after 0.9 s.
- **Best scores** are kept for each pace and are shared by one and two players. A run played by `?auto` or begun with `?at` never counts.
- **Drawing**: instance buffers (a few kilobytes: rings, things, pool) are written each picture; no texture and nothing large is.
- **Sound**: the tools, the voices, the flush, the recordings and the title, won and lost tunes are copies from Cake Hockey and Round the
  Bend; the other effects and the run's own tune are new. Everything was only measured (`dev/audio-test.mjs`), never listened to.

## 5. Round 2: the stomach (2026-12-30)

The owner, after playing: "the game where you're flying down the colon is pretty good, but there's a long section - the second section i think - that's a
bit green, and there's acid on bottom - the stomach i think - and nothing is going on at all in there except the acid pool so it's quite dull compared to
the other parts of it."

**Why it was empty: a fault, not a design.** The course maker asked for a way out for somebody standing at the very bottom of the rim, and its search never
gave that place an answer once the pool was up. So no row was ever fair, it gave up, and the rest of the stretch stayed empty: about thirty seconds.

`node pootube/dev/measure.mjs` counts, for each ten seconds, on 100 courses a pace (what the columns mean is at the top of that file). Before and after:

| stretch | pace | seconds | lots landing | things to dodge | times you must move | gaps to find | longest wait |
|---|---|---|---|---|---|---|---|
| The Throat | gentle | 27.5 -> 27.5 | 5.7 -> 5.7 | 7.3 -> 7.2 | 2.5 -> 2.5 | 1.8 -> 1.7 | 2.6 -> 2.6 |
| The Throat | regular | 25.0 -> 25.0 | 7.9 -> 7.9 | 10.2 -> 10.1 | 3.5 -> 3.5 | 2.4 -> 2.5 | 2.6 -> 2.6 |
| The Throat | spicy | 22.0 -> 22.0 | 10.1 -> 10.1 | 16.3 -> 16.3 | 4.9 -> 4.9 | 3.1 -> 3.1 | 2.6 -> 2.6 |
| The Stomach | gentle | 36.3 -> **33.0** | 0.7 -> **9.8** | 1.3 -> **13.9** | 0.2 -> **3.1** | 0.0 -> **1.4** | 32.6 -> **2.1** |
| The Stomach | regular | 33.0 -> **30.0** | 0.7 -> **12.9** | 1.4 -> **18.6** | 0.2 -> **4.1** | 0.0 -> **1.9** | 29.7 -> **1.8** |
| The Stomach | spicy | 29.0 -> **26.4** | 1.2 -> **15.7** | 2.6 -> **24.3** | 0.4 -> **5.4** | 0.0 -> **2.7** | 25.3 -> **1.7** |
| The Small Intestine | gentle | 37.4 -> 37.4 | 19.3 -> 19.5 | 25.3 -> 24.8 | 6.9 -> 7.0 | 8.3 -> 8.5 | 2.2 -> 2.2 |
| The Small Intestine | regular | 34.0 -> 34.0 | 22.7 -> 22.5 | 30.3 -> 29.5 | 8.9 -> 9.0 | 9.9 -> 10.2 | 2.2 -> 2.2 |
| The Small Intestine | spicy | 29.9 -> 29.9 | 24.6 -> 24.7 | 32.6 -> 32.8 | 9.9 -> 9.8 | 11.1 -> 11.0 | 2.2 -> 2.2 |
| The Appendix | gentle | 26.4 -> 26.4 | 6.8 -> 6.8 | 15.2 -> 15.3 | 1.4 -> 1.4 | 0.0 -> 0.0 | 2.2 -> 2.2 |
| The Appendix | regular | 24.0 -> 24.0 | 9.5 -> 9.6 | 21.5 -> 21.6 | 1.9 -> 1.9 | 0.0 -> 0.0 | 2.2 -> 2.2 |
| The Appendix | spicy | 21.1 -> 21.1 | 13.3 -> 13.2 | 33.8 -> 33.5 | 3.1 -> 3.0 | 0.0 -> 0.0 | 2.2 -> 2.2 |
| The Colon | gentle | 44.0 -> 44.0 | 8.9 -> 9.0 | 14.4 -> 14.2 | 3.1 -> 3.1 | 0.0 -> 0.1 | 2.2 -> 2.2 |
| The Colon | regular | 40.0 -> 40.0 | 11.9 -> 11.9 | 19.1 -> 19.1 | 4.2 -> 4.2 | 0.1 -> 0.1 | 2.2 -> 2.2 |
| The Colon | spicy | 35.2 -> 35.2 | 15.2 -> 15.2 | 26.2 -> 26.0 | 5.4 -> 5.4 | 0.1 -> 0.1 | 2.2 -> 2.2 |
| The Way Out | gentle | 24.2 -> 24.2 | 11.9 -> 11.7 | 12.4 -> 12.1 | 7.1 -> 6.9 | 8.2 -> 7.6 | 3.3 -> 3.3 |
| The Way Out | regular | 22.0 -> 22.0 | 13.6 -> 13.6 | 14.2 -> 14.2 | 8.5 -> 8.5 | 9.0 -> 9.1 | 3.2 -> 3.1 |
| The Way Out | spicy | 19.4 -> 19.4 | 14.0 -> 14.2 | 14.8 -> 15.0 | 8.8 -> 8.9 | 9.0 -> 9.1 | 3.0 -> 3.0 |

The other stretches hold no such hole and were left alone. The small intestine and The Way Out still have more landings than the stomach (spirals: the same
thing many times over); the stomach has the most different things.

**Its shape** (`js/game/stomach.js`; 33 / 30 / 26 s, was 36 / 33 / 29). A calm way in with swallowed things and food. The acid rises for the first time and
sloshes; food falls in, bubbles, gum, a worm. In the middle one set piece, by the seed: **the flood** (the acid covers nearly half the rim and tilts from side
to side; the dry half is what everybody wants) or **the big squeeze** (five folds from alternate sides on a beat, then a whole ring with one hole). Then the busy
part, with a burp before it and one in it, always at least one jet, one wave and one tablet. Last, the acid drains and the valve opens at the bottom.

**What is new, and how it is marked.** Amber to red on the rim still means "will hurt here"; pink holds; mint is good.
- *The acid moves*: what is wet now is bright on the rim, everywhere it will have been before the warning is up is dim. It costs a heart and washes you out.
- *Falling food*: a wide mark, then it tumbles in from above; four tenths later spray lands beside it, marked from the start as thin marks.
- *Bubbles* swell on the wall inside their marks and go off one after another; all of a lot are marked at once.
- *Jets*: spouts swell at both ends, dribble, then acid goes right across for 0.8 s. Pick a side; a flip passes over it.
- *A tablet* lands and fizzes for 1.1 s across its whole mark. *The wave* runs round in eight pieces: run ahead of it, or let it pass.
- *Folds* close in from one side. *A string of gum* covers part of the rim and holds. *A tooth* is one more swallowed thing.
- *A burp*: mint arrows on the rim run the way it will blow, gas comes up the tube, and everybody goes about a radian round. Pressing against it holds you.
  Whoever is in gum stays put. Nothing lands while it blows.
- *Milk*: once a stretch, one carton. Five seconds in which nothing made of acid hurts, 40 points a second for wading, and sweets that lie in the acid.

**Fair**: `js/game/plan.js` works out, a twentieth of a second at a time, where somebody can stand and still come through everything that lands, lasts, moves
or shoves. The maker only takes a lot if whoever is alive has a way at 0.8 of running speed after 0.26 s to notice. The bot uses the same sums, on what can be seen.

**The look**: coral, ochre, deep red and rose walls instead of olive, wet, with folds along them and a squeeze running down them (never at the rim); the acid
has ripples, glints, bubbles, froth along the wall and a little steam. New clay: tooth, tablet, bubble, spout, arrow, milk. New sounds: pop, jet, burp, plunge, fizz.

**Cost of a picture in the stomach**, how often the average spot is painted: 1.33 before and about 1.6 / 1.5 now (flood / big squeeze) at 1280 x 720, 1.37 before
and about 1.6 / 1.5 now at 412 x 915; most in one picture 2.0. The small intestine and the colon reach 1.8 and 1.9. Draw calls about 5 before, 9 now, 15 at most.
The pictures a second are unchanged (60 at most).

**Tests**: `dev/game-test.mjs` has the stomach's own part. `dev/stomach-shots.mjs` leaves a picture of each new thing in `dev/shots/` and measures the cost.

**Rough**: nobody has played it or heard the new sounds. The careful bot is clean on seeds 1 to 300 at every pace; on 301 to 600 it was hit once (Spicy 592, held by
a string of gum). A course takes 17 to 41 ms to make, depending on what else the machine does. Milk is only
explained by its word and one line in How to play.

## 6. Round 3: the rings (2027-01-01)

The owner: "the shading on the rings is not great, make them slightly shiny and responsive to lighting that would come from the center and should feel more like
concentric, subtle, rings (so each ring would be made of relatively fat, raised ridges, lmk if you need reference or if you can just give me some variations."

Looks, all numbers in `js/render/rings.js` (`RINGS`): `?rings=d|e|a|b|c|old`, or Settings, Tube (all but e). The address wins over the save. Default: **d**, the coils of 6.1 (it was b for a day).
- **a, Soft**: ridges 0.62 rim radii apart, nearly matt, a broad sheen.
- **b, Wet**: 0.54 apart, a narrow bright line of light on each ridge, a little light along the edges.
- **c, Fat**: 0.94 apart and twice as high, deep valleys, warmer in the light and cooler in the shade.
- **old**: the flat ragged layers, 0.86 apart, with the shader they always had.

**How a, b and c work.** The tube is now worked out in three dimensions in the vertex shader: every ring is one ridge (valley, back, valley), true in perspective. No depth buffer: rings go
from far to near and the rows of a ring from back to front, so a ridge hides the valley behind it. Valleys go outward; the top of a ridge is where the hole always was, so nothing
about where things land moved. One lamp on the middle line of the tube 0.75 rim radii ahead (`stage.lamp`): it follows the bends and leans 0.42 toward the players (halfway between two),
and the wall it leans to shines most. The shine is held back to slopes a ridge really has, or far ridges would have none. Neighbouring rings are nearly one colour (a step would draw a
line in the valley), a place's own shape is kept but turns slowly from ring to ring, and nearer than the rim the tube runs straight at the eye. Far rings are cut more coarsely (`CUT`).

`node pootube/dev/rings-shots.mjs [folder] [one]` makes the comparison sheets in `dev/shots/` (rings-compare-1, -2, -phone, rings-lamp-b) and measures the cost. Measured cost: on this
laptop's built-in Intel graphics, busy with other work, milliseconds a picture (the tube alone / everything): at 1280 x 720 old 0.74 / 1.11, a 1.15 / 1.48, b 1.21 / 1.61, c 1.10 / 1.47. At a
phone's 822 x 1826 two readings far apart: old 1.2 / 1.6, b 1.5 / 2.0 in one, old 1.4 / 2.1, b 2.7 / 3.6 in a busier one. So the tube costs about half as much again, up to nearly twice; a picture
has 16.7. The average spot of the tube is painted 1.04 times (old 1.01), one draw call more.

**Rough**: judged from still pictures only. Nobody has seen it move at speed or run it on a phone. In c the valley just outside the rim is a wide dark band.

### 6.1 The coils (2027-01-01, the same day)

The owner, with a picture of a hand-rolled coil of clay (`.claude/plans/hatch-rings-ref.png`): "i was hoping that the down the hatch layers would have more modeling like this: maybe it's possibe to
do that with a sine of distance with some layers and offsets and abs". a, b and c were ripples: round valleys, even spacing, true circles, gloss.
- **d, Coils** (default): separate fat hoops, 1.1 rim radii apart. **e, Spiral**: the same, but each goes one hoop deeper in a turn, so it is one rope. They look much alike.
  e is not finished: on bends small dark nicks show at the bottom where it meets itself. So it is not in Settings, only `?rings=e`.
- **Profile**: abs(sin) along the tube, a half circle: round on top, straight down into a sharp crease (`COIL_VS`).
- **Uneven**: every crease has a random number of its own, and from it a curve round the tube (three sines), for some a place where it is squeezed toward its neighbour, and a depth. Both ropes beside it use the
  same curve, so it belongs to the clay. Rope tops wobble a little too. `2 * wander + pinch` must stay under 0.85 or creases cross.
- **Light**: matt, a sheen of 0.05. The lamp leans and bends as before but hangs 0.3 in front of the rim, so the side that faces us is lit. The rope in front hides the crease itself, so its shadow is laid on the
  next rope by how far a spot is, as seen, from that rope's edge (`vS.z`). Creases beyond the rim are kept narrow. Nothing is ever a flat full-bright colour.
- **Skin**: the clay tile drawn out round the tube (strokes), and as it is (dents, blotches), quieter near the rim.
- The middle and width of the tube come from a table by depth (`stage.bends`), so ropes that stray still meet; the back of a rope that cannot be seen is not drawn.
- **Cost**, final code, milliseconds a picture (tube alone / everything), machine shared with other work: 1280 x 720 old 0.91 / 1.23, b 1.31 / 1.65, d 1.90 / 2.35; a phone's 822 x 1826
  (on this laptop) old 1.29 / 1.58, b 1.80 / 2.13, d 2.03 / 2.56. So about twice the old tube. Painted 1.16 times, 16 rings.
- `PART=coils node pootube/dev/rings-shots.mjs` makes `rings-coils.jpg` (beside the picture) and the stills `rings-d-*.jpg`; `PART=cost LOOKS=old,b,d` only measures; `BASE` is another server.
- **Checked**: no jump from one picture to the next while it scrolls (90 steps, middle and outside apart; d changes less than b). Nobody has seen it move, or on a phone.
