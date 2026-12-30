# Don't Step In It: the build contract

A game like snake for poopfriends.com/poosnake: you cannot stop going, a trail of poo comes out behind you, and you must not step in it.
The owner's words, all of them:

> (2026-12-30) "how about a game like snake where you leave a trail of poo and have to avoid it - with some complications - make it
> interesting and weird. sorry for the vague direction."

So these are theirs: it is like snake; you leave a trail of poo; you have to avoid it; there are complications; it is interesting and
weird. Everything else in this file (the name, every rule, number and list) is the main session's reading and can change. Where a rule
here turns out dull or unfair when you play it with the bot, change it and say so in section 4: "interesting and weird" outranks my list.

**It is its own game.** There are many older games in which a line grows behind you. Take nothing from any of them: no names, no
characters, no levels, no sounds, no layouts, no look. Ours is a clay bathroom floor and a Poop Friend who cannot hold it.

**Whoever you play is a Poop Friend**, one of the cast in an animal suit, never a plain animal and never a snake (the owner corrected
exactly this on another game the same day). Use the redesigned cast: the figures and colours are in `poofighter/js/clay/cast.js`, the
reference pictures in `poostudio/dev/cast-v2/`. Faces are two big black eyes and a mouth, no nose. The poo is brown.

House style: everything is clay, photographed. Mid-century colours (teals, browns, plums, hot pink, bone white), cute and a bit
disgusting, for trouble-making twelve-year-olds. This first pass is about how it PLAYS. Keep pictures simple and readable, no polish
rounds, except for one thing: **the poo on the floor must look good and gross** (lit, lumpy, glossy when fresh), because it is the game.
The owner said of another game's trail, "right now it's just leaving a brown airbrush trail, boring"; `poohockey/js/render/paint.js` is
the answer they accepted there. Start from it.

The ground rules, the heat rules and the habits are those of `poodrain/CONTRACT.md` sections 0 and 0.1 (read them; where they say
`poodrain`, read `poosnake`; one builder owns every file in `poosnake/`). The skeleton to copy is `poohockey/` (shell, clay darkroom,
sprite renderer, the muck painting, clay menus, controller, audio engine, headless tests). `poowho/` has a tiled room seen from above at a
slant with clay friends walking about in it in every direction: look there for the room and the walk. Copy what you need into
`poosnake/`; never import across games. Nobody is changing those folders now.

## 1. The game

### 1.1 The floor
One room, all of it on screen, always (no scrolling, the camera stands still): a tiled bathroom floor seen from above at a slant, walls
round it. About 1600 x 900 units lying down; on an upright phone the room is upright instead (about 900 x 1500), chosen when a run starts.
Walls are walls: walking into one is the same as stepping in it (1.4).

**The floor keeps what is on it.** The muck is not a line of segments but a field: a grid over the floor (cells of 5 to 6 units) that
holds how much is on each cell and how fresh it is. Everything in the game writes to that grid or reads it: you lay it, things smear it,
carve it, wash it, burn it, cover it; your feet read it. The picture is made from the same grid (so what you see is what trips you, to
the cell), drawn lumpy and lit, glossy while fresh, darker and crusted once dry (about 6 s).

### 1.2 Going
You never stop. The stick, the arrows or WASD (or a thumb dragged anywhere on a touch screen) say which way you want to head, and the
friend turns towards it at a limited rate, so a U-turn is a small circle and not a flip. Speed starts gentle and creeps up with every
thing eaten. Your feet are a small circle, shown as a shadow under the friend: that circle is all that can step in anything.

Out of your behind comes the trail, a fat coil as wide as you are, without a break. It starts just far enough behind that you never trip on
what you have only just made.

### 1.3 The one button: hold it in
Hold the button and you clench: nothing comes out, so you leave a gap in your trail, a door you can come back through. But it builds up
(a meter round your feet, the friend goes red and shakes). Let go and it all comes out at once as one lump, round and wider than the
trail, bigger the longer you held, and the push of it throws you forward for a moment. Hold too long (about 2.5 s) and it goes by itself:
the biggest lump, no push, and a ring of splatter. So doors cost boulders. This is the thing to get feeling right first.

### 1.4 Stepping in it
First guess: you have **three clean shoes**. Step in muck (or a wall, a rolling ball, the robot) and you slip: a shoe is lost, you skid
straight ahead out of control for a moment, smearing what you went through (the field is pushed along and thinned, which may open a way
or close one), then you get a second of grace, blinking, to steer clear. No shoes left: the run ends, face down in it. A setting on the
setup screen, "One shoe", makes the first slip the last. The owner has found other games here "a bit hard" and asked for slips that slow
you instead of ending you; lean kind on the easy pace.

