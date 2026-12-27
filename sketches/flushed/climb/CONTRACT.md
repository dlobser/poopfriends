# Flushed, the climb: contract between the modules

One playable level. The hero starts at the bottom of a tall clay shaft and has to reach the pipe at the top.
The picture is layers of flat clay art lit as if it were 3D: a far background out of focus, a back wall, the
play layer (the only live one), and blurred pieces in front. Pools of liquid, hanging lamps that swing and
really light the scene, clay you can eat, poo you can build with and spray.

The level is a **clayCraft project file** (`level1.claycraft`). The game bakes it at start-up with clayCraft's
own renderer, so the user can open the level in clayCraft, change it, save it, and play the result.

Folder: `sketches/flushed/climb/`. Plain ES modules, no build step, no dependencies, no network, no CDN.
The earlier one-room engine test is in `sketches/flushed/live/` (read its `CONTRACT.md`, `world.js`,
`render.js`, `bake.js`): start from that code, copy what you need, never edit that folder.
clayCraft is in `claycraft/` (read `claycraft/CONTRACT.md`): import from it, never edit it.

`consts.js`, `main.js`, `index.html`, `mocklevel.js`, `stubworld.js` and this file are FIXED: do not
edit them. If the contract is wrong or lacks something you need, say so in your report and work to the
contract as written; do not work around it by changing a shared file or another agent's module.

## ROUND 7 (2026-12-27): a level becomes data, and the Sump. This section overrides everything below.

**The user's words.** "Also plan the future of Flushed - here's what I'm thinking - the story is that you and all your friends get flushed
down the toilet and you have to make your way back, at each boss, you free one of your friends, 6 levels total. Will need to plan
variations for each level, they should all feel different and get more difficult as you go." Then, on the first level: "starting with
sump sounds ok - so you start in the sump - it should be magical though, definitely slime but multicolored slime, mold, mushrooms, the
big enemy at the end is a big mushroom". On the friend: "the friend you free is just decorative, after you free them they go away and
you go on alone ... my instinct is to keep it simple and just keep one character." On the colours, from pictures they sent as ideas
only ("don't copy this at all"): "maybe a pale green BG is better: I do like the blue in the other image to mix in too". On the cast
(2026-12-27): "characters will be a WIP for a little bit so plan to swap things out and don't go too crazy designing them."

**What this round is.** Two things at once, in every module:
1. **A stage is data.** `stages.js` (main session) lists the stages; today's level is the stage `wall` ("Behind the Wall", the monkey).
   Everything that made it that level and was written as literals moves behind the stage record. **The `wall` stage must play exactly as
   it does now**: same shafts for the same seeds, same monkey fight, same picture.
2. **The Sump**, stage `sump`: the new first level. Gentle (it teaches eating and pooping), magical rather than grim, short.

Until it is proven the game still starts on `wall`; `?stage=sump` plays the Sump. Main turns that into a story (Sump first, then the
wall, a picker on the title) when both work.

### R7.0 Rules for every agent

- Your files only (below). Other agents are in the other files right now. `main.js`, `index.html`, `consts.js`, `stages.js`, `touch.*`,
  `dev/stamp.mjs` and this file are the main session's: read them, ask for changes in your report.
- **The user may be playing the live game from this folder while you work.** Never leave a module that fails to import or a half-changed
  one, not for a minute: build in a side copy (`x.next.js`), prove it, then swap in one step; delete side copies and temp files when
  done. `node --check` does not catch a duplicate declaration: import the module for real.
- New modules go at the top level of this folder (the cache stamp lists only top-level `*.js`).
- **Refactor first, prove it, then add.** Before you change anything, record what the `wall` stage does today (the test named in your
  section) and keep that record passing to the end.
- No program may use more than 8 samplers (the user's phone refused one with 16). Memory on a phone is the next worry: nothing new that
  is as wide as the level in float textures.
- Nobody writes `stage.id === 'sump'`. Read the fields of the record; a field left out means "as in `wall`".
- Test in your own browser tab (`tabs_create`, 1280 x 720, close it when done) at `http://127.0.0.1:8377/sketches/flushed/climb/`
  (the server is running: never start or stop it): `?manual&start&seed=N&stage=sump`, then `app.step(n)`, `app.press`, `app.go`,
  `app.bench`. A hidden tab barely runs the live loop: step by hand, judge by state and screenshots, keep a scripted call under about
  25 seconds. Sound cannot be heard from the pane: measure it.
- Characters: keep each one behind its name so it can be swapped; no time on redesign. Never copy a creature, level or look from an
  existing game.
- Your report goes to the main session, not to the user: what works with numbers, what you did not verify, what you changed beyond this
  section, every request you have of another module. If something does not work, say so.

### R7.1 The stage record (`stages.js`, main session)

```js
STAGES = [{ id, name, n, line, kit, gen: {...}, foes: { count, mix: { kind: share }, armoured, proof, throwers, toss }, falls: { rate, mix },
            boss: { kind, name, health }, friend: 'junji' | null, music: { climb, boss, victory }, props: { lamp, spout },
            look: { haze, exposure, motes }, text: { wake, lock, open, down, upstairs, kills } }, ...]
stageOf(id), nextStage(id), STAGE_IDS
```
Read the file: its comments say what each field means. How it travels: main calls `loadKit({ url: stage.kit, stage })`,
`generate(kit, { seed, tune, stage })`, `bakeSprites({ stage })`; the generator returns `level.stage = stage`; `createWorld(level)`,
`createRenderer(canvas, level)` / `renderer.setLevel(level)` and the audio (`audio.setStage(stage)`, called by main with each level)
read it from there. A level with no `stage` (the mock level, old tests) is the `wall` stage.

`consts.js` has: `POOLS.oil` (and `look`, `slow`, `lifts` on pools), `FRAMES_SUMP` (the Sump's pictures; not part of `FRAMES`).

### R7.2 The Sump: what it is

A flooded cellar under everything, overgrown and oddly lovely. **Colours**: a pale, mossy green plaster wall as the quiet base; royal
blue pipes and valve wheels; oxblood ledges; peach and coral mushrooms that glow; lavender and grey-green mould; slime in yellow, pink
and mint; pools as dark and glossy as oil with pale swirls; caged green-glass lamps. A quiet wall with a few strong colours on it.
Clay, photographed, as always.

What is new to play, each one small:
- **Mould** is the softest thing there is (toughness 0.6): big soft clumps to eat straight through. It is the Sump's filling.
- **Slime** coats some ledges (`slick`: he slides, turns slowly, cannot stop dead) and hangs off ledge ends in strings he can eat.
  Eating it colours his poop, as food does. Three colours; they differ only in colour.
- **Mushrooms** stand on ledges, three sizes. A cap is a trampoline: landing on one throws him up about twice a jump's height, a little
  more with jump held. They glow and light what is near them. They can be eaten (cap toughness 4, stalk 2); an eaten stalk drops the cap.
- **Oil pools** do not hurt. He wades at half speed and jumps out weakly. They blow **bubbles** (`lift.*`): a bubble rises about 60 px/s,
  he steps or drops into it and is carried up to about 260 px, then it pops; jump leaves it early; poop pops it.
- **Water** still pours, here from round grates (`grate`), into the pools.
- **Who lives here** (`stage.foes`): shroomlings (walkers, one stomp), slimers (hoppers), spore puffs (drifters). A few throw spores.
  From above (`stage.falls`): edible slime, and now and then a seed pod.
- **The route never needs a mushroom, a bubble or slime.** They are shortcuts and the way to treats. The generator's own proof of a
  climb uses plain jumps only.

**The Big Mushroom** (boss room, as tall and as locked as the monkey's). It is rooted in the middle of the floor and does not walk;
about 400 px tall awake. Its cap is a bouncy roof (`cx, cy, cw` on its frames): from it he reaches the high ledges, where the food is.
- `sleep` until he comes near, then `wake`. `idle`: sways. Then one of, with pauses that shorten as its health drops:
  - `puff`: swells, then blows five to eight spore clouds that drift down toward him (`cloud.*`; half a heart; poop bursts them; they
    fade after about 6 s);
  - `spawn`: shakes two or three shroomlings out of its gills;
  - `slam`: leans over toward him for about 0.8 s (the tell), then brings the rim of its cap down on the floor: a wave runs along the
    ground both ways (jump it; one heart). Then it is **dazed** for about 2.6 s: stuck there, the stalk bare. "It is dazed: eat its stalk!"
- Hurting it: poop in the face (under the cap) at any time, a little; anything while dazed counts double; **eating the stalk** while
  dazed is the big one (each bite as much as a second of poop, and it fills his gut with mushroom). Bouncing on the cap three times
  in `idle` makes it slam: the player can bait it.
- Food: as the user asked of the monkey's room ("still not enough food"), plenty falls in while the fight is on, and its spawned young
  are a meal when squashed.
- `out`: it topples, the cap lands as a platform under the exit, the door opens.
- **The friend**: a big corked glass jar (`jar`) stands on the top ledge beside the exit with Junji in it, sad. When the boss is down
  the jar cracks, he hops out, cheers for two seconds, and climbs into the exit pipe ahead of the hero. Event `friendfree`. Decorative
  only. A stage with `friend: null` has no jar.

### R7.3 The place (`level.js`, `kitdoc.js`, new `kitdoc-sump.js`, `kit.claycraft`, new `kit-sump.claycraft`, `dev/make-kit.mjs`, `dev/level-*`: agent PLACE)

- **First**: `dev/level-golden.mjs` writes a hash of `generate(kit, { seed })` (grid, pools, streams, lamps, enemies, pickups, arena,
  everything that is data) for seeds 1 to 40 with the code as it is; the same hashes must come out for the `wall` stage at the end.
- **Then the seam**: every literal the map below names moves into a per-stage table of yours (`gen` in the stage record overrides it):
  `SECTIONS` (level.js:344), gates and pool plan (:497-499), floor and pond (:387), fill and veins (:556-573), flags (:661), streams
  (:665, and the "fewer than 3 rejects" rule :673), power-ups and hearts (:677-681), lamps and their colours (:684, :687), enemies
  (:693-700: count, mix, the placement pools per kind), food (:603, :706), hints (:719-729), `extras` (:363), and in `raise` the door,
  the boss-room ledges, `boss.kind` (:631), room lamps, exit, the "upstairs" hint (:642). The shaft's height is `gen.shaft` (the level
  is `gen.shaft + 1200`; nothing may assume 4800). `loadKit` caches per kit (the cache holds one kit under `'last'` today, :216-219:
  key it by the kit's address and its hash, keep at most three).
- Two faults found while mapping, fix them: level.js:805 `if (!L) throw` sits inside a comment (a failed generate becomes a TypeError
  and main falls back to the mock level); `generate` ignores `tune`.
- **The Sump kit** (`kitdoc-sump.js` -> `kit-sump.claycraft`, built by `dev/make-kit.mjs sump`): the same layers by role and the same
  piece kinds as the wall kit so the generator needs no special cases (ledge, ramp, arc, dip, wave, bowl, block, stone; nine wall
  panels; far panels; front pieces), in R7.2's colours, plus new kinds: `shroom` (three sizes: a stalk and a cap), `drip` (a string of
  slime, three colours), and for the far and front layers pipes with valve wheels, round grates, hanging roots and moss. Materials by
  name prefix as now (Soft, Tough, Hanging, Side wall, Floor, `Food x`), plus `Mould` (soft filling, toughness 0.6), `Slime <colour>`
  (`slick: true`, soft, edible), `Mushroom cap` (`bounce: true`, `glow: [r, g, b]`, toughness 4), `Mushroom stalk` (toughness 2). The
  level's material records carry those flags (`slick`, `bounce`, `glow`) for the world and the renderer. The user edits kits in
  clayCraft: keep the file tidy and named by role, and open it there yourself
  (`/claycraft/index.html?open=../sketches/flushed/climb/kit-sump.claycraft`) to see that it looks like one place and like clay.
- **The Sump's shaft**: shorter (`gen.shaft` 2880), wider ledges and smaller rises than the wall (it is the first level), bowls and a
  pond of oil, mould as the fill, `gen.shrooms` mushrooms on ledges (none where a bounce would throw him into a hazard or past a
  flag), `gen.slick`, `gen.drips`, `gen.lifts` (which pools blow bubbles: `pool.lifts`), lamps as `stage.props.lamp`, spouts as
  `stage.props.spout`, enemies by `stage.foes`. The boss room: the mushroom stands in the middle of the floor
  (`level.boss = { kind, x, y }`), ledges up both sides that are reached from its cap (cap top about 400 px over the floor) and by
  plain jumps from lower ledges too, the jar's ledge beside the exit (`level.friend = { kind, x, y }` when the stage has one).
- The climb proof stays as it is (plain jumps only); oil counts as passable but slow, not lethal.
- `dev/level-test.mjs` and `dev/level-play.mjs` run for both stages (200 seeds each); `dev/level-view.html?stage=sump&seed=N`.
  Report: how many seeds fail to generate, generation time, kit bake time cold and cached for each kit.

### R7.4 The world (`world.js`, new `boss-monkey.js`, `boss-mushroom.js`, `dev/world-*`: agent WORLD)

- **First**: `dev/world-golden.mjs` plays a fixed script on fixed seeds in the `wall` stage (a climb with eating and pooping, and a
  monkey fight from `debug.toBoss()`) and writes a hash of the state every second; it must give the same hashes at the end.
- **Then the seam**:
  - enemies from a table of kinds (how it moves: walker / hopper / drifter / tap; hits to squash; what it throws; its frames), with the
    stage's kinds in it: `shroomling` walks as soap does, `slimer` hops as the sponge does, `puff` drifts as the bubble does. Today
    there are about 35 `kind ===` tests (`newFoe` :1111, `stepFoes` :1165, `walk` :1278, `hop` :1403, `GEAR` :2069, and in settling,
    hits, water and drawing): they become lookups. An unknown kind still behaves as a walker.
  - what falls (`stepAbove` :1459) from `stage.falls` (`rate`, `mix`); `pod` falls as the brush does; `goo` as now.
  - pools from `POOLS` by their fields (`hurt`, `slow`, `lifts`), not by the name `'bleach'`.
  - the boss out of `createWorld`'s closure: `BOSSES[kind](api) -> { step(dt), draw(list), hit(...), harm, gap, mercy, reset, camera, awake, hp, hpMax, state }`
    with `boss-monkey.js` holding today's monkey unchanged (:1701-1945, and the roughly 20 places outside it that use `B`, `AR`,
    `gapTo`, `harm`: hits :836 :864 :882 :1161, homing :979-982, shots :1676, falling things :1461, water :1572, camera :2023-2032,
    respawn :1980, reset :2167, step :2133 :2144). Mind the order of random numbers: the golden test will tell you.
  - the texts and the count on the win screen come from `stage.text` (main reads them).
- **Then the Sump** (R7.2): `slick` and `bounce` materials (bounce: landing on such cells with any downward speed throws him up at
  about 1.45 x `MOVE.jumpV`, 1.6 x with jump held; enemies and loose things bounce too); oil; lift bubbles (`world.lifts`, drawn as
  `lift.*`); the three enemy kinds and `spore`, `pod`; `boss-mushroom.js`; the friend and the jar (`world.friend`, event `friendfree`).
  Events as the monkey's (`boss`, `lock`, `bosseat` when it is dazed, `bossdown`) so main and the audio need no new cases, plus
  `bounce { speed }`, `lift`, `liftpop`, `slam`, `puff`.
  `world.debug.toBoss()` works in both stages; add `world.debug.boss(state)` to force a state for pictures and tests.
- Sprites for the Sump arrive from another agent during this round: until `level.sprites.frames` has a name, draw the nearest old
  one (shroomling as soap, slimer as sponge, puff as bubble, the mushroom as a box of its size) so you can test now.
- Tests: `dev/world-test.mjs` and friends for both stages; a new `dev/world-sump-test.mjs` (bounce heights, slick sliding, oil, a bubble
  ride, each boss state, the stalk bite, the friend); a bot run of a whole Sump with `dev/level-play.mjs`. Report the numbers: bounce
  height, time to beat the mushroom with a plain cannon by script, hearts lost.

### R7.5 The cast (`sprites.js`, `live.js`, `dev/sprites-view.html`, `dev/live-view.html`: agent CAST)

- **The seam**: `bakeSprites({ progress, stage })` bakes the frames every stage needs (the hero, pickups, flags, hearts, power-ups,
  effects) plus that stage's own (`wall`: everything it has today, so its atlas and its cache stay as they are; `sump`: `FRAMES_SUMP`
  in consts.js), and caches per stage. A name asked for and not baked must not stop the page or swap the whole cast for boxes any more:
  bake a plain placeholder for it and warn once. Keep the atlas for `sump` no bigger than the wall's.
