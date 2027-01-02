# Poop Quest: the build contract (first pass)

A game for poopfriends.com/pooquest (working title). An idle kitchen at home, and trips out into an open countryside.
The owner's words (2026-12-28):

> "a bit like an idler where you bake food to eat and then use your stored up poop as a weapon or a tool when you go out exploring.
> You can click to bake faster or make more ovens or upgrade the oven ... and it will run when you're not there (so you can pay
> attention to the time) please make sure to have a ~ menu where i can give myself stuff for testing."
> "The poop friends are aliens that came from space and can dress up like other animals to fit in ... Animals in the world are
> fairly big compared to a poop friend, a poop friend is about 3 feet tall, and won't grow or shrink based on animal outfits but can
> get more or less fat and have different proportions. You have crash landed in your spacecraft and need to go into the farm house
> to eat the food in the kitchen then start making more food. Then you go out in the world to collect more things to make more
> food so you can explore even farther. Other animals will poop at you to knock you around and take away your health, and you can
> poop on other animals or jump on them. If you are dressed as one of the animals you can sneak around in their areas but it takes
> energy to switch outfits or you can only take one or two with you unless you upgrade your backpack."
> "what you need to find is your other poopfriends - a pilot, an engineer, a navigator, etc ... 5 friends who are in 5 different areas."
> "an open world where you can go anywhere - but with suggestions that you only go to certain areas with certain power ups."
> And when told the plan: **"keep the first pass fairly minimal as we'll surely change things"**.

**So: small, plain, easy to change.** Build exactly what is written here and no more. No extra systems, no polish passes, no
options nobody asked for. Table-driven from `js/core/catalog.js`, short readable code, so the next round of changes is cheap.
Later rounds (not now): more areas, three more friends, a garden, a rocket to the moon with witches and dinosaurs, other planets.

**It is its own game.** It shares a genre shape (an idle base, trips out, find what gets the ship going) and nothing else with any
existing game: our own cast, animals, places, look, sounds and words. Copy nothing from another game.

House style: everything is clay, photographed. Mid-century colours (teals, browns, plums, hot pink, bone white), cute and a bit
disgusting, for trouble-making twelve-year-olds. The friends are aliens in animal suits: big black eyes, a mouth, no nose, bendy
rubber-hose limbs, a bare belly. **The characters are work in progress: add, do not redesign anybody.** The animals of the world
are real animals, big, a bit dim, seen in the same clay.

## 0. Ground rules for every agent

- Plain ES modules, no build step, no libraries, no network requests except files under `pooquest/` (the audio may fetch from
  `/music/` exactly as the copied `js/audio/music.js` does). WebGL2.
- **Your files only** (section 2). Touch nothing outside them except `pooquest/dev/<module>-*`. `js/core/catalog.js`, `js/main.js`,
  `js/render/`, `index.html`, `css/app.css` and this file belong to the main session. Never edit another game or anything else in
  the repo: `../poohorde/` (Skid Marks, which this game's engine parts were copied from) is your reference, read-only.
- The page must still load when another module is missing, throws, or is not there yet: defend your inputs. Other agents are
  building their modules at the same time as you; this contract and the catalog are what you can rely on. Read the catalog first.
- Never leave a module that fails to import. Delete side copies and temp files when you finish.
- Pure logic (`js/game`, `js/stage`) must run under node with no DOM: no `window`, `document`, `performance`, `Date` without a guard
  (the game gets its clock from the caller).
- Test what you claim. Node tests for logic (`dev/<module>-test.mjs`); for anything on screen open the real page in your own
  browser tab (dev server `http://127.0.0.1:8377/pooquest/`, already running, never start or stop it; open your own tab, set
  1280 x 720, reset the size and close your tab when done). **A hidden tab gets no animation frames** and runs no CSS transitions:
  use `?manual` and `app.step(n)`, or `?timer`. Scripted loops must finish in under about 25 s a call. Open with `?mute`: the
  owner must not hear your tests. Scratch files go in your own subfolder of the scratchpad, never in the repo.
- Run heavy node tests one at a time and leave nothing running. Many agents share this machine and one small dev server (a module
  can time out under load: try again before believing it is broken).
- Never show or log anything about the owner. Never push, never commit. Never stop a program you did not start.
- Your final report, in plain words: what works (with what you measured), what you did not verify, anything you did that the
  contract did not ask for, and every request you have of another module or of main. If something does not work, say so.
- Performance: the owner's laptop has Intel UHD graphics. 40 animals, 40 shots, 150 things: a game step under 0.5 ms, the stage
  under 1 ms, a drawn frame under 9 ms at 1280 x 720.

## 1. The game

### 1.1 The loop
Bake (ovens at home, in real time) -> eat (food fills the gut) -> go out (the gut is walking energy AND ammo) -> bring things back
(ingredients for better recipes, corn for upgrades, tufts for suits) -> go further.

### 1.2 A new game
You stand by your crashed ship in the farmyard with an empty gut: starving, slow. The farmhouse door is up the yard. In the
kitchen there are leftovers (`KITCHEN.start`) and one oven that starts baking buns as you come in.

### 1.3 The world
Areas (`AREAS`) joined by exits; walking into an exit puts you in the next area (the mess on the ground is left behind). All open
from the start: `wants` is advice only. The kitchen is an area too (indoors). First pass: kitchen, farmyard (chickens, eggs),
pasture (cows, milk, the Cook), pond (geese, an island, the Navigator).

### 1.4 You
Walk; **poop** (it leaves the back: turn your bum to the target); **jump** (land on an animal to stomp it); **use** (the ship);
pick what kind of poop is next; use a pack slot (put a suit on or off, eat a snack). Hearts for health. Knocked out: you wake up
in the kitchen with full hearts and an empty basket (what you gathered on that trip is lost; corn, suits and the gut are kept).

### 1.5 Animals
Big. They mind their own business until they see you (not dressed as one of them) inside `see`; then they do their thing (`ai`).
Enough damage **dazes** one for a while (it sits down, drops corn and maybe a tuft, and later gets up calm). Nothing dies.

### 1.6 Suits, the pack, the crew
Three tufts of an animal sew its suit at home. Suits and snacks ride in the pack (`UPGRADES.pack.cap` slots). Wearing a suit, that
kind of animal ignores you, until you hit one. A lost friend stands among the animals of their area in that animal's suit: touch
them and they are found, go home, and their bonus counts from then on. The ship shows who is found (2 of 5 can be, in this pass).

## 2. Files and owners

```
pooquest/
  index.html, css/app.css, js/main.js, js/core/catalog.js, js/render/, CONTRACT.md     main session
  js/game/      index.js -> createGame, advance            agent RULES   (+ dev/game-*)
  js/stage/     index.js -> createStage                    agent STAGE   (+ dev/stage-*)
  js/art/                                                  agent ART     (+ dev/art-*)
  js/figure/                                               agent FIGURE  (+ dev/figure-*)
  js/ui/, css/ui.css                                       agent FRONT   (+ dev/ui-*)
  js/audio/, songs/, sounds/                               agent SOUND   (+ dev/audio-*)
```
`js/art`, `js/figure`, `js/render`, `js/audio`, `songs/`, `sounds/` are copies from Skid Marks (`../poohorde/`), to start from.
They still talk about that game: making them this game's is the owning agent's job. Remove what this game does not use.
`../poohorde/CONTRACT.md` says what the copies do today; where this file disagrees, this file wins. STAGE and FRONT start empty:
read `../poohorde/js/stage` and `../poohorde/js/ui` and take what fits.

## 3. game: the rules (`js/game/index.js`) — agent RULES

Pure, no DOM, no clock of its own. Small.

```js
createGame({ save = null (a snapshot), now (ms, wall clock) }) -> game
game.step(dt, now)                        // main calls it with 1/60 and its clock (ms). The kitchen and everything that regrows go by `now`, the rest by dt
game.move(x, y)                           // the stick: a vector of length 0..1 (kept until changed)
game.poop()                               // fire the selected kind, if there is a load of it and its cooldown is over. In the kitchen: taps every oven instead
game.jump()
game.use()                                // beside the ship: emits `ship`
game.select(poopId), game.next()          // which kind is fired; next(): the next kind you have a load of
game.slot(i)                              // use pack slot i: a suit goes on (or off if it is on), costing GUT.suit loads (not in the kitchen); a snack is eaten
// only while you are in the kitchen (otherwise they do nothing and return false):
game.tap(oven)                            // knock KITCHEN.tap seconds off that oven's bake
game.recipe(oven, recipeId)               // what that oven bakes from its next bake on
game.buy(upgradeId)                       // with corn
game.eat(recipeId, n = 1)                 // from the pantry into the gut, as many of n as fit; returns how many
game.sew(suitId)                          // from tufts in the stock
game.stow(kind: 'suit' | 'food', id)      // into the first free pack slot (a suit you own, or one food off the pantry shelf)
game.unstow(i)                            // pack slot i back to the house
game.seenAway()                           // the "while you were away" card was shown: kitchen.away = null
game.snapshot() -> plain JSON             // at any time: everything needed to carry on (not the animals: they start again at home)

game.area (an AREAS id), game.arena { w, h }, game.time (s played), game.now (ms, the last clock given)
game.player = { x, y, vx, vy, dirX, dirY (unit: the way you face), face: 1 | -1, moving, z (height in a jump), jumpT (s into the jump, or -1),
                hp, hpMax, safe (s left), hurtT (s since hurt), out (s left of being knocked out, 0 if not),
                gut: { plop: n, pellet: n, pie: n }, gutN (their sum), gutCap, sel (a POOPS id), cool (s until the next poop),
                hungry: bool (gutN is 0), fat (0..1 = gutN / gutCap), swim: bool, slowed: bool (in a cow's patch),
                suit: null | a SUITS id, blown (s left of your disguise being blown), suits: [ids you own],
                pack: [null | { kind: 'suit' | 'food', id }, ...] (length = packCap), packCap,
                basket: { [ingredient]: n } (gathered this trip), corn, prompt: null | 'ship' }
game.kitchen = { ovens: [{ recipe, t (s into this bake), need (s this bake takes now), state: 'bake' | 'full' (the pantry is) | 'need' (an ingredient is missing), n (bakes finished, ever) }],
                 pantry: { [recipeId]: n }, pantryN, cap, stock: { [ingredient]: n }, last (ms it was last brought up to date),
                 away: null | { secs, baked: { [recipeId]: n }, full: bool } }
game.up = { [upgradeId]: level }          game.crew = { [crewId]: true }      game.stats = { [what]: n } (dazed, found, baked, eaten ... for the UI's hints)
game.animals = [{ uid, kind, x, y, vx, vy, r, face, state: 'calm' | 'alert' | 'wind' | 'act' | 'chase' | 'flee' | 'dazed', stateT, aim (radians),
                  hits (damage it can still take), hitT (s since hit), mad (s left of being angry whatever you wear), slowed, swim: bool, vis }]
game.shots   = [{ uid, kind (a POOPS id, or 'cowpie' | 'squirt'), sprite, mine: bool, x, y, z, vx, vy, a (radians), r, t, life, tx, ty (where a lob lands), color, vis }]
game.zones   = [{ uid, kind: 'pat' (a sticky patch) | 'mark' (something is about to land here), mine: bool, x, y, r, t, life, color, vis }]
game.drops   = [{ uid, kind: 'corn1' | 'corn5' | an ingredient id, x, y, z, t, to: bool (flying to you), vis }]
game.things  = [{ uid, kind (a THINGS id), s (the picture to show now), x, y, state: 0 | 1 | 2 (not ready | growing | ready), readyAt (ms), text, hot: bool (an oven baking), vis }]
game.friends = [{ id (a CREW id), figure, x, y, state: 'lost' | 'found' (just now: stateT s ago) | 'home', stateT, vis }]      // those who are in this area
game.exits, game.water, game.islands      // this area's, from the catalog
game.mess    = { stamps: [], stampN }     // 3.5
game.events                               // what happened in the last step(); emptied at the start of step()
game.debug                                // 3.7
```
The arrays are plain arrays; keep the same object for the same thing while you stay in an area (`uid` never changes). `vis` belongs
to the stage: never read it, start it as `null`. Method calls made between steps count from the next step.

### 3.1 The kitchen (get this exactly right; it is the idle half)
`export function advance(kitchen, secs, mods) -> { baked: { [recipeId]: n } }` in `js/game/kitchen.js`: bring a kitchen `secs`
seconds forward. The ONE piece of code that bakes, for one frame and for a night away alike. `mods = { speed (UPGRADES.heat x the
cook's bonus), cap, batch: 1 }`.
- An oven starting a bake takes its recipe's `needs` from the stock (none there: state `need`, it waits, and checks again when
  the stock changes) and needs room for one in the pantry (none: state `full`, it waits). A bake takes `secs / speed`. Done: one of
  that food onto the shelf, and it starts the next.
