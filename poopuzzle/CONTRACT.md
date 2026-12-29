# Backed Up: the build contract

The Poop Friends puzzle game, at poopfriends.com/poopuzzle. Working title "Backed Up" (the main session's; the owner may rename it, so
keep the name in one place per module).

The owner's words: "a puzzle game like super puzzle fighter or dr. mario - where, when you win, you poop on your opponents head, and it
drips down, then fills up their portrait box with poop."

**It is its own game.** It belongs to the family of two-well versus puzzlers and takes nothing else from any of them: our own pieces,
rules, names, look and sounds. Do not copy pieces, rules that are peculiar to one game, art, sounds or names from any existing game.
What makes this one ours is the liquid: what you send the other player is poop, it pools, it dries, and it can be flushed.

House style: everything is clay, photographed. Mid-century colours (teals, browns, plums, hot pink, bone white), cute and a bit
disgusting, for trouble-making twelve-year-olds. Characters are people in animal suits: big black eyes, a mouth, no nose, bendy limbs.
**The characters are work in progress: use the figures as they are, add poses, do not redesign anybody.**

This folder began as a copy of Poo Golf's engine (itself Angry Poop's). `ENGINE.md` is that engine's contract: read its sections on
art (6), figure (7), render (8), audio (9), ui (10), and 13.1 (the live view) for how the copied folders work. Where this file and
`ENGINE.md` disagree, this file wins. Poo Golf itself is next door in `poogolf/` (read-only) if you want to see the engine in use.

## 0. Ground rules for every agent

- Plain ES modules, no build step, no libraries, no network requests except files under `poopuzzle/` (the audio module may fetch from
  `/music/` exactly as the copied `js/audio/music.js` does). WebGL2.
- **Your files only** (section 2). Touch nothing outside them except `poopuzzle/dev/<module>-*`. `js/core/catalog.js`, `js/main.js`,
  `index.html`, `css/app.css` and this file belong to the main session. Never edit another game or anything else in the repo
  (`poogolf/`, `angrypoop/`, `poofighter/`, `music/` ... are read-only; copy what you want, say where it came from).
- **The owner may open the page at any time.** Never leave a module that fails to import. Build in a side copy (`x.next.js`) if a
  change takes more than one save, then swap. Delete side copies and temp files when you finish.
- The page must still load when another module is missing, throws, or is not there yet: defend your inputs (a sprite name you do not
  know, a missing field, a module that is still the golf copy).
- Pure logic (`js/game`) must run under node with no DOM: no `window`, `document`, `performance` without a guard.
- Test what you claim. Node tests for logic; for anything on screen open the real page in your own browser tab
  (dev server `http://127.0.0.1:8377/poopuzzle/`, already running, never start or stop it; `tabs_create`, set 1280x720, reset the size
  and close your tab when done; after using a phone-sized viewport in a tab, open a fresh tab before judging screenshots).
  A hidden tab barely runs requestAnimationFrame: use `?manual` and `app.step(n)`. Scripted loops must finish in under about 25 s a call.
- **Run heavy node tests one at a time**, never in parallel, and do not leave anything running. The owner noticed the machine labouring.
- Never show or log anything about the owner. Never push, never commit.
- Your final report: what works (with the numbers you measured), what you did not verify, anything you changed that the contract did
  not ask for, and every request you have of another module or of main. Plain words. If something does not work, say so.
- Performance: the owner's laptop has Intel UHD graphics, and phones matter. A whole frame (two wells, two live figures) under 10 ms
  at 1280 x 720 there.

## 1. The game

Two wells side by side, one per player. Pairs of food bites fall into each. Four or more bites of one colour touching (side by side or
one on top of another) are **digested**: they vanish, what is above falls, and if that makes another four it is a **chain**. Every
digestion sends poop to the other player's well. The round is lost by the player whose well backs up so far that the next pair cannot
get in. A match is the first to `MATCH.wins` rounds.

### 1.1 The board
`BOARD.cols` x `BOARD.rows` cells show; `BOARD.hidden` more rows above are where a pair enters and may be turned. Rows count up from the
floor. A cell holds nothing, a bite (one of `colours` foods), a **crust** (hard poo, one clear next to it removes it) or a **cube**
(two clears: the first cracks it). Everything solid obeys gravity cell by cell, so **a settled board is always a set of columns with
no holes**: each column has a height `h[c]`.

