# Skid Marks: the build contract

A horde game for poopfriends.com/poohorde. One or two friends in a spotless room; an army of cleaning supplies comes to tidy them
away. The friends never stop pooping, the poop stays on the floor, and everything they own fires by itself.
The owner's words:

> "a brotato/vampire surviror clone where you move the character and the character is just constantly pooping? Would be nice if the
> poo stuck around too like poopainter. you can choose power ups and different weapons and slowly work your way to the last stage."
> "for 1 or 2 players of course"

**It is its own game.** It shares a genre (an arena, waves, weapons that fire by themselves, a choice of upgrades) and nothing
else: our own cast, enemies, weapons, rooms, look, sounds and words. Do not copy characters, enemies, items, art, sounds, screens or
names from any existing game.

House style: everything is clay, photographed. Mid-century colours (teals, browns, plums, hot pink, bone white), cute and a bit
disgusting, for trouble-making twelve-year-olds. The friends are people in animal suits: big black eyes, a mouth, no nose, bendy
rubber-hose limbs. **The characters are work in progress: add poses, do not redesign anybody.** The cleaners are THINGS with a small
cross face (soap, a sponge, a mop): no limbs needed, they hop, slide and wobble.

## 0. Ground rules for every agent

- Plain ES modules, no build step, no libraries, no network requests except files under `poohorde/` (the audio module may fetch from
  `/music/` exactly as the copied `js/audio/music.js` does). WebGL2.
- **Your files only** (section 2). Touch nothing outside them except `poohorde/dev/<module>-*`. `js/core/catalog.js`, `js/main.js`,
  `index.html`, `css/app.css` and this file belong to the main session. Never edit another game or anything else in the repo
  (`poostudio/`, `poorace/`, `poopainter/`, `music/` ... are read-only; copy what you want and say where it came from).
- **The owner may open the page at any time.** Never leave a module that fails to import. Build in a side copy (`x.next.js`) if a
  change takes more than one save, then swap. Delete side copies and temp files when you finish.
- The page must still load when another module is missing, throws, or is not there yet: defend your inputs. Other agents are
  building their modules at the same time as you; this contract and `js/core/catalog.js` are what you can rely on. Read the catalog
  before anything else.
- Pure logic (`js/game`, `js/stage`) must run under node with no DOM: no `window`, `document`, `performance` without a guard.
- Test what you claim. Node tests for logic; for anything on screen open the real page in your own browser tab
  (dev server `http://127.0.0.1:8377/poohorde/`, already running, never start or stop it; open your own tab, set 1280x720, reset the
  size and close your tab when done; after using a phone-sized viewport in a tab, open a fresh tab before judging screenshots).
  **A hidden tab gets no animation frames at all** and runs no CSS transitions: use `?manual` and `app.step(n)`, or `?timer` (frames
  from a timer). Scripted loops must finish in under about 25 s a call. Before any click that could start sound, call
  `app.setVolume('music', 0); app.setVolume('fx', 0)` or open with `?mute`: the owner must not hear your tests.
- **Run heavy node tests one at a time**, never in parallel, and leave nothing running. Many agents share this machine and one
  small dev server (a module can time out under load: try again before believing it is broken).
- Never show or log anything about the owner. Never push, never commit. Never stop a program you did not start.
- Your final report: what works (with the numbers you measured), what you did not verify, anything you changed that the contract
  did not ask for, and every request you have of another module or of main. Plain words. If something does not work, say so.
- **Performance is the game.** The owner's laptop has Intel UHD graphics, and phones matter. With 200 cleaners, 150 shots, 300
  pieces of corn and two friends on screen: a game step under 1.5 ms, the stage under 1.5 ms, a drawn frame under 9 ms at 1280 x 720.

## 1. The game

### 1.1 A run
Twelve waves in four rooms (`catalog.WAVES`, `ROOMS`), three waves a room, the third a boss. A wave lasts its `secs`; when the
time is up the cleaners still alive clock off (they scatter and pop, leaving their corn) and the break begins. A boss wave lasts
until the boss is beaten. Beat the last boss and the run is won. All friends down and it is lost.

### 1.2 The mess (the heart of it)
- A friend **never stops pooping**: a trail of plops behind them wherever they walk (and a slow pile when they stand still),
  in their own poo colour. Weapons add splats. **It stays** on the floor for the whole room, from wave to wave.
- Mess works for the friends: a cleaner standing in it is slower and takes damage (`MESS`, scaled by the cleaner's `mess` and by
  the foods of whoever painted last... keep it simple: by the best `sticky` and `burn` among the friends). A friend walking on mess is
  a little faster. So the trail is the first weapon: lead them through it.
- Some cleaners **clean** (`cleans`): they wipe the floor under them, and some go for the dirtiest patch instead of for you.
- `mess.covered` (0..1 of the floor that is dirty) is on the HUD and pays corn at the end of each wave. Painting the room is half the fun.
- Moving on to the next room leaves the mess behind (a new clean floor).

### 1.3 A friend
Walks (`PLAYER`), collects corn by walking near it, has health, up to `WEAPON_SLOTS` weapons (each level 1 to 5) and any number of
foods (`FOODS`, stacking). Everything fires by itself. **The one thing to press is the Big One**: corn fills the gut; when it is
full, the `big` key lets it all go at once (`PLAYER.big`: a blast around them, cleaners thrown back, a huge splat on the floor, a
moment of safety). A hit costs health (less `armor`, never under 1) and makes them safe for `PLAYER.safe`.