- Ovens are served in order, so with one egg and two ovens set to egg rolls, the first gets it.
- Must give the same shelf whether called once with 3600 or 3600 times with 1 (within one bake), and must take under 5 ms for
  24 hours with four ovens: stop as soon as nothing can change.
- `game.step` calls it with `(now - kitchen.last) / 1000` every step (so a tab that was asleep catches up), in every area.
- `createGame` with a save: the time since `kitchen.last`, at most `KITCHEN.awayMax`, is brought forward at once; if it was more
  than `KITCHEN.awayTell` seconds, `kitchen.away` says what happened. A clock that went backwards counts as no time.
- A tap takes `KITCHEN.tap` seconds off the oven's bake (a finished bake carries on as above). Tapping a waiting oven does nothing.
- Things in the world that regrow (`regrow`, `grows`) go by the same clock: `readyAt` in ms. They regrow while you are away.
- Coming into the kitchen: the basket is emptied into the stock (`deliver`), and waiting ovens look again.

### 3.2 You
- Walking: `PLAYER.speed`, times `hungry` with an empty gut, times `swim` in water, times a patch's `slow`. You collide with
  things' circles and boxes, the edge of the area, animals (soft push), and water unless your suit swims (islands are land).
- The gut burns one load every `GUT.walk` units walked (times the navigator's bonus) outside the kitchen, the first kind in
  `POOP_IDS` order that you have. Emits `hungry` when it reaches 0.
- Poop: section in the catalog (`POOPS`, `AIM`). It lands or stops: a `splat` stamp (3.5), damage to animals in reach, and for the
  pie a `pat` zone. A poop that `fertilizes` landing near a sprout starts it growing. Yours never hurt you.
- Jump: `PLAYER.jump`. In the air straight shots pass under you and you cross nothing you could not walk through.
- A hit: one heart (or the shot's `dmg`), thrown back, safe for `PLAYER.safe`. No hearts: `out` for `PLAYER.outSecs`, then you are
  in the kitchen at its `start`, hearts full, the basket empty, no suit on (`home`).
- Things that give: walk into a ready one (within its picture's width / 2 + your r): into the basket or the purse; it starts regrowing.
- Drops fly to you inside `PLAYER.pickup`.
- A lost friend within 70: found (`friend`). After 3 s of `found` they are gone from the area; from then on they stand in the
  kitchen (`KITCHEN.cookAt`, `navAt`) as `home`, and `game.crew[id]` is true (their `bonus` counts at once).
- `prompt` is `'ship'` within 60 of the ship's circle.

### 3.3 Suits and the pack
`sew` needs `SUITS[id].need` of its tuft in the stock; then you own it (`suits`). `stow` / `unstow` in the kitchen. `slot(i)` with a
suit: off if you wear it, on otherwise (swapping one suit for another costs once). In water in a suit that does not swim, or taking
the goose suit off while swimming: you are put back on the nearest dry land.

### 3.4 Animals (`ai`)
Placed from `herds` when you enter an area, each with a home near its herd's middle; they graze and amble about it.
An animal **minds you** when you are within its `see`, and not (wearing a suit whose `calm` has its kind, and not `blown`), or when
it is `mad`. Hit one while dressed as its kind: `blown` for `BLOWN.secs` and every one of that kind within `BLOWN.r` is `mad`.
- `shy` (chicken): runs from you (`flee`) when you come inside `see`, flapping; never hurts.
- `lob` (cow): `alert` (turns to look), then `wind` (turns her REAR to you, tail up: `aim`), then `act`: a pie in a high arc at
  where you stand now, a `mark` zone under where it will land for its whole flight; it hits everything in `blast`, leaves a `splat`
  and a `pat` zone that slows YOU. Then she waits `every` and does it again while she minds you. She hardly walks.
- `chase` (goose): `alert` (neck up, a honk: `wind`), then `chase`: runs at you; a bite on touch (`bite`); every `squirt.every` she
  stops (`wind`), then squirts a straight shot (`act`). Gives up past her `leash` or when she stops minding you, and walks home.
- Damage takes `hits` down; at 0: `dazed` for `daze` s (drops `corn` as corn5 and corn1 pieces, and `tuft` with `tuftChance`),
  then up with full `hits`, calm. A stomp is 1 damage.
- Animals keep out of each other and of things, and do not leave the area. Only those that `swims` go in water.

### 3.5 The mess
Every poop that lands leaves a stamp for the renderer, which keeps the painted ground (as in Skid Marks, `../poohorde/CONTRACT.md` 3.4):
`game.mess.stamps[i]`, `i < stampN`, emptied at the start of `step()`:
`{ kind: 'splat' | 'plop' | 'drip', x, y, r, a, len, amount (0..1), color: 0xRRGGBB, p: 0 (yours) | -1 }`. No coarse grid in this pass.
Nothing is stamped on water (emit `plunk` instead). The ground is wiped when the area changes.

### 3.6 Events (`{ type, x, y, ... }`)
`fire { poop }`, `splat { r }`, `plunk`, `hit { animal, kind, dmg }`, `daze { animal }`, `wake { animal }`, `stomp { animal }`,
`alert { animal }`, `wind { animal }`, `lob { animal }`, `squirt { animal }`, `bite { animal }`, `flee { animal }`,
`jump`, `land`, `hurt { dmg }`, `out`, `home`, `hungry`, `burn` (a load walked off), `pickup { kind }`, `corn { n }`, `give { thing, kind }`,
`grow { thing }` (a sprout was fed), `ripe { thing }`, `area { id, from }`, `deliver { what: { [ingredient]: n } }`, `eat { food, n }`,
`full` (the gut), `bake { oven, recipe }` (only while you are in the kitchen), `tap { oven }`, `buy { id, level }`, `nope { why }`
(an action refused: 'corn', 'room', 'tufts', 'load', 'kitchen'), `sew { suit }`, `wear { suit }`, `strip { suit }`, `friend { id }`, `ship`, `blown`.

### 3.7 `game.debug` (for the ~ menu and for tests; every one works in any area)
`give(what, id, n)`: `what` is `'food'` (onto the shelf, past the cap if need be), `'load'` (into the gut), `'stock'` (an
ingredient), `'corn'`, `'suit'` (own it), `'heart'`. `fill()`: the gut full of the selected kind and hearts full.
`up(id, level)`. `goto(areaId)`. `rescue(crewId)` / `unrescue(crewId)`. `god(bool)` (nothing hurts, the gut does not burn).
`skip(secs)`: the kitchen and everything that regrows go forward as if you had stayed. `away(secs)`: as if the page had been closed
that long (sets `kitchen.away`). `speed(x)`: the kitchen's clock runs x times as fast. `daze()`: every animal here. `calm(bool)`:
no animal minds you. `state()`: a short plain-JSON summary for tests.

### 3.8 Tests (`dev/game-test.mjs`)
The kitchen's sums (once or in pieces; a night away; a clock going backwards; needs and a full shelf), a snapshot resumes, a walk
through every exit and back, no NaN, each `ai` does what it says against a walking dummy, a suit calms and a hit blows it, a
knock-out sends you home, and a step's time with every area's animals.

## 4. stage: what is on the screen and when (`js/stage/index.js`) — agent STAGE

Turns the game into what the renderer draws. Pure as well. The renderer is Skid Marks' with small changes, so `items`, `figures`,
`fx`, `paint`, `cam`, `shake` are exactly as in `../poohorde/CONTRACT.md` section 4, with `game` for `run`:

```js
createStage({ game, point }) -> stage     // point(figureEntry, 'butt' | 'head' | 'feet' | 'top') -> { x, y } (may be missing)
stage.step(dt)                            // after each game.step
stage.resize(), stage.setInset({ left, top, right, bottom })      // sheet units covered by the UI (the kitchen panel): centre the play in what is left
stage.cam, stage.arena, stage.room (= game.area), stage.items, stage.itemN, stage.figures, stage.fx, stage.paint, stage.shake
stage.state = { busy: bool, scene: 'play' | 'out' | 'area' (just arrived) }
stage.layout = { player: { x, y (above your head, sheet units) }, labels: [{ x, y (sheet units), text, kind: 'exit' | 'sign' | 'need' | 'name' }], off: [{ kind: 'exit' | 'friend', text, x, y, a }] }
stage.toSheet(x, y), stage.toFloor(sx, sy), stage.events
```
- **The camera** follows you with a little lead, soft, and stops at the edges of the area (it may show up to 200 beyond the top:
  the far wall). Arriving in an area it starts on you (no sweep across). Zoom 1 lying down; upright 0.85 with you a little below
  the middle.
- **You**: `figures[0]`: `id` = the suit's `figure` or `HERO.figure`; `scale = PLAYER.tall / 150` always; `waddle` by the way you
  walk (eight ways: `turn`, `face`), `idle` standing; `squat` + `push` for a poop (your BACK to the target), `jump`, `swim` (with
  `clip` at the water line and a ring of ripples), `hurt`, `down` while out, `eat` on `eat`, `cheer` on `friend`; **`fat` = player.fat**
  (the figure module makes the belly bigger) and `strain` when the gut is full. Hungry: `mood: 'sad'`, slower bob, a `sweat`.
- **Friends**: lost ones stand `idle` among the herd, glancing about; `cheer` when found, then a puff; at home in the kitchen: the
  cook does `eat` now and then, the navigator `sit`s.
- **Animals**: `a.<kind>`, `.b` in `wind` / `act` / `flee`, `.z` dazed (with stars turning over its head, then `zzz`). Mirrored by
  `face`. A walk is a bob and a slight rock by its speed; a cow chews; hits squash it and flash it white (`glow`). The cow's
  wind-up must read: the rear comes round to you and the tail goes up before the pie flies. Shadows under everything.
- **Things**: each `thing.s` at its place (sorted by y with everything else; a thing in front of you goes half see-through). An oven
  that is `hot` glows and puffs steam; a ready nest or pail gets a small bounce now and then; the ship smokes. `mat` lies flat.
- **Water and islands**: layer 0, the `water` picture stretched over each ellipse, then `island` over each island.
- **Exits**: a `mark.arrow` bobbing at each, pointing out, and a label with the area's name (`labels`, kind `exit`). Signs: their
  text as a label when you are near. A thing that `wants`: nothing more than the label when you arrive (`name`: "The Pasture",
  and below it, small, its `wants`).
- Shots fly with their `z` over their shadow; lobs tumble. `mark` zones are a `zone.mark` that tightens until the landing.
  `pat` zones are a `zone.pat`, tinted, fading at the end. Drops hop out and are hoovered up.
- **Paint**: pass `game.mess.stamps` on (`stage.paint`); `reset = true` when the area changes.
- A little juice only: a puff and a few `splat` bits on a landing, `feather`s off a hit chicken or goose, a shake when a cow's pie
  lands near, hearts when a friend is found, the screen edge is the UI's. Nothing more in this pass.
- Events of your own: `step` (a footfall).

`dev/stage-test.mjs`: a scripted walk through every area with no NaN, nothing but names from `catalog.SPRITES`, and a step's time.

## 5. art (`js/art`) — agent ART

`bakeArt(opts)` as today (`atlas`, `frames`, `icons`, `floor(id)`), for THIS game's `catalog.SPRITES`, `SIZES` and `ICONS`.
- Drop Skid Marks' cleaners, bosses and bathroom things; keep what the list still names (the kitchen's fridge and table, shots,
  drops, effects) as it is.
- **The three animals, three pictures each** (see the comment over `SPRITES`): real animals, big and dim, in the same clay as
  everything else, each plain in silhouette at its size. They are NOT friends in suits: four legs (two for the birds), a nose or a
  beak, small eyes. A cow with patches, an udder and a swishing tail; a white goose with a long neck and an orange beak; a plump
  brown hen with a red comb. Facing right.
- The things in `THINGS`: a farmhouse front with a door in the middle of its bottom edge (the door is the way in: it must read),
  the crashed ship (the friends' own: a small dented saucer, nose in the dirt, one fin bent; the stage adds the smoke), a henhouse,
  a cow shed, a tree, a bush, a hay bale, a rock, reeds, a fence panel, a signpost, a nest (empty, and with an egg), a pail (empty,
  and full of milk), cobs in the grass (taken: husks; ripe: yellow cobs), a sprout, a corn stalk, a ripe one with cobs, an oven
  (cold; and hot: glowing door, a bun inside), a pantry shelf, a sewing basket, a doormat, and `water`, `island`, `zone.pat`,
  the drops and `feather`.
- `floor(id)` for `kitchen` (Skid Marks' kitchen floor and wall will do, with the window showing fields), `yard` (trodden earth
  with straw and tufts of grass; far wall: a hedge with a gate and fields beyond), `pasture` (grass, clover, the odd daisy; far
  wall: a hedge and far hills), `pond` (damp grass going to mud; far wall: willows). Outdoors the ground must stay pale and quiet
  enough that brown mess reads on it at once. `surround`: a darker green outdoors.
- Icons for `catalog.ICONS`, 96 x 96, readable at 40.
- Own IndexedDB cupboard (`pooquest-art`). The atlas no larger than 4096 x 4096; a cold bake under 15 s on integrated graphics.
- `dev/art-view.html`: every sprite on each ground at the size it has in play, next to a 92-unit friend for scale.

## 6. figure (`js/figure`) — agent FIGURE

The cast, live, as today, plus:
- **`kengo`**: the hero with no suit on. Build him from the owner's own design, not from imagination: `../characters/CAST.md`
  (section Kengo), `../characters/kengo.claycraft`, `../menu/kengo.png`, and Flushed's sprite code
  (`../sketches/flushed/climb/sprites.js`). Teal suit, mint antlers like open hands, a very large face, low-set eyes, a small body,
  a bare belly and a bare bum in his face pink. Every pose the others have.
- **`fat` 0..1** on an entry: 0 as today, 1 a full gut: the belly and rump swell (a third wider at most), the waddle gets heavier.
  Height does not change.
- **Everybody the same height**: at `scale = PLAYER.tall / 150` each of them, whatever the suit, stands `PLAYER.tall` units to the top
  of the hood (ears, horns and antlers may stick up above that). `catalog.ANIMALS[id].size` is 1 for all.
- Poses new here: `jump` (a hop, knees up, arms out; `poseT` 0..PLAYER.jump.secs), `swim` (chest-deep paddle, to go with `clip`).
- **Four at once** (you, and up to three friends in the kitchen), still cheap: measure it.
- An id it does not know is drawn as the rabbit, as today. `figures.portrait(id, px)` for the UI, including `kengo`.
- `dev/figure-view.html`: Kengo beside the others, `fat` on a slider.

## 7. render (`js/render`) — main session
Skid Marks' renderer. Sizes of standing things come from `catalog.SIZES`.

## 8. front: screens and input (`js/ui`, `css/ui.css`) — agent FRONT

`createUI(app)`, as Skid Marks' (`../poohorde/js/ui`), sized in `--u`, upright layouts for everything (`.is-upright`).
The look is the site's clay menu kit (`/menu/CLAY-UI.md`, loaded by `index.html` before `css/ui.css`): elements carry `pf-`
classes, `css/ui.css` only places them and adds this game's own few pieces. No rule for buttons or keys there may contain an id.
The game's title for the logo: "Poop Quest".
- Screens: `loading`, `title` (**Carry on** when there is a save, **New game** (asks first if there is a save), How to play,
  Settings; the kit's way back to the main page, `pfClay.home()`, top left, as on every game), `play` (the HUD, and in the
  kitchen the kitchen panel), `pause` (Resume, Settings, Quit to title), `how` (one screen), `settings` (volumes, picture quality).
- **HUD**, light and at the edges: hearts; the gut as a belly that fills, with its loads by kind, the selected kind marked (tap a
  kind to select it); corn; the basket (only what is in it); the pack's slots (tap or `1`..`4` to use one; a worn suit is marked);
  **the pantry as a small chip, `shelf / cap`, always** (so you know when to head home), full: marked. The area's name and what it
  `wants` when you arrive (from `stage.layout.labels`, which the overlay draws, with the exit names and signs). "E: the ship" when
  `player.prompt` is `'ship'`.
- **The kitchen panel** (while `game.area === 'kitchen'`): docked on the right lying down (about 640 of the 1600 units), at the
  bottom upright (about 45% of the height); tell the stage with `stage.setInset`. You can still walk about behind it. In it:
  - each oven: what it bakes (tap the picture to change the recipe: only recipes whose ingredients you have ever had), a bar for
    the bake, its state in two words ("Pantry full", "Needs an egg"), and a big **tap** target: every tap is `game.tap(i)`.
    Space also taps them all (that is `game.poop()` in the kitchen).
  - the pantry: each food with its count, **Eat** (one) and **Fill up** (until the gut is full), **Pack**; the gut beside it.
  - the stock (ingredients and tufts), suits (sew when there are enough tufts; pack a suit you own), the pack's slots (tap to take out).
  - upgrades: name, what it does, cost in corn; greyed when you cannot pay.
- **The ship card** on `ship`: five seats, who is found and what they do, who is missing and the catalog's `text` for them.
- **The away card** when `kitchen.away` is set (at the start of play): how long you were gone, what was baked, "Pantry full" if it
  was; then `game.seenAway()`.
- **The ~ menu** (`KEYS.dev`, Backquote; `?debug` also puts a small button for it in a corner, for phones): a plain clay panel over
  the game with a button for everything in `game.debug` (3.7): give each food, load, ingredient and suit (+1, +10), corn (+10,
  +100, +1000), hearts, fill; every upgrade up and down; go to each area; rescue / lose each friend; god mode; calm; daze; skip
  1 minute, 1 hour, 8 hours; away 10 minutes, 8 hours; kitchen speed 1x, 10x, 100x; **reset the save** (asks first; `app.reset()`).
  It must work at the title as well as in play (it starts a game if there is none) and never be reachable without the key or `?debug`.
- Hints, a few words at the moment they matter, each once (`app.save.seen`): starving at the start ("Starving. The farmhouse
  kitchen is up the yard."), the first time in the kitchen ("Eat. Tap an oven to hurry it."), the first full gut ("Turn your back
  on them. Space."), the first tuft, the first time you could sew, an empty gut far from home.
- **Input is yours** (`js/ui/input.js`): `catalog.KEYS`; touch: a finger anywhere on the picture is the stick, starting where it
  lands; a big Poop button low on the right, Jump above it; gamepads if there (left stick walks, A or RT poop, B jump, X use,
  LB / RB the kind before / after, LT + A B X Y the pack, Start pause; in the kitchen the d-pad or right stick moves a mark over the panel (`padnav.js`), A presses
  it, LB / RB turn the pages, RT hurries every oven). Menus, cards and the open ~ menu are steered by `/menu/pad.js`.
  Everything reaches the game through `app.act(name, ...args)` and `app.move(x, y)`.
- `app` (from main): `catalog`, `art`, `figures`, `save`, `saveNow()`, `game`, `stage`, `view`, `hasSave()`, `newGame()`, `carryOn()`,
  `menu()`, `pause(bool)`, `reset()`, `move(x, y)`, `act(name, ...args)` (calls `game[name]`; names starting `debug.` call
  `game.debug`), `setVolume(bus, v)`, `setQuality(q)`.
  `ui.show(screen, data)`, `ui.update(game, stage, dt)`, `ui.overlay(ctx, game, stage, view)` (the 2D canvas over the picture, in
  sheet units: labels, a small ring over a thing that is ready, the arrows of `layout.off`), `ui.handle(events)`, `ui.resize()`,
  `ui.progress(fraction, label)`, `ui.key(event)`.
- Nothing may depend on hover. `dev/ui-view.html` shows each screen and the kitchen panel with made-up data, in both shapes.

## 9. sound (`js/audio`, `songs`, `sounds`) — agent SOUND (small)

`createAudio()` as today: `unlock()`, `handle(events, game, stage)`, `music(scene, extra)`, `setVolume(bus, v)`, `play(name)`.
- Make the copy this game's with as little new as will do: map the events of 3.6 and the stage's `step` onto the sounds that
  exist, and add only what is missing: a moo, a honk, a cluck, an oven's ding, a munch, a tap on an oven door (a different pitch
  each tap, pleasant to mash), a sewing snip, a splash, a friend found. Remove what is no longer used. No imports of catalog names
  that are marked "only until" at the bottom of the catalog.
- Music scenes: `title`, `area` (extra: the area id). Use the tunes that exist: the break's waltz for the kitchen, one of the room
  tunes for each outdoor area. No new tunes in this pass.
- Nothing may click or pop: render each new sound offline and count sample steps over 0.15. Nobody can hear on this build: say so.

## 10. main (`js/main.js`, the main session)

Loads the modules (a missing one is replaced by a stand-in), shows loading, lays the sheet out, owns `app` and the save
(`localStorage['pooquest.save']`: `{ v, vol, quality, seen, game: snapshot }`, written every 10 s, on every area change and when
the page is hidden), runs fixed steps of 1/60. Each step: `game.step(1/60, app.clock())`, `stage.step`, then the events of both to
`audio.handle` and `ui.handle`. On `area` it fetches `art.floor(AREAS[id].floor)` and calls `renderer.setRoom`.
URL: `?manual` (no loop: `app.step(n)`, and the clock goes forward 1/60 s a step), `?timer`, `?start` (straight into the game),
`?area=pond`, `?fresh` (no save read or written), `?mute`, `?q=0|1|2`, `?render=debug`, `?debug`.
`window.app`: also `renderer`, `audio`, `ui`, `step(n)`, `clock()`.

## 11. Settled while building (the main session adds to this; newest last)

- **FIGURE's facts (2026-12-28).** `kengo` is in, from Flushed's numbers (no drip on the forehead, as in Flushed and the sheet).
  `fat` eases in by itself: pass `player.fat` as it is. Everybody stands 92 units to the top of the hood side-on (heights are
  normalised in `cast.js`, `TOP`). `jump` does not lift him: draw him at `y - player.z`. `swim`: `SWIM` is exported from
  `js/figure/index.js` (also `figures.SWIM`): use `y: waterY + SWIM.deep * scale, clip: waterY`. Up to four at once: 0.85 ms for
  one, 1.5 for two, 2.7 for four at 1280 x 720 on Intel UHD. The figure texture is 1024 x 1024 now.
- **SOUND's facts (2026-12-28).** Nobody has listened to any of it. Songs are named after the areas (kitchen: the waltz; yard,
  pasture, pond: Skid Marks' kitchen, laundry and bathroom tunes). `audio.play` names for the UI: `click`, `tick`, `back`, `buy`,
  `ding`, `munch`, `swirl`; sounds for game events come through `handle`, so the UI must not play them again. It wants `from` on
  `area`, `animal` on every animal event, `kind: 'stomp'` on a hit that comes with a stomp, and `player.swim` true only in water.
- **RULES's facts (2026-12-28).** `js/game/`: `index`, `kitchen`, `world`, `beasts`, `shots`, `you`, `tune`. Ovens: `recipe` is the
  choice (changes at once), `now` is the food in the oven (null while waiting); `t` and `need` belong to `now`. `kitchen.on` is false
  until you first come in: nothing bakes before that. `advance()` also returns `done: [{ oven, recipe }]`. A baking oven reserves
  its place on the shelf, so the cap is never passed (a second oven may say `full` one short of it). In animal events `animal` is
  the KIND and `uid` says which one; thing events carry `uid` too. `nope` has one more reason, `'food'`. No `area` event for the
  area a game starts in. Readings that are easy to change: a sprout needs a new poop after each harvest; aim help also goes for an
  unfed sprout; a cow's pie hits other animals too; food that does not fit whole is not eaten; an animal hit from beyond its `see`
  does not react unless you wear its suit (`strike()` in `beasts.js`); changing suits is free on an island with an empty gut.
  Stats: `dazed`, `found`, `baked`, `eaten`, `pooped`, `sewn`, `bought`, `out`, `got.<ingredient>`, `got.corn`.
- **ART's facts (2026-12-28).** Atlas 2816 x 3960; a cold bake about 3.2 s, 0.08 s from the cupboard (`pooquest-art`). `beasts.js`
  holds the cow, goose and hen. Things that block with a `box` (house, henhouse, shed, oven, fridge, pantry) are anchored at the
  middle of their FRONT bottom edge, everything else that stands at the middle of its foot; feet are drawn a little below the
  anchor (cows 30 to 37 units, geese and hens 5 to 10, the ship 43, the house steps 14). Outdoor ground tiles cover 1024 units, the
  kitchen's 512 (`floor.units`). Baked sizes that differ from the catalog: `a.cow` 316 x 204, `a.cow.b` 235 x 271, `a.cow.z`
  267 x 214, `a.goose.b` 145 x 125, `a.goose.z` 120 x 91, `a.chicken.b` 94 x 98, `a.chicken.z` 72 x 64. The kitchen's far wall has
  no fridge, stove or door (they doubled the furniture). Least happy with: `a.goose.b`'s neck, the empty `prop.cobs`, the pond's
  willows, the `tuft.goose` icon. Not seen in the real renderer by ART: check `water` (stretched about 5x) and `zone.pat`.
- **FRONT's facts (2026-12-28).** `js/ui/`: `index`, `dom`, `pics`, `input`, `hud`, `kitchen`, `cards`, `dev`, `hints`, `overlay`,
  `screens`. The kitchen panel has three tabs (Bake, Suits, Upgrades) with a "!" when you can sew or afford something. Pause has
  How to play and no Restart (it would wipe the save). The Poop and Jump buttons hide in the kitchen. Which recipes may be chosen
  is kept in `app.save.seen` as `had.<ingredient>`. The ~ menu remembers god mode, calm and kitchen speed itself (the game cannot
  be asked). A gamepad steers the ~ menu once it is open, but cannot open it. `dev/ui-view.html?s=loading|title|play|kitchen|full|suits|
  buy|ship|away|dev|pause|how|settings` (`&touch`, `&save`, `&art`). Not checked by FRONT: Carry on after a real reload, a real
  phone, mashing at full frame rate, the hurt edge, the volume and picture controls against the real things.
- **STAGE's facts (2026-12-28).** `js/stage/`: 7 files. Indoors lying down the camera pulls back to zoom 0.76 so the whole kitchen
  shows. Swimmers get a small patch of water over their feet. Beyond the list: a puff when a suit goes on or off; big animals in
  front of you go half see-through; an "A friend?" arrow when a lost friend is within 1100 units but out of the picture (`HINT` in
  `layout.js`); labels carry `al`; `state.busy` only while knocked out. Not seen by STAGE on the page: a friend found, the
  knock-out, a jump or stomp, a ripe stalk, the pellet fan; nothing at full frame rate.

### From the first play-through (2026-12-28, the main session)

- The kitchen is 1260 wide, not 1700: exactly what the camera shows beside the kitchen panel lying down (zoom 0.76), so the room never
  scrolls sideways and every oven is in sight. Ovens stand at x 340, 520, 700, 880; the door is at x 630.
- In the kitchen the HUD hides its belly and its pantry chip: the kitchen panel shows both, and there they covered the ovens.
- `GUT.walk` is 1200 (was 700): a full first belly of 8 buns was gone before the far side of the pasture.
- `main.js` bakes every area's ground while loading (`grounds`), so an exit never shows one frame of the old ground.
- `dev/game-test.mjs` takes the burn distance from `GUT.walk`; `dev/stage-test.mjs` walks to the kitchen's new door.

## 12. Round two (2026-12-29): the bus, a garden, fruit trees, teachers, a farmyard in pieces

The owner played the first pass. What they asked for, in their words: "garden sounds fine"; "some creatures in the world should be
there to teach you what to do with tooltips when you bump into them"; "it would be nice to bump food out of trees"; "it's kind of a
far way to travel across barren terrain in the main farm level so it would be nice if it was broken up a bit"; the crashed spaceship
is too close to another game, "so maybe just make it a crashed bus - a cute VW bus, they're on a road trip - but can still be
aliens"; and: **"The design of things isn't right yet - so - going forward, for any new things just keep it super simple and we can
do a fix pass on that later."**

So, for every agent: this is a small round. Add what is below and nothing else. Do not polish, do not redesign what exists, do not
add options. Everything is already in `js/core/catalog.js` (read it again, it changed): `GARDEN`, `CROPS`, `FRUIT`, `TALK`, `TIPS`,
`UPGRADES.garden`, two recipes (`tart`, `stew`), two ingredients (`berry`, `pumpkin`), `THINGS.bus / bed / worm`, `THINGS.tree.shake`,
`AREAS.yard` (new size and layout, with `patches`), crew ids `mechanic` and `driver` (were `engineer`, `pilot`).
Gone: `THINGS.ship`, `THINGS.sprout`, `POOPS.plop.fertilizes`, the pictures `prop.ship`, `prop.sprout`, `prop.stalk`,
`prop.stalk.ripe`, the icon `ship`, the event `grow`. Sections 1 to 11 stand wherever this section does not say otherwise.

### 12.1 The bus (was the ship)
Everywhere the word and the name: thing `bus`, picture `prop.bus`, `player.prompt === 'bus'`, event `bus`, the UI's bus card, icon
`bus`. It blocks with a box now (`box: [400, 120]`); the prompt shows within 60 of that box. The story in every text the player
reads: they are friends on a road trip whose little bus has crashed into a farm (they are still aliens, but nothing needs to say
so). No spaceship, saucer, crash landing, pilot or engineer anywhere a player can read it.

### 12.2 The garden — RULES, STAGE, FRONT, ART
```js
game.garden = [{ crop: null | a CROPS id, state: 0 (empty) | 1 (growing) | 2 (ripe), at (ms planted), readyAt (ms), grow: 0..1 }]
```
One entry per bed you own (`UPGRADES.garden.n[level]`), in `GARDEN.spots` order. It exists in every area and goes by the wall clock
exactly as things that regrow do (3.1): it grows while you are in another area, while the page is closed (`createGame` with a
save), under `debug.skip` and `debug.away`. It is in the snapshot.
- In `GARDEN.area` each bed is also a thing: `{ kind: 'bed', bed: i, s: 'prop.bed', x, y, crop, state, grow, ... }`, kept the same
  as `garden[i]` every step. Buying `garden` in the kitchen adds beds (they are there when you next come out).
- **Planting**: one of YOUR poops landing within `GARDEN.r` of an empty bed's middle plants the crop whose `from` is that poop.
  A straight shot (the pellet fan) that passes over an empty bed stops there and plants it (one pellet plants; the rest fly on).
  No splat stamp on a bed. Event `plant { bed, crop, x, y }`. A poop on a bed that is not empty does nothing special.
- **Aim help**: with no animal in the cone, the shot goes for the nearest EMPTY bed in the cone and range (this replaces the sprout rule).
- **Ripe**: at `readyAt`: state 2, event `ripe { bed }` (in whatever area you are).
- **Picking**: walk within `GARDEN.r` of a ripe bed: `n` of `gives` (corn to the purse with `corn { n }`, anything else to the
  basket), event `give { thing, kind }`, and the bed is empty again.
- `kitchen.away` gets `ripe: n`, the number of beds that became ripe while you were away.
- `debug.ripen()`: every planted bed is ripe now and every tree has fruit. `debug.plant(cropId)`: every empty bed gets that crop.
- STAGE: the bed lies flat (as `mat` does); its crop stands on the bed's middle: `CROPS[crop].s` at a scale from 0.35 (just planted)
  to 1 (`grow`), then `s2` at full size with a small bounce now and then while ripe. A little puff when planted and when picked.
- FRONT: a small chip in the HUD beside the pantry chip, only when a bed is ripe: the `u.garden` icon and the number ripe. The away
  card says "2 garden beds are ripe" when `away.ripe`. The ~ menu gets "Ripen garden" and "Plant" with one button a crop. The new
  recipes, ingredients and the `garden` upgrade must simply appear in the kitchen panel and the ~ menu from the tables.

### 12.3 Fruit trees — RULES, STAGE, ART
A thing whose kind has `shake` (the tree) is ready (state 2, `s` = its `s2`) or not (state 0), like a nest, by `readyAt`.
Walk into a ready one (touch its circle) or land one of your poops within its `r + 40`: `shake.n` drops of kind `shake.fruit` hop out
around it, event `shake { thing, x, y }`, and it is not ready for `shake.regrow` real seconds. A new game starts with every tree ready.
- A fruit drop lies for `FRUIT[kind].lie` seconds, then is gone. Within `PLAYER.pickup` it flies to you ONLY while your gut has
  room; reaching you it is eaten at once: `loads` of `poop` into the gut, events `pickup { kind }` and `eat { food: kind, n: 1 }`.
- STAGE: a quick shake of the tree (a rock left and right, a few leaves: reuse `feather` tinted green or `puff`), drops as other
  drops with `FRUIT[kind].sprite`.

### 12.4 Teachers — RULES, STAGE, FRONT, ART
A worm (`THINGS.worm`, placed in `AREAS[].things` with `{ tip }`) does not block. The thing carries `tip` (a `TIPS` id), `text`
(`TIPS[tip]`) and `heard: bool`. While you are within `TALK.r` of one (the nearest), `player.tip = { uid, id, text }`, else `null`.
The first step it is set: event `tip { id, x, y }`, and `game.heard[id] = true` (in the snapshot; `thing.heard` follows it).
- STAGE: the worm sways; it stretches up and faces you while it talks. In `layout.labels`: for a worm on screen that is not
  `heard`, `{ kind: 'ask', x, y, text: '!' }` above it; for the one talking, `{ kind: 'say', x, y, text }` above it (and no `ask`).
- FRONT (overlay): `ask` is a small yellow clay dot with "!" that bobs. `say` is a speech bubble in the kit's cream clay with a
  tail pointing down at the worm: the text wrapped to about 26 characters a line, 30 px high letters in sheet units, kept wholly
  inside the picture and clear of the HUD's corners; it must be readable at phone size upright.

### 12.5 The farmyard — STAGE, ART
`AREAS[].patches` (only the yard has them for now): `[picture, x, y, rx, ry]`, drawn flat on the ground under everything, stretched
to the ellipse exactly as `island` is over an island. `patch.dirt` is trodden earth (it reads as a path), `patch.grass` lush grass
with a few flowers. The mess painted on the ground still shows over them.

### 12.6 Saves
The snapshot's `v` goes up by one. A snapshot of the old `v` still loads: the kitchen, upgrades, crew, suits, corn, pack and stats
are kept; you are put at `AREAS[FIRST].start`; what had regrown is forgotten (everything ready); the garden is empty.

### 12.7 Who does what
- RULES (`js/game`, `dev/game-test.mjs`): 12.1 (names, the box), 12.2, 12.3, 12.4, 12.6. Tests for each: a crop planted by each poop
  kind, growing by the clock, growing while away, picked; a tree shaken and regrowing; an apple eaten only with room; a tip heard
  once and remembered in a snapshot; an old snapshot loading. Every existing test still passing (the sprout tests go).
- STAGE (`js/stage`, `dev/stage-test.mjs`, `dev/stage-fake.mjs`): 12.1 (the bus steams from its back end where the ship smoked),
  12.2, 12.3, 12.4, 12.5. The fake game grows the same fields.
- ART (`js/art`, `dev/art-view.html`): the new pictures and icons the catalog now lists, and removing those it no longer lists.
  **Super simple**: each new picture a few plain clay lumps that read at a glance; no detail work; the owner will redesign them.
  `prop.bus`: a small rounded camper bus seen like everything else (from above and a little in front), side on, two-tone (cream
  over a colour), round headlights, crashed: nose down in the dirt at a tilt, one wheel off beside it. NO badge, logo or any maker's
  mark. `prop.tree`: the tree as it is but without fruit; `prop.tree.fruit`: the tree as it is now. `prop.bed`: a rectangle of dark
  dug soil with a low border, lying flat, 160 x 100. `crop.corn` / `.ripe`: the old stalk and ripe stalk will do. `crop.berry`: a
  small bush, `.ripe` with red berries. `crop.pumpkin`: a low vine, `.ripe` with two orange pumpkins. `prop.worm`: a pink worm
  standing up out of a little mound of earth, two eyes, 60 x 76. `drop.apple`. `patch.dirt`, `patch.grass`. Icons: `bus`, `berry`,
  `pumpkin`, `apple`, `f.tart`, `f.stew`, `u.garden`.
- FRONT (`js/ui`, `css/ui.css`, `dev/ui-view.html`): 12.1 (the bus card, the prompt, every text: title, How to play, hints), 12.2,
  12.4, and the ~ menu's new buttons.
- The main session: the catalog, the sound's names (`bus`, `plant`, `shake`, `tip`), putting it together, playing it.

### 12.8 Settled while putting round two together (the main session)
- **Patches are the renderer's**, not pictures: `catalog.PATCHES[id] = { tint, strength }`; `js/render` colours the area's own ground
  inside each ellipse (ROOM_FS, `uPatch`, 16 at most), so the mess is painted over them like over any ground. The stage draws none;
  `patch.dirt` / `patch.grass` are not in `SPRITES` (the art still has paint for them, unused).
- RULES: `tip { id, uid }` fires each time a worm starts talking; `ripe { bed }` carries the bed's yard x, y; picking is
  `give { thing: 'bed', kind, bed, uid }`; a poop that plants emits only `plant`; the pellet fan can plant several beds in a row;
  an old save keeps the gut, hearts, basket and suit too; fruit falls on your side of the tree.
- STAGE: labels are `{ kind: 'ask' | 'say', text, x, y, a: 0, al: 1 }`, the point 10 units over the worm's head.
- FRONT: on phones the bubble's letters are 43 sheet units; the ripe chip also shows in the kitchen.
- Sound: `bus` (the goose's honk, lower), `plant`, `shake`, `tip`; the ship's hum is gone.

## 13. Round three (2026-12-30): the woods, the hill, two tools, outhouses; and a controller that can always reach the pack

Everything below is in the tables of `js/core/catalog.js`; every picture is a plain placeholder, to be redone.

### 13.1 Controllers
- `js/ui/padread.js` turns any pad into one record (signs by place, a direction, a walk), whatever its `mapping`: triggers as buttons or
  as axes, a d-pad as buttons, as a hat axis or as axes, Select and Start at 8/9 or 6/7. Nothing may hang on a trigger alone.
- `js/ui/packpad.js`, the backpack: d-pad left and right choose, up uses, also while walking. Select opens it (again: the next thing),
  A uses, B shuts, and it shuts by itself after 4 s. Trigger with A B X Y still works. A line beside the pack says what this pad has.
- A pad without two sticks: the d-pad walks, Select opens the pack, and in the kitchen Select changes between the panel and walking.
- Known: `/menu/pad.js` (not ours) does not read a d-pad that comes as a hat or as extra axes, so in cards and menus such a pad uses its stick.

### 13.2 The areas
| area | from | animals | friend | to find |
|---|---|---|---|---|
| `woods` 3000 x 2200 | pasture (right), pond (right) | 8 wombats, 5 squirrels | the Mechanic, behind the thicket | beans, cheese on stumps, a stash |
| `hill` 2600 x 2400 | pasture (top, behind a rockfall), woods (top) | 5 goats, 13 rabbits | the Doctor, at the top | cheese, beans, the spring, a stash |

A log pile stops the gap in the thicket and rockfalls the short ways up the hill. A brick breaks either for good (`game.broken`, saved); a
charging wombat breaks logs; and there is always a long way round. Both use floor kind 5 (`js/art/walls.js`) in other colours: no new program.

- `charge` (wombat): winds up, runs straight, dazed by a tree or rock; past you it turns its rear and shoots three cubes.
- `perch` (squirrel): up in an oak at `up`, throws. Bump the trunk and it falls down dazed.
- `roll` (goat): turns round and lets three balls roll a long way over rocks and ledges; jump them. Butts who is close.
- `flock` (rabbit): all run through where you are leaving sticky bits, turn, and let go at once.

### 13.3 Two poops that are tools
`gas` (`cloud: { r, secs }`): a zone of kind `gas`; animals back out and do nothing else. From bean chili; planted: beans.
`brick` (`breaks`): 4 damage, breaks things with `breaks`. From a cheese toastie.

### 13.4 Outhouses
One in every area but the kitchen. `use()` at one: `game.outhouses[area] = true`, event `outhouse { id, fresh }`, the card opens. The UI sends
`travel <area>`: `GUT.travel` loads, only to one that is switched on; event `travel { id }`, or `nope { why: 'travel' }`.

### 13.5 The rest
- `CREW[].hint` is shown on the bus card, the pause card; the chip with the bus counts friends. The Driver cannot be found yet.
- Mechanic: a tap takes 3 s off. Doctor: hearts full on coming home, one back every 45 s on the road. Before, only being knocked out gave
  hearts back.
- Upgrades `boots` and `sauce` are the new things to spend corn on.
- `js/figure/gpu.js`: six live figures at once instead of four, or the fifth person in the kitchen is not drawn.
- Snapshot `v` is 3; a `v` 2 one loads whole, with nothing broken and no outhouse used.
- ~ menu: "Ways about" (outhouses, logs and rocks); the rest comes from the tables.
- `node dev/pad-test.mjs`: four made-up pads on the real page. `node dev/look.mjs [name ...]`: the pictures in `dev/shots/`.

## 14. Round four (2026-12-31): the Moon, the Driver, and the way home

The owner, 2026-12-31: "when you're in a good place to do it - finish up poop quest if it's not done yet". What the first brief asked
for and the game still lacks (their words, 2026-12-28): "you can take a rocket and go to the moon and hang out with witches and
dinosaurs. Witches will help you in various ways and you can also cook stuff on the moon to get different kinds of poop", and "you
need to find things to get your spaceship working again - but maybe what you need to find is your other poopfriends ... 5 friends
who are in 5 different areas". (Other planets were a "perhaps": not in this round.) Everything below is the main session's design
unless quoted; every new picture is a plain placeholder, by the owner's standing rule ("for any new things just keep it super simple
and we can do a fix pass on that later"). Section 12.1 still holds: it is a little bus, friends on a road trip; no spaceship words.

### 14.1 The bus flies
- With the Mechanic found, the bus card gets a tank: **gas** poop fills it (stand at the bus and poop gas at it, or a button on the
  card that takes it from the gut; `BUS.tank` units, about four gas poops). The card says what is still missing in plain words
  ("The Mechanic can make it fly. It runs on gas. Bean chili.").
- A full tank: the card offers **Fly to the Moon**. A short lift-off (the bus rises on a brown cloud; two seconds, skippable), then
  the area `moon`. On the Moon the bus stands where you land and its card offers **Fly home** (free: the tank holds the round trip).
- The outhouse network (13.4) does not reach the Moon until the Moon's own outhouse has been used once.

### 14.2 The Moon (`moon`, about 3200 x 2400)
- **Low gravity**: a jump goes about twice as far and hangs; poops fly further; knock-backs carry further. One number in the area's
  table (`gravity: 0.4`), read by the rules, not a special case in code.
- Grey dust floor (an existing floor kind in another colour: no new shader program; see the slow-load note in section 11), craters
  as walls and pits, the Earth small in the sky if the stage has a place for it.
- **Dinosaurs** (two beasts, new `ai` only where an old one will not do): `raptor`, small, in threes, runs you down and kicks dust
  balls backwards (re-use `flock` or `charge` if it fits); `bronto`, huge and slow, does not care about you, drops a boulder-sized
  pile from high up now and then (a shadow shows where; jump clear), cannot be dazed but its tail can be ridden over a crater wall.
  Raptor tufts sew a **dino suit**: raptors ignore you and the bronto lets you climb it.
- **Witches** (three, each a `TALK` teacher that also does something): the Cook-witch keeps a **cauldron** (a second kitchen with
  one pot: the same `advance(state, seconds)` rules, runs while you are away, its own short recipe list); the Seamstress swaps
  tufts for any suit you lack; the Healer fills your hearts once per visit. They talk in bubbles like the worms.
- **Moon cooking**: moon cheese (lies about in craters) and star fruit (from a moon tree, shaken like apples) cook in the cauldron
  into **fondue**, whose poop is **glow**: it lies shining for a long time, lights the dark, and raptors keep out of its light.
- **The dark side**: the far third of the Moon is dark (the stage draws a black veil with holes where glow poop lies and a small
  one round you). Pits you cannot see knock you back to the edge of the dark and cost a heart. The **Driver** stands at the far
  end of the dark, in a dino suit, among raptors. Found like the others; bonus: the bus needs no gas from then on.
- The Moon has an outhouse near the landing place and a stash, like the other areas.

### 14.3 The way home (the ending)
- With all five friends found, the bus card on Earth offers **Drive home**. A short scene (everyone at the windows, the bus goes up
  on a cloud and away; plain, ten seconds at most, skippable), then an end card: how long it took, friends found, things baked,
  poops fired, animals dazed, how many times knocked out; **Keep playing** (back to the farm, everything kept, the card says the
  trip can wait) and **Start again**. The save remembers that the end was seen (`game.done`), and the title screen says so.
- Hints: the bus card and the pause card always say the next thing to do in one line, from the first minute to the end (eat; bake;
  find the Cook ...; fill the tank; find the Driver in the dark; drive home), so nobody is lost. One table (`GOALS`), in order.

### 14.4 The rest
- Snapshot `v` goes to 4; a `v` 3 save loads whole (no tank, Moon unseen, not done).
- ~ menu: fill the tank, go to the Moon, find or lose any friend, give glow poop and moon things, show the ending.
- Controllers, keys and touch reach everything new (the tank button, the cauldron, fly, the end card): `node dev/pad-test.mjs` grows.
- Tests grow with the rules (`dev/game-test.mjs`: tank, flight, gravity, cauldron offline time, glow and the dark, the Driver, the
  ending, old saves), and `node dev/look.mjs` gets pictures of the Moon, the dark side with glow, a witch's bubble, lift-off, the
  end card.
- Sound: one more tune for the Moon and a lift-off noise if the sound module makes that cheap; otherwise the hill's tune and say so.

### 14.5 Settled while building (2026-12-31)
- **The tank.** Four loads of gas (`BUS.tank`). "Fill the tank" on the card takes what is in the gut; gas let go within 110 of the bus also goes in,
  and the aim help turns to the bus. It is emptied when you land on the Moon, not at lift-off (closing the page in the air loses nothing). Flying
  home is always free. The bus stands in both places at once, so being knocked out on the Moon (you wake at home) strands nobody. With the Driver
  found no gas is needed. The Moon's outhouse joins the network once used, and is then a second way up.
- **Weight.** `gravity: 0.4` in the area's table: a jump lasts and rises about twice as much (146 high in 62 frames; 70 in 30 on the farm), lobs
  fly 1.44 times as far, knocks carry further.
- **Holes** (`THINGS.pit`): on foot, a heart, and back to the rim; in the dark, back to where the dark begins. You can jump them.
- **Dinosaurs.** `raptor`: the `flock` ai with a bite and dust kicked back; it will not enter a glow poop's light. `bronto`: a new ai, `drop`; nothing
  dazes it. "Ride its tail" became simpler: beside it in the dino suit, `use` throws you into the ring of rocks (stash, tree, cheese).
- **Witches.** The pot (`trip.js`: a kitchen with one oven and a shelf of six, run by the same `advance`) takes every moon ingredient out of your basket
  when you use it. Two recipes: fondue (cheese and star fruit, 4 glow) and star jelly (star fruit, 4 plops), so nobody starves up there. Stirring
  is a second a press. The Seamstress: any suit for four tufts of any kind, those at home count. The Healer heals by herself, once a visit.
- **Glow** shines 240 s, 190 around it (`zones`, `kind: 'glow'`). It grows nothing in the garden. Its button in the HUD appears once you have had it.
- **The dark** is a quarter-size canvas in `ui/overlay.js` (no new shader), also there while paused. A friend's arrow shows through it.
- **Scenes** (`game.scene`): lift-off 2 s, the way home 8 s; poop, jump or use skips them. Nothing else runs meanwhile, and closing the page in one
  puts you back beside the bus.
- **The end** can be seen again from the bus card at any time. Keep playing changes nothing but `game.done`.
- **Cards with the keyboard**: arrows or WASD move a mark over the buttons of a card, Enter, Space or E presses it (before, only Enter and Escape
  worked, so the outhouse card needed a mouse). With nothing marked, Enter still closes the card.
- **Sound**: no new tune (the Moon plays the pasture's) and no new samples; the ten new events are made of sounds that were there.
- **Drawing**: the Moon is the pasture's ground (`kind: 5`) in grey, so it has grey grass and daisies. The bus flies with its loose wheel and its heap
  of dirt, as they are part of its sculpture. All for the fix pass.
- **Atlas**: all the new standing things of the Moon are on the coarse sheet (1.05 px a unit), to keep it under 4096 high (4096 x 3920 now, 3656 before).
- New events: `fuel liftoff cauldron seamstress stir brew fling pit light end`. New file: `js/game/trip.js`. `node dev/play-test.mjs [keys|pad|touch]`
  plays the round from the tank to the end card.

## 15. The save as a string (2027-01-01)

The owner: "maybe have a save feature that gives you a string you can copy and paste to assure that your progress isn't lost."

- **Where.** Settings (from the title or from pause), "Copy or load your save": `js/ui/save.js`. Copy my save, Save to a file, a box to paste into (Ctrl+V works
  anywhere on the screen), Paste (where the browser lets a page read the clipboard), Load from a file, Put back what I had. Nothing is sent anywhere.
- **The string.** `js/core/savestring.js`, pure: `PQ1.<z|p><length>.<CRC-32>.<body>`; the layout is described at the top of that file. The body is
  `{ at, save: { v, vol, quality, seen, game } }`, everything `localStorage['pooquest.save']` holds except `copies`. About 2000 letters late in the game,
  600 at the start. Spaces, line breaks, quotes, mail's `>` and words around it are tolerated; a cut or damaged one is refused.
- **Later versions.** `PQ1` stays readable for good; another layout is `PQ2` with its own branch in `readSaveString`. What is in the snapshot is the
  business of the snapshot's own `v` (`SNAPSHOT` of `js/game`), which loads old ones as ever; a snapshot newer than the game is refused. A new field in
  `main.js`'s save must go through `cleanSave()`. Strings in a save may hold only `[\w ./:,+-]` (`plain()`): a pasted save may come from a stranger.
- **The clock.** A loaded save is a game that was closed when it was last played: `kitchen.last` and the garden's times come along as they are, so the time
  since then counts as time away, by the same rule and cap (24 h of baking) and with the same card. A clock that is behind counts as no time.
- **Nothing is lost.** A card shows both saves and asks once. `app.takeSave()` puts the current one into `localStorage['pooquest.aside']`; `app.putBack()` makes
  the two change places. One is kept, for as long as no other save is loaded. Volume and picture quality come with the save.
- **The reminder.** One line in the HUD, once ever, at home or in the farmyard and only when no other hint is due (`app.copyDue()`): after 30 minutes of play;
  after 10 in Safari and on iPhones, which forget a page after a week without a visit (not when it is on the home screen); after 2 if the browser refuses to
  store anything. Never for who has copied, or saved a file. A private window that does store things cannot be told from any other, so it gets the
  30 minutes. `save.copies` is `{ at, told }`.
- **Controllers.** Every button is reachable. A browser may want a real click before it opens its file window; the screen then says so.
- `node dev/save-test.mjs` (`node` behind it: only the string). `QUEST_PORT=8520` in front of any page test uses another port than 8377.