### 1.5 Eating
There is always food on the floor (two or three things at once, in places you can reach). Eating is the score and the speed. Plain food
(corn, mostly) is points. Some food does something, shown on the friend and in a few words on screen. First list, six, each must be
readable at a glance and each must come up often enough to matter:

- **Chili**: for five seconds your feet are on fire and so is what comes out. You may run through muck: it burns away where you pass,
  leaving a clean scorched lane. The way out of a trap.
- **Cheese**: you are blocked up. Six seconds of nothing coming out at all (free doors everywhere), then, wherever you are, a boulder.
- **Prunes**: the runs. Much faster, a thin watery trail that spreads a little after it lands, double points while it lasts.
- **Beans**: two seconds later (a rumble warns) a blast: everything within a short reach of you is blown off the floor in a ring, and you
  are thrown forward.
- **The paper roll**: for a few seconds paper unrolls behind you instead of poo. Paper may be walked on, and it may be laid OVER muck: a
  bridge. After about ten seconds it has soaked through and is muck like the rest.
- **A bar of soap** (not eaten: kicked): walk into it and it shoots off the way you were going, wiping a clean lane, and bounces once.

### 1.6 Who else is on the floor (the weird part)
- **The dung beetle.** Walks in from a wall, finds the trail, and rolls itself a ball out of it, which eats a gap in the trail (a door you
  did not have to pay for). Then it rolls the ball away in a straight line: a moving thing not to step in, leaving a thin smear, bouncing off
  walls, coming to rest as a lump after a while.
- **The robot vacuum.** Our own, with a name and two eyes (no make, no likeness of a real one). It trundles in straight lines, turning
  at walls, and sucks dry muck clean off the floor: a helper. But if it drives through FRESH muck it gets it in its brushes: a red light,
  faster, and for eight seconds it smears a thin trail of its own wherever it goes. So you choose where your fresh trail lies. Bumping
  into it is a slip.
- **Flies** gather on the oldest muck. Only to look at; a few sprites, never a cost.

### 1.7 The mop
The room does not stay the same size. Every so often (first guess: every 40 s, or sooner when a third of the floor is covered) a bell and
an arrow on one wall give three seconds' warning, then a wave of mop water crosses the floor from that wall to the opposite one. It
washes every bit of muck along with it and piles it against the far wall as a deep bank that stays. The floor is clean again and one
side shorter. You are lifted and carried a little way by the wave, not hurt. Each wave comes from another wall. After four or five the
room is small and fast and the run ends soon: that is the arc of a run, two to four minutes for somebody good.

### 1.8 Points
Food eaten (more for each one eaten soon after the last), the length of trail laid, doubled things while on prunes, a little for every
squeeze through a door of your own, for every wave survived. Best scores are kept for each pace. The result names what did you in.

### 1.9 One and two
- **One**: for the score. Paces: Easy, Regular, Nasty.
- **Two on one floor** (this matters: the site is collecting two-player games): each a friend of another colour, each trail a shade of
  its own (milk and dark, say) but anybody's muck trips anybody. Whoever still has a shoe wins the round; first to three rounds. Lumps are
  traps, soap is a weapon, chili goes through the other one's walls. Bumping each other shoves, never slips.
  Player 1: WASD and Space, or the first controller. Player 2: arrows and Enter, or the second controller. Two thumbs on one phone: each
  half of the screen is one player's (drag to steer, a second finger of the same half to clench).
- **Against the computer**: the same as two, the second friend steered by the test bot (it has to exist for the tests anyway). If it plays
  badly, say so and leave it in.

### 1.10 Hands
| | keys | controller | touch |
|---|---|---|---|
| head that way | WASD or arrows | stick or d-pad | drag a thumb anywhere |
| hold it in | Space | A | a second finger, or a big button bottom right |
| pause | Escape | Start | the pause button |

The first runs show the hands on a card for six seconds. Help: four cards (going and the trail, holding it in, what to eat, who else is
on the floor and the mop).

## 2. How it is built

Plain ES modules, WebGL2, no libraries. The house layout: `js/core/catalog.js` (every number, name and word), `js/main.js` (shell, loop,
save, `window.app`), `js/game/` (the rules: the field, going, the button, slips, food, the beetle, the robot, the mop, points, the bot;
pure, runs under node, the same seed and hands give the same run), `js/stage/` (what is on screen and when), `js/art/` and `js/render/`
(clay pictures baked once and kept in IndexedDB `poosnake-art`; the sprite renderer; the muck drawn from the field), `js/ui/` and
`css/ui.css` (screens with the site's clay kit and nothing else: `/menu/CLAY-UI.md`, `/menu/clay-ui.css?v=1`, `/menu/clay-ui.js?v=1`,
`pfClay.home()` at the top left of the title), the controller helper (`/menu/pad.js?v=3`, `/menu/PAD.md`), `js/audio/` and `sounds/`,
`dev/`.