### 1.4 Growing
Corn is experience, **shared**. A level banks one pick for each player; **picks are taken in the break, never during a wave**.
A break: everybody heals a bit, the wave's tally is shown (cleaners beaten, floor covered, corn bonus), then each player takes
their picks one after another: `GROW.cards` cards, each a new weapon (while a slot is free), a level for a weapon they hold, or a
food; or reroll (while they have rerolls); or skip for a little health. When everybody is done the next wave starts.

### 1.5 Two players
One screen, one camera that holds both (it pulls back as they part, then they are held inside the view). Shared corn and level;
each their own health, weapons, foods, gut and picks. Each paints in their own poo colour. A friend at 0 health is **down**: the
other stands by them for `PLAYER.reviveSecs` to get them up; they also get up at the start of the next wave. More cleaners (`TWO`).

### 1.6 Either shape of screen
Lying down the floor is `ARENA.wide`; a run started on an upright screen (a phone) gets `ARENA.tall`. One player on a phone: drag
anywhere to walk (the stick starts where the finger lands), a light Big One button low on the right.

## 2. Files and owners

```
poohorde/
  index.html, css/app.css, js/main.js, js/core/catalog.js, CONTRACT.md     main session
  js/game/      index.js -> createRun                      agent RULES   (+ dev/game-*)
  js/stage/     index.js -> createStage                    agent STAGE   (+ dev/stage-*)
  js/art/, js/figure/                                      agent LOOK    (+ dev/art-*, dev/figure-*)
  js/render/    index.js -> createRenderer                 agent PAINT   (+ dev/render-*)
  js/ui/, css/ui.css                                       agent FRONT   (+ dev/ui-*)
  js/audio/, songs/, sounds/                               agent SOUND   (+ dev/audio-*)
```
`js/art`, `js/figure`, `js/render`, `js/audio`, `songs/`, `sounds/` are copies from the story studio (`poostudio/`) and `js/ui`,
`css/ui.css` from the race (`poorace/`), to start from. They still talk about those games: making them this game's is the owning
agent's job. Remove what this game does not use. `STUDIO.md` and `RACE.md` are those games' contracts (what the copies do today),
`ENGINE.md` and `PUZZLE.md` the older ones they grew from. Where this file disagrees, this file wins.

## 3. game: the rules (`js/game/index.js`) — agent RULES

Pure, deterministic for a given seed and input, no DOM, nothing allocated in a step once warm.

```js
createRun({ players: [{ friend }, ...] (1 or 2), mode: 'keep' | 'one' (default 'one', section 11), seed = 1, upright = false, resume = null (a snapshot) }) -> run
run.step(dt)                              // main calls it with 1/60
run.move(p, x, y)                         // the stick of player p: a vector of length 0..1 (kept until changed)
run.big(p)                                // the Big One, if the gut is full; also gets a waiting wave going (see `intro`)
run.pick(p, i), run.reroll(p), run.skip(p)      // in a break: take card i, deal again, or take the health instead
run.snapshot() -> plain JSON              // valid in a break and in `intro`: enough to start again at that wave with the same builds
run.arena = { w, h }, run.room (id), run.wave (0..11), run.time (s in the run), run.seed
run.state = { phase: 'intro' | 'wave' | 'sweep' | 'break' | 'won' | 'lost', t (s in the phase), left (s of the wave left; boss waves: s gone),
              level, corn (toward the next level), need, banked (picks banked this wave), boss: null | { type, hp, hpMax, rage: bool },
              picks: [null | { left: n, cards: [card, ...], rerolls: n }, ..] (in a break, one per player),
              tally: null | { kills, covered, bonus, levels } (the wave just ended), newRoom: bool (this intro opens a new room) }
   card = { kind: 'weapon' | 'food', id, level (the level it would be at), isNew, name, text (what taking it does, with the real numbers), rare }
run.players[p] = { friend, x, y, vx, vy, dirX, dirY (unit: the way they last walked), face: 1 | -1, moving: bool, hp, hpMax, down: bool,
                   revive (0..1 while being helped up), safe (s left), hurtT (s since hurt), gut (0..1), bigT (s since the Big One, or -1),
                   weapons: [{ id, level, cool (0..1: 1 just fired, 0 ready), on: bool (jets, auras) }], foods: { [id]: n },
                   stats (STATS, worked out), kills, dealt, painted, color: 0xRRGGBB (their poo) }
run.enemies[i], i < run.enemyN  = { uid, type (an ENEMIES or BOSSES id), boss: bool, x, y, vx, vy, r, face, hp, hpMax,
                   state: 'in' | 'go' | 'wind' | 'act' | 'stun' | 'off' (clocking off), stateT, aim (radians, where a charge or a shot is going),
                   hitT (s since last hit), slowed: bool (in mess), k (size, 1 plain: a soaked sponge swells), rage: bool, vis }
run.shots[i], i < run.shotN     = { uid, kind (a WEAPONS id, or 'bubble' | 'glob' | 'dust' | 'sock' | 'suds'), sprite, owner (player, or -1 theirs),
                   x, y, z (height above the floor: lobbed and falling things), vx, vy, a (radians), r, k, t, life, tx, ty (where a lob or a drop will land), color, vis }
run.zones[i], i < run.zoneN     = { uid, kind: 'cloud' | 'pat' | 'bleach' | 'suds' | 'slam' | 'suck' | 'blast' | 'revive', owner, x, y, r, a, t, life, armed: bool, color, vis }
run.jets                        = [{ owner, x, y, a (radians, the way it squirts), len, width, color }]     // live jets this step
run.drops[i], i < run.dropN     = { uid, kind (a DROPS id), x, y, t, to (the player it is flying to, or -1), vis }
run.props                       = [{ s, x, y (the middle of its foot), r, size }]      // this room's furniture
run.mess                        = { cols, rows, cell, a: Uint8Array (row-major, 0..255), covered (0..1), stamps: [], stampN }     // 3.4
run.events                      // what happened in the last step(); emptied at the start of step()
run.tallyAll                    // the whole run so far: { kills, time, painted, levels, byWeapon: { [id]: damage } }
run.debug                       // tests and bots: give(p, weaponOrFood), setWave(n), spawn(type, x, y), kill(all), bot(p, skill 1..3 | 0 off), fill(amount)
```
The arrays are packed (`i < N`), the objects reused; the order may change from step to step, `uid` does not. `vis` belongs to the
stage: you never read it, and you set it to `null` when you reuse an object.