### 1.2 The pair
Two bites, each of a random food, joined: a pivot and a partner that is above, right of, below or left of it. It enters with the pivot
in column `BOARD.spawnCol` on the first hidden row, partner above. Both players are dealt the same pairs in the same order. The player
may move it left and right, turn it either way (it kicks one cell off a wall or a stack when it must; a turn in a one-cell-wide slot
flips it), let it fall faster, or drop it at once. When it can fall no further and the lock delay runs out it **locks**; if the two
bites then stand on different heights, the unsupported one falls on its own.

### 1.3 Digestion, chains and what they send
After a lock everything settles, then every group of `need` (4) or more touching bites of a colour is digested at the same moment
(chain step 1); what was above falls; any new groups are step 2, and so on. Crusts and cubes touching a digested bite (side or
top/bottom) take one hit.

Each step sends liquid counted in **units** (`BOARD.unit` = 4 units fill a cell): about
`(bites - 2) x chainMult[step]` with `chainMult` rising steeply (first guess `[1, 2.5, 4.5, 7, 10, 13.5, ...]`), then times the
sender's `ANIMALS[id].attack.mult`. A single four is a nuisance (half a cell); a three-step chain is a real attack (about four cells);
a five-step chain should nearly finish somebody.

What a player sends first cancels what is waiting in their own **tank**, unit for unit (`offset`); only the rest goes to the other
player's tank. The tank is the pipe above the well: what waits in it is visible, and so is where it will come down.

### 1.4 The pour
When a player's pair has locked and the board has finished digesting, and that turn digested nothing, the tank pours into the well
(at most `pourMax` units a turn, the rest waits), then the next pair enters. Where it lands follows the **sender's**
`attack.spread`: `aim` is the column opposite the middle of the sender's last digested group (left-right mirrored, so a clear on your
right edge lands on their left edge: aiming is a skill), spreading to its neighbours for big pours; `even` is across every column;
`scatter` is columns picked by the match's own random numbers.

### 1.5 Liquid
Liquid (`attack.kind` `wet`) sits on top of the stack and finds its level like water in a landscape of columns: it runs downhill into
the valleys of the stack, fills them, and spills over into the next. Per column: `wet[c]` units lying on top of `h[c]` solid cells.
Bites fall **through** liquid (a little slower: it is thick) and land on the solids below; the liquid they displace ends up on top and
levels again. Liquid never blocks a pair from entering and cannot stand higher than the top of the well (what will not fit stays in
the tank).

- **It dries.** A column that has held at least a cell of liquid for `dryTime` seconds (first guess 9, times the sender's
  `attack.dry`) turns its bottom cell of liquid into a crust. `dry[c]` (0..1) is how far along that is, so the picture can show a skin
  forming. A thin film (under a cell) slowly evaporates.
- **It can be flushed.** When a digested bite touches liquid (liquid directly above it, or standing beside it in the next column), that
  pool (the run of neighbouring columns that are wet) drains: first guess 3 units per digested bite, times the chain step.
  Dropping bites into a puddle to make a four at its bottom is how you get rid of it.

`pellets` arrive as crusts, one per 4 units, falling onto the columns `spread` says. `cubes` arrive as cubes, one per (first guess) 7
units. What is left over under one piece stays in the tank.

### 1.6 Losing a round
A player has lost when their next pair cannot enter (the entry cell, or the one above it, is solid after everything has settled and
poured). `danger` (0..1) says how close that is. If both lose in the same step it is a draw and the round is played again.

### 1.7 Speed
Pairs fall slowly at first and faster as the round goes on (by pairs locked, the same for both players), so a round between equal
players ends in about one to three minutes.