- **The Sump's cast** (`FRAMES_SUMP`, each described there): three small enemies in the same sizes, anchors and frame counts as the
  ones they move like, so the world needs no new numbers; the thrown spore, the pod, the lift bubble, the caged lamp, the grate; the Big
  Mushroom (eleven frames with `s, cx, cy, cw, fx, fy, sx, sy, sw, sh`); the spore cloud; the jar, and Junji in three poses.
  - The Big Mushroom has to be a character, not a prop: a broad coral cap with pale spots and thick gills, a short fat cream stalk,
    a face under the cap's rim (big black eyes, a mouth, no nose: the house rule), heavy-lidded and pleased with itself. Glossy and
    wet, like the monkey a big clay puppet. `dazed` must read at a glance: the stalk bare and bent, the cap tipped, eyes in spirals.
  - Junji: the pig-like green friend from the old Poop Friends material (the menu has a picture of him: `/menu/junji.png`; Poofighter's
    clay figures are another reference for the house look). Simple: he is on screen for five seconds. Kept behind the name `junji` so
    he can be swapped.
  - Everything glows a little that should: mushroom caps, the lamp's glass, the lift bubble's rim (say in the frame data which
    sprites are emissive and how much: `glow` 0..1; the renderer reads it).
- `live.js` (the live clay figures) stays for the hero and the monkey; the mushroom may be stills only.
- `dev/sprites-view.html?stage=sump`: every frame on a grid at game size on the Sump's wall colour. Really look at each, and at the
  boss frames in order as a flip-book. Report the bake time and the atlas size for each stage, cold and cached.

### R7.6 Picture and sound (`render.js`, `audio.js`, `music.js`, `songs/`, `dev/render-test.js`, `dev/audio-*`: agent LIGHT)

- **Render seam**: liquids by `POOLS[kind].look` and tints instead of the name `'bleach'` (:891, :893; `LIQUID` :103), still at most
  four pools in view; `stage.look` over `ART` (:54: `haze`, `exposure`); dung colours as now. The `wall` stage's picture must not change:
  compare screenshots of the same seed and place before and after.
- **New**: `look: 'oil'` (near black, glossy, a slow marbling of `tint2`, fat slow bubbles, a bright thin rim where it meets the
  clay); **glow**: materials with `glow` and sprites whose frame has `glow` shine by themselves and bleed a little light onto what is
  next to them (cheap: an emissive term plus a blurred add, or feed the existing bounce; no new lamps: at most 8 are in view already);
  `look.motes`: a few dozen slow specks of light adrift in the air, in front of the wall and behind the play, out of focus. The Sump
  should feel lit by its own mushrooms and lamps. Frame time must stay where it is (about 10.5 ms at medium on the user's laptop):
  report before and after for both stages, and the sampler count per program (`renderer.programs`).
- **Sound seam**: `audio.setStage(stage)`; the tunes for `climb`, `boss`, `victory` come from `stage.music` (a name in `THEMES`; null =
  the first of its kind). The player's own choice in the pickers is kept **per stage** (`flushed.themes3 = { [stage id]: { climb, boss, victory } }`;
  the `wall` stage starts from what `flushed.themes2` holds). Boss sounds are keyed by what happens (`boss`, `bossdown`, `slam`,
  `puff`, `bosseat`...) with a set per boss kind; the monkey's stay as they are.
- **New sounds**: a rubbery boing for `bounce` (pitch by speed), a wet slide on slime, a thick glug in oil, the bubble's rise, wobble
  and pop, a soft puff for spores, the mushroom's slam and its dazed wobble, a cork and cracking glass for the jar, a little cheer.
  **Nothing may click or pop**: the user reads any crackle as a fault. Record each (tap before the destination) and count sample steps
  over 0.15; report the counts.
- **Two tunes** made with the site's own tool as before (`dev/audio-make-themes.mjs`; never edit `/music/`): `climb-sump` and
  `boss-spore`. The user's direction for all music here, after rejecting earlier tries: "more nostalgia, a little more uplift, and
  charm ... music for an adventure"; not pentatonic ("overly asian sounding"), not funk or jazz ("downbeat ... music for the alleyway").
  For the Sump: wonder, a music-box or celesta lead over something warm and round, a lilt; still an adventure tune you could hum.

### R7.7 The shell (`main.js`, `index.html`, `consts.js`, `stages.js`: main session)

Now: `?stage=`. When the modules are in: the stage's kit and cast baked on demand, a title that says where he is and lets him pick any
stage he has reached, toasts and the win screen from `stage.text` and `stage.boss.name`, winning a stage leads to the next with his
hearts, both cannons' slots and his library kept, progress saved (`flushed.progress`), `friendfree` shown.

### R7.8 Settled while building

- **From CAST (done, 2026-12-27).** All of `FRAMES_SUMP` is baked; a name that is asked for and missing becomes a plain clay lump with one
  warning. Every frame has `x, y, w, h, ax, ay, s`; `glow` (0..1) only where it shines: `lamp.cage` .9, `shroom.*` .1 to .4,
  `lift.*` and `spore` .3, `shroomling.0/1` .22, `cloud.*` .2, `puff.*` .12. The Sump's first sheet still holds the wall's small
  enemies and lamp (only `monkey.*` and `dung` are missing there).
  - **The Big Mushroom's frames** all have `s: 2` and face right (flip it to lean toward the hero; mirror the x values). From the anchor,
    world px, y down: cap top `cx, cy` and width `cw`; face `fx, fy`; stalk box `sx, sy, sw, sh`. Awake the cap top is about 390 px up
    and about 340 wide (`idle0`: 5, -394, 336); in `slam` and `dazed` the cap is over at x about +205 (rim on the floor at about +275 and
    +215) and the two frames can be swapped directly; `sleep` is 166 tall; `out` lies along the floor (cap 147, -142, 321).
  - **World**: draw `friend.junji.*` before `jar` (the glass is see-through; he stands on the same foot point).
  - **Render**: `glow` is for the whole sprite; on `lamp.cage` only the bright glass should shine, not the bars; `lift.*` and `jar` stay
    see-through; a peach tint on the caps' own glow would hold off the red they take under warm lamps.
  - Sizes that differ from what they stand in for (anchors mean the same points): `puff.pop` 80 x 80; `pod.0` 60 x 100 (30, 50);
    `pod.stuck` 76 x 100 (34, 93); `grate` 80 x 80 (40, 70); `lamp.cage` 84 x 92 (42, 58).

- **From LIGHT (done, 2026-12-27).** A level that asks for new looks (`stage.look`, an oil pool, a material with `glow`) gets a
  second compile of the shading programs; the wall keeps its old shader code (0 differing bytes at 5 heights and 3 qualities). Sump
  views cost up to about 2 ms more per frame than the old renderer would on the same level (13.8 against 12.0 ms at medium on the Intel
  laptop): known, not yet found. `renderer.prepare(stage)` warms the other stage's programs (3.2 s -> 0.14 s on the switch): main calls it on
  the win card. Sound: `audio.setStage(stage)` (main calls it with every level, done), picks kept in `flushed.themes3`; boss voices by
  `world.boss.kind`; the mushroom's `swell, lean, slam, puff, spawn, bosseat` and `friendfree` have sounds; tunes `climb-sump`
  (111 s) and `boss-spore` (72 s). Nobody has heard any of it. Old sounds that are not clean by the step measure and were left alone:
  `splash` (501 steps over 0.15 in one recording), `bossdown` 4, `bosshit` 2.

- **From WORLD and PLACE (done, 2026-12-27).** Both goldens pass on the final files (`node dev/level-golden.mjs`, `node dev/world-golden.mjs`).
  New events: `bounce {x,y,v,speed}`, `lift`, `liftpop`, `lean`, `slam`, `swell`, `puff`, `spawn`, `friendfree`; on the world: `lifts`,
  `friend` (`state`: jar, crack, cheer, hop, gone), `stage`; `world.debug.boss(state)`, `toBoss()`, `teleport(x, y)` (give it numbers: a
  NaN breaks the camera), `vents`, `ride`. Pools have `x0, x1, y0, y1, kind, lifts, liftX`. Measured by WORLD: bounce 211 px (257 with
  jump held; a plain jump is 103), slime slides 78 px from a full run, a bubble lifts him about 280 px, a dazed mushroom loses about a
  third of its health to eating (three dazes win). The Sump is 2880 + 1200 px. Its kit bakes in about 30 s cold (wall 16 s): being cut.
  The slam bursts clouds and flattens heaps within 420 px; pods do half a heart; on easy the boss regains 15% when he is flushed.
- **Main (2026-12-27).** `FIRST_STAGE = 'sump'`; `?stage=` overrides; the title has a button per stage (all open while the game is being
  built, a tick on the ones beaten); `flushed.progress = { at, done }`; a win leads to the next stage with what he carries
  (`toStage`), the next stage's kit and cast are baked while the win card is up; toasts, the boss bar's name and the win card read
  `stage.text` and `stage.boss.name`. Played in the page: Sump seed 9 boss fight by stalk bites, friend, exit, on to the wall (1.7 s).

- **PLACE, later the same day.** A far layer's name in a kit may end in `coarse` (`far 0.4 coarse`): it is baked at a quarter of level
  size, not half, and `level.far[].scale` is then 4 (render.js already reads `scale`). The Sump uses it on all three far layers: cold
  bake 16.4 s down to 7.2 s (wall 13.5 s, unchanged; it could take the same word). Baked platforms are about a pixel slimmer than the
  kit's outlines: the node tests now slim them the same way (the Sump had been getting 1 or 2 bubble pools in the page; now 4).

## ROUND 6 (2026-12-26, evening): upright phones, light buttons, a duck that poops at you. This section overrides everything below.

The user, after trying it on a phone (a Pixel), in their words:

> on the phone - flushed needs to work in full screen portrait - so the camera can just pan across the level, and buttons
> should be very light overlays - the character should tend to be toward the middle of the screen and buttons can be on
> bottom. you should be able to tap anywhere in the lower left of the screen and drag, so the starting point is when you touch.

> Let's add an enemy to flushed (or add this ability to an existing enemy, like a special kind of duck) - sometimes it can
> poop at you, the poop would knock you off platforms and become slippery, or it could be explosive and damage you or -
> really any power ups you have, the special ducks can do it to you.