### 3.1 The flow
`intro` (2.5 s, or 4 s for a new room: the friends walk in from the bottom; nothing can hurt; `big` skips it) -> `wave` -> `sweep`
(2 s: the cleaners left go `off`, all corn flies to the friends, downed friends get up) -> `break` (picks; `state.tally`) ->
`intro` of the next wave (`newRoom` when the room changes: the mess is reset, new props) ... -> `won`. `lost` at any time.
Cleaners arrive from outside the floor on every side (never on top of a friend; a short `in` state as they hop in), at a rate that
rises through the wave, in the mix of `WAVES`. Now and then a pack arrives together (a ring of rolls, a line of soap): it keeps the
player moving. Bosses arrive at the top with `bossin`.

### 3.2 The weapons (`kind`)
- `aim`: `n` shots at the nearest cleaner in `range` (a small spread between them), each hitting up to `pierce + 1`.
- `ring`: `n` droplets flung out all round, the pattern turning a little each volley, falling to the floor at `range`.
- `lob`: thrown high (`z`) at the thickest crowd in `range`; where it lands, everything in `blast` is hit. A `zone.mark` shows where.
- `aura`: a `cloud` zone that stays on the friend; everything in `radius` is hit every `tick`, and shoved by `push`.
- `cone`: `n` kernels in a fan of `spread` radians the way the friend last walked.
- `orbit`: `n` flies circling at `radius`; a fly bites a cleaner it touches, the same one again after `again`.
- `jet`: on for `on` seconds, off for `off`: a jet `len` long and `width` wide out of the friend's BACK (opposite to the way they
  walk); `dps` to everything in it, a thick streak on the floor, and the friend goes `boost` times as fast while it runs.
- `mine`: a `pat` zone left behind every `cd` (at most `live` at once); armed after `arm`; goes off when a cleaner comes within `trigger`.
- `boomerang`: out to `reach` toward the nearest cleaner and back to the friend, through everything, hitting each on each pass.
- `rain`: `n` blobs fall (`fall` seconds, a `zone.mark` under each) on cleaners within `range`; each hits everything in `blast`.
Damage is `dmg x stats.dmg`, doubled on a `crit`; cooldowns are divided by `stats.rate`; `blast`, `radius`, `width` and every
`splat` are multiplied by `stats.area` (splats also by `stats.flow`). A hit knocks a cleaner back a little and sets `hitT`.
Everything that says `splat` paints the floor where it lands or ends.

### 3.3 The cleaners (`ai`)
`chase`: straight at the nearest friend. `swarm`: fast, weak, in packs, weaving; leaves a thin clean line. `soak`: slow; makes for
mess near its path to you and soaks it up, healing and swelling (`k` up to 1.5). `shoot`: keeps `keep` away and squirts a bubble
every `every` seconds (`wind` first, so it can be seen coming); a bubble cleans where it bursts. `charge`: at `see` it stops, winds
up (`wind`, pointing along `aim`), dashes straight for `dashSecs`, then is stunned. `wipe`: goes for the dirtiest patch nearby and
wipes a swathe; only turns on a friend who comes close. `zigzag`: erratic; bursts into a `suds` zone when beaten (cleans, hurts,
slows friends). `vacuum`: crawls across the mess in lanes, cleaning; swallows corn it passes and drops all of it when beaten;
`armor`. `aura`: hangs back behind the others; cleaners within `aura` move `haste` times as fast and the mess does not slow them.
`lob`: throws a glob (`zone.mark` first) that leaves a `bleach` zone: it wipes the mess under it and hurts friends who stand in it.
Cleaners push each other apart (soft), walk round props, and never stack into one blob.

**Bosses** (make each a little fight with a pattern that can be read and dodged; every attack is announced by its state and a zone):
- `plunger`: hops after you; every few seconds a great leap (`slam` zone where it will land, then the hit); it sticks to the floor
  for a second afterwards (hit it then). Calls in toilet rolls.
- `sponge`: drinks the mess in a wide circle (`suck` zone; it heals: paint elsewhere or it never dies), then squeezes out a ring
  of dirty bubbles. At a third of its health it tears into three big sponges.
- `washer`: spins up and throws arms of suds that turn (a pattern to walk with), lunges, floods a wide `suds` zone, spits socks.
- `vacuum`: sucks (a cone that drags friends, corn and mess toward it: walk out sideways), blows dust bunnies in fans, charges;
  below a third of its health (`rage`) all of it faster, with robot vacuums.

