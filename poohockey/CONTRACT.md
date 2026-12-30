# Poop Hockey: the build contract

Air hockey on a wet restroom floor, for poopfriends.com/poohockey. One or two players on one screen.
The owner's words (2026-12-29):

> "if this is going to be worth a steam purchase I think it's going to need more like 20 mini two player games for couch co-op or
> online ... some can be simple like air hockey or Pong."

It was built as "Cake Hockey", with a urinal cake for a puck. The owner, the same day, after playing it:

> "cake hockey should just be poop hockey and the puck should be poop and it should leave behind streaks of poop that alter how it behaves
> when it travels back across."

So the name and the streaks are the owner's; how a streak alters things (below) is the main session's choice. Everything else here is the main
session's design and the builder's, and can change. It is our own game: no names, art or layouts from
any other. The ground rules, the heat rules and the habits are those of `poodrain/CONTRACT.md` (0, 0.1, 2, 7).

## 1. The game

- The puck is a **poop**, seen from above (in the code `match.poops`; until 2026-12-29 it was a urinal cake and `match.cakes`). Each player pushes it with a **plunger** seen from above. The goals are floor **drains** in the end walls.
- The table is 1440 x 720 units (`catalog.TABLE`), x along it, y across, 0,0 in the middle. Player 1 (index 0) has the -x half, player 2 the +x half.
  A poop down the drain at +x is a point for player 1.
- **Lying down** (sheet 1600 x 900, or as much wider or higher as the window is) the table runs left to right. **Upright** (sheet 900 x 1035..2000) it is turned a quarter: player 1 at the
  bottom, player 2 at the top, and with two people everything player 2 reads is turned round for them. Rules never know which way it lies
  (`catalog.sheetX/sheetY`, `tableX/tableY`, set by `place()`).
- First to 7 (or 5, or 11). A plunger stays in its own half and out of the drains.
- **Physics** (`js/game/match.js`): fixed steps of 1/120 s, cut finer when something is fast, so that nothing moves more than `TUNE.bite` units
  between two looks. The plunger's own speed goes into the poop; the poop has a top speed; the four corners are round.
- **Streaks** (`TUNE.streak`, `match.streaks`): a poop moving faster than `min` smears the floor behind it, in straight pieces that end at every
  bounce. A piece stays `last` (15) seconds, weaker for its last `fade`. A streak is sticky and works like a rail: a poop on one loses the part of
  its speed that goes ACROSS the streak (`grip` a second) and keeps the part that goes along it, so it is slowed and dragged round to run along
  the streak. Along a streak nothing is lost. No streak makes a poop slower than `keep`, and a poop is not held by what it laid in the last
  `fresh` seconds. Both tables have streaks; a puddle washes away the ones under it. `skid {id, x, y, a}` is sent while a streak is dragging a poop.
- **How the muck looks** (the owner, 2026-12-29, of the first streaks, which were soft brown lines: "poop hockey's trail painting should use things
  from poopainter - it should splatter and be real gross - right now it's just leaving a brown airbrush trail, boring"). `js/render/paint.js` does
  it Poopainter's way: the stage lays dabs (`stage.dabs`: lumps along the poop's way while the rules say it smears, and bits that fly off every hit,
  wall and goal and land as teardrops); each dab is a soft kernel added into a small field of thickness in table space; the field is cut into goo
  with a rounded edge and lit (key light, window reflection, shadows, corn), and what is thinner is a stain. The field dries evenly so that
  thickness 1 is gone in `streak.last` seconds, like the rule's pieces, and much faster under a puddle. Only the smear is sticky: the splatter is
  for looks. HEAT: the lit picture is one sprite of the batch; new dabs light only their own rectangle; drying is a whole pass about six times a
  second; with a clean floor a frame is 2 draw calls, with muck being laid at most 5.
- **Breaking apart** (the same day: "maybe sometimes if it's been hit hard enough it'll break apart into multiple pieces"; `TUNE.split`): a
  plunger that meets the poop at `hard` (1540) or more breaks it, `chance` (0.6) of the time, into three pieces of `size` of its radius, fanned
  out the way it was going (`split {id, ids, p, x, y, a}`, "Splat!"). It is still ONE poop: the first piece down a drain is the goal, the other
  pieces go with it (`clump {id, x, y}`) and a whole one is served. Not while there are two poops, a big or tiny one or a warning, not for a
  piece, and not again within `again` (12) seconds. About three times a match between the two better computers; the sleepy one never hits that hard.
- **The drip**: a poop that has been in one half for `TUNE.stuck` (7) seconds gets a drop from the ceiling (its shadow is seen `dripWarn` before) that
  knocks it over the middle line. If it is still there it drips again after `dripAgain`.
- **Tables**: `clean` (shown as "Plain") has only the streaks. `messy` (the default) has one small thing at a time, each announced `TUNE.warn` (1) second ahead:
  `puddle` (the poop speeds up in it and curves the way its swirl turns), `twin` (a second poop for a while; both count), `big`, `tiny`.