```js
createRun({ mode: 'one' | 'two' | 'cpu', pace: 'easy' | 'regular' | 'nasty', oneShoe: bool, upright: bool, seed }) -> run
run.step(dt)             // any dt up to 0.1: fixed steps inside, the rest carried over
run.hands[p] = { x: -1..1, y: -1..1, hold: bool }      // levels; the rules find the press and the release
run.friends[p], run.field, run.food, run.things, run.state = { phase, clock, score, ... }, run.events
```
`window.app`: `start({ mode, pace, seed })`, `again()`, `menu()`, `pause(on)`, `step(n)` (n sixtieths), `bench(n)`, `screen`, `run`,
`stage`, `save`, `setVolume`, `setQuality`, and `window.appBack()` for a phone's Back button.
URL: `?manual` (no loop), `?start` (`&mode= &pace= &seed=`), `?auto` (the bot plays, for tests and pictures), `?mute`, `?fresh`, `?debug`,
and for trying one thing: `?food=chili` (only that special comes up), `?who=beetle|robot|none`, `?mop=10` (seconds between waves; 0: never).
With `?debug`: keys that drop each food at the friend's feet, call the beetle, the robot and the mop, give back a shoe, and show the
field's cells and the feet's circle.

**Heat** (`poodrain/CONTRACT.md` 0.1, all of it; the owner's phone got hot on an earlier game and they minded):
- the field is small (tens of thousands of cells), stepped at most 30 times a second, and only the rows that changed are sent to the
  graphics card; one pass draws the muck, no chains of full-screen passes, no feedback buffers each frame;
- everything else in one or two sprite batches; no post-processing;
- the loop runs only during a run, at most 60 pictures a second; title, menus, pause and a settled result draw nothing;
- no allocation in `step()` or `draw()` after the first second.

## 3. How to test, and what to hand back

- `node poosnake/dev/game-test.mjs`: the same seed twice; every rule of section 1 (the trail never trips its maker from behind; a held
  button leaves a gap exactly as long as it was held and a lump of the right size; a slip costs a shoe, skids, smears and gives grace;
  each food does what it says, on the field; paper bridges and then soaks; the beetle carves a gap and its ball rolls; the robot cleans dry
  and smears after fresh; the mop clears, banks and shortens the room; food never comes up where it cannot be reached; two friends and a
  round's end). **Bots, so the paces can be judged**: one that steers at random, one that only avoids what is in front of it, one that
  also uses the button and the foods. Over a few hundred runs each: how long a run lasts, what ends it, points, how much of the floor is
  covered when the mop comes. The careless one should be done in under 25 s; the good one should last 90 to 180 s on Regular and be
  ended by the shrinking room, not by luck. `step` time.
- `node poosnake/dev/page-test.mjs <out folder>`: headless Edge at 1280 x 720 and 412 x 915: title, a run by the bot, a close look at the
  muck (fresh, dry, smeared, banked, burnt, papered), each food at work, the beetle with its ball, the robot dirty, the mop half way, two
  players, pause, the result; frames and draws on the title, in play and on pause at a made-up 120 Hz display; pictures saved. Look at the
  pictures yourself and say what you see, including what looks wrong. Can you tell at a glance at phone size where you may walk?
- Every test page is opened with `?mute`. Nothing may sound on the owner's machine, and nobody on this build can hear: say plainly that no
  sound was listened to. A real controller is plugged into this machine: test pages replace `navigator.getGamepads`.
- `dev/tile.jpg`, 480 x 360: one good picture of a friend boxed in by its own trail, for the site's main page (the main session puts it
  there).
- Do not touch anything outside `poosnake/`. Do not commit, push, or stamp. Do not start or stop the dev server
  (`http://localhost:8377/poosnake/`). If a page fails to load a file, wait a few seconds and load it again before believing it.
- Scratch files: `C:\Users\david\AppData\Local\Temp\claude\s\712389835437\scratchpad\snake\`.
- **The disk.** The owner's disk filled up on 2026-12-29, partly with what test runs left behind: every headless browser makes a profile
  folder of 50 to 450 MB. So: start a browser only through `dev/browser.mjs` (the copy from `poohockey/dev/browser.mjs`: its `close()`
  waits for Edge and retries the removal; give its `mkdtempSync` the prefix `snake-`) and always call `close()`, also when a test throws
  (`try/finally`); never write a one-off script that starts Edge another way; one browser at a time (another builder is testing another
  game on this machine at the same time: be patient with a slow page, and never touch a profile folder that is not `snake-*`). Pictures
  are JPEG, not PNG. Keep the scratch folder under 300 MB; at the end, remove from `%LOCALAPPDATA%\Temp` the `snake-*` profile folders
  your runs left, and only those.
- Write section 4 of this file as you go ("Settled while building": every choice of yours that this file did not make, newest last), and
  end with a plain report: what works and the numbers you measured, what you did not check, what looks wrong, what you would change next.

**If time runs short, this is the order that matters:** going and a trail that looks gross and trips you exactly where it is drawn; the
button (gap, lump, push); slips and shoes; eating and speed; the mop and the shrinking room; chili, cheese, the paper roll; the beetle
and the robot; two players; the remaining foods; against the computer; menus and help.

## 4. Settled while building

Newest last.

- **Room and grid.** Lying down the floor is 1482 x 756 units inside a 1600 x 900 picture; upright it is 840 x 1380 inside 900 x 1524. Cells
  are 6 units (about 31,000 of them). Muck trips you from an amount of 80 of 255 (`TRIP`); the feet and the shader use the same number, so
  the edge you see is the edge you trip on (`?debug`, key C shows the cells).
- **Going.** Feet are a circle of 11 units; the trail is 34 wide and comes out 38 behind; the tightest circle has a radius of 36. The tests
  walk that circle at every pace, slow and well fed, and never meet their own fresh trail.
- **The button.** A press under 0.09 s makes no lump. The lump lands a little further on than where you let go, so the door stays as long as you
  walked while holding, less about 25 units for the round ends. Lumps are 48 to 94 across, 104 when it goes by itself. After that the button
  must be let go before it works again.
- **Slips.** A slip takes back 40% of the speed won by eating. The skid ploughs through what is there. Grace lasts 1.5, 1.1 or 0.85 s by pace,
  and up to 1.2 s longer while you are still standing in muck. A wall turns you round.
- **Eating.** Seven things: corn and six special ones. Corn is 10, times up to 6 for things eaten within 4.2 s of each other. Going back through
  your own door is 15, a wave 50, forty units of trail 1. Chili burns the banks too and leaves soot. The cheese boulder is 104 across. Prunes
  make you 1.4 times as fast and the trail spreads three times in the first 1.4 s. Beans clear 128 units round you. Paper lasts 5 s and
  soaks through in 10. Soap bounces once and shoves the other friend.
- **Who else.** The robot is called Nigel. A beetle's ball that has come to rest is a lump.
- **The mop** comes every 42, 33 or 26 s by pace, a little sooner each time, and early when a third of the floor is covered, but never within
  9 s of the last one. The bank is packed: its depth depends on what was washed, and is at most a quarter of the room that is left. The four
  sides are used in turn before one comes again.
- **Two.** The second trail is dark, the first is milk brown. If both go down in the same instant nobody gets the round. The best score is kept
  for each pace, and separately for one shoe. The card with the hands is shown for the first four runs.
- **The field as a whole is stepped 5 times a second** (drying, soaking, soot fading). Laying, wiping and feet touch only the cells they are on, 60
  times a second with the rules.
- **After the first look at pictures**: soot is a smooth smear (it was grey squares), the paper roll is drawn end on (it looked like a skull),
  the beetle walks clear of its ball, the bank reaches into the corners and is deeper than at first, words that
  would land on one another step aside, the big words stand above the middle, and the bean blast tints the picture half as much.
- **How the bots do** (200 runs for each line; half of them last longer than): random 16, 14 and 12 s on easy, regular and nasty; one that only dodges
  133, 106 and 84 s; the good one 135, 134 and 105 s. On regular the good one makes about 2,260 points, lives through 3 waves, and uses 9
  doors; with one shoe it lasts 63 s. It slips more as the room shrinks (0.6 a minute before the first wave, about 5 after the sixth), but what it steps in most is its
  own trail (38%); the banks are 16%.
- **Two things the bots say that are not settled.** Easy is hardly longer than regular for the good bot. Not looked into; the slower mop
  leaving a fuller floor is a guess. And the button is not needed to survive: told never to use it on purpose, the same bot lasts 128 s
  instead of 135 (50 runs each, before the banks were made deeper: too close to call). A door is a convenience and points, not a lifeline, for something that can see the whole floor at once.