**Owners this round.** world.js: the world agent. render.js: the render agent. sprites.js (and live.js only if it must): the
sprite agent. main.js, index.html, touch.js, touch.css: the shell agent (these were the main session's; this round they are the
shell agent's). consts.js and this file: the main session. Nobody edits another owner's file: say what you need in your report.

**The user may be playing while you work.** Build in a side copy (`world.next.js`, loaded by your own test page or switch) and
swap it in only when it passes; a module must never be left unloadable. Every piece below is written so that it can land on
its own: lying down, with `VIEW = { w: 1280, h: 720 }` and `cam.x = 0`, each module must behave exactly as it does today.

### R6.1 The view is live (everybody)

- `consts.VIEW = { w, h, upright }` is the view in level px and it CHANGES while the page is open. Read it where you use it.
  `VW` (1280) now means the level's width; `VH` (720) the height of the lying-down view. Any `VW`/`VH` that meant "what the
  player can see" becomes `VIEW.w`/`VIEW.h`; any that meant "the level's width" stays.
- Lying down: `{ w: 1280, h: 720, upright: false }`: nothing changes, `cam.x` is 0.
- Upright (the window is taller than 1.15 x its width): `w = 640`, `h = round(640 * H / W)` capped at 1400 (if the cap bites,
  `w = round(1400 * W / H)`), `upright: true`. A 390 x 844 phone gets 640 x 1385. The hero is then about as big on the glass
  as he is on a phone lying down.
- main.js sets VIEW in its layout, then calls `renderer.resize()` and `world.resize()` if they exist. It goes upright ONLY if
  `world.flex === true && renderer.flex === true`; until both say so it keeps today's layout. That flag is how the pieces
  land one at a time.

### R6.2 The camera (world)

- `world.cam = { x, y, shake }`: the view's top-left corner in level px. `0 <= cam.x <= VW - VIEW.w`, `0 <= cam.y <= H - VIEW.h`.
- Upright: "the character should tend to be toward the middle of the screen": sideways he sits in the middle, with a small
  lead the way he faces or aims (about 60 px, eased; it must not swing about as he turns on the spot); up and down his feet
  sit about 55% down the view (the bottom quarter is under the thumbs), with the same holds as now (still through a jump,
  eases to new footing, looks down in a fall). The camera clamps at the level's sides, so near a wall he walks off-centre.
  Lying down: exactly today's camera.
- The boss room upright: the camera must still keep the monkey in view when it can (R5's rule); when the room is wider than
  the view, follow the hero but lean toward the monkey (up to a third of the view), so he is never a surprise from off-screen
  for long. Warnings for things about to fall are drawn at the top edge of the view, whatever cam.x is.
- Everything in the world that used the view (what is "close", where falls start, culling of sprites, the sounds' sense of
  place) uses VIEW and cam.x. The world still simulates the full width.
- `world.resize()`: the view changed shape; snap the camera to where it now belongs. `world.flex = true`.
- **Added while building (found by the shell agent):** with `cam.y <= H - VIEW.h` the hero starts a climb with his feet 91% down
  an upright screen, under the thumbs. So UPRIGHT ONLY the camera may run past the bottom of the level:
  `cam.y <= H - VIEW.h + round(0.28 * VIEW.h)` (exported as `world.under`, the px of nothing the view may show below `H`; 0
  lying down). The render agent draws below `H` (R6.3). Nothing lives down there: no falls, no enemies, no water.

### R6.3 render

- Draws the `VIEW.w x VIEW.h` px of the level at `(round(cam.x), round(cam.y))`. `renderer.resize()`: VIEW changed; rebuild
  what depends on its size. The renderer owns the canvas's pixel size (`VIEW x quality scale`); main only sets its CSS size.
  `renderer.flex = true`.
- Light must not change as the camera pans: a lamp just off the side of the view still lights what is in view, and nothing
  pops at the edges. Above and below already work that way; sideways must as well.
- **Added while building:** upright, the view may show up to `round(0.28 * VIEW.h)` px below the level's last row (`cam.y` up to
  `H - VIEW.h + that`, see R6.2). Draw solid floor there: the wall and floor clay carried on down, lit like the rest, no seam
  at `H`, no mirrored or stretched picture. It is under the thumbs, so plain is right. Lying down never shows it.
- Still at most 8 samplers in every program (the user's Pixel allows 13 and refused 16), and `dev/render-test.js` keeps
  checking it. Watch memory: the phone is the target. Say in your report what the upright view costs in texture memory and
  in ms next to lying down, on this machine.
- If a 1400 px tall view cannot be done within reason, say so early (to the main session) with what CAN be done, rather than
  delivering something slow: a cap on `VIEW.h` is a number in main.js and can move.

### R6.4 The shell: main.js, index.html, touch.js, touch.css

- Upright, the picture fills the whole screen (safe areas respected for controls, not for the picture). `#frame` takes the
  view's shape, so `cqw` is a hundredth of `VIEW.w`'s width on the glass; every place that turns a screen point into a level
  point or back (mouse aim, the target ring, touch aim, sound positions, the cannons stepping aside) uses `cam.x` and VIEW.
- Controls "very light overlays ... on bottom": thin pale outlines and glyphs at about a third opacity over the game, no
  filled discs, nothing that hides the picture; brighter only while pressed. The same light look lying down.
- The stick: "tap anywhere in the lower left of the screen and drag, so the starting point is when you touch". Nothing is
  drawn at rest (at most a faint mark for the first seconds of a game). Any touch in the left half that is not on a button
  starts it exactly where the finger lands, upright or lying down. Check on the page why this may not have worked for the
  user as it is now (the rule was already "floating"): a resting base that looks like a fixed stick, a dead zone, the
  picture taking the touch.
- The HUD (hearts, gut, the two cannons and their slots, hints, boss bar) needs an upright arrangement: small, at the top
  and edges, out of the thumbs' way. Every menu must fit an upright phone: title, pause, the cannons panel, settings, keys.
- A desktop window made tall and narrow goes upright too (mouse and keys still work): that is how it gets tested.
- The developer panel gets a slider for `tune.poopers` ("Dirty ducks").
- Keep `?manual`, `app.step`, `?touch`, and add `?upright` only if you need it for tests.

### R6.5 The dirty duck (world, sprites)

A share (`tune.poopers`, default 0.35, a little higher toward the top of the shaft) of rubber ducks are **dirty ducks**. Each
carries ONE power-up from `POWERUPS`, picked when it appears, and can do to the hero what that power-up lets the hero do.

- **How it acts.** It waddles and hunts like a duck. When the hero is in sight and in range (about 120 to 520 px) and its
  timer is up (every 3 to 5 s, never two ducks in the same half second), it stops, turns its back, lifts its tail
  (`dduck.aim`, about 0.6 s: this is the warning, with a sound), then strains (`dduck.push`) and lobs one poop at where the
  hero is. The poop is a real projectile in the world: it arcs, it hits ground and walls, it can be dodged, and the hero's
  own poop stream or a stomp on the duck during the warning stops it.
- **What the poop does**, by the power-up it carries. Use the hero's own mechanics for that power-up wherever the world
  already has one; these are the least that must be there, and each must read differently on screen:
  - plain kinds (nugget, nut, and any with no better answer): a hard knock. No heart lost, but it shoves him hard enough to
    go off a platform, and where it lands it leaves a **slippery** smear for a few seconds (he slides, little grip).
  - chili: it **explodes** where it lands or when it hits him: half a heart in the blast, a bite out of soft ground.
  - gum / marshmallow: it sticks: he is slowed and jumps low for about 2 s (no damage), or it leaves a sticky patch.
  - prune / coffee / lemon / sprinkles / magnet: your call, from what those do for the hero (a burst of three, a fast flat
    shot, acid that eats the ledge he stands on, a spread, a shot that curves toward him). Fair before clever.
- **Fair.** Half a heart at most from one poop; never a hit he could not see coming; no pooping from off-screen (it must be
  inside the view, upright view included); not in the first 20 s of a climb; the safe time after a hit holds.
- **Worth it.** Its landed poop is ordinary edible clay (it fills his gut, in its colour). A dirty duck that is beaten drops
  the power-up it carried as a pickup. So the special duck is also how he gets that power.
- **How it is told apart.** `dduck.*` frames (see `consts.FRAMES_R6`); and the power-up it carries is shown as the small
  `pu.<id>` picture bobbing just above it (the world draws it at about half size), so the player can read what is coming.
  Until the new frames exist (`level.sprites.frames['dduck.0']` is missing) the world uses `duck.*` and the badge alone.
- Sounds: use event types audio.js already knows where one fits (ask `audio.js` by reading it; it is not yours to edit). If a
  new type is needed, emit it and list it in your report: an unknown type is silent, not an error.
- Playground mode gets a way to make one (whatever its other enemies use), and the developer panel a slider (shell agent).

## TOUCH (2026-12-26): phones and tablets (touch.js, touch.css, main.js)

- **touch.js** gathers fingers and lays the page out; **touch.css** holds every rule for it, all behind the class `touch` on
  `<html>`. The world is not involved: `touch.input(inp, world)` fills the same object as the keys, once a step, in `readInput()`.
- On from the start on a device whose main pointer is a finger, else at the first touch; off again at a mouse move or a
  game key. `?touch` forces it on.
- **Left thumb**: a floating stick (left half of the screen, its base trails the thumb): walk; up = jump, or "up" while he
  eats; down = drop faster, dive, aim down. **Right thumb**: Jump; the mouth, 1 and 2 are sticks as well: hold = the way he
  faces, drag 12 px or more = that way (`aim` = hero + direction x 160..440 px, further out for a longer drag). A cannon waits
  7 steps for a drag before it fires; a shorter tap is a 6-step puff. A tap on the mouth keeps him eating (the world's rule),
  in the direction it was flicked. While firing, a cannon's direction goes before the mouth's.
- Each control keeps its own `pointerId`. `release()` lets go of everything: cancel, blur, hidden page, rotation, any menu.
- **Layout** (`layout()`, on a change of size only): with more than 90 px to spare under the picture (`stacked`: portrait,
  most tablets) the controls go below it; otherwise the picture sits left of centre and the buttons overlap its right edge,
  fading when the hero or his target is behind them. Safe areas are read from `.safeprobe`.
- In touch mode the menus (`.over`) are moved from `#frame` to `#stage`, so they use the whole screen; a new menu needs its
  sizes in touch.css too (`cqw` means the picture only inside `#frame`).
- The ring round 1 and 2 is the gut; grey = nothing to fire; the small squares are the slots; a big poop alone = plain.
- **A new hint that names a key or the mouse needs a line in `THUMBS` (main.js)**, as `keyed()` does for keys.

## ROUND 5 (2026-12-26): a bigger boss fight, a playground, and fixes. This section overrides everything below.

The user's words after playing round 4 ("pretty great"):
"bossfight: More variety of moves, including power moves. It's too easy to run out of food, food that comes down
shoud be bigger and more nutricious. There should be more space for the fight and the monkey should move from one
side to the other. Right now, I can leave and go back down to the level, let's get rid of that, you're locked off
with the monkey - but in that case, it's extra important that more food is coming, it should pile up, the monkey
can jump up and over piles of food or onto piles of food, maybe it somewhat crushes piles of food or eats piles
food. When the monkey is eating, that can be a good moment to attack. Monkey design is good, but rest pose hand
position is a bit awkward.
The throwing enemies throw things but they disappear when they hit things, things that are flung should bounce
around longer, and roll down, disappearing eventually with an effect. and be shootable and stompable too.
music is a bit overly asian sounding right now. try some different themes.
Power ups should be a little more rare - but let me adjust rarity in the sliders.
When running water is at an edge - there are no corner tiles. water rendering could use some improving to match
the overall look better.
W only works for jumping like half the time. space alwyas works.
ducks should jump more, they get stuck too easily. in general enemies get stuck a little too much, they should
have more give - maybe look at if they're not moving much and shrink their bounding box temporarily or something.
The mouse target needs to be a bit bolder. And - right now there's a little golden bit on the hero's face - let's
swap that out for a little teardrop shaped kewpie hairdo, small, but readable, and have it aim at the target so
you can just look at the character and know where the target is in relation.
The stuff coming in from the top is nice. it might be nice if goo coming in from the top would merge into the
environment to make for some more food.
The target for the homing poop shouldn't be the closest to me, but closest to the aiming reticle.
Make sure there is music when you beat the boss.
I want a playground mode where you're in a simple space with platforms, you have endless food and all power ups,
and enemies keep coming, so you can experiment with different combinations of power ups in different slots.
I think that magnet might be a little OP, if placed at the start it will aim at the current location of the
enemy, with the arc of gravity in mind, but otherwise not, if it's in the middle, it will turn accurately in the
middle of the shot to the current location of the enemy. and, if at the end, it will make a small correction
shortly before hitting, just to make close shots closer. Make sure that all power ups do something at each stage -
right now magnet does nothing at the end. Nor do sprinkles - sooo - tweak accordingly - try to make sure that
every combo can be useful.
When you click 'easy' - there is a pause - presumably while something is happening under the hood - it seems like
something is broken - add a 'loading' screen so you know to wait."

**THE USER IS PLAYING WHILE YOU WORK.** Never leave your module on disk in a state where the page does not load
or a level does not build. For a big change, work in a side copy (for example `world.next.js`) and move it into
place when it passes; test pages can load the side copy. New sprite names are in `consts.FRAMES_R5`, kept out of
`FRAMES` until they are baked: a missing frame must be a console warning and a skipped sprite, never a throw.

### R5.1 The boss room (level.js)

- The room is taller: about **1200 px** of level on top of the climb (so `level.H` is about 4800). The generator
  owns the number: everyone else reads `level.arena` and `level.H` (`consts.ARENA` stays 720 and is no longer the
  truth). Clear space about 1040 px high and the full width; a level `fixed` floor.
- Ledges: three to five kit platforms on the walls and in mid-air at different heights (ordinary platform
  material, so they can be eaten or blown away), placed so the hero can get up and across the room off the floor,
  and so a 400 x 375 px monkey can still walk the whole floor and leap. Nothing else in the room at the start
  except a little food.
- `level.arena = { x0, x1, y0, y1, floor, door: { x0, x1 }, flag, lid }`: `lid` is the id of a new material
  `Arena lid` (`fixed`, tough 99, `inedible`, and nothing destroys it): the world fills the door with it when the
  fight starts.
- The exit: on a side wall, its centre no more than 150 px above a `fixed` ledge or the floor (the monkey moves
  about now, so not "behind him"). `level.boss = { kind, x, y }` is only where he starts.
- Materials added: `Food melon`, `Food cake`, `Food ham` with `rich: 5` (for `consts.FEASTS`), `Arena lid`.
- Power-up pickups carry `rank` (0..1, a seeded shuffle): the world keeps those with `rank < tune.powerups`.
  Still place all the kinds the hero does not start with, spread over the height.
- **Playground**: `export function playground(kit, { seed }) -> Level` (same Level shape, built in well under
  half a second): `playground: true`, one room about 1280 x 1440 with a flat floor; six to eight platforms at
  mixed heights; one block each of soft clay, tough clay and platform material big enough to tunnel, blast and
  dissolve; a small pool of water; a few lamps; `spawn` in the middle of the floor; `spawns: [{ x, y }, ...]`
  (six or more places at the edges and on platforms where enemies appear); no exit that can be reached
  (`exit` far outside, `locked: true`), no boss, no pickups, no hints except one: "Tab: load your cannons. Everything is free here".

### R5.2 The monkey fights properly (world.js)

- **Locked in**: when the fight starts the door fills with `level.arena.lid` (event `lock`) and he cannot leave.
  The "leaving heals him" rule is gone. Easy-mode death: respawn at the rest's flag, the lid opens until he
  climbs in again, the monkey gets back 30 % as before.
- **He moves**: he crosses the room, by knuckle walk (`monkey.walk0/1`) and by leaping (`monkey.jump`), and
  fights from wherever he is, facing the hero. He leaps over piles or onto them; landing on a pile crushes it
  (flattens it, throws chunks about). The camera follows the hero inside the room.
- **Food keeps coming and piles up**: about every 3 s (x `tune.bossFood`) something edible falls into the room
  with a `warn`: mostly the five tossed foods, and often a FEAST (`feast.melon/cake/ham`, about 110 px, lands
  as a big lump of its `rich: 5` material: one feeds most of a gut). It accumulates; cap it only so high that
  the room stays playable (say so). The monkey's own behind-the-back throws still land as food.
- **He eats**: when a good pile lies near him he sits at it and stuffs his face (`monkey.eat0/1`, 3 to 4 s):
  the pile shrinks, and while he eats HIS GUARD IS DOWN: he takes double damage and does not react until he has
  finished or has lost 8 % in that sitting. Event `bosseat`. This is the opening the user asked for.
- **Moves** (each with a tell of at least 0.5 s; choose by phase, by distance and by what he did last, so no
  two fights feel alike): fling dung; behind the back; leap and slam; and the POWER MOVES:
  1. **Roll**: `monkey.roar`, then he curls up (`monkey.roll`, spun by you) and barrels the length of the floor,
     bouncing off the far wall once: flattens piles, 1 heart, get onto a ledge or jump him. Event `bossroll`.
  2. **Pound**: `monkey.pound0` (fists up, a long tell), `monkey.pound1`: shock both ways along the floor and
     a rain from the ceiling (dung and food mixed, each with its `warn`). Event `bosspound`.
  3. **Moon**: he turns his back (`monkey.moon`) and lets go a cloud (`world.puffs`, green) that does no damage
     but blows the hero across the room and scatters loose food. Event `bossgas`.
  4. **Barrage** (last phase): five small dung balls in a fan, quickly.
  Keep the round 4 fairness: a careful player wins in 60 to 150 s for about two hearts with the starting
  cannons; measure with the scripted fighter and report.
- New state: `world.boss.state` adds `walk eat roll pound moon`. Keep `stats.boss`.

### R5.3 Everything else in the world (world.js)

- **Thrown things live longer**: a `suds` ball (and the monkey's dung and food before they settle) bounces,
  rolls downhill, and only after about 4 to 5 s (or when shot or stomped) bursts with `pop.0/1` and event
  `pop`. A rolling ball still costs half a heart on touch until it has nearly stopped. Shooting it bursts it;
  landing on it bursts it and bounces him.
- **Nobody gets stuck**: ducks hop more readily; every walker that has moved less than a few px in about half
  a second gets "give" (a temporarily smaller box, a hop, a turn, in that order) until it is moving again.
  Test on generated rough ground with poop lumps laid in their way.
- **The curl**: draw `kengo.tuft` on the hero's head every frame, at the frame's `tx, ty` (head top, world px
  from the anchor, mirrored when he faces left), turned to point at the target (`world.aim`), easing over about
  0.1 s; with no target it stands up and bobs. This replaces the gold bit baked into his face.
- **Homing** picks the enemy nearest the TARGET (`world.aim`), not nearest the hero (nearest the hero only
  when there is no target).
- **Magnet** (the user finds it too strong), by slot: 0 = at the moment of firing the shot is AIMED for you at
  that enemy's current position, allowing for the arc of gravity, and then flies free (no steering); 1 = flies
  as fired, then at 0.16 s turns once, exactly, toward where that enemy is now, and flies free; 2 = a small
  correction just before it would land (within about 60 px), only to make near misses hit.
- **Sprinkles** slot 2 = where it lands it bursts into six to eight small bouncing bits that scatter, each
  hurting what it touches and setting as a thin layer.
- **Every power-up does something useful in every slot.** Go through all thirty, fix any that does nothing or
  duplicates another, and give the table (slot by slot, one line each, with a number) in your report, plus the
  final wording for `consts.POWERUPS[id].slots` where yours differs from what is there.
- **Goo from above feeds the level**: among the things that fall, edible goo is commoner (x `tune.goo`) and
  comes as bigger blobs that splat and MERGE into whatever they land on as edible terrain of a food colour.
- **Power-ups are rarer**: keep a level's power-up pickups only where `rank < tune.powerups` (restart; default
  0.4: about three in a shaft). The boss still drops one.
- **Playground** (`level.playground`): the library holds every power-up from the start; the gut refills by
  itself (about three slots a second, in changing food colours) so there is always something to fire; enemies
  keep arriving at `level.spawns` (a mix of every kind, with throwers, armour and shields by the tune numbers;
  up to about 8 x `tune.enemyCount` alive, a new one every 2 s while under that); the hero cannot be flushed
  (hearts refill after a moment); no boss, no exit, no drops of bleach or brushes (goo is fine).
- `tune`: `powerups` (restart), `goo`, `bossFood` added. Events added: `lock bosseat bossroll bosspound bossgas`.

### R5.4 Sprites (sprites.js)

- The 14 frames of `consts.FRAMES_R5`. `kengo.tuft`: a small teardrop kewpie curl, about 26 px, readable against
  any background (a dark outline or a bright colour: the user must see at a glance which way it points); remove
  the gold bit from the hero's face in every `kengo.*` frame, and give every `kengo.*` frame `tx, ty` (the top
  of his head, world px from the anchor).
- The monkey: fix the hands in the rest poses `sit0` and `sit1` (the user: "rest pose hand position is a bit
  awkward"); add `walk0/1`, `eat0/1`, `roll` (anchor = centre), `pound0/1`, `moon`.
- Keep the page loading fast: cache the finished atlas between visits (as the kit is cached), keyed by a
  version, so only the first visit after a change bakes. Report first-visit and later-visit times.

### R5.5 Renderer (render.js)

- Water: where a run reaches an edge and falls, draw the corner (the run should curl over the lip into the
  fall); where a fall lands, a foot of foam. Then make water look as if it belongs in this clay world: say
  what you chose (thick glossy gel, glaze, or cut cellophane are all fair) and show a still.
- The exit's light is dim while `level.exit.locked`, bright once it opens.
- Nothing may assume the boss room's height; the camera now moves inside it.
- Green puffs: `world.puffs` may carry `kind` (0 acid, 1 the monkey's gas, bigger and greener).

### R5.6 Sound (audio.js, music.js, songs/)

- The user: "music is a bit overly asian sounding right now. try some different themes." The pentatonic tunes
  on xylophone and ocarina are the likely cause. Write NEW themes in clearly different idioms, none pentatonic
  (for example: grubby funk with a walking bass; a wonky circus waltz; ska with off-beat chops; a lazy New
  Orleans second line; surf twang), keeping the old ones as one more choice. At least three climb themes and
  two boss themes. `audio.themes -> { climb: [names], boss: [names] }`, `audio.setTheme(kind, name)`,
  `audio.getTheme(kind)`; main.js offers the choice and saves it.
- "Make sure there is music when you beat the boss": a `victory` track (a short tune that loops gently) that
  plays from `bossdown` through the win card. main.js calls `music('victory')`.
- Sounds for the new events (`lock bosseat bossroll bosspound bossgas`) and a proper burst for `pop`.
- The first click must not stall: build everything that can be built before the click (a suspended context is
  allowed), so `resume()` costs a few ms. Report the time of the first click's work.

### R5.7 The shell (main.js, index.html: the integrator)

W always jumps; a loading veil the moment a mode is chosen; a bold target drawn over the game where the aim is;
sliders for `powerups`, `goo`, `bossFood`; a Playground button; a theme chooser; `music('victory')`.

### R5.8 After the first play of round 5 (2026-12-26)

The user: "boss fight is still work in progress? seems like still not enough food, and when i get up on top i can't
see the monkey anymore." and "it would be cool if - when i pass through a waterfall, there are some dynamics."

- **Boss room camera** (world.js): while the monkey is awake the view keeps BOTH in sight. The room is 1040 px
  clear and the view 720: pin the bottom of the view near the floor (floor + about 50) for as long as the hero's
  head stays at least 110 px below the top of the view; only above that does the view rise, and then as little as
  it must. The top ledges (548 px up) plus his head fit, so on every ledge the whole monkey stays visible. Ease it.
- **Food** (world.js): something edible lands within the first 2 s of the fight, then about every 2 s
  (x `tune.bossFood`), at least one in three a FEAST; the first three drops fall near the hero.
- **Waterfalls react** (world.js + render.js + audio.js). Shared data:
  - `world.water.cut: Float32Array(max)`: for each water piece 0 when whole; otherwise the y where a fall is
    broken right now (something stands in it): draw it from `y0` down to `cut` only. `x0, y0, x1, y1` do not
    change. When the blocker leaves, `cut` runs down again at about 1200 px/s until it reaches `y1`, then 0.
  - `world.spray = { n, max, x, y, vx, vy, age, life, r }` (Float32Arrays): short-lived drops of water the
    world moves (gravity, no collisions needed): thrown sideways off whatever breaks a fall, a burst when the
    water reaches its foot again, a few when the hero lands in a pool. At most about 200.
  - Events: `shower` when the hero comes under a fall (once per entry; `v` = how hard), `unshower` when he
    leaves. Standing in a fall presses him down a little and slows his jump (it "impedes but does not stop").
  - The hero, walkers and the monkey break falls; poop chunks flying through a fall are knocked downward.
  - render.js: a broken fall ends in a crown of water on whatever breaks it, spilling a little to both sides,
    not in a flat end; the froth at the old foot stops while it is cut; `world.spray` drawn as beads of the
    same gel. audio.js: `shower` = water drumming on a head (a bed while it lasts), `unshower` ends it.

### R5.9 Enemies that find their way, and goo that stays off platforms (2026-12-26, world.js)

The user: "enemies should use smarter path finding - i don't want bubbles to come get me from anywhere in the
level, but when they see me and i'm in a certain range, they should be able to go around obstacles. enemies in
poo shield bubbles should be extra affected by poo - in other words, i want to be able to push them out of the
way more easily. Now that things dropping from the ceiling are adding to the terrain - some creatures are getting
stuck - i just saw a sponge glitching back and forth between close positions... i think that the stuff that falls
from the ceiling and accumulates should only do so soft terrain, not hard platforms." Also: "the little teardrop
on his head doesn't work - i think the new, bigger reticle is enough, get rid of that" (the curl is gone).

- **Notice, then chase**: an enemy starts after the hero only when he is within its range (about 420 px for
  bubbles, less for walkers) AND it can see him (a clear line through the grid) or has seen him in the last
  3 s. Out of range or out of sight for longer it gives up and goes back to its beat. No enemy homes from
  across the level.
- **Around obstacles**: a chasing flyer finds a way through open cells to him (a search over a coarse grid of
  the cells near it, redone a few times a second, cheap), so a wall or a platform between them no longer
  stops it dead or sends it into the terrain. Walkers use what they have (steps, hops, drops off ledges)
  toward him, and never walk off into bleach or a long fall.
- **Shields are pushed about**: poop still does not hurt a poop-proof enemy, but it shoves it at least twice
  as hard as an unshielded one, and a steady stream moves it steadily: the player can clear it out of the way.
- **Goo settles only on soft ground**: falling goo merges into soft clay and into goo or poop already there;
  on platforms, tough clay and anything `fixed` it splats and is gone (a few drops, no terrain). Nothing that
  falls may grow terrain under or around an enemy: skip cells within an enemy's box.
- **No jitter**: a walker that reverses more than three times in a second inside 30 px is stuck: free it
  (the "give" rule: smaller box, hop, and as a last resort eat a way out or pop up onto the nearest free
  ground). Test with goo piled around a sponge on a platform.

### R5.10 Live figures: Poofighter's animation in Flushed (2026-12-26, sprites.js + new live.js + render.js)

The user, after seeing Poofighter's fighters sculpted and lit live every frame from a moving rig: "the animations
for poo fighter look really good now - please bring some of that into flushed."

Today every figure here is a handful of baked stills that swap. The figures are ALREADY sculpted from pose tables
of numbers (`POSES` for Kengo, the monkey's table), so poses can be blended and moved continuously. The plan:

- **No change to world.js.** The world goes on asking for `kengo.<pose>` and `monkey.<pose>` frames exactly as
  now. The renderer shows the LIVE figure in their place. So the baked stills stay as the fallback, and if the
  live path is missing, too slow or broken, nothing is lost.
- **live.js** (the sprites agent; may import from sprites.js): `createLive(gl, sprites) -> live`, where `gl` is
  the RENDERER's WebGL2 context.
  - `live.names`: the frame-name prefixes it takes over (`['kengo.', 'monkey.']`, monkey only if it pays).
  - `live.update(world, time, dt)`: once a frame, before sprites are drawn. For each figure on screen it works
    out the pose and marches the clay into its own small textures, in the SAME texel encoding as the baked
    atlas (colour with contact shading; relief = normal and height), so the renderer's sprite shader lights
    it unchanged, by the same lamps as everything else. It must leave the GL state as it found it.
  - `live.frame(name) -> { tex: { color, relief }, x, y, w, h, ax, ay, s }` or null: where this frame's live
    picture is right now (for the renderer to draw instead of the atlas frame). Points the world reads
    (`bx, by, hx, hy, tx, ty`, `ba`) stay those of the baked frame.
  - How it moves: the pose the world asks for is a TARGET. The figure eases to it over about 0.1 to 0.2 s
    (springs with a little overshoot, limbs trailing the body), never snaps; on top of that, cycles that the
    stills cannot do: a real run cycle driven by distance covered, a jump that stretches going up and tucks
    coming down, a squash on landing, the butt turning smoothly to any angle when he poops (the world gives
    the angle as the sprite's rotation), chewing, breathing and blinking when idle, eyes toward the target,
    antlers and limbs that lag and wobble like rubber. The monkey: weight shifts, breathing, tail sway, the
    throw as one sweep from wind to release, fists coming down, a rolling tumble. Read `world.hero`
    (`x, y, vx, vy, onGround, face, auto`) and `world.boss` (`state, x, y`) for timing; never write to them.
  - Budget: hero under 1 ms, monkey under 2.5 ms of GPU time at medium quality at 1280 x 720, by itself
    marching at a lower resolution when it must (as `poofighter/js/clay/` does); `live.stats`.
  - `?stills` in the address turns the live path off.
- **render.js**: after creating its context, `live = createLive(gl, level.sprites)` if `live.js` loads (a
  dynamic import that may fail: then stills). Each frame `live.update(world, time, dt)`, then any sprite whose
  frame name starts with one of `live.names` and for which `live.frame(name)` gives a picture is drawn from
  that texture (same flip, rotation, alpha, flash, `s`), otherwise from the atlas as now. A GL error or an
  exception in `live` turns it off for the session with one console warning.

## ROUND 4 (2026-12-25, evening): a boss, throwers, an eat toggle, real sound. This section overrides everything below.

The user's words (after playing round 3: "it's getting quite good", "pretty good"): "the ducks have a bit of a hard
time walking over uneven terrain. - and - can some enemies throw things. let's make eating a toggle - so if you
hold down eat, it will eat, but if you tap eat, and you're near an edible thing and looking at it and moving
toward it - it will just keep eating. i don't hear any sound. add music and sfx volume sliders and make those -
use the poopfriends.com/music tool to generate the tracks. sounds should be nicely in stereo - and maybe adjust
the reverb a bit based on the kinds of materials you're near and how much open space there is. Need to figure
out what happens at the top - i suppose if we're going for noita style, there's a bit of a rest - but maybe
that's the place for a boss fight. soooo - let's add a boss fight! edible things need to accumulate and you need
to be able to avoid the boss enough to be able to eat and recharge, maybe eating replenishes your poo faster, or
maybe edible things drop from the sky that replenish your poo very fast. or maybe the boss throws things that
damage you, but if they land somewhere, you can eat them. the first enemy should be a monkey - it should be about
5x bigger than you and have a health bar, it poops then picks up its poo and flings it, and also will pull random
things from behind his back, bananas and whatever - you can't eat the monkey poo." Also: "middle click should
also let me eat" (done in main.js).

Owners as before, plus a new one: `audio.js`, `music.js`, `songs/`, `dev/audio-*` belong to the AUDIO agent.

### R4.1 The level grows a boss room (level.js)

- `level.H` is now **4320** (six views). The top `consts.ARENA` = 720 px (y 0..720) is the ARENA; the climb is what
  it was, moved down by 720. Nothing else about the climb changes. Every module must take the height from
  `level.H`, never from a number.
- The arena: one open room the full width between the side walls, about 560 px of clear height, with a level
  floor at about y 640 made of a `fixed` material of tough 10 (the monkey sits on it; it must not be eaten away
  under him in a hurry). A few low edible lumps and food scraps on the floor at the start, nothing tall. No
  water streams, taps, pools or ordinary enemies in the arena. Two or three lamps high up.
- The REST, just under the arena floor: a calm ledge with a checkpoint flag, a heart, plenty of soft clay and
  food to fill the gut, no enemies near. From it, one way up into the arena: a gap about 140 px wide through the
  floor at one side (left or right by seed), reachable by an ordinary jump or a short pile.
- `level.boss = { kind: 'monkey', x, y }`: where he sits (the middle of his bottom, on the arena floor, on the
  side away from the way in, at least 300 px from the side wall so he fits).
- `level.arena = { x0, x1, y0, y1, floor, door: { x0, x1 }, flag: { x, y } }` (the clear room, the y of its floor,
  the gap in the floor, and where the rest's flag is: also in `checkpoints`).
- `level.exit`: now INSIDE the arena, low on the wall or ceiling at the monkey's side, its centre no more than
  150 px above somewhere he can stand once the monkey is gone. `level.exit.locked = true`.
- Materials: add `Monkey dung` `{ tough: 99, fixed: true, inedible: true, ... }` (dark, glossy) and the five
  `Food <name>` for `consts.BOSS_FOODS` (banana, coconut, boot, fish, pie) with `rich: 3`. `inedible` and `rich`
  are new optional material fields (R4.3).
- Hints: one at the rest ("Fill up. Something big lives upstairs"), one for the eat toggle ("Tap E to keep
  eating. Hold it to nibble"), and the food hint says "hold E or the middle button".

### R4.2 The monkey (world.js; sprites in R4.5)

- `world.boss = null | { kind: 'monkey', name: 'The Monkey', hp, max, x, y, state, phase (0 | 1 | 2), awake }`.
  `max = 100 x tune.bossHealth`. He sleeps (frames `monkey.sit0/1`, slow breathing) until the hero's feet are
  above the arena floor; then event `boss` and the fight starts. While it runs, `world.cam` holds the arena
  (cam.y = 0). He is about 400 px tall and 330 wide; anchor = middle of his bottom.
- What he does, each with a clear tell (at least 0.5 s) before it can hurt:
  1. **Poop and fling**: `monkey.squat` (strains; a ball of `dung` appears under him), `monkey.pick`,
     `monkey.wind`, `monkey.throw`: the dung flies in an arc at where the hero is heading. Hit = 1 heart and a
     shove. Where it lands it becomes `Monkey dung` terrain: a splat he CANNOT eat (`inedible`), in the way,
     which crumbles away by itself after about 10 s; explosions, acid and the iron nut clear it at once.
  2. **Behind his back**: `monkey.reach` (a sly look), then `wind`, `throw`: a random `toss.<name>` of
     `consts.BOSS_FOODS`. Hit = 1 heart. Where it lands it becomes a lump of that `Food <name>` material:
     edible, and `rich` (fills the gut three times as fast). This is how food accumulates in the arena.
  3. **Slam** (from phase 1): `monkey.roar`, then `monkey.jump` toward the hero's side and down: a shock along
     the floor (jump over it; 1 heart if he is on the ground within about 260 px), `cam.shake`, and two or
     three food items shaken down from above (also rich). He then needs a moment (`monkey.sit1`), which is
     the opening.
  Phase 1 below 66 % (event `bossroar`): two throws in a row, quicker. Phase 2 below 33 % (`bossroar`): slams
  more, throws quicker still. All timing x `tune.bossSpeed`.
- Hurting him: every chunk of the hero's poop that hits him does damage by its weight and speed (a whole
  gut of the plain stream about 30; a chili bomb about 6; acid twice a plain chunk; an iron nut chunk three
  times); stomping his head does 8 and bounces the hero off. Event `bosshit` (with `v` = damage) and a flash
  on his sprite; he shows `monkey.hurt` briefly. His body is solid to the hero and to chunks; touching him
  only pushes, except during the slam. He is never hurt by his own things.
- Food from the sky: while the fight runs, if the hero's gut is under half and there is little food on the
  floor, a rich food item falls every 5 s or so (with `warn`), away from the monkey.
- Leaving: if the hero drops back out of the arena for more than 6 s the monkey calms down and slowly heals
  (2 % a second); coming back wakes him again.
- Dying: easy = respawn at the rest's flag, the monkey gets back 30 % of `max` (never above `max`), the
  arena's dung is cleared, food stays. Hard = as everywhere, one life.
- Beaten (`hp` 0): `monkey.out`, event `bossdown`, a shower of loot where he sat (two hearts and one power-up
  the hero does not own yet, if any), `level.exit.locked = false` with event `unlock`, the exit sprite goes
  from `exit.shut` to `exit`. Reaching the exit while locked does nothing. `stats.boss = seconds the fight took`.
- A fight on default numbers should take a careful player 60 to 120 s and cost about two hearts. Tune to that
  with a scripted fighter and say what you measured.
- `world.debug.toBoss()`: put the hero at the rest's flag with a full gut (for testing and for the developer).

### R4.3 Throwers, ducks, eating (world.js)

- **Throwers**: a share `tune.throwers` (restart; chosen by rank and seed like armour) of soaps and sponges
  throw. When the hero is within about 440 px and in sight, a thrower stops, holds a `suds` ball over its head
  for 0.6 s (the tell), then lobs it in an arc at him: it costs HALF a heart and bursts (event
  `splash`) on whatever it hits, leaving nothing. One throw every 3 to 4 s. The hero's poop knocks a ball out
  of the air. Event `throw` when one leaves. Ducks never throw.
- **Ducks (and every walker) on uneven ground**: they must walk over bumps, set poop, bitten edges and shallow
  steps without getting stuck or jittering: step up to about 16 px without stopping, hop anything up to about
  40 px, turn around only at a real wall or a real drop, never spin in place. Test on a generated level's
  rough clay and on a field of set poop lumps.
- **Eat toggle**: `inp.eat` is still "the eat button is down". Held longer than 0.22 s = eat while held, as
  now. A TAP (down and up within 0.22 s) switches AUTO-EAT on: he keeps eating toward the aim (or the way he
  faces, with no aim) as if the button were held. Auto-eat ends when: there has been nothing edible within
  reach in that direction for 0.5 s; he taps again; he fires a cannon; he is hurt; the gut is full. Moving and
  jumping do not end it. `world.hero.auto` (boolean) says it is on; events `eaton`, `eatoff`.
- Materials: `inedible: true` cannot be bitten at all (acid, explosions and the nut still remove it);
  `rich: n` gives n times the gut for the same bite.
- `tune`: `throwers`, `bossHealth` (restart), `bossSpeed` added (see consts.TUNE).
- New events in all: `boss bosshit bossroar bossslam bossthrow bossdown unlock throw eaton eatoff`. Every event
  has finite `x`, `y` and, where it has one, a finite `v` (the sound module pans and scales by them).

- As built: a power-up he picks up loads itself into the RIGHT-button cannon's first empty slot only (never the left,
  which he builds with); with that cannon full it waits in the library. `world.boss.state` is one of `sleep sit squat
  pick reach wind throw roar jump rest out`. Dung cells have `grid.kind === 7`. A chili bomb does 6 to the monkey but
  only one counts per second; the slam flattens tall heaps in the arena; he stops throwing food when plenty lies about.
  Measured (scripted player, starting cannons): 27 of 30 fights won, 51 to 129 s, 1.7 hearts; with chili 27 to 46 s.
  The route-following bot (`dev/level-play.mjs`) finished 32 of 40 random shafts at the first try and all 40 within
  three, median 372 s.

### R4.4 Sound (audio.js, music.js, songs/: the audio agent)

The user hears NOTHING today. Measured in the page: the context runs and signal reaches the output, but at a
peak of about 0.07 (a boom 0.22), and the room tone is a 55 Hz hum no laptop speaker can play. So: far louder,
and audible on small speakers.
- `createAudio() -> { resume(), event(e, cam), tick(dt, world), music(name), setVolume(bus, v), getVolume(bus),
  setMuted(m), muted, ready }`. Buses `'music'` and `'sfx'`, each 0..1 (the user's sliders; main.js saves them).
  A typical effect should peak around 0.4 to 0.6 at sfx 1; a limiter keeps the sum from clipping.
- **Music is made with the site's own music tool, Scraggle Band** (`/music/`, source in the repo under
  `music/b20261224/js/`, READ ONLY: never edit anything under `music/`). The tracks are Scraggle Band songs:
  files in `songs/` in that tool's own song or project format, so the user can open and change them in the tool,
  and the game plays them with the tool's own engine (`audio/engine.js` and friends: `init({ getProject, emit,
  loadBlob })`, `unlock()`, `play()`, `stop()`, `context()`), routed through the music bus. Find the tool's
  build folder from `/music/index.html` at run time rather than hard-coding `b20261224`. If the engine cannot
  be loaded, the game stays silent of music and says so once in the console; it never breaks.
  Tracks: `climb` (the shaft: curious, bouncy, a little grubby; loops), `boss` (faster, heavier, sillier;
  loops), `rest` or a calmer variant is optional. `music('climb' | 'boss' | 'none')` crossfades over about 1 s.
  main.js calls `music('boss')` on event `boss`, `music('climb')` on a new level or respawn, `music('none')`
  on `bossdown` and `win`.
- **Effects**: every event the world sends (the list in audio.js today plus R4.3's) has a sound that reads on
  small speakers. Truly in stereo: panned by where it happens on screen (wide, about +-0.9), with the far ones
  quieter and duller; continuous beds for what is continuous (a water stream near the view hisses from where
  it is; bleach fizzes).
- **The room answers**: `tick(dt, world)` looks at the terrain around the hero a few times a second (cast a
  dozen rays through `world.grid`; `world.level.materials` for what they hit) and steers the reverb: a wide open
  cavern = a long, loud tail; a tight tunnel = short and close; hard glazed or fixed surfaces (`shine`, tough
  6 and up) = bright and ringing; soft clay and poop = dull and dead; head under water = everything muffled.
  Changes glide over about half a second, never click.
- `dev/audio-test.html`: every sound on a button, both tracks, the two sliders, and a readout of what the room
  model thinks (openness, hardness). The browser pane the agents test in is usually hidden but its
  AudioContext does run after a real click; measure with an AnalyserNode or an OfflineAudioContext.

### R4.5 Sprites and renderer

- sprites.js: the new frames, listed in `consts.FRAMES_R4` (kept apart from `FRAMES` until they are baked, so
  the game keeps loading; the integrator merges the lists afterwards). Every frame record gains `s` (default 1): world pixels per atlas
  pixel, so the monkey can be baked at half size and drawn at full (he is about 400 px tall in the world; keep
  the whole bake within about 1.5 s more than today). The monkey: a big, slightly mangy, very expressive clay
  monkey in the game's palette (cocoa and putty fur, a hot pink bottom, of course); `squat` strains like the
  hero does; `reach` is sly; `out` is flat on his back with his tongue out. Each monkey frame has `hx, hy` (the
  throwing hand) and `bx, by` (the butt), relative to the anchor, in world px. `dung` is a dark glossy ball
  with a few flies' worth of character and no face; `suds` a ball of soap foam; the five `toss.*` read at a
  glance. `icons` unchanged.
- Units, as built: a frame's `x, y, w, h, ax, ay` are ATLAS pixels (the renderer multiplies by `s`); `hx, hy, bx, by`
  are WORLD pixels from the anchor. An `inedible` material must not also be `art`. The renderer caps `cam.shake` at 26 px.
- render.js: draw a sprite at `frame.s` times its atlas size (anchor, flip and rotation still right; it lights
  and casts a shadow like any other); nothing may assume the level is 3600 tall; `Monkey dung` terrain looks
  wet and dark, the rich foods like food. A flash (`sprites.flash`) on a 400 px sprite must still be cheap.

### R4.6 The shell (main.js, index.html: the integrator)

Music and Effects sliders (title, pause and the developer panel; saved), a health bar for `world.boss` while he
is awake, a mark by the gut while auto-eat is on, developer sliders for the three new numbers and a "Go to the
boss" button, toasts for `boss` and `bossdown`.

## ROUND 3 (2026-12-25, later): cannons, edible everything, random levels. This section overrides everything below.

The user's words (after playing round 2): "eating anything should add to my poop - the color of the thing i eat
should be the color of my poop. the way i want poop spray adjusting to work should be a bit more like noita - not
just a bunch of sliders where i can do anything, but, say, 3 slots where i can drop different power ups, and the
order that i put them in will change how the poop works - so - i should have a library of power ups ... say I get
a heart, maybe that tends to make poop a little faster, and then i find a gold nugget, and that makes poop clump -
if the gold star is first, it clumps then goes fast so i'm spraying fast clumps - but if i put them in the other
order, they come out even faster than with the other order, and then they clump a little later. I would also like
to have mouse controls for aiming (like noita). another powerup should be speed of clumping - all the variables
you have. I like how noita's platforms are a mix of straight and curves and hills, i want to be able to eat or
destroy anything, including platforms. platforms should be harder to eat. one kind of poop should be exploding
poop... like noita, i want to have 2 different kinds of poop, either one can be anything - but if i get an
exploding poop cannon, i would also want a building poop cannon, or a tunneling/acidic/dissolving poop cannon ...
the level should also be fully procedural and different each time, made of similar elements. the enemies should be
twice as many, and harder, and i want to move a bit faster - give me developer sliders for enemy speed, how many
there are, how strong they are (maybe some require two jumps, maybe some are impervious to poop attacks. more
things should be dropping from the top, maybe there is a stream of water that would tend to push me in the wrong
direction and impede (but not stop) my progress."
What I told the user I would build, and they said "Build it all": the three slots of a cannon are the three
stages of the poop's life (leaving the butt, in the air, where it lands); a cannon is whatever is in its slots;
two cannons on the two mouse buttons; eating follows the cursor; poop colour is cosmetic; boring straight up is
made costly, not blocked (platforms slow to chew, a full gut stops eating until he poops, hazards and water from
above); a kit of pieces baked once and levels assembled from it instantly; water as falling streams that stop at
the first solid thing (no fluid simulation); developer sliders.

### R3.1 One terrain grid: everything can be eaten or destroyed

- `level.solid` and `level.clay` are GONE. `level.cells: Uint8Array(GW*GH)` holds ALL terrain: a material id per
  4 px cell, 0 = empty. Platforms, walls, clay masses and food are all cells.
- `level.materials[id] = { name, skin, flesh, flesh2, tough, fixed, art, shine }`, ids 2..127 ([1] is consts.POO).
  - `tough`: how many times longer than soft clay it takes to eat, and how much it resists blasts and acid.
    Guide: food 0.5..2, soft clay 1, taffy 3, platforms 6, the shaft's side walls and floor 10.
  - `fixed: true`: never falls when cut loose (platforms hang in the air). Other terrain behaves as clay did.
  - `art: true`: its outer face is the baked art in `level.set` (see R3.6), not a flat `skin` colour. Its flesh
    colours still show at a bite.
  - `shine`: 0..1 for materials without art (glazed look).
- **Set poop keeps the colour of what was eaten**: a cell value `128 | m` is set poop made from material `m`
  (1..127). It eats like consts.POO (tough 1) and gives `m` back to the gut. Loose chunks carry `parts.mat = m`.
  The gut has always stored a material id per slot: now the stream takes its colour from the slot it is using.
- Outside the grid counts as solid (the level cannot be left). The level's own side walls and floor are ordinary
  tough fixed cells.

### R3.2 Level shape (what `generate` returns; changes from the old Level are marked NEW)

```
Level = {
  W: 1280, H: 3600, name, seed,                 // NEW seed
  far, wall, front,                             // as before
  set: { albedo, relief, mat },                 // W x H: ONLY the art of `art` materials. A pixel of it is shown only
                                                // while the cell under it still holds an art material. No decor here:
                                                // things that are not terrain (pipes, plants, props) are baked into `wall`.
  cells, materials,                             // NEW, R3.1
  pools, lamps, ambient, sun, spawn, exit, checkpoints, hints,   // as before (lamp.anchor is a point on terrain)
  enemies: [ { kind: 'soap' | 'bubble' | 'sponge' | 'drip', x, y, rank } ],
                                                // NEW rank 0..1, spread evenly. The generator places THREE times the
                                                // base number; the world uses those with rank < tune.enemyCount / 3.
  pickups: [ { kind: 'heart', x, y } | { kind: 'powerup', id, x, y } ],   // NEW power-ups (id = a key of consts.POWERUPS)
  streams: [ { x, y, w } ],                     // NEW water sources: the mouth of a spout; the water falls from here, w px wide
  sprites: null,                                // main.js sets it
}
```

### R3.3 Input, aiming, eating, moving

- `world.step(dt, input)`, `input = { x, y, jump, eat, fire1, fire2, aim: { x, y } | null }`. `aim` is the cursor in
  LEVEL px. `world.pointer` is gone (lamps are no longer dragged; chunks and blasts still knock them).
- With `aim`: a cannon fires from his butt toward the cursor, at any angle; eating bites from his mouth toward
  the cursor, so a held `eat` tunnels wherever the cursor leads (the tunnel must stay walkable; test it:
  straight up, up and across, level, down). Without `aim` (keyboard, gamepad): the round-2 rules (stick: eight
  directions; facing when the stick is neutral).
- Pose while firing: pick the frame whose butt direction is nearest the aim and turn the sprite by what is
  left (at most 22.5 degrees). Frames carry `bx, by` (butt point) and `ba` (butt direction in degrees for the
  frame as drawn, 0 = right, 90 = down): `kengo.poop` 0, `kengo.poopdiagup` -45, `kengo.poopup` -90,
  `kengo.poopdiagdown` 45, `kengo.poopdown` 90. Mirror for the other side.
- He is faster: `MOVE.run` 240 (x `tune.heroSpeed`). Jump height unchanged.
- **A full gut stops eating** (`tune.gutBlocks`, off by default since 2026-12-27: the user asked for 0): event `full` (at most once a second) so the
  shell can say so. Everything eaten fills the gut, whatever it is.

### R3.4 Two cannons, three slots, a library of power-ups

- `world.library`: array of power-up ids he owns. `world.cannons = [[a, b, c], [a, b, c]]`: id or null per slot.
  `world.equip(cannon, slot, id | null)`: only owned ids; one power-up sits in one slot at a time (moving it
  empties its old slot); returns true if it changed anything. Start (and `restart()`): `consts.START`.
  `world.carry(other)`: copy library and cannons from another world (the shell uses it for "next level").
- `fire1` fires cannon 0, `fire2` cannon 1; both draw on the same gut, at the round-2 rate (a slot lasts about
  0.9 s of fire). Both at once: alternate chunks. An empty cannon fires the plain stream (`world.stream`,
  consts.STREAM, as in round 2: it piles, sets hard, boosts jumps).
- Touching a `powerup` pickup: add it to the library, put it in the first empty slot (cannon 0 slots 0..2, then
  cannon 1), event `{ type: 'powerup', id }`.
- **The three slots are the three stages of a chunk's life.** The power-up in a slot acts ONCE on each chunk, at
  that slot's moment, and changes the chunk physically (or replaces it), so later stages act on what the
  earlier ones made:
  - slot 0 = **out of the butt** (as it is emitted),
  - slot 1 = **in the air** (0.16 s after it left; if it hits something sooner, slot 1 then slot 2 act at once),
  - slot 2 = **where it lands** (first contact with terrain or an enemy).
  Recoil comes from what leaves the butt (mass x speed after slot 0), so order changes how he is thrown about.
  The user's example must come out as they said: nugget then coffee = lumps first, kicked later, so heavy lumps
  get a smaller kick ("fast clumps"); coffee then nugget = the small chunks get the full kick, and clump in the
  air ("even faster, and they clump a little later").
- The power-ups (`consts.POWERUPS`: id, name, one line for the player; icon frame `pu.<id>`), and what each does
  in slot 0 / slot 1 / slot 2. Numbers are starting points: tune them, keep every one clearly felt, and report
  the measured results as a table.
  - `coffee` **Coffee bean (fast)**: a kick along its path, 320 px/s divided by the square root of its mass (in
    default chunks). 0: faster out of the butt (more recoil). 1: a second kick in the air. 2: skips off what it
    hits once, keeping most of its speed, then lands normally.
  - `nugget` **Gold nugget (clumps)**: 0: comes out as lumps, a third as many, three times the volume each.
    1: neighbours merge in the air into lumps of up to three chunks. 2: lands as a firm round lump that sets at
    once and stacks steeply (a mound about 40% taller per slot).
  - `chili` **Chili (explodes)**: a blast of radius about 14 + 9 * sqrt(volume in default chunks) px, at most 64:
    removes terrain inside it (less of it the tougher: depth scales with 1 / sqrt(tough)), kills or strips
    enemies inside 1.5 radii, shoves the hero and loose chunks, knocks lamps. It does not hurt the hero.
    0: goes off at the butt: nothing flies; a string of small blasts behind him: a rocket (about 2.5 times the
    plain jet's lift) that also digs what is right behind him. 1: an airburst. 2: a bomb on impact.
    Events `{ type: 'boom', x, y, v: radius }`; `world.blasts` for the renderer. Keep it affordable (cap blasts a frame).
  - `lemon` **Lemon (acid)**: 0 or 1: from then on the chunk is acid: on touching terrain it dissolves about 2.5
    times its own volume (divided by tough) and is gone; it never sets; one hit on an enemy. 2: lands and sets
    as normal poop, then that poop sizzles for a second and dissolves itself and what it sits on (a delayed burrow).
  - `gum` **Bubble gum (sets instantly, sticks)**: 0: sticky from the start: sets the instant it touches
    anything, walls and ceilings too, and never slides or falls. 1: sets where it IS, in mid-air, and hangs
    there (bridges, shields, a step at a fixed range). 2: lands and sets extra hard (tough 3), and glues an
    enemy it hits for 3 s. Gum poop is `fixed`.
  - `marshmallow` **Marshmallow (light)**: 0: gravity x 0.25 and drag: floats flat and far, almost no recoil.
    1: lobbed normally, then floats. 2: lands and puffs up: sets with twice the volume (twice the building per
    gut slot) but crumbly (tough 0.5).
  - `nut` **Iron nut (heavy)**: 0: three times the mass: drops sooner, hits three times as hard, more recoil.
    1: turns heavy in the air and dives. 2: lands like a hammer: dents the terrain under it (about its own
    volume / tough) and counts as a STOMP on an enemy (the one poop that works on poop-proof enemies).
  - `sprinkles` **Sprinkles (splits)**: 0: each chunk leaves as three smaller ones in a fan of about +-22
    degrees. 1: splits in the air into three. 2: splashes where it lands into five droplets that scatter about
    80 px. Later slots act on every fragment.
  - `prune` **Prune (runny)**: 0: slurry from the start (flows, slick, slow to set, trips walkers). 1: turns to
    slurry in the air. 2: lands as a puddle: spreads flat and slick, sets in about a second.
  - `magnet` **Magnet (homing)**: 0: steers toward the nearest enemy within 300 px all the way. 1: flies
    straight, then turns toward the nearest enemy. 2: skips once off what it hits, straight at the nearest enemy.
- `parts` gains `fx: Uint8Array` (bit 1 acid, 2 explosive, 4 gum, 8 light, 16 heavy, 32 homing; 64 = NOT poop: loose
  terrain such as crumbs from a bite or a blast and food falling from above, drawn as its material and setting back
  as that material, not as `128 | m`) so the renderer
  can make them look it (acid glows yellow-green, explosive glows orange and sparks, gum is glossy pink-tinted).

- **Changed after the first build** (three pairs of slots played alike, and the user wants order to be felt):
  `lemon` 0 = an acid DRILL: each chunk bores on through terrain along its path (a deep narrow hole, total volume
  as before); 1 = an acid CLOUD: at 0.16 s it bursts into a mist that strips a wide shallow patch of whatever is
  near (and hurts every enemy in it once); 2 unchanged (sets, then burrows). `prune` 1 = RAIN: at 0.16 s it loses
  its forward speed and falls straight down as runny drips (a curtain; lands slick). `gum` 2 = a BOUNCY PAD: it
  lands and sets as springy gum: the hero bounces off it (about 1.8 times a jump, more if he holds jump) and so
  do enemies and loose chunks; it still glues an enemy it hits for 3 s.

  As built: `world.grid.kind: Uint8Array(GW*GH)` says what a set cell came from: 0 original terrain, 1 firm poop,
  2 slurry, 3 gum, 4 a springy gum PAD (draw it as glossy bubblegum so the player can tell it from a pile),
  5 puffed up (marshmallow), 6 lumps. A bounce sends `jump` with `v: 1.6`. Measured, one gut slot: drill 256 px
  deep and about 21 px thick; cloud 84 px deep and 148 px wide; rain lands within 41 px of where it turned; pad
  lifts him 171 px (220 with jump held).

### R3.5 Enemies, things from above, water (world.js), and the developer's numbers

- `world.tune = { ...consts.TUNE }`, read live unless marked (restart):
  `heroSpeed` (x), `enemySpeed` (x), `enemyCount` (0..3, restart: uses enemies with rank < enemyCount / 3; base
  level has about 24 at 1), `armoured` (0..1, restart: fraction that need TWO stomps, or twice the hits: they
  wear `helmet`, which flies off at the first), `proof` (0..1, restart: fraction that poop cannot hurt: they
  carry `shield`; stomp them, or use the iron nut in the landing slot), `drops` (0..3: how often things fall
  from the top), `streams` (0..3: how hard water pushes), `gutBlocks` (0 | 1).
  Which enemy is armoured or proof is decided from its rank and the level seed, so it is the same every try.
- Base enemies are harder than round 2: soaps 70 px/s and they turn to chase when he is on their ledge and
  near; bubbles 75 px/s; sponges as round 2; taps as round 2. All x `tune.enemySpeed`.
- **Things fall from the top** (rate x `tune.drops`; about one every 4 s at 1; seeded): a `warn` sprite shows at
  the top edge of the view for 0.6 s at the x where it will come in. Kinds: a drop of bleach (half a heart);
  a `duck` (rubber duck: lands, bounces, then waddles about like a soap: stomp or shoot it); a `brush` (falls
  bristles first, costs a heart, sticks where it lands for 4 s, then is gone); a cluster of food chunks (loose
  chunks of a food material that land and set as edible terrain: a present).
- **Water streams**: each `level.streams` source pours a column `w` wide straight down until the first terrain;
  there it runs along the surface both ways (up to about 140 px each side) and falls again off any edge
  (follow at most 3 falls). Recompute a few times a second: eating a ledge lets it through, set poop blocks or
  turns it. In a falling column: he is pushed down (gravity about x 1.8, jumps reach about 60%, he can still
  cross and still climb beside it); in a surface run he is carried along at about 70 px/s. All x `tune.streams`.
  It impedes; it never makes progress impossible. Loose chunks in it are washed down; set poop holds.
  `world.water = { n, max: 64, x0, y0, x1, y1: Float32Array, dir: Int8Array }` (0 falling, +-1 running) for the renderer.
- **Lamps** whose anchor cell is destroyed fall and smash (event `smash`; `lamp.dead = true`, no more light).
- **Pools** drain when a cell of their basin is destroyed (level drops over about 2 s; `world.pools` is the live
  list the renderer must read instead of `level.pools`).
- New state: `world.blasts = { n, max: 16, x, y, r, age: Float32Array }`, `world.cam.shake` (px, decays),
  `world.aim = { x, y, on }` (what it is using). Events added: `boom powerup full smash drain helmet warn sizzle`.
- `stats`: `eaten, sprayed, kills, deaths, booms`.

### R3.6 The kit and the generator (level.js)

```
export async function loadKit({ progress, cache = true, worker = true }) -> Kit   // once per page; bakes kit.claycraft (cached)
export function generate(kit, { seed, tune }) -> Level                            // no WebGL; under 1.5 s; same seed = same level
```

- `kit.claycraft` (written by `dev/make-kit.mjs` from `kitdoc.js`) is a clayCraft file a person can open, restyle,
  add pieces to and save: say in this contract how layers and items must be named for the game to pick them up.
  It holds: platform pieces as `art` terrain (straight ledges of several lengths and three or four styles, ramps,
  arcs and curved ledges, bowls for pools, blocks, stepping stones), wall panels (with windows, pipes, plants
  and props baked in, able to stack in any order without a visible seam), far panels, front cut-outs.
  Everything in the same palette and finish as level 1 (the user liked that look).
- `generate` assembles a fresh shaft each time, "made of similar elements": kit pieces stamped into `set` and
  `cells`, plus terrain made directly in `cells` with no art: hills and humps on floors and ledges, curved and
  lumpy clay masses with caves in them (Noita-like: a mix of straight, curves and hills), bands and veins of
  tougher clay, food scraps everywhere (as now, its own materials). A level has: a route from spawn (bottom) to
  exit (top) of which most can be jumped, two to four places where he must eat, blast or build his way on,
  two or three pools in bowls, three to five water streams, about ten lamps, four flags, three hearts, about
  eight power-up pickups (the first two near the start; never one he starts with), 3 x 24 enemies with ranks,
  about 35 food scraps, and a hint the first time each thing appears (keys: A D move, Space or W jump, mouse
  aims, left button = first cannon, right button = second, E or J eats toward the cursor, Tab = cannons).
- Because everything is edible and poop builds, no level can trap him; `dev/level-test.mjs` must still check
  many seeds: same seed twice = identical; spawn and flags stand on something with headroom; nothing is
  placed inside terrain; pools sit in bowls; streams have a clear fall; the jumpable share of the climb is
  between about half and most of it; time per level.

### R3.7 Renderer and sprites

- `renderer.setLevel(level)`: show a new level on the same canvas (under about 300 ms).
- Terrain comes from `world.grid` only. Art materials show `level.set` where their cell still stands, their
  flesh at bites; set poop (`128 | m`) and chunks take the colour of material `m` but must still read as POOP
  (darker, glossy, lumpy), not as level clay. `parts.fx` looks (R3.4). The gut in the HUD shows each slot in
  its material's colour.
- Water streams from `world.water` (falling sheets and surface runs, clearly water, with foam where they land);
  `world.pools`; `world.blasts` (a flash that lights the scene, a ring, smoke); `world.cam.shake`.
- sprites.js: frames added to consts.FRAMES; `ba` on the five pooping frames; and
  `bakeSprites()` also returns `icons: { [frameName]: ImageData }`: a lit 64 x 64 picture of every `pu.*` frame
  (and `heart`) for the shell's panels.

### R3.8 The kit file (`kit.claycraft`)

Open it in clayCraft, change anything, save: the game bakes the new file at its next start. (`node dev/make-kit.mjs` writes
the original again from `kitdoc.js`; it refuses to replace a file that was edited by hand unless given `--force`.)

- **Layers**, by the first word of the name: `pieces` (platforms), `wall`, `far <parallax>` (one layer per distance, e.g.
  `far 0.4`), `front <parallax>`, `boxes`. Hidden layers and items are not baked. Other layers are ignored.
- **Boxes.** Every item in the layer `boxes` is a thin frame round one picture on the sheet, and its first word says what the
  picture is. The game takes whatever lies inside; draw freely in there, but leave a few px of air to the frame. `boxes` stays hidden.
  - `ledge` (flat, any length), `ramp` (one end higher), `arc` (high in the middle), `dip` (low in the middle), `wave`, `block`,
    `stone` (stands in bleach), `bowl` (a flat lip at least 60 px wide at each end, sides no steeper than 60 degrees, no holes).
    Any number of each; the generator picks by length and style. At least one `ledge`, `bowl` and `stone` must exist.
    Everything solid in the picture becomes terrain, so keep drips short; loose specks are dropped.
  - `wall`: 1280 px wide, at least 240 tall. Keep its wavy top edge inside the first 60 px: they lie over the foot of the panel above,
    so nothing has to match. The rest must be filled except for the windows. No window in the first or last 60 px.
  - `far <parallax>`: 1280 wide, at least 240 tall. The first 60 px fade into the panel above: keep to upright pipes at the same
    places in every panel of a layer there. The panels of the lowest parallax must be filled completely.
- **Style of a platform** = the clayCraft material of the biggest item in its box (tough 6, fixed; its colour and second colour
  are what a bite shows). Platforms with the same material are used together.
- **Front**: every item is one cut-out. A name that starts with `right` puts it at the right edge of the screen, any other at the left.
- **Items named `glow...`** in a far layer shine and bloom.
- **Terrain without pictures** takes its colours and finish from the materials, by the start of their names (at least one each):
  `Soft clay` (tough 1; two are chosen per level), `Tough clay` (3), `Hanging clay` (2, never falls), `Side wall` and `Floor`
  (10, never fall), `Food cheese | peas | corn | carrot | crust | dough | sausage | icing | chip`.
- **Light**: the sun and the ambient light go into the level as they are. Lamps light only the far panel they stand in.

## ROUND 2 (2026-12-25): what the user asked for after playing. This section overrides anything below that disagrees.

The user's words: "pooping cubes - nah - i think your attack poop also needs to build up into piles that you can
climb on - only one kind of poop that clumps together and becomes hard and pushes you up (it is doing that now
but maybe slightly more quickly) - different sprite always when pooping - should make a squeezing straining
face. when you attack, the poop always needs to come from your butt - so the sprite should turn and lean over.
pooping should also boost your jumps. there should be more edible bits scattered around. scraps of food perhaps.
more enemies, and a bit harder. poop spray can be slightly more directional. can we try adding the poop stream
customization functionality? fewer harder poops vs liquidy vs wide spray vs directional great distance... i
guess the variables would be: size, mass, directionality, liquidity".

1. **No cubes.** The `poop` input, the cubes and the `cube.N` frames are gone. There is ONE kind of poop: the
   stream (`spray` input; keys K or L). `stats.cubes` is replaced by `stats.sprayed` (gut slots sprayed).
2. **The stream piles up and sets hard.** Chunks that come to rest clump, become solid poo in the grid and can be
   stood on, quickly (firm poop: within about 0.3 s of coming to rest). Spraying DOWN while standing builds a
   mound under him that lifts him: about 40 px of rise per gut slot with the default stream. This replaces the
   cube tower: the level's "build" ledge is reached on a mound, a boosted jump, or both.
3. **It comes from his butt.** While spraying he turns his back to the target and leans over, so the stream leaves
   his rear toward where he aims. Aim = the way he was facing when spray was pressed, or the stick: up, down
   and the four diagonals. While spray is held his facing is locked (he can back away or advance while
   firing). Sprites: `kengo.poop` (aiming sideways), `kengo.poopup` (aiming up or up-diagonal), `kengo.poopdown`
   (aiming down or down-diagonal: a strained squat). ALWAYS one of these three while spraying, every one with a
   squeezing, straining face. The world sets `flip` so that the butt points along the aim, and emits chunks from
   the butt's position in that frame (sprites.js reports each frame's `bx, by`: the butt, relative to the anchor,
   for the sprite facing right).
4. **It boosts jumps.** Recoil pushes him opposite to the aim. Spraying down in the air lifts him: about
   90, 170, 230, 270 px of extra height for 1, 2, 3, 4 slots in one flight with the default stream, then no
   more until he lands. Recoil grows with the stream's weight and power.
5. **The stream is customisable**: `world.stream = { size, weight, spread, runny, power }`, each 0..1, defaults in
   `consts.STREAM`; main.js changes it at any time (a panel with sliders and presets). The gut empties at the
   same rate whatever the settings (one slot lasts about 0.9 s of spraying), so every setting is a trade:
   - `size`: chunk radius from about 2.5 px (0) to 9 px (1). Same volume per second, so bigger means fewer.
   - `weight`: how heavy the poop is. Heavy drops sooner, hits harder, knocks lamps and enemies about, and gives
     more recoil. Light carries further and floats, with little recoil.
   - `spread`: 0 = a tight jet (about +-2 degrees), 1 = a wide fan (about +-38 degrees). The default (0.2) is
     tighter than round 1's spray.
   - `runny`: 0 = firm pellets that stack steeply and set at once; 1 = slurry that flows downhill, spreads flat,
     drips off edges, takes about 4 s to set, piles badly, and is SLICK: a walking enemy that steps in wet
     slurry slips and lies stunned for about 2 s (a stunned enemy does not hurt and can be squashed or shot).
   - `power`: how hard it comes out: muzzle speed from about 220 px/s (0) to 900 px/s (1). More recoil.
   - Hits: an impact is chunk mass x speed. A bubble pops on any hit. A soap or a sponge takes one solid hit
     (a big or heavy or fast chunk) or about three light ones; slurry alone does not kill, it trips.
   - `parts.wet: Float32Array` (0 = firm .. 1 = running wet), so the renderer can make slurry glisten; it falls
     to 0 as a chunk sets.
6. **Food.** More to eat everywhere: scraps of food as edible clay (`eat` layers, each food its own material:
   cheese, peas, sweetcorn, carrot, crust, sausage, a bitten doughnut...). Small, on ledges and in corners, on
   and off the route. They are how he refuels between fights.
7. **More enemies, a bit harder.** More soaps and bubbles, and two new kinds:
   - `sponge`: a hopping sponge. It hops along its ledge and, when the hero is within about 300 px, hops toward
     him, off its ledge if need be. Stomp it or hit it. Frames `sponge.0` (crouched), `sponge.1` (in the air),
     `sponge.flat`. Marker `enemy sponge` (feet on a ledge).
   - `drip`: a tap that drips bleach. Marker `enemy drip` = the mouth of the tap (under a ledge or the
     ceiling). The world draws `tap` there and lets a `drip.0` fall from it every 1.6 to 2.6 s (each tap on its
     own rhythm); a drop that hits him costs half a heart; where it lands it shows `drip.splat` briefly. A tap
     cannot be killed, but a blob of set poo on its mouth blocks it.
   - Soaps walk at about 55 px/s (was 38); bubbles drift at about 60 px/s and home from 360 px. Bleach is back
     to 1 heart a second (`consts.POOLS`). Still fair: every hit is readable, and flags still refill hearts.
8. **Level 1 changes**: food scraps (about 30); about twice the enemies, spread so that no place has more than
   three at once and the first two sections stay gentle; taps over two or three ledges; the build section must
   work with a mound or a boosted jump from what the plug gives him (4 slots), and its hint must teach it:
   "Too high to jump: hold S and K to poop a pile under you". All hints use the new keys:
   A D move, W S aim, Space jump, J eat, K poop (L also works), Tab tunes the poop, Q next recipe.
9. `consts.FRAMES` lists the new frame names. Input is now `{ x, y, jump, eat, spray }`.
10. **As built (measured):** mound 40 px per slot with the default stream (Pellets 46, Cannonballs 44, Shotgun 42,
    Fire hose 23, Slurry 7); firm poop sets 0.13 s after it stops, slurry about 3.8 s; jet lift 92 / 174 / 234 / 275 px
    for 1 to 4 slots and it barely depends on the recipe; the 200 px build takes 3 slots of mound plus a jump, or a
    2-slot boosted jump. Ranges: Fire hose 571, Shotgun 438, Pellets 322, House blend 258, Cannonballs 197, Slurry
    185 px. Soap or sponge: Cannonballs 1 hit, House blend 2, others 3, Slurry never (it trips them for 2 s). New
    event `slip`. `kengo.poop*` butt points come from `level.sprites.frames[name].bx, by`.

| file | owner |
| --- | --- |
| `level.js`, `leveldoc.js`, `level1.claycraft`, `dev/make-level.mjs`, `dev/level-*` | level agent |
| `sprites.js`, `dev/sprites-*` | sprites agent |
| `world.js`, `dev/world-*` | world agent |
| `render.js`, `dev/render-*` | render agent |

Units everywhere: level pixels, y DOWN, origin at the top-left of the level. The level is `W = 1280` wide
(exactly the view, no sideways scrolling) and `H` tall (a multiple of 4; level 1 is 3600). The view is
`VW x VH = 1280 x 720`. See `consts.js` for CELL (4), GW (320), RELIEF (40), CUBE, HERO, GUT, HEARTS, MAT, POO,
MOVE, POOLS, FRAMES. `GH = H / CELL`.

## Images

Every image is an `ImageData` (straight, non-premultiplied RGBA, row 0 at the top). Never a canvas.

- albedo: RGB = surface colour (sRGB); A = cover (0 = nothing here).
- relief: RGB = unit normal * 0.5 + 0.5 with x right, y DOWN, z toward the viewer; A = height above the
  layer's back plane, 0..1, where 1.0 = RELIEF (40) px toward the viewer. A = 0 where cover is 0.
- mat: R = rough, G = shine (spec), B = clear coat, A = subsurface, each 0..255 (clayCraft's material map).
  White glazed pieces are shiny, clay is matte: the renderer must show the difference.

## level.js   `export async function loadLevel({ url = './level1.claycraft', progress }) -> Level`

Fetches the project file, bakes it with clayCraft's renderer on its own hidden canvas, and releases that
WebGL context before resolving. `progress(fraction, label)`. Must not block the page for more than about
200 ms at a time. Budget: under about 12 s on Intel UHD graphics (say what you measured).

```
Level = {
  W: 1280, H,                          // H a multiple of 4
  name,
  far:   [ { image, parallax, scale } ],   // back to front, finished pictures: lit, blurred (depth of field), hazed.
                                           // The first is opaque; later ones have alpha. image px = world px / scale
                                           // (scale 1 or 2). Shown by sliding: image row = (screenY + cam.y * parallax) / scale,
                                           // so a far layer is lined up with the level when the camera is at the top.
  wall:  { albedo, relief, mat },      // W x H. The back wall just behind the action. LIT LIVE; receives the play
                                       // layer's shadows. Holes (alpha 0) show `far`. Slightly soft is fine.
  set:   { albedo, relief, mat },      // W x H. The fixed play-layer pieces (ledges, basins, props). LIT LIVE. Sharp.
  front: [ { image, x, y, parallax } ],    // blurred cut-outs in front of everything (finished, straight alpha).
                                           // (x, y) = level position of the image CENTRE. It sits there when the camera
                                           // is centred on it and slides faster than the level otherwise:
                                           // screen centre y = VH/2 + (y - (cam.y + VH/2)) * parallax; x does not move.
  solid: Uint8Array(GW*GH),            // 1 where the fixed set is solid (stand on it, bump into it)
  clay:  Uint8Array(GW*GH),            // material id of the EDIBLE clay at the start, 0 elsewhere. Edible clay is NOT
                                       // drawn into `set`: the renderer draws it from the world's grid.
  materials: [ null, POO, { name, skin, flesh, flesh2, tough }, ... ],   // index = material id. [1] is consts.POO.
  pools: [ { x0, x1, y0, y1, kind } ], // liquid volumes; y0 = surface. kind is a key of consts.POOLS. The basin that
                                       // holds a pool is part of `set` and `solid`; the liquid itself is drawn live.
  lamps: [ { x, y, anchor: { x, y } | null, color: [r,g,b] linear, power, radius, sprite: 'lamp' | null } ],
                                       // rest position of the glass. anchor = where its cord is fixed (straight above,
                                       // on solid); null = a fixed light with no cord (sprite null: just a glow,
                                       // e.g. daylight in the exit pipe). radius = size of the glowing part, px.
  ambient: [r,g,b] linear,
  sun: { dir: [x,y,z] unit vector from the surface toward the light, color: [r,g,b] linear, power } | null,
                                       // a weak directional fill so nothing between lamps is black
  spawn: { x, y },                     // hero feet at the start
  exit: { x, y, r },                   // touch this circle to win. The 'exit' sprite is drawn with its anchor here.
  checkpoints: [ { x, y } ],           // foot of each flag, bottom of the level first
  enemies: [ { kind: 'soap' | 'bubble', x, y } ],   // soap: feet on a ledge. bubble: its centre, in the air.
  pickups: [ { kind: 'heart', x, y } ],
  hints: [ { x0, x1, y0, y1, text } ], // main.js shows `text` while the hero's feet are inside the box
  sprites: null,                       // main.js sets this to the result of sprites.js before making the world
}
```

### How a clayCraft document becomes a Level

- **Layers** are told apart by the first word of their name (any case): `far` (the next word is the
  parallax, e.g. `far 0.35`, `far 0.6`), `wall`, `solid` (play layer, drawn in `set` and solid), `decor`
  (play layer, drawn in `set`, not solid), `eat` (edible: becomes `clay`, is not drawn), `front` (next word =
  parallax, e.g. `front 1.3`; every item becomes one cut-out), `markers` (a hidden layer). Several layers
  may share a role. Layers with other names are ignored.
- **Markers** are items in the `markers` layer, named: `spawn`, `exit`, `checkpoint`, `enemy soap`,
  `enemy bubble`, `heart`, `pool water`, `pool bleach`, `hint <text shown to the player>`. A pool or a hint
  is the bounding box of its item; the others are the centre of their item's bounds (spawn, checkpoint,
  soap: the middle of the BOTTOM edge). Write a hint for each new thing the player must do, in the place
  where they need it. Keys: A D move, W S aim, Space jump, J eat, K poop a cube, L spray.
- **Lamps** are the document's point lights. A lamp's anchor is the first solid cell straight above it within
  420 px; if there is none it is a fixed light. The `sun` is the first sun light. Ambient from `doc.render`.
- **Edible materials**: one `materials` entry per clayCraft material used in `eat` layers. skin = its colour,
  flesh = a pale version, flesh2 = its second colour or a warm tint. tough by kind: wet 0.5, clay and matte 1,
  plastic and shiny 3.
- `far` and `front` are baked lit by clayCraft with the document's lights, then blurred: more blur the
  further from the play plane. Blur in linear light so that bright things spread into soft discs.
- `wall` and `set` are read as albedo + normal + height + material and are NOT lit by the bake.
  Keep heights within 40 px or scale them so the tallest piece is just under 1.0.

`leveldoc.js` builds the level-1 document in code (`export function buildLevel() -> { doc, paint }`), and
`dev/make-level.mjs` (node) writes it as `level1.claycraft` with clayCraft's `io/project.js`. The file is
what the game loads, so that a level edited and saved in clayCraft plays without touching code.

## sprites.js   `export async function bakeSprites({ progress }) -> { atlas: { albedo, relief }, frames }`

`frames[name] = { x, y, w, h, ax, ay }`, atlas pixels = world pixels, (ax, ay) = anchor inside the frame.
Required names: `consts.FRAMES`. Sprites face RIGHT. Releases its WebGL context before resolving. Budget 4 s.
Start from the sprite half of `../live/bake.js` (Kengo, the cubes, the bulb are already there).

- `kengo.*`: the user's own character (keep him as he is in the engine test). Anchor = middle of the feet;
  body and head about 64 px tall, antlers above. New: `swim` (paddling, body level), `hurt` (flung back).
- `cube.N`: a CUBE x CUBE poo block with a margin; anchor = its centre.
- `lamp`: a mid-century enamel shade (hot pink or teal outside, white inside) over a round glowing glass,
  hanging from the top of the frame; about 70 px wide. Anchor = centre of the glass. Drawn turned with its cord.
- `soap.0`, `soap.1`, `soap.flat`: a bar of pale pink soap with little feet and a grumpy face, about 56 x 36,
  anchor = middle of the feet; two walk frames and a squashed one.
- `bubble.0`, `bubble.1`, `bubble.pop`: a glassy teal soap bubble with a small face, about 46 px; anchor = centre.
- `exit`: the mouth of a wide pipe coming down out of the ceiling, about 190 px wide, anchor = centre of the opening.
- `flag.off`, `flag.on`: a toilet-roll flag on a short pole, about 70 px tall (rolled up / unrolled and waving);
  anchor = foot of the pole.
- `heart`: a hot pink clay heart about 34 px; anchor = centre.

## world.js   `export function createWorld(level) -> World`

CPU only, no drawing except `debugDraw`. Deterministic for a given input sequence (own seeded random).
Start from `../live/world.js`: the hero, eating, the gut, cubes, loose chunks and their physics stay.

```
World = {
  step(dt, input),      // dt = 1/60. input = { x: -1|0|1, y: -1|0|1 (up = -1), jump, eat, poop, spray } held
                        // booleans; the world detects presses itself.
  pointer(x, y, down),  // mouse in LEVEL px; dragging a lamp moves it, letting go lets it swing
  cam: { x: 0, y },     // top-left of the view in level px (float). The world moves it: follow the hero, look
                        // a little ahead (up when rising), ease, clamp to 0..H-VH.
  grid:  { w: GW, h: GH, cell: CELL, mat, amt, cut: Uint8Array, version, dirty: {x0,y0,x1,y1} | null },   // as in live/
  parts: { n, max, x, y, vx, vy, r: Float32Array, mat: Uint8Array, seed: Float32Array },                  // loose chunks
  hero:  { x, y, vx, vy, face, pose, onGround, swim, gut: Uint8Array(GUT) of material ids, hearts, t },
  lamps: [ { x, y, anchor, color, power, radius, sprite } ],   // live copies of level.lamps; x, y move
  sprites: { n, max: 256, frame: Array<string>, x, y, rot, flip (1 | -1), alpha (0..1), flash (0..1, toward white): Float32Array },
                        // EVERYTHING drawn as a sprite this frame, back to front, rebuilt every step: exit, flags,
                        // pickups, cubes, enemies, lamps, hero. The renderer knows nothing else about them.
  cords: { n, max: 32, x0, y0, x1, y1: Float32Array },     // lamp cords, anchor to glass
  ripples: { n, max: 32, x, y, age (s), power (0..1): Float32Array },   // rings on a pool surface, newest last
  events: [],           // { type, x, y, v } pushed during step; main.js drains it after every step. Types:
                        // jump land bite gulp poop spray splash hurt pop squash lamp flag heart die respawn win
  hard: false,          // main.js sets it. Easy: death returns him to the last flag. Hard: death restarts the level.
  state: 'play' | 'dead' | 'won',
  time,                 // seconds of play so far (stops when won)
  stats: { live, awake, simMs, eaten, cubes, kills, deaths },
  checkpoint: int,      // index of the last flag touched, -1 = none
  restart(),            // back to the very start, IN PLACE (the same objects; grid.dirty = the whole grid, version + 1)
  debugDraw(ctx2d),     // the current VIEW as flat shapes on a 1280x720 2D canvas
  debug: { teleport(x, y), fill(n) (put n soft clay in the gut), god (bool) },
}
```

Behaviour:

- **Level bounds**: x is kept inside 0..W; falling is never deadly (there is a floor).
- **Eating**: `eat` bites what is in front of the mouth; with up or down held it bites above the head or
  below the feet, and with up + a direction it bites up and ahead. Holding eat + up + a direction must carve
  a tunnel the hero can walk up (a bot must be able to rise through 200 px of soft clay that way: test it).
  Tough clay takes `tough` times longer per bite. Eaten clay fills the gut.
- **Poop**: lays a cube under the hero, lifting him (as in live/). Cubes float in liquid.
- **Spray**: fires chunks the way he faces, or up / down with the stick. Spraying DOWN in the air pushes him
  up like a weak jet (about 60 px of extra height per gut slot); it must not replace climbing.
- **Pools**: water slows him and floats him, he can swim; bleach also costs `POOLS.bleach.hurt` hearts per
  second (in half-heart ticks is fine). Things entering a surface make a ripple and a `splash` event.
- **Lamps** hang as pendulums; the hero, cubes and chunks knock them, and the mouse can drag them.
- **Enemies**: `soap` walks back and forth along its ledge, turning at edges and walls; `bubble` drifts,
  slowly homing on the hero when he is within about 320 px. Touching one costs a heart, knocks him back and
  gives 1.5 s of safety (blink the hero's alpha). Landing on a soap from above squashes it (bounce);
  one sprayed chunk or a falling cube kills either. Not hard: slow, few, readable.
- **Checkpoints**: touching a flag sets it (`flag` event, frame `flag.on`) and refills hearts.
- **Death**: at 0 hearts `state = 'dead'`, event `die`; after 1.2 s: easy mode puts him at the last flag
  (or the spawn) with full hearts and `state = 'play'` (event `respawn`, the world as he left it);
  hard mode calls `restart()`.
- **Winning**: touching `level.exit` sets `state = 'won'`, event `win`, and the hero rises into the pipe.

## render.js   `export function createRenderer(canvas, level) -> Renderer`

WebGL2 on the given 1280 x 720 canvas. `level.sprites` is set. Start from `../live/render.js`.

```
Renderer = {
  draw(world, t),       // one finished frame of the view at world.cam (round cam.y to whole pixels).
                        // Reads world state; sets world.grid.dirty = null after using it.
  finish(),             // block until the graphics card has really finished (for honest timing)
  setQuality(q),        // 0 low, 1 medium, 2 high
  stats: { quality, gpuMs? },
}
```

Back to front: `far` layers (each sliding by its parallax), `wall` (lit live), play layer = `set` + edible clay
from the grid + chunks + sprites and cords (all relief, lit live, casting shadows on the wall and on each
other), liquid in the pools, `front` cut-outs, then the HUD (hearts out of HEARTS, the gut) from `world.hero`.

- Light: the lamps nearest the view get exact soft shadows (at least 4), the rest glow; `ambient` and `sun`
  fill; bounced light as in live/. Lamps swing, so shadows and highlights move: that is the point of the look.
  Use `mat` so glazed white ledges gleam and clay stays matte. The reference for the look is clayCraft's own
  lit view of the same document (`claycraft/index.html?open=../sketches/flushed/climb/level1.claycraft`).
- Liquid: a body of colour with depth (things under the surface show through, tinted and a little wavy),
  a bright moving surface line, highlights from the lamps, rings from `world.ripples`. Water and bleach must
  read as different liquids (`POOLS[kind].tint`).
- The level's textures are tall (1280 x 3600): keep total GPU memory reasonable (say what you use) and work
  in view space for everything that is per frame.
- Budget: 60 frames a second at medium quality on Intel UHD graphics: aim for under 9 ms a frame.
  The engine test measured 5.5 ms.

## Level 1: the brief (level agent; the others can read it to know what to expect)

Palette: neutral base (bone, putty, kraft brown, warm white glaze) with saturated mid-century accents: teal,
plum, chocolate, hot pink. The user's own test picture, which they liked parts of but said NOT to copy as a
design: a tan clay wall covered in fingerprints, ledges that are fat glossy white slabs with a teal clay top,
hot pink plastic blobs, chocolate paint that has dripped down off the ledges (clayCraft paint items), a
window cut through the wall. What they said they like: layers of 2D art rendered in a 3D way, pools of
liquid, hanging lights. They also love depth of field: several far layers going out of focus, and blurred
things in front.

The shaft has solid side walls about 40 px thick, a solid floor and a ceiling. Bottom to top, about 600 px
each, with the rules for what the hero can reach: a rise of 88 px or less between ledges he must jump
between, a gap of 150 px or less on the level (110 px when also rising), headroom of 70 px above every
ledge, ledges at least 24 px thick so they read as slabs.

1. **The basin** (bottom). Spawn on the floor at the left. A water pool sunk into the floor to wade and swim
   across, a lamp low over it. Easy ledges up the right and back to the left.
2. **The plug**. Soft plum clay right across the shaft, about 200 px thick, with a couple of solid stepping
   ledges buried in it. The only way on is to eat up through it. This teaches eating and fills the gut.
3. **The build**. A ledge about 200 px up, too high to jump: he must poop cubes to reach it (3 cubes).
   First checkpoint on it. One soap patrols the long ledge after it. Then easy zigzag ledges.
4. **The bleach**. A wide basin of bleach with three or four pink stepping stones, two bubbles drifting over
   it, lamps hanging low enough to knock. Second checkpoint before it.
5. **The taffy**. A big mass of soft plum clay with bands of tough teal taffy, a few hollow pockets (a heart
   in one, a bubble in another) and solid ledges buried in it. Third checkpoint before it.
6. **The last climb**. Staggered glossy ledges, two soaps, a bubble, lamps, and the exit pipe hanging from
   the ceiling at the top with daylight in it (a fixed light). A last ledge under the pipe.

Behind it: a wall with big windows and gaps, and through them the far layers: giant pipes, tanks, distant
ledges and lamps, dark plum and teal haze, out of focus. In front: a few blurred pipes, cables and blobs at
the edges of the picture, never over the middle of the shaft where the player needs to see.

This is a brief, not a drawing: lay it out so it looks good and plays well, check every jump against the
rules above, and report the coordinates you ended with.

## Testing

A server is already running. Never start or stop one, and never stop a program you did not start.
- `http://127.0.0.1:8377/sketches/flushed/climb/index.html?level=mock&world=stub&render=debug&manual`
  Drop a parameter to use the real module (a real module that fails to load falls back to its stand-in
  with a console warning). `mocklevel.js` also stands in for the sprites (`?sprites=mock`).
- `?manual`: no loop. In the page: `app.step(n)`, `app.press({ x: 1, eat: true })` / `app.press(null)`,
  `app.bench(n)`, `app.go('easy' | 'hard')`; `app.level`, `app.world`, `app.renderer`. `?start` skips the title.
- The test pane throttles animation while it is hidden, so always use `?manual` for measurements.
- Use ONE browser tab, open your own, and close it when you finish. If the built-in browser refuses a new
  tab ("Tab cap reached"), test in headless Chrome with a throwaway profile instead and say so.
- Pure logic (world, level layout rules) should also have a node test in `dev/`.