### 1.8 Players and the ladder
- **One player** against the computer: a ladder (`MATCH.ladder`, skipping the player's own friend), each match a best of three, each
  opponent sharper (`MATCH.ladderCpu` 1..3). Progress is saved by main.
- **Two players** on one keyboard (`KEYS`), each picks a friend.
- On a phone: one player; drag sideways to move, tap to turn, swipe down to drop (section 6).

### 1.9 The ceremony (the point of the whole game)
When a round ends, the winner's friend leaves their own portrait box, hops over onto the top of the loser's box, turns round, squats
and poops on the loser's head. It lands on the head, runs down over the face and body in drips, and pools in the box. The box fills by
half for each round lost, and **stays as full as it got** for the rest of the match: after the second loss it is full to the brim and
the loser's eyes blink out through the top of it. The winner hops home. Then the next round, or the match result.
It must be funny, readable and short: about 5 s for a round, about 7 s for the last one. Any key or tap skips to its end state.

## 2. Files and owners

```
poopuzzle/
  index.html, css/app.css, js/main.js, js/core/catalog.js, CONTRACT.md     main session
  js/game/     index.js -> createMatch                     agent RULES   (+ dev/game-*)
  js/stage/    index.js -> createStage                     agent STAGE   (+ dev/stage-*)
  js/art/, js/figure/, js/render/                          agent LOOK    (+ dev/art-*, dev/figure-*, dev/render-*)
  js/ui/, css/ui.css, js/audio/, songs/, sounds/           agent FRONT   (+ dev/ui-*, dev/audio-*)
```
`js/art`, `js/figure`, `js/render`, `js/audio`, `js/ui`, `css/ui.css`, `songs/` and `dev/` are the golf copies to start from. They
still talk about golf: making them this game's is the owning agent's job. Remove what the puzzle does not use.

## 3. game: the rules (`js/game/index.js`) — agent RULES

Pure, deterministic, no DOM. Everything about who wins is here; nothing about pictures.

```js
createMatch({ players: [{ friend: 'rabbit', name, cpu: 0 | 1 | 2 | 3 }, { ... }], seed = 1, colours = 4, wins = MATCH.wins, speed = 1 }) -> match
match.step(dt)                      // dt = 1/60, always
match.press(p, key, down)           // p 0 | 1; key 'left' | 'right' | 'down' | 'cw' | 'ccw' | 'drop'; ignored for a cpu player and outside play
match.next()                        // phase 'roundover' -> the next round ('ready'); main calls it when the stage's ceremony is done. Does nothing in other phases
match.state                         // below
match.boards                        // [board, board], below
match.events                        // what happened in the last step(); emptied at the start of step()
match.players, match.seed
match.debug                         // below
```

```js
match.state = { phase: 'ready' | 'play' | 'roundover' | 'over',     // ready: the count-in (about 2.4 s: events `count` 3, 2, 1 then `go`); over: the match is decided (after the last roundover's next())
  round: 1.., wins: [n, n], winner: 0 | 1 | -1 | null (of the round just ended; -1 a draw), champion: 0 | 1 | null, time (seconds of play this round), pairs (locked this round, the faster of the two), level (speed step) }

board = { cols, rows, hidden,
  cells: Uint8Array((rows + hidden) * cols),        // cells[row * cols + col], row 0 the floor; values: catalog.CELL
  ids:   Int32Array(same),                          // a number unique in the match for every bite, crust and cube from the moment it exists (the pair's bites keep theirs when they lock), 0 where empty: the stage follows pieces by id
  h:     Uint8Array(cols),                          // solid cells in each column
  wet:   Uint16Array(cols),                         // units of liquid on top of each column
  dry:   Float32Array(cols),                        // 0..1, how nearly the bottom cell of that liquid is a crust
  tank:  n,                                         // units waiting above
  aim:   col | -1,                                  // where the tank would pour now (the middle column of it); -1 if nothing waits or it is spread evenly / by chance
  pair:  null | { col, row (of the pivot; row is a float while it falls), rot: 0 up | 1 right | 2 down | 3 left (where the partner is), a, b (cell values: pivot, partner), ida, idb, land: [[col, row], [col, row]] (where pivot and partner would come to rest if dropped now), lockT: 0..1 },
  next:  [[a, b], [a, b]],                          // the two pairs after this one
  phase: 'wait' | 'drop' | 'settle' | 'digest' | 'pour' | 'dead',
  chain: n,                                         // the step being digested now, 0 when none
  score: n, sent: n (units, this round), cleared: n (bites), best: n (longest chain this round),
  danger: 0..1, submerged: 0..1 (how deep in liquid the pair is, for the sound and the picture) }
```
The stage draws pieces by following `ids` from cell to cell, so when things fall the game may move them to where they end up at once
and then wait the time the fall takes (`phase: 'settle'`), as long as the events below say what happened and how long it lasts.

**Events** (`{ type, p (whose well), ... }`): `count { n }`, `go`, `spawn`, `move { dir }`, `turn { dir, kicked }`, `soft`, `drop { rows }`,
`lock { cells: [{ id, col, row }] }`, `fall { moves: [{ id, col, from, to }], time }`,
`digest { step, groups: [{ food, cells: [{ id, col, row }] }], units (sent by this step, after mult), col, row (the middle of it) }`,
`hit { id, col, row, kind: 'crust' | 'cube', gone: bool }`, `offset { units }` (cancelled in the sender's own tank),
`send { to, units, col (aim on the receiver's side, or -1) }`, `chainend { steps, units }`,
`pour { units, cols: [units per column], kind, from: friend id, time }`, `land { id, col, row, kind }` (a pellet or cube arriving),
`level` (liquid moved), `splash { col, row }` (a bite went into liquid), `skin { col, row, id }` (a cell of liquid became a crust),
`flush { units, cols: [from, to], col, row }`, `dangeron`, `dangeroff`, `dead`, `roundover { winner }`, `over { champion }`, `speed { level }`.

**The computer** (`cpu` 1..3) plays inside the match with the same six presses, at a human pace, and never spends more than about
1 ms in one step (spread the thinking over frames). 1: slow, clears fours as it finds them, makes mistakes. 2: builds two-step
chains, flushes puddles. 3: builds chains of three and more, aims its attacks, defends when its tank is loaded. A level 3 should beat
a level 1 nearly always and a level 2 about three times in four; say what you measured.

```js
match.debug = { set(p, rows: ['......', '..RR..', ...] top row first, letters of your choosing for foods, crust, cube; digits for liquid if you like),
  give(p, units, fromFriend), queue(p, [[a, b], ...]), place(p, col, rot) (put the pair there and lock it), run(seconds),
  auto(p, level) (let the computer play a human's side), clone() -> match (for searching), text(p) -> the board as lines }
```

Tuning numbers (fall speeds, lock delay, repeat rates, `chainMult`, `pourMax`, `dryTime`, flush sizes, cube price) live in
`js/game/tune.js`, yours: start from the first guesses above and tune by playing computer against computer until rounds between equals
last one to three minutes, a round between unequals is clearly decided, and liquid matters (measure: how much of what was poured got
flushed, how much dried). Node tests in `dev/game-test.mjs`: every rule in section 1, determinism (same seed and presses: the same
boards to the last bit), no step over 1 ms on average with two computers, 200 computer matches with no stuck state and no board that
breaks "no holes".

## 4. stage: what is on the screen and when (`js/stage/index.js`) — agent STAGE

Turns the match into the things the renderer draws, with all the life: nothing in the rules is animated, everything here is.

```js
createStage({ match, players, theme, point }) -> stage         // point(figure, 'head' | 'eyes' | 'butt' | 'top') -> { x, y } world units, from the figure module (may be missing: have defaults)
stage.step(dt)                      // after match.step(dt): reads match.boards, match.state, match.events
stage.resize()                      // VIEW changed (a phone was turned): lay everything out again, mid-round if need be
stage.skip()                        // a key or tap during the ceremony: jump to its end state
stage.state = { busy: bool (a ceremony is playing: main waits for false before match.next()), scene: 'play' | 'ceremony' | 'result' }
stage.layout                        // below: where things are, for the UI
stage.events                        // sounds and UI cues the stage itself makes, same shape as match.events; emptied at the start of step()
// and what the renderer reads, exactly as the engine's world (ENGINE.md section 4, "The draw list"):
stage.W, stage.H (= VIEW.w, VIEW.h), stage.theme, stage.cam = { x: W / 2, y: H / 2, zoom: 1 }
stage.items, stage.itemN            // { s, x, y, a, k, fx, al, tint, dmg, glow, layer }, reused objects
stage.fx = { bands, dots: { n, xy }, parts, partN, texts }
stage.figures                       // [{ id, x, y (feet), face, pose, poseT, mood, scale, player, ... }] 0 to 2, see section 5
stage.fluids                        // NEW, below
```

**The picture.** World units are sheet units: the stage fills `VIEW.w x VIEW.h` and nothing scrolls.
- Lying down (1600 x 900): the two wells left and right of the middle, each about 384 x 768 (cell 64); between them the two portrait
  boxes (each player's friend by their own well), the next pairs, the rounds won. Each well has its tank above it with the nozzle
  over the column it will pour on.
- Upright (900 wide, `VIEW.h` 1035..2000; a phone is about 1950): player 1's well large and low, in reach of a thumb, the other
  player's well small at the top beside the two portrait boxes. Everything must still read. Leave the bottom strip (about 150 units)
  free of anything the thumb would cover that matters.
- `stage.layout = { upright, wells: [{ x, y (top left of the visible cells), cell, w, h }, ..], portraits: [{ x, y, w, h }, ..],
  next: [{ x, y, w, h }, ..], tanks: [{ x, y, w, h }, ..], pips: [{ x, y }, ..], names: [{ x, y, align }, ..] }` in sheet units.

**What moves.**
- Bites follow their ids: they fall with weight, squash when they land, lean into their neighbours (a `link.<food>` between touching
  bites of a colour so groups read as one lump), look worried when the stack is high, puff up (`.pop`) and burst into drops of their
  colour when digested, with the chain's step shown bigger each time (`fx.texts` kind `chain`, and sparks).
- The falling pair moves smoothly between columns and rows, turns about its pivot, and shows where it will land (`ghost`).
- The tank fills as units arrive (in the sender's colour) and its nozzle slides to `board.aim`. A pour is a stream from the nozzle that
  splashes where it lands; pellets and cubes drop out of it and bounce once.
- **The liquid** is drawn from `stage.fluids`: for each well a small density grid the stage fills every frame from `h`, `wet` and its
  own springs, so the surface sloshes when it is poured into, when a bite plunges in, and when it drains; a flush is a whirlpool going
  down; drying shows as the surface going dull and cracked (`skin` 0..1) before the crust appears.
- The friends live in their portrait boxes and react: watching their own well, worried in danger, straining when they send a big
  attack, cheering at a chain, wincing when a pour arrives.
- **The ceremony** (1.9): choreograph it with the two figures and a fluid in the loser's box that falls, runs down over the figure
  (treat the figure as a few round obstacles: head, body) and fills from the bottom. Keep each box's fill for the whole match. When a
  box is full, `eyes.open` / `eyes.shut` blink at the surface where the head is.
- The count-in, "Round 2", danger (the well's wall flushing red, the bites trembling), a slow-motion beat on the losing lock.

```js
stage.fluids = [{ x, y, w, h,              // the rectangle it covers, sheet units (y down)
  cols, rows, data: Uint8Array,            // density 0..255, row-major from the TOP row; the surface is where it crosses 128; smooth it yourself (values near the edge between 0 and 255) so the edge is round, not stepped
  version,                                 // bump whenever data changes
  color: [r, g, b],                        // the sender's poo colour
  skin: 0..1,                              // how dry the surface looks
  layer: 2 }]                              // drawn after the items of that layer (wells: over the pieces of layer 1 and the figures; a box's fluid: in front of the friend, behind the frame's front edge on layer 3)
```
A well's grid is about 48 x 96; a box's about 40 x 46. Four fluids at most.

Test page `dev/stage-view.html`: the stage alone, drawn as outlines on a 2D canvas, driven by a scripted or computer-played match, with
buttons to force a chain, a pour of each kind, danger, and each ceremony. Check both shapes of the sheet.

## 5. look: art, figures, renderer (`js/art`, `js/figure`, `js/render`) — agent LOOK

The engine as copied, made this game's.
- **art**: bake every name in `catalog.SPRITES` (sizes and anchors are in its comments) in the same clay, with `frames`, `icons` (every
  food, `crust`, `cube`, `star`, 96 x 96, lit) and `backdrop(theme)` (the engine's rooms are fine: a bathroom wall behind two big
  pipes is the idea; keep it quiet and a little out of focus so twelve columns of bites read on top). Drop the golf sprites. Give the
  IndexedDB cupboard its own name (`poopuzzle-art`). The bites are the most looked-at things in the game: five foods that read apart
  at a glance at 40 px (phone, the small well) by outline and by colour, each with a face, shiny where it should be.
- **render**: draws a stage as it drew a world. No dirt (`terrain`) any more. New: `stage.fluids`, drawn as wet poop: a smooth
  rounded surface from the density grid (the dirt renderer is the starting point), the fluid's colour, darker in its depth, a wet
  shine along the top edge, slightly see-through at the very surface so a bite sinking into it dims as it goes; `skin` dulls the shine
  and cracks it. Fluids are drawn after the items of their `layer`. Upload a grid only when its `version` changed. Unknown sprite: a
  pink box, never an error. Must cope with either shape of the sheet and with being asked to draw before a stage exists.
- **figure**: the same cast, modelled as they are. Two live figures at once. New poses, blended like the others:
  `box` (standing in the portrait box, watching to one side: `look` -1..1), `worry`, `strain` (pushing one out: an attack is leaving),
  `cheer`, `wince` (a pour arrives), `hop` (a jump through the air: `poseT` 0..1 across the arc), `perch` (squatting on the top edge of
  the other box, back to us, bum over the edge: the pooping pose), `push` (in `perch`, the effort), `dunked` (being pooped on: flinch,
  then resigned, eyes following the drips), `sunk` (up to the eyes in it), `win`, `lose`.
  `figures.point(figure, 'head' | 'eyes' | 'butt' | 'top') -> { x, y }` in world units for a `stage.figures` entry (where the poop
  comes out of the winner; where the loser's head and eyes are). `figures.portrait(animal, px)` stays for the menus.
- `dev/render-view.html`, `dev/art-view.html`, `dev/figure-view.html` updated to this game, each able to be judged alone (the render
  page with a made-up stage: both wells half full of bites, liquid in one, a ceremony pose).

## 6. front: screens, input, sound (`js/ui`, `css/ui.css`, `js/audio`, `songs`) — agent FRONT

**ui** (`createUI(app)`, as the engine's, sized in `--u`, upright layouts for everything: `.is-upright`):
- Screens: `loading`, `title` (the name as a clay logo, **One player**, **Two players**, How to play, Settings), `setup` (pick your
  friend, with what their attack does: `ANIMALS[id].attackName / text`; two players pick one each; one player sees the ladder and who
  is next), `play` (the HUD), `pause`, `result` (who won the match, the rounds, longest chain, most sent; again / next opponent /
  menu), `how` (one screen, pictures over words: four of a colour, chains send poop, drop bites into a puddle to flush it, it dries),
  `settings` (music and sound volume, change the keys).
- HUD: both names by their boxes, rounds won (`stage.layout.pips`), score, the chain call-outs and numbers from `stage.fx.texts` on
  the overlay, what is in each tank in plain numbers if it helps, pause. In the first match say what to do in a few words at the
  moment it matters (the first pair, the first liquid: "Drop bites in the puddle to flush it", the first crust). Whose keys are which
  must be on screen at the start of a two-player match.
- **Input is yours** (`js/ui/input.js`): keys from `catalog.KEYS` (two players) and, for one player, `KEYS[0]`, `KEYS_SOLO` and the
  other hand as well; the settings screen can change them (saved in `app.save.keys`). Touch, one player: a finger dragged sideways
  moves the pair a column for every cell's width travelled (anywhere on the sheet, relative to where the finger went down), a tap
  turns it (right half clockwise, left half the other way), a quick swipe down drops it, a slow drag down is `down` held. It must be
  possible to play well with one thumb. Everything reaches the game as `app.press(p, key, down)`. Any key or tap in a ceremony calls
  `app.skip()`. `Escape` / `KeyP` pause. Controllers: `js/ui/pads.js`
  on top of `/menu/pad.js` (its mark steers the menus; in a match its buttons go to `input.pad(k, button, act, down)`).
- `app` (from main): `catalog`, `art` (icons), `figures` (portraits), `save` (`{ ladder: { [friend]: beaten up to n }, vol, keys, seen,
  last: { friend, mode } }`, `saveNow()`), `start({ mode: 'one' | 'two', friends: [id, id], cpu, rung })`, `rematch()`, `nextRung()`,
  `menu()`, `pause(bool)`, `press(p, key, down)`, `skip()`, `setVolume(bus, v)`, `match`, `stage`, `view`.
  `ui.show(screen, data)`, `ui.update(match, stage, dt)`, `ui.overlay(ctx, match, stage, view)`, `ui.handle(events)`, `ui.resize()`,
  `ui.progress(fraction, label)`, `ui.key(event)`.

**audio** (`createAudio()`, as the engine's: `unlock`, `handle(events, match)`, `music(scene, theme)`, `setVolume`):
- A sound for every event in sections 3 and 4 that deserves one. Moves and turns are tiny and dry. A lock is a soft clay thud.
  Digestion is the reward: a gulp and a pop that climbs a note with every step of a chain. Sending is a strain and a squirt; a pour is
  wet and long in proportion; a bite plunging into liquid is a plop; drying crackles; a flush is the best sound in the game (use the
  one from the golf copy as a start). Danger is a low pulse that speeds up. The ceremony is scored beat by beat: the hop, the squat,
  the strain, the long wet delivery (the owner's own recordings in `sounds/` belong here), drips, the box filling with a rising glug,
  two blinks.
- **Nothing may click or pop.** The owner reads any crackle as a fault. Render each sound offline and count sample steps over 0.15.
- Music from the site's own tool as the copy does it: new `.scraggle` tunes in `songs/` (a title tune, two or three play tunes that
  get busier in danger if that is cheap, stings for a round won and a match won). The owner's direction: bright, tuneful, bouncy, a
  little silly; not pentatonic, not funk or jazz. Remove the golf songs you do not use.
- `dev/audio-test.html` plays every sound and tune from buttons. Nobody on this build can hear: say plainly that nothing was listened to.

## 7. main (`js/main.js`, the main session)

Loads the modules (a missing one is replaced by a stand-in), shows loading, runs the loop (fixed 1/60 steps: `match.step`, then
`stage.step`), lays the sheet out (ENGINE.md 13.1), saves (`localStorage['poopuzzle.save']`), owns `app`, calls `match.next()` when
the stage stops being busy after a `roundover`, and shows `result` when the phase is `over` and the stage is not busy.
Events of a frame: `match.events` then `stage.events`, handed to `audio.handle` and `ui.handle`.
URL: `?manual` (no loop: `app.step(n)`), `?start` (straight into a match: `&mode=one|two`, `&f=rabbit,cow`, `&cpu=2`, `&seed=`),
`?auto` (the computer plays both sides), `?mute`, `?q=0|1|2`, `?theme=`.
`window.app`: `{ match, stage, renderer, audio, ui, art, figures, step(n), start(opts), bench(n), press, skip }`.

## 8. Settled while building (the main session adds to this; newest last)

- **main exists (2026-12-27).** `js/main.js` is written to section 7. What it does that the sections above do not say:
  - Keys: when a UI exists main handles no keys itself. It calls `ui.key(e)` for **every keydown and keyup** (look at `e.type`; return
    `true` if you used it and main calls `preventDefault`). Pointer and touch listeners are the UI's own to add. Pause (`Escape`, `KeyP`)
    and skipping a ceremony are therefore the UI's to call (`app.pause()`, `app.skip()`). With no UI at all main has a bare keyboard.
  - `app.toSheet(pointerEvent) -> [sx, sy]` in sheet units. `app.game = { mode, players, friends: [id, id], cpu, rung (-1 when not on the
    ladder), seed, theme, ladder: [{ friend, cpu }] | null }` while a match is on; `app.ladderOf(friend)` gives that list for the setup
    screen; `app.save.ladder[friend]` is how many of them have been beaten.
  - `ui.show('play', app.game)`, `ui.show('pause', app.game)`, `ui.show('result', { mode, players, friends, rung, ladder, champion,
    wins: [n, n], won (player 1 took it), hasNext, top (the last rung was beaten), rounds: [winner, ...], sent: [n, n], best: [n, n],
    score: [n, n], cleared: [n, n] })`. `ui.update(match, stage, dt)` and `ui.overlay(ctx, match, stage, view)` run in play, pause and
    result (the stage goes on being drawn behind the result). `ui.handle(events, match, stage)`, `audio.handle(events, match, stage)`:
    one array per step, the match's events then the stage's.
  - Music scenes main asks for: `audio.music('title')`, `audio.music('play', theme)`, `audio.music('result', 'won' | 'lost')`. Round
    and match stings hang on the events.
  - After `roundover` main waits at least 1 s and until `stage.state.busy` is false, then calls `match.next()`. The result screen is
    shown when the phase is `over` and the stage is not busy.
  - The renderer is given the stage where the engine gave it a world: `renderer.setLevel(stage, backdrop)` at the start of a match,
    `renderer.draw(stage, time, dt)`, `renderer.resize()` when the sheet changes shape.
  - Five foods (`colours: 5`) only against a level 3 computer on the ladder; otherwise four.
  - With `?render=debug`, or when the renderer fails, main draws the stage as outlines on the 2D canvas; with no stage module it shows
    the bare boards. Try the real page early: `http://127.0.0.1:8377/poopuzzle/?manual&start&cpu=2` and `app.step(n)`.

- **All four modules are in (2026-12-27).** What they settled, in place of anything above that disagrees:
  - **Rules (RULES).** Tuning is in `js/game/tune.js` (`match.tune`): `chainMult [1, 3, 7, 15, 30, 40...]`, `pourMax 40`, `dryTime 6`,
    `flushPerBite 3`, cubes cost 4 units. Added rules: everything sent grows with the round's time after 30 s (so equal players do
    not play for ever); deep liquid dries faster at the bottom; flushing counts only the bites that touch the pool; liquid pushed over
    the brim goes back to the tank; pellets and cubes may stack one row above the visible top (liquid cannot); `down` must be pressed
    again for each new pair. Events with no owner (`count`, `go`, `speed`, `roundover`) have `p: -1`; `champion` is set at the deciding
    `roundover`; `hit` and `flush` come at the end of the digest beat. `match.stats[p]` has match totals (`sent, cleared, best, poured,
    flushed, dried, evaporated, returned`). `debug.set` letters: `R Y G B P` foods, `#` crust, `O` cube, `o` cracked, digits liquid.
    Measured, computer against computer: equal levels 106 s a round (median), level 3 beats 2 in 76% of matches and 1 in all of them;
    about a third of liquid is flushed and half dries. `node dev/game-test.mjs` (63 tests, 45 s), `dev/game-tune.mjs`,
    `dev/game-friends.mjs [level] [matches a pair]`, `dev/game-hit.mjs`.
  - **Friends' strengths (main, measured with `game-friends 2 4`):** `attack.mult` is now rabbit 0.9, wombat 0.66, penguin 1.12,
    goose 1.0, cow 0.9, hippo 1.0, bird 0.86, elephant 1.05; every friend wins 43 to 57% of rounds at equal level.
  - **Stage (STAGE).** `stage.ceremony`, `stage.debug` (`fill(p, f)`, `over`, ...); its events: `ceremony, hop, perch, strain, poo, splat,
    drip, glug, relief, home, blink, ceremonyend`; texts have `kind` round / count / go / chain / flush / win / lose. A ceremony is
    about 6 s (8 for the last). `node dev/stage-test.mjs`.
  - **Look (LOOK).** Figure entries: `look`, `lookY` (y down), `layer`, `al`; `poseT` is 0..1 for `hop`, seconds otherwise; the winner
    on the perch faces us (the straining face is the joke). Fluids may carry `skins` (per column). `crust` is tinted, `cube` is not.
    Art bakes in about 1 s cold; a frame is 5 to 9 ms on the owner's laptop.
  - **Front (FRONT).** `ui.key(e)`, `ui.wipe(on)`, `ui.still(f)` (test pages only: it HOLDS the wipe on screen); `app.save.keys` is
    null or `{ p: [{}, {}], solo: {} }`; a key or tap skips a ceremony only after 700 ms of it. `audio.play(name, opts)`.
    Touch thresholds are at the top of `js/ui/input.js`.
  - **main.** A key let go always reaches the match (`app.press(p, key, false)` in any phase).
  - **Testing notes.** In a hidden browser pane the loading veil's fade and the wipe do not draw: hide `#veil` by hand and wait out
    the wipe (it ends by the clock). `?auto=3` plays the first player's side.
  - **Open.** Nobody has heard a sound or a tune; touch has only been tried with made-up pointer events; no person has played, so
    the fall speed, the 6 s drying time and how hard level 1 is are guesses; nothing on screen says that attacks grow after 30 s;
    the tallest winners (wombat's ears, the elephant's trunk) touch the top of the sheet on the perch.