### 3.4 The mess
`run.mess.a` is the game's own picture of the floor, coarse (`MESS.cell`). Every change is also a **stamp** for the renderer, which
keeps the real picture: `run.mess.stamps[i]`, `i < stampN`, emptied at the start of `step()`:
```js
{ kind: 'plop' (the trail) | 'splat' (a round burst with fingers) | 'streak' (long: a jet, a skid) | 'drip' (small) | 'clean' (wiped under a cleaner) | 'wipe' (a mop's swathe) | 'bleach' (a round bleached patch),
  x, y, r, a (radians: the way a streak or wipe runs), len (streak, wipe), amount (0..1 how thick; cleaning: how much comes off), color: 0xRRGGBB (0 for cleaning), p (player or -1) }
```
The same stamp must change `mess.a` and (through the stage) the picture, so that what slows a cleaner is what the player sees.
Keep them few: under 40 a step at the worst, usually under 10 (merge the trail's plops, clean in steps of distance, not every step).

### 3.5 Events (`{ type, x, y, ... }`)
`plop { p }`, `fire { p, weapon }` (a volley), `hit { dmg, crit, kind }` (at most 12 a step: the biggest), `kill { enemy, boss }`,
`blast { r, p }`, `splat { r }`, `big { p }`, `gutfull { p }`, `hurt { p, dmg }`, `down { p }`, `revive { p }`, `corn { p, n }`
(at most 6 a step), `pickup { p, kind }`, `levelup { level }`, `spawn { enemy }` (packs and specials only), `wind { enemy }`,
`dash { enemy }`, `squirt { enemy }`, `lob { enemy }`, `clean { r }` (a big wipe), `suds`, `bossin { boss }`, `bossrage`,
`bossout { boss }`, `slam`, `suck { on }`, `wave { n, room, boss }`, `sweep`, `break`, `card { p, kind, id, level }`, `reroll { p }`,
`room { id }`, `won`, `lost`.

### 3.6 Fair and fun (your job to prove, with numbers)
Write bots (`debug.bot`): 1 a child (walks away from the nearest cleaner, takes any card), 2 an ordinary player (keeps moving,
circles, picks up corn, uses the Big One when surrounded, sensible cards), 3 a good one. Targets, alone: bot 1 usually falls in
waves 3 to 5; bot 2 usually reaches the showroom and wins about a third of its runs; bot 3 wins most. Two bots 2 together do a
little better than one. No weapon useless, none that wins by itself; every friend's start is playable. A run takes 12 to 16
minutes. `dev/game-tune.mjs` prints the tables; `dev/game-test.mjs` holds what must stay true (no NaN, nobody leaves the floor,
determinism, a snapshot resumes, a step's time with 200 cleaners). Say plainly that the bots are not people.

## 4. stage: what is on the screen and when (`js/stage/index.js`) — agent STAGE

Turns the run into what the renderer draws, with all the life. Pure as well (node-testable).

```js
createStage({ run, point }) -> stage      // point(figureEntry, 'butt' | 'head' | 'feet' | 'top') -> { x, y } from the figure module (may be missing)
stage.step(dt)                            // after each run.step: reads the run, its events and its stamps
stage.resize()                            // VIEW changed
stage.cam = { x, y, zoom }                // the middle of the view in floor units; zoom 1: VIEW.w units across
stage.arena = { w, h }, stage.room        // the renderer draws the floor, the far wall and the surround from these (5)
stage.items, stage.itemN                  // { s, x, y, a, k, kx, ky, fx, al, tint, glow, layer }   reused objects; x, y in floor units
                                          //   or { s: 'fig', fig: i }: draw stage.figures[i] here (so friends sort among the cleaners)
stage.figures                             // the friends, live: [{ id, x, y (feet), face, turn, pose, poseT, scale, mood, strain, al, player }]
stage.fx = { parts, partN, bands, texts } // particles { s, x, y, a, k, al, tint, layer }; bands { x0, y0, x1, y1, w, color, al }; texts below
stage.paint = { stamps: [], stampN, reset: bool }      // stamps not yet painted: the renderer paints them and sets stampN = 0 (and reset = false after wiping the floor clean)
stage.shake = { x, y }                    // added to the camera by the renderer
stage.state = { busy: bool, scene: 'intro' | 'wave' | 'sweep' | 'break' | 'end' }
stage.layout                              // for the UI, in SHEET units: { players: [{ x, y (above the head) }], boss: { x, y } | null, off: [{ kind: 'friend' | 'boss' | 'lunchbox', x, y, a }] }
stage.toSheet(x, y) -> [sx, sy], stage.toFloor(sx, sy) -> [x, y]
stage.events                              // sounds and cues of its own; emptied at the start of step()
```
- **Layers**: 0 flat on the floor over the mess (zones, marks, rings, shadows), 1 everything that stands, **sorted by y** by you
  (cleaners, props, corn, friends), 2 what flies (shots with their `z` lifting them off their shadow), 3 effects over everything.
- **The camera**: one player: follows with a little lead the way they walk, soft; it never shows more than `ARENA.edge` beyond the
  floor and prefers not to show any. Two players: holds both with room around them, pulling back to at most the whole floor's
  width (lying down zoom about 0.62), back in as they close. Upright it frames for a thumb: the friend a little below the middle.
- **Everything is alive.** Friends: `waddle` with `turn` and `face` from the way they walk (eight ways must read), `squat` when
  still, a strain with the Big One and a big recoil, `hurt` flinch and blink while safe, `down` (sitting in a puddle of tears, a
  ring filling as the other helps), `rise`, `cheer` at the end of a wave, `sit` and `eat` in the break. Plops really fall from the
  `butt` point onto the floor. Cleaners: each kind moves its own way from `state` and speed alone (soap slides and fishtails,
  rolls roll and unroll a little, the sponge squelches, the spray bottle rears back before it squirts, the brush shudders in its
  wind-up and skids in its dash, the mop sways, the duck bobs, the robot vacuum glides with a blinking light, the freshener puffs,
  the bleach sloshes), a squash on every hit and a white flash (`glow`), `.b` pictures in the act, and when beaten they burst into
  soap bubbles and a few suds. Slowed in mess: they wade (lower, slower bob, a splash). Bosses get entrances and exits.
- **Juice**, within reason: hit sparks, numbers for damage (`texts`, capped at 40, small; crits bigger), a camera shake for blasts
  and slams, a short freeze-frame feel for the Big One (slow the picture, not the game), corn that hops out and is hoovered up,
  the screen edge pulsing when a friend is low. It must stay readable with 200 cleaners: cut effects before clarity.
- `fx.texts`: `{ x, y (sheet units), text, kind: 'dmg' | 'crit' | 'heal' | 'corn' | 'level' | 'wave' | 'boss' | 'big' | 'call', t (0..1 of its life), player }`.
- **Paint**: pass the run's stamps on (`stage.paint`), add cosmetic ones of your own only where they do not lie about what is dirty
  (a few drips around a big splat, a skid where a brush dashed through mess). `reset = true` when a new room opens.
- The scenes: the walk-in, the wave banner ("Wave 4: The Kitchen"), the sweep (the cleaners clock off), the break (the friends
  sit down among their work while the cards are up), the last boss going to pieces, the lost run.
- Events of your own: `step { p }` (a footfall), `land` (a plop lands), `pop` (a cleaner bursts), `whoosh`, `bossland`.

`dev/stage-view.html`: the stage alone as outlines on a 2D canvas, a bot playing, buttons for each wave, each boss, two players,
upright. `dev/stage-test.mjs`: whole runs by bots with no NaN, nothing outside the catalog's names, and its time for a busy step.

## 5. look: art and figures (`js/art`, `js/figure`) — agent LOOK

- **art**: bake every name in `catalog.SPRITES` (sizes in the catalog) in the same clay, relief and all, as the engine does;
  `icons` for every name in `catalog.ICONS` (96 x 96, lit, readable at 48); and `floor(room)` for the four rooms:
  ```js
  art.floor(room) -> Promise<{ albedo: canvas, relief: canvas (normal in rgb, height in a, as the atlas),     // one tile of the floor, seamless both ways
                               units: 512,                                                                    // floor units a tile covers
                               wall: { canvas (the far wall, lit and finished, softly out of focus, tiling sideways), h: ARENA.wall },
                               surround: [r, g, b] (the dark beyond the floor), clean: [r, g, b] (the floor's average colour) }>
  ```
  The floors must be plainly four places and **pale and quiet enough that brown mess on them reads at once**: bathroom (pink and
  bone tiles, teal grout), kitchen (cream and mustard lino), laundry (pale green with blue, the owner likes that pair), showroom
  (white marble, a thin gold line: the mess shows best here). Seen from above. The cleaners: ten kinds, each recognisable in
  silhouette at 50 units, facing right (the renderer mirrors them), with a cross little face; the four bosses big and worth meeting.
  Own IndexedDB cupboard (`poohorde-art`). Drop the studio's sprites and sets. The atlas no larger than 4096 x 4096; a cold bake
  under 15 s on integrated graphics, under 0.5 s from the cupboard.
- **figure**: the same cast, live, **two at once at about 92 units tall** (`PLAYER.tall`): small, so it should be cheap; measure it
  and march them no larger than they are shown. Every pose in `catalog.POSES` with `turn` (-1 back to us, 0 side-on, 1 facing us)
  so a friend can waddle in any of eight directions and be read; `waddle` is a walk with the bum low and busy (`poseT` in seconds;
  export `STRIDE.waddle`, units a second of `poseT` at scale 1, so feet do not slide); `strain` 0..1 on any pose (cheeks, a wobble: the
  gut is full); `push` is the Big One. `figures.point(entry, 'butt' | 'head' | 'feet' | 'top')`, `figures.portrait(animal, px)`.
- `dev/art-view.html` (every sprite on each floor at the size it has in play, with its circle), `dev/figure-view.html` (every friend,
  every pose, a slider for `turn`, two at once with a frame time).

## 6. paint: the renderer (`js/render/index.js`) — agent PAINT

```js
createRenderer(canvas, { art, quality, figures: (gl) => figures | null }) -> renderer
renderer.setRoom(stage, floor)            // a new room: `floor` from art.floor(room); the painted floor is wiped clean
renderer.draw(stage, time, dt)            // reads stage.cam, shake, arena, items, figures, fx, paint
renderer.resize(), renderer.setQuality(0 | 1 | 2), renderer.figures, renderer.gl, renderer.stats { ms, sprites, stamps }
renderer.repaint(mess)                    // after a lost context or a resumed run: rebuild the painted floor, roughly, from the game's grid (stage.run.mess or the mess passed)
```
Back to front: the surround; the far wall along the top edge of the floor; **the floor**, lit; **the mess**; layer 0; layer 1 in
the order given (a `fig` item draws that friend's quad from the figure module's texture); layer 2; particles; layer 3; bands.
- **The mess is the picture of this game** ("like poopainter"). Keep it in a texture as large as the floor needs (about 1.5 floor
  units a texel; colour and thickness), paint each stamp into it once, and draw it every frame as thick wet paint: a rounded
  surface with relief from its thickness, lit by the same light as everything else, darker where deep, a wet shine, a soft edge
  that sits ON the floor (a thin shadow at its rim), colours that mix where two friends' trails cross. Each stamp kind has its own
  shape (a plop is a soft blob, a splat has fingers and satellite drops, a streak is long with ragged ends, cleaning stamps take
  it off with a streaky edge, a wipe leaves a clean swathe with a faint smear, bleach leaves a pale ghost). Vary them (turn, scale,
  a few shapes) so nothing repeats visibly. It must never flicker, crawl or shimmer when the camera moves, and painting 40 stamps in
  a frame must not show in the frame time.
- The floor tiles, lit with their relief; things standing on it get a soft contact shadow (the `shadow` sprite does most of it).
- **Sprites in bulk**: 1,200 in a frame (cleaners, corn, shots, particles) without trouble: instanced or batched, one atlas, lit
  from the relief as now, `tint`, `glow` (a white flash at 1), `al`, mirrored with `fx`. Unknown name: a pink box, never an error.
- Any view shape, any canvas size, `stage.cam.zoom` from about 0.5 to 1.3, sub-pixel smooth. Depth of field is welcome where it is
  cheap (the far wall soft), never on the play.
- Quality 0 must run on a phone that runs hot: say what each level drops. Being asked to draw before a stage exists: fine.
- `dev/render-view.html`: a made-up stage that can be judged alone: a floor, a painted mess built from a few hundred stamps of
  every kind, 200 moving sprites, two friends, buttons for each room, each stamp kind, cleaning, zoom, and a frame time.

## 7. front: screens and input (`js/ui`, `css/ui.css`) — agent FRONT

`createUI(app)`, as the engine's, sized in `--u`, upright layouts for everything (`.is-upright`).
The look is the site's clay menu kit (`/menu/CLAY-UI.md`, loaded by `index.html` before `css/ui.css`): elements carry `pf-` classes, `css/ui.css`
only places them and adds this game's own few pieces. No rule for buttons or keys there may contain an id, or it beats the kit.
- Screens: `loading`, `title` (the name as a clay logo; **One player**, **Two players**, **Carry on (wave n)** when there is a saved
  run, How to play, Settings), `setup` (pick your friend: portrait, name, the weapon they start with and their perk; two players:
  one each), `play` (the HUD), `break` (the tally, then the cards), `pause`, `result` (won or lost: wave reached, time, cleaners
  beaten, floor covered, the weapons and how much each did; again / menu), `how` (one screen, pictures over words), `settings`
  (volumes, picture quality, change the keys).
- HUD, light and at the edges: each friend's health, gut (unmistakable when the Big One is ready, with its key or button), weapons
  with their levels and foods as small icons; shared: the wave and room, time left, level and corn bar, picks banked, **the floor
  covered, as a percentage**; a boss's name and health across the top. Two players: one cluster each side in their colour.
  In a first run say what to do at the moment it matters, in a few words: walk (your trail hurts them), the first full gut, the
  first break.
- **The break is where the choosing happens**: make it quick and clear. Each card: the icon, the name, "NEW" or the level it
  becomes, and the game's own `text`. One player: click or tap a card, or left / right and the `big` key; 1 2 3 work too. Two
  players: each has their own row of cards on their own side and their own keys (`KEYS[p]`: left / right, `big` takes, `alt`
  rerolls), both choosing at the same time; a mouse or a finger may take any card. Show what each friend already holds. Reroll and
  skip are buttons too. It must be impossible to take a card by accident with the key that was held down when the wave ended:
  ignore keys for half a second and until released.
- **Input is yours** (`js/ui/input.js`): keys from `catalog.KEYS`, changeable (`app.save.keys`); one player: both sets walk.
  Touch, one player: a finger anywhere is the stick, **starting where it lands** (show it faintly), a Big One button low on the
  right; two players on one touch screen: the left half is player 1's, the right half player 2's, a Big One button each.
  Gamepads if they are there (left stick; any face button, bumper or trigger; Start pauses; `/menu/pad.js` steers the menus). Everything reaches the game as `app.move(p, x, y)` and `app.big(p)`.
- `app` (from main): `catalog`, `art`, `figures`, `save`, `saveNow()`, `start({ players: [friend, ..] })`, `resume()`, `again()`,
  `menu()`, `pause(bool)`, `move`, `big`, `pick(p, i)`, `reroll(p)`, `skip(p)`, `setVolume(bus, v)`, `setQuality(q)`, `run`, `stage`, `view`.
  `ui.show(screen, data)`, `ui.update(run, stage, dt)`, `ui.overlay(ctx, run, stage, view)` (the 2D canvas over the picture, in
  sheet units: `stage.fx.texts`, health over heads, arrows to what is off screen), `ui.handle(events)`, `ui.resize()`,
  `ui.progress(fraction, label)`, `ui.key(event)`.
- Nothing may depend on hover. `dev/ui-view.html` shows each screen with made-up data, in both shapes, one and two players.

## 8. sound (`js/audio`, `songs`, `sounds`) — agent SOUND

`createAudio()` as the engine's: `unlock()`, `handle(events, run, stage)`, `music(scene, extra)`, `setVolume(bus, v)`.
- Scenes: `title`, `room` (extra: the room id: four tunes, each its own place, getting more urgent), `boss`, `break` (calm, a
  little smug), `won`, `lost`. The owner's direction for music on this site: bright and tuneful, a little silly; not pentatonic,
  not funk or jazz. Made with the site's own Scraggle tool like the others (`dev/audio-make-songs.mjs`, `songs/*.scraggle`).
- Sounds for every event of 3.5 and the stage's own. **This game is a wall of small sounds**: hundreds of hits, plops and corn a
  minute. Limit how many of one kind play at once and how often (a voice budget per kind), vary pitch, and keep the little ones
  quiet and short so the big ones (the Big One, a boss's slam, a level) land. The trail is a soft, steady, funny patter that
  follows how fast the friend walks. The owner's own recordings in `sounds/` belong to the Big One and the blasts.
- **Nothing may click or pop.** Render each sound offline and count sample steps over 0.15.
- Nobody on this build can hear: say plainly that nothing was listened to. `dev/audio-test.html` plays everything from buttons.

## 9. main (`js/main.js`, the main session)

Loads the modules (a missing one is replaced by a stand-in), shows loading, lays the sheet out, saves (`localStorage['poohorde.save']`),
owns `app`, runs fixed steps of 1/60 (up to four a frame). Each step: `run.step`, `stage.step`, then the events of both to
`audio.handle` and `ui.handle`. On `room` it fetches `art.floor(room)` and calls `renderer.setRoom`. It shows `break` when the phase
is `break`, `result` when the phase is `won` or `lost` and the stage is not busy; saves the run's snapshot at every break.
URL: `?manual` (no loop: `app.step(n)`), `?timer`, `?start` (straight into a run: `&f=rabbit,cow`, `&wave=5`, `&seed=`), `?bot[=1..4]`
(bots play), `?mute`, `?q=0|1|2`, `?fresh`, `?render=debug`, `?debug`.
`window.app`: `{ run, stage, renderer, audio, ui, art, figures, step(n), start(opts), bench(n) }`.

## 10. Settled while building (the main session adds to this; newest last)

- **PAINT's facts (2026-12-27).** `js/render/`: `index.js`, `mess.js` (the painted floor), `shaders.js`, `gl.js`.
  The atlas is read as `ImageData` or a canvas; `relief` as in the studio (y down, the length of the normal is the gloss). The
  floor's relief needs a high alpha everywhere (a canvas loses colour where alpha is low). If the wall picture is not in proportion
  to its height the floor may carry `wall.units` (floor units across one tile). A particle with no `layer` is drawn over layer 2;
  bands are always on top. `setRoom` does not wipe a floor that `paint.reset` already wiped for that stage and room (the floor's
  pictures arrive a moment after the first steps of the trail). A splat's solid body is about three quarters of `r`, fingers and
  drops beyond; `clean` stamps take their direction from the previous wipe nearby; white poo gets dark olive flecks so it reads
  on white marble; `repaint(mess)` uses the players' colours in broad patches. Quality: 2 = 1.25 units a texel, 1 = 1.5, 0 = 2
  and no self-shading, rim light or reflections. Measured busy frame at 1280 x 720 on Intel UHD: about 5 to 6 ms, 8 ms at the
  90% mark with 40 stamps in the frame. `dev/render-view.html?art&fig` shows the real art and friends.

- **STAGE's facts (2026-12-27).** `js/stage/`: `index`, `parts`, `camera`, `floor`, `friends`, `cleaners`, `things`, `words`.
  A friend's scale is `PLAYER.tall / 150` for everybody: the friend's own `size` is counted once, in the figure module.
  `figures[i]` also carries `squash` and `lean`; the blink while a friend is safe is in `figures[i].al` (the `fig` item's own `al`
  stays 1). `stage.state.low = [0..1, 0..1]`: how low each friend's health is (the UI pulses the screen edge from it).
  `layout.off` lists what is off screen; the UI draws the arrows. The stage shows the wave banner itself (`fx.texts` kind `wave`):
  the HUD should not repeat it in the intro. Things standing in front of a friend go half see-through. With a boss the camera
  pulls back a little (0.88 for one player); two players far apart can take it to about 0.56 lying down, 0.54 upright; it may
  show up to 220 units above the floor. A trail plop is painted 0.15 s late, when it lands. Items: mirror (`fx`) and stretch
  first, then turn by `a` about the anchor. `bands` are in floor units, `color` 0xRRGGBB. The stage reads these extra fields of the
  rules when they are there: `dur`, `reach`, `pat`, `cone`, `armAt`, `blast`, `dead` (RULES: keep them).
  Measured in node with 200 cleaners, 146 shots, 300 corn: 0.16 ms a step mean, 0.63 ms worst (one player).

- **SOUND's facts (2026-12-27).** Nobody has listened to any of it. `plop` and `land` make no sound on purpose: the trail is a
  patter driven by how fast a friend walks. Held sounds (the jet, the flies, the cloud, the sucking) last as long as the run says.
  Nine Scraggle tunes (title, four rooms getting faster, boss, a waltz for the break, stings for won and lost; the waltz follows a
  sting). `audio.play(name)` exists for the UI (`click`, `tick`, `back`, `swirl`, and any event's sound; an unknown name is a
  click). The boss's entrance is timed to `bossin` and `wave { boss }` arriving in the same step and the stage's `bossland` about
  1.6 s later: RULES and STAGE keep that. Each tune takes about 2 s to make, in the menu and the breaks.
  Checked by rendering: 638 takes with no step over 0.15; a real wave 11 with two bots peaks at 0.54 with about 48 sounds a second.

- **FRONT's facts (2026-12-27).** The UI has no big wave announcement (the stage's banner is the only one); the screen edge
  pulses from `stage.state.low`; arrows from `layout.off` (a `player` field on `friend` entries would let it colour them).
  "Carry on (wave n)" is worked out from the snapshot's `wave` and `phase`: RULES keeps both in it. Esc or the pause button opens
  the menu over a break too. One player: keys 1 to 4 also take a card; up and down reach "Deal again" and "None". Two players
  cannot pick the same friend. Digits, Esc and P cannot be given to an action. The effects slider previews `card`.
  Check modules with `node --input-type=module --check < file.js`: plain `node --check file.js` misses real syntax errors.

- **LOOK's facts (2026-12-27).** Atlas 2560 x 4024; a cold bake about 3 s, 0.18 s from the cupboard; `floor(room)` 0.45 to 0.8 s
  baked (main fetches the next room's floor during the break). Everything that stands is seen from 22 degrees above and anchored
  at the middle of its foot, so its near edge is drawn a little below the anchor (up to 14 units for cleaners, 45 for bosses).
  A few pictures run over the catalog's sizes (the vacuum about 370 tall, the mop about 118, attack frames). For a walk along
  (dx, dy): `turn = dy`, `face` = the sign of dx. `shot.drop` flies fat end first, to the right. `floor()` also returns
  `wall.units` (1536). Two friends at play size cost 1.2 to 2.2 ms at 1280 x 720. Poses new here: `waddle`, `down`, `rise`, `strain`.

- **RULES's facts (2026-12-27).** Balance lives in `js/game/tune.js` (the catalog's numbers are the starting point only; a card's
  `text` carries the real ones). Bots, not people: alone, bot 1 falls in waves 3 and 4; bot 2 wins 45%; bot 3 wins 78%; two
  bots 2 win 73%; a won run is about 14 minutes without the breaks. Up to 240 cleaners at once with two players (`X.mostAlive`).
  A boss cannot stall: past the wave's `secs` it takes more and more damage and, 60 s later, drains by itself; the Big Sponge's
  drinks heal 35% less each time. `debug.setWave(n)` gives about the picks earned by then (`setWave(n, true)`: none).
  Fields beyond section 3. Cleaners: `dur` (how long this state lasts), `reach` (a dash's length), `tx, ty` (where the plunger
  lands), `pat` (a boss's attack: leap, air, stuck, suck, ring, arms, lunge, flood, socks, fan, charge), `mini` (one of the three
  torn sponges: `boss: true`, `k` 0.6, one shared health bar), `haste`, `dead`. Zones: `cone` (half angle of the vacuum's suck,
  0 a circle; `a` its direction, `r` its length), `armAt`, `blast`, `lv`, `dps`, `slow`, `dead`; on `revive`, `a` is the progress
  and `armed` means somebody is helping. Shots: `blast`, `dead`. Drops: `v` (corn value), `dead`. Events: `kill.off` (clocked
  off, not beaten), `hurt.enemy`, `spawn.n`, `wave.boss` / `bossrage.boss` (the id), `suds.r`, `slam.r`. Run: `upright`,
  `leashX`, `leashY`, `tallyAll.mess` and `tallyAll.big` (damage by the mess and by the Big One).
  Conventions: a streak's or wipe's `x, y` is its middle, `len` its whole length, `r` half its width; `painted` counts cells
  newly dirtied; things that last for ever have `life` 1e6; event objects are reused (copy to keep); what `pick` and `reroll`
  announce arrives in the next step; `snapshot()` is null during a wave. Measured: 0.19 ms a step with 240 cleaners.

## 11. The owner's round of 2027-01-01 (where this disagrees with the above, this wins)

Their words: "pretty good but hard, i can only get up to level 4 at most ... a shade easier or if there was a mode that let you retry levels and
resurrect your friend instead of permadeath. The enemy count gets quite intense and overwhelms any power ups"; "the UI on top sometimes gets in
the way of being able to see the players".

- **Two ways to play**, `run.mode`, chosen on the setup screen (the `alt` key or X swaps them): `keep` **Keep going** (the default) and `one`
  **One life** (the game as it was; a save with no mode is One life). In Keep going main keeps a snapshot of every wave's `intro` (`save.run` too, so
  leaving loses nothing); a lost wave, or "Play wave n again" in the pause, is `app.retry()`: `anotherTry(snapshot)` (js/game/run.js) is the same wave
  with the same weapons and foods, everybody up and at full health, other arrivals, `run.tries` one higher. A fallen friend is helped up sooner and
  fitter (`X.keep`); in both modes they also get up when the wave ends. Bests are apart: `save.best` / `save.byFriend` are One life's,
  `save.keep.best` / `save.keep.byFriend` Keep going's (`tries`: the fewest a won run took). `app.result` has `mode` and `tries`.
- **Balance** (js/game/tune.js). From wave 4 the health coming in outran the damage a build does. Now there are fewer cleaners with less health, each worth more
  corn (`WAVES[n].corn`), levels cost a little less, they come in swells with a breather between (`X.swell`), a break heals 40%, the spray bottle
  is rarer and slower, the Big Sponge and the Spin Cycle are gentler, the last boss has more health, and two players face about 3.3 times what one does (it was 4).
  Waves 1 to 3 are as they were for one player, but for the breaks, the corn levels and softer touches.
- **Bot 4** is a person: late, short-sighted, a bit lost. It was set to fall where the owner fell in the old game. Tune by it, not by 2 or 3:
  `node dev/game-spread.mjs 40 4 solo|two [another js folder]` prints who reaches what, what comes against what is done, and what they fell to.
- **The HUD never hides anybody.** One slim strip (wave n of 12, time, floor, corn or "+n to choose"), a slim boss bar with the name in it, small corners;
  foods show in the break and the pause only. `hud.js clear()` sets `stage.headroom` (sheet units: how far down the HUD reaches) and the camera keeps every head below it,
  looking further past the top wall (up to `ARENA.edge`) and pulling back to 0.49 at the very furthest apart. A piece with a friend, a boss or danger close to a
  friend behind it goes to 20%, with any other cleaner behind it to 50%; hints and thumb buttons fade too, less.
  `dev/hud-look.mjs` (with `dev/serve.mjs`) measures it in three shapes and takes the pictures.
- The corn bar no longer says "Level n" (it was taken for the wave): it says "Corn", or how many there are to choose.