- **Hands** (`js/ui/input.js`): a finger takes the plunger of the half it lands in and keeps it; alone, every finger, both sets of keys and every controller are
  player 1's, and the mouse needs no button. Two people: W A S D and the arrows; controller 1 and 2 (left stick or d-pad); the mouse drags either half's plunger.
- **Computer** (`js/game/cpu.js`): Sleepy, Steady, Sharp. It sees the poop late, has its own top speed, and moves its plunger with the same
  physics as a person's.

All numbers are in `js/core/catalog.js`.

## 2. Files

```
index.html, css/app.css, css/ui.css
js/core/catalog.js   every number and name, and the sums between table and sheet
js/main.js           the shell: canvas, loop, save, settings, window.app
js/game/             index.js -> createMatch: the rules, no DOM (match.js, cpu.js, rng.js)
js/stage/            index.js -> createStage: what is on screen and when (sprites, words, drops, the dabs of muck)
js/render/paint.js   the muck: field of thickness, drying, lighting (see section 1)
js/art/, js/render/  the clay pictures (baked once, kept in IndexedDB `poohockey-art`) and the renderer
js/ui/               screens, HUD, every hand on the table (input.js)
js/audio/, sounds/   the engine and tools from poodrain, this game's sounds
dev/                 game-test.mjs, audio-test.mjs (node), page-test.mjs with browser.mjs (headless Edge), tile.jpg (480 x 360, for the main page)
```

## 3. Interfaces

```js
createMatch({ players: [{ friend, name, cpu: 0..3 }, ...], table: 'messy' | 'clean', goals, seed }) -> match
match.step(dt)                 // any dt up to 0.1; whole steps inside, the rest carried over
match.aim(p, x, y)             // the plunger goes to this place on the table (mouse, finger)
match.push(p, dx, dy)          // a stick or keys: a direction, length 0..1; table directions
match.pushers[p] = { x, y, vx, vy }      match.poops = [{ id, x, y, vx, vy, r, spin, twin, left, state: 'live' | 'drain', t, drip, ... }]
match.streaks = [{ on, x0, y0, x1, y1, ux, uy, len, w, t, by, twin }] (always `TUNE.streak.max` of them; read `on`)
match.puddle = null | { x, y, r, turn, t, left }        match.warn = null | { kind, t, x, y, turn }
match.state = { phase: 'count' | 'play' | 'goal' | 'over', t, count, score: [a, b], winner, rally, bestRally, fastest: { speed, p }, time }
match.events                   // emptied at the start of step()
```
Events: `count {n}`, `go`, `hit {p, x, y, k 0..1, a}`, `wall {x, y, k, a}`, `goal {p, by, x, y, score, own}`, `serve {x, y}`, `warn {kind, x, y}`,
`mess {kind, x, y}`, `messEnd {kind}`, `dripWarn {id, x, y}`, `dripOff {id}` (it got away in time), `drip {id, x, y}`, `skid {id, x, y, a}`, `point {p}` (one goal from winning), `over {winner}`.

```js
createStage({ match, view }) -> stage
stage.step(dt), stage.resize(), stage.items / itemN (sprites in SHEET units, in drawing order), stage.flash, stage.events, stage.state.busy, stage.words (from the renderer), skip(), settle()
createRenderer(canvas, { art, quality }) -> { draw(stage), setLevel(match), resize(), setQuality(q), gl, stats, words, missing }
```
`app` (from main): `start({ mode, friends, cpu, table, goals, seed })`, `again()`, `menu()`, `pause(on)`, `step(n)`, `bench(n)`, `aim`, `push`,
`screen`, `match`, `stage`, `save`, `setVolume`, `setQuality`, `skip()`, and `window.appBack()` for the phone's Back button.

URL: `?manual` (no loop: `app.step(n)` sixtieths), `?start` (`&mode=one|two &table= &goals= &cpu=1..3 &seed= &f=rabbit,cow`), `?auto` (the computer
plays both), `?mute`, `?fresh`, `?render=debug`, `?q=0|1|2`, `?debug`.

## 4. Heat

The loop runs only during a match, at most 60 pictures a second (`beat` in main); title, menus, pause and a settled result draw nothing. The table is
put together once a match into one picture; each frame is that picture and one batch of sprites. No 2D canvas is redrawn during play and the HUD's
DOM is touched only when a number changes.

## 5. How to test

- `node poohockey/dev/game-test.mjs` (rules), `node poohockey/dev/audio-test.mjs` (clicks and loudness; nobody has listened).
- `node poohockey/dev/page-test.mjs <out folder>`: a headless Edge plays it at 1280 x 720 and 412 x 915, counts frames and draws, takes pictures.
- Every test page is opened with `?mute`.
