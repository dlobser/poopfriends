# P(doom): the contract

A first-person poop fight for one player. Working title "P(doom)" (it lives in `js/core/catalog.js` as `TITLE`; never write the
name anywhere else). Folder `poofps/`, page `http://127.0.0.1:8377/poofps/`.

## 0. Ground rules for every agent

- **Your files only.** Section 2 says who owns what. Read anything, write only your own. If another module must change, say so in
  your report; do not edit it. Never touch other games' folders (copy a file into your own folder if you need it).
- **An original game.** It is a shooter in the school of the early 90s (fast feet, keys and doors, lifts, switches, secrets,
  no looking up or down), but everything in it is ours: the name, the places, the creatures, the weapons, the pictures, the sounds,
  the tunes, the screen layout. Do not copy any existing game's levels, creatures, weapons, status bar, fonts, sounds or music, and do
  not port anybody's source code: write from this contract. No names or jokes that point at another game.
- **The owner's words.** "extra splattery, it would be great if poo stains and drips can wind up on the walls and ground"; "all the
  weapons shoot poop"; "Make the worlds feel like miniature clay worlds, and lighter, brighter, more fun - consider 'flushed' for
  vibes"; "If you can incorporate higher quality lighting that would be great"; the pixelated look stays "so it feels like an original
  mod from the 90s"; the characters are the Poop Friends "as they are in the video studio"; one player; controllers must work as in
  every other game. The audience is trouble-making 12-year-olds: cute, fun and disgusting. Nobody dies: friends get covered in poop
  and flop down.
- **Plain ES modules, no build step, no packages.** The page must run from a plain file server. Target: Intel UHD graphics at
  60 pictures a second, and phones.
- **Never leave a module that fails to import.** Build big changes in `x.next.js` and swap when it works.
- **Test what you claim.** Node tests for logic (`node poofps/dev/<you>-test.mjs`, run from the repo root). For anything on screen, a
  headless browser through `poofps/dev/browser.mjs` (read it; the server on 8377 is already running: never start or stop it).
  `open({ prefix: '<yourmodule>-' })`, always `close()` in a `finally`. A headless page gets animation frames only if you ask
  (`open({ hz: 60 })`): prefer `?manual` and `app.step(n)`. Scripted loops must finish in under about 25 s a call.
  Look at your own pictures (the Read tool shows a JPEG) before you say something looks right.
- **The disk has 27 GB free and has filled up before.** One browser at a time; your own profile prefix; pictures as JPEG into
  `poofps/dev/shots/<yourmodule>-*.jpg` (at most twenty, small); scratch files only in the scratch folder your brief names, under
  300 MB; at the end remove your scratch files and look in `%LOCALAPPDATA%\Temp` for profile folders with your prefix and remove
  those, and only those.
- **Run heavy node tests one at a time** and leave nothing running. Many agents share this machine: timings taken under load are
  several times worse than real ones; say so when you give a number.
- **Nobody can hear or watch at speed.** Measure sound (levels, lengths, pitch); measure motion (speeds, times) in tests.
- **Never commit or push.** No `git add`, no stamping.
- **Report at the end**, in plain words: what works and how you know, what you did not check, what you had to guess, anything the
  contract got wrong, and the exact names you added (textures, frames, events). Put settled details in section 14 of this file
  ONLY by telling me; I write them in.

## 1. What it is

You are Kengo, very small, in a clay model of a public toilet block. Somebody left the seat up and it is war: every friend flings
poop at every other. Six levels (one episode), each: find the keys, open the doors, find the secrets, reach the exit switch. At the
end of a level a tally: friends covered, things found, secrets, time. Three skills: Easy, Normal, Messy.

- **Clean** (health) 100 down to 0. At 0 you are covered and flop: restart the level. **Coat** (a raincoat) soaks up half of every hit
  while it lasts.
- **Feel.** Fast: running is the default. No jump, no crouch, no looking up or down; shots find their own height when a friend is
  in line sideways. Steps up to 20 high are walked up. The view bobs. Doors and switches answer one Use button.
- **Splatter is the point.** Every shot that lands leaves a splat that stays: on walls (it drips), floors (it pools), ceilings, doors
  and lifts (it rides along). Hit friends spray droplets that land as more splats, and they get browner with every hit.
- **Look.** Chunky pixels: the picture is drawn about 240 lines high and scaled up sharp. Textures are clay (thumbed, bevelled,
  fingerprints) at 1 texel a world unit, in bright colours: more sweet shop than dungeon. Coloured lights, haze that goes to a
  light colour rather than black. Sky is a painted backdrop.

## 2. Files and owners

| Owner | Files |
|---|---|
| me | `CONTRACT.md`, `index.html`, `css/app.css`, `js/main.js`, `js/core/*`, `dev/browser.mjs` |
| MAP | `js/map/*`, `js/levels/test.js`, `dev/map-test.mjs`, `dev/check.mjs`, `dev/plan.html`, `dev/plan.mjs` |
| ART | `js/art/*`, `assets/tex/*`, `assets/things/*`, `dev/art-*` |
| CAST | `js/cast/*`, `assets/cast/*`, `dev/cast-*` |
| AUDIO | `js/audio/*`, `sounds/*` (only if recordings are copied in), `dev/audio-*` |
| RENDER | `js/render/*`, `dev/render-*` |
| SPLAT | `js/splat/*`, `dev/splat-*` |
| GAME | `js/game/*`, `dev/game-*` |
| UI | `js/ui/*`, `css/ui.css`, `dev/ui-*` |
| LEVELS | `js/levels/e1m1.js` … `e1m6.js`, `js/levels/index.js`, `dev/level-*` |

Order: MAP, ART, CAST, AUDIO first; then RENDER, SPLAT, GAME, UI; then LEVELS.

## 3. Conventions

- World units. x east, y north, z up. Angles in radians, 0 along +x, growing anticlockwise seen from above. 1 texel = 1 unit.
- Kengo: radius 16, height 60, eyes at 44 (`PLAYER` in the catalog). A doorway is 64 wide or more and 80 high or more; a comfortable corridor is 128 wide.
  A room's usual height is 128; a hall 192 to 256. One storey of stairs is steps of 8 to 16.
- Time in seconds. The game steps at a fixed 60 a second (`DT = 1/60`), however fast pictures are drawn.
- Everything random in the game takes a seeded generator (`rng(seed)` in `js/core/util.js`), so a test can be repeated.
- Light is 0 to 255 (a bright room 200, a dim one 120, a cupboard 80). The mood is bright: most rooms 160 and up.
- `js/core/catalog.js` (mine) holds every shared name and number: `TITLE`, `TEX` (texture names), `THINGS` (thing types),
  `FRIENDS` (enemies), `WEAPONS`, `AMMO`, `PICKUPS`, `KEYS`, `TINTS`, `SKILLS`, `PLAYER`. Import names from it; do not retype them.

## 4. MAP: `js/map/`

The kernel everybody stands on. Pure JavaScript, no DOM, runs in node.

### 4.1 The level kit (`js/map/build.js`)

A level is a module in `js/levels/` with `export default function build(kit)` that returns `L.done()`. Shapes are PAINTED in
order on a plane: a later shape replaces whatever it covers. So a room is one call, a pillar or a raised platform inside it is one
more call on top, and a designer can never make broken geometry. Points are `[x, y]`, polygons are lists of points (any winding,
may be concave, no self-crossing). Keep coordinates on multiples of 8.

```js
export default function build({ level }) {
  const L = level({ id: 'e1m1', title: 'Out of Order', music: 'm1', sky: 'day', par: 90 });
  const hall = L.room({ floor: 0, ceil: 128, light: 200, ftex: 'floor_check', ctex: 'ceil_plaster', wall: 'tile_white' },
    L.box(0, 0, 512, 384));                              // L.box(x, y, w, h) gives the four points
  L.solid(L.box(224, 160, 64, 64));                      // a pillar: nothing, with walls round it (wall texture of the room it stands in, or { wall })
  const dais = L.room({ ...hall.props, floor: 16, step: 'step_edge' }, L.ngon(400, 192, 48, 8)); // L.ngon(cx, cy, r, sides)
  L.door({ ...hall.props, wall: 'doortrack', face: 'door_red' }, L.box(512, 160, 16, 64), { key: 'red' });
  L.thing('player', 64, 64, { angle: 0 });
  L.thing('penguin', 300, 300, { angle: Math.PI, ambush: true, skill: 2 });
  return L.done();
}
```

- `L.room(props, poly)` paints a new sector and returns a handle `{ id, props }`. `props`: `floor, ceil, light, ftex, ctex, wall`
  (the texture of its plain walls), `step` (texture of the riser others see where its floor is higher; default `wall`), `drop`
  (texture of the face others see where its ceiling is lower; default `wall`), `tag`, `fx` (`'flicker' | 'pulse' | 'strobe'`),
  `damage` (clean lost per second while standing on its floor: muck 5, bleach 10), `secret: true`, `machine` (4.3), `same: handle`
  (paint more area of an existing sector instead of a new one; other props ignored).
- `L.solid(poly, { wall })` paints nothing (solid).
- `L.wall(a, b, { tex, part: 'all' | 'mid' | 'upper' | 'lower', side: 'both' | 'left' | 'right', xoff, yoff, peg })` dresses
  whatever finished wall pieces lie on the segment a to b (a switch plate, a poster, a door face). `side` is seen walking a to b.
- `L.line(a, b, { block, mid, act, name })` adds a line across the floor without changing the sectors: a trigger (`act`), a
  railing (`block: true`), a grate or bars you see through (`mid: 'bars'`, `block: true`).
- `L.door(props, poly, { key, stay, speed, wait, tag, by: 'use' | 'tag' })`: a sector whose ceiling rests on its floor; `props.ceil`
  is how high it opens, `props.face` the texture of the door itself (both sides). `L.lift(props, poly, { low, wait, speed, tag, by })`:
  a floor at `props.floor` that goes down to `low` and comes back.
- `L.switch(a, b, { tex, tag, once, exit, secretExit })`: a wall you press; `L.trigger(a, b, { tag, once, exit, teleport, wake })`:
  a line you walk over. `L.exitSwitch(a, b)` is `L.switch` with `tex: 'switch_exit', exit: true`.
- `L.thing(type, x, y, opts)`: `type` from `THINGS`. `opts`: `angle`, `skill` (lowest skill that has it: 1 Easy, 2 Normal, 3 Messy;
  default 1), `ambush` (deaf: wakes only when it sees you), `name` (for a teleport spot), `z` (for things that hang), anything else is kept.
- `L.done()` compiles, checks and returns the map (4.2). It throws with a clear message on: a polygon that crosses itself, no
  player, a thing in solid or without headroom, a door or lift nobody can work, an unknown texture or thing name, a tag that
  nothing answers or nothing calls.

### 4.2 The compiled map

```js
map = {
  id, title, music, sky, par,
  sectors: [{ i, floor, ceil, light,            // LIVE numbers: GAME moves them, everybody reads them
              floor0, ceil0, light0,            // as built
              ftex, ctex, tag, fx, damage, secret, found: false, machine,   // machine: see 4.3, or null
              tris: Float32Array,               // x,y, x,y, x,y … triangles of the floor, anticlockwise seen from above
              lines: [line index …], box: [x0, y0, x1, y1], near: [sector index …] }],
  lines: [{ i, x1, y1, x2, y2, dx, dy, len, nx, ny,   // (nx, ny): unit normal pointing INTO the front sector
            front: side, back: side | null,           // the front sector is on the LEFT walking from 1 to 2
            block,                                    // blocks bodies and shots even where there is a gap (a railing blocks bodies only: block: 'body')
            act: null | { on: 'use' | 'walk', tag, once, done: false, exit, secretExit, teleport, wake },
            seen: false }],                           // GAME sets it; UI draws the map from it
  // side: { sector (index), upper, mid, lower (texture names or null), xoff, yoff, peg: 'top' | 'bottom' }
  things: [{ type, x, y, angle, skill, ambush, name, z, … }],
  spots: { name: { x, y, angle } },
  stats: { friends: [n on Easy, Normal, Messy], items, secrets },
}
```

Walls, and what RENDER draws for a line seen from one side (say the front; the back is the mirror):
- One-sided (no back): `front.mid` from the front sector's floor to its ceiling. Pegged to the ceiling (`peg: 'top'`): texture row 0
  at the ceiling; `peg: 'bottom'`: the texture's bottom row at the floor. The compiler sets `'bottom'` on the walls inside a door
  or lift sector so they do not slide when it moves.
- Two-sided: `front.lower` from the front floor up to the back floor where the back floor is higher, pegged to its TOP (so a
  lift's side rides with the lift); `front.upper` from the back ceiling up to the front ceiling where the back ceiling is lower,
  pegged to its BOTTOM (so a door's face rides with the door); `front.mid`, when set, is a see-through texture in the gap, pegged
  to the top of the gap, drawn once, not repeated downwards.
- Across a wall, u runs from point 1 to point 2 for the front side (and 2 to 1 for the back), plus `xoff`; u is continuous along a
  straight run of pieces that came from one painted edge.
- The compiler fills every texture a side can ever need (also those only seen once a door opens or a lift drops), from `wall`,
  `step`, `drop`, `face` and `L.wall`.

### 4.3 Machines and triggers

A machine belongs to a sector and says what that sector does when called. Calling is by Use on one of its own walls (`by: 'use'`,
doors and some lifts) or by a tag from a switch or trigger. GAME runs them; MAP only records them.

```js
machine: { type: 'door', open: z, key: null | 'red' | 'yellow' | 'blue', stay, speed: 120, wait: 4, by }
machine: { type: 'lift', low: z, high: z, speed: 160, wait: 3, by }           // by: 'use' | 'walk' (stepping on it) | 'tag'
machine: { type: 'floor', to: z, speed: 60, by: 'tag' }                       // moves once: a wall of a closet sinking, stairs rising
machine: { type: 'ceil', to: z, speed: 60, by: 'tag' }
machine: { type: 'crusher', low: z, speed: 60, by: 'tag' }                    // ceiling goes down and up for ever; squashing costs clean
machine: { type: 'light', to: 0..255, by: 'tag' }                             // lights out, lights on
```
A trigger's `wake: tag` wakes the friends standing in sectors with that tag; `teleport: 'name'` moves whoever crossed to a spot.

### 4.4 Questions (`js/map/query.js`)

All read the LIVE heights.
- `sectorAt(map, x, y)` → sector or null (in solid).
- `trace(map, x0, y0, z0, x1, y1, z1, { bodies: false })` → the first thing a point hits on the way, or null:
  `{ t, x, y, z, kind: 'wall' | 'floor' | 'ceil', line, side: 0 | 1, part: 'mid' | 'upper' | 'lower', sector (the one the point
  was in), nx, ny, nz (unit normal, towards the start), sky: bool }`.
- `sight(map, x0, y0, z0, x1, y1, z1)` → true when nothing is in the way.
- `gap(map, line)` → `{ bottom, top }` of the opening of a two-sided line now (top <= bottom when shut).
- `linesIn(map, x0, y0, x1, y1, fn)` calls `fn(line)` once for each line whose box touches the box (a grid behind it).
- `slide(map, body, dx, dy)` → moves a body `{ x, y, z, r, h, step (how high it may step up, 20) , drop (how far it will step down,
  Infinity for Kengo and shots) }` by (dx, dy) with sliding along walls and stepping up; returns
  `{ x, y, hit: line | null, crossed: [line …] }` and leaves z alone (GAME settles z). Friends and Kengo both use it.
- `index.js` re-exports `level` (the kit), the questions, and `loadLevel(id)` (imports `../levels/<id>.js` and builds it).

### 4.5 The checker and the plan

- `node poofps/dev/check.mjs <id>`: proves by walking the sector graph (steps, headroom, doors, lifts, keys, machines called by
  reachable switches) that every key is reachable before its door, the exit is reachable, every thing is reachable or marked
  `unreachable: true` on purpose, every secret can be entered; prints counts (sectors, lines, friends a skill, ammo and clean on
  offer against what the friends need: numbers from the catalog) and any warnings (a corridor under 64 wide, a room with no light, …).
- `poofps/dev/plan.html?level=<id>` draws the level from above (floor heights as shade, doors and keys in their colours, things as
  marks, sector numbers on request `&n`), and `node poofps/dev/plan.mjs <id> [out.jpg]` saves that as a picture.
- `js/levels/test.js`: a small level that uses every feature once (each machine, each trigger, a masked line, a damage floor, a
  secret, stairs, a window, sky, a teleport, every kind of thing). The other agents test on it.

## 5. ART: `js/art/`, `assets/tex/`, `assets/things/`

Pictures baked ONCE, offline, to PNG files; the game only loads them. Make them with the clay darkroom (copy `poohorde/js/art/clay.js`
into your folder; see `poohorde/js/art/walls.js` for its seamless `.floor(...)`, and `things.js` there and in `poohockey`, `poopatrol`
for sculpted things and splats), then turn them into pixel art: sharp, a small palette (about 48 colours over everything), alpha 0
or 255 only, readable at a distance. Bright and sweet. A `dev/art-bake.*` page plus script writes the files; say how to rerun it.

- `assets/tex/walls.png` + data: every name in `TEX.walls` and `TEX.flats`. Walls are 64 or 128 wide and 64 or 128 high and repeat
  sideways (and downwards unless they are a plate, door or sign); flats are 64 x 64 and repeat both ways. Animated ones
  (`muck`, `bleach`, `water`, `switch_*` pairs, `ceil_light`) have 2 to 4 frames. Masked ones (`bars`, `grate`, `window_frame`) have holes.
  Some have a GLOW picture of the same size (lamps, screens, bleach): where it is lit it shines whatever the room's light.
- `assets/tex/sky_<name>.png`: backdrops 512 x 128 that wrap round: `day` (blue, clay clouds), `dusk`, `night`.
- `assets/things/things.png`: every name in `THINGS` that is not a friend (pickups, keys, lamps, furniture, shots in flight, puffs
  and splashes), 1 pixel = 1 world unit at the thing's natural size, feet at the bottom middle.
- `assets/things/weapons.png`: what Kengo holds, seen from behind his hands (his own clay arms: look at `cast-sheets/` and
  `poocards/js/figure`), for a 320 x 200 screen, bottom middle. For each weapon in `WEAPONS`: `idle`, `fire0` … (3 to 5 frames,
  with a frame where poop leaves it), and `up` is the idle frame slid from below (no frames needed). Our own designs (the catalog
  says what each is: bare hands, a squeezy bottle, a bucket blaster, a soft-serve gun, a toilet-roll-tube launcher, a horn, a golden toilet).
- `js/art/index.js`: `export async function loadArt()` →
  `{ tex: { name: { img, x, y, w, h, frames: [{x,y}…], fps, glow: {x,y} | null, masked } }, atlas: HTMLImageElement,
     sky: { name: img }, things: sheet, weapons: sheet }`; a `sheet` is `{ img, frames: { name: { x, y, w, h, ax, ay } }, scale }`
  (`ax, ay`: the anchor inside the frame in pixels; `scale`: world units a pixel). Add `?v=<n>` to each file's address and raise
  n when you rebake.

## 6. CAST: `js/cast/`, `assets/cast/`

The friends as sprites, baked offline from the Studio's figures (use Card Shop's stills copy, `poocards/js/figure/index.js`:
`createCamera`, `pose(who, name, t, { face, turn, mess, mood })`, `cam.still(...)`; `poocards/dev/cast-sheets.mjs` and
`dev/sheets.html` show a bake through a headless page; `turn` is 1 facing us, 0 at 76 degrees round, -1 back to us, and views on the
far side are drawn with `face: -1`, not mirrored pixels). Do not redesign anybody: they must look like themselves, only small and
pixelled (sharp edges, alpha 0 or 255, a dark rim so they read against bright walls).

- One file a friend, `assets/cast/<who>.png`, for the eight in `FRIENDS` plus `kengo`: the same pixels-per-unit for all, so
  the rabbit is small and the hippo big; a friend of size 1 about 112 pixels tall.
- Views: 8, `r0` facing the viewer, then every 45 degrees turning to the friend's left (`r2` shows its right side… say which in your
  report), `r4` its back. Moves, per view: `stand` 1 frame, `walk` 6 frames of one loop, `throw` 4 (wind, wind, release, after),
  `hurt` 1. One view only (lying poses exist side-on only): `flop` 4 frames (going down, with `mess` rising to 1) and `down` 1
  (covered, flat). For `bird`, walk is flying (wings), in the air. For the two big ones (`elephant`, `hippo`) also `stomp` 3.
- `js/cast/index.js`: `export async function loadCast()` → `{ who: sheet }` (sheet as in section 5, frames named `walk3_r2`,
  `flop1`, …) and `export function castFrame(sheet, move, f, view)` → the frame's name, where `f` is 0..1 through the move and
  `view` is the angle in radians from the friend's facing to the direction from friend to viewer.
- Show a contact sheet for two friends in your report pictures and check the feet do not slide and views do not pop.

## 7. AUDIO: `js/audio/`

Everything synthesised or from recordings already in the repo (copy them in: `poodig/sounds`, `recordings.js` in other games).
Read `poodig/js/audio` (cleanest), `poobelt/js/audio`, `poohorde/js/audio` for the house way: notes as data, instruments built into
buffers, layers that answer the game.

- `export function createAudio({ context })` → `{ unlock(), handle(events, game), music(id), setVolume('music' | 'fx', 0..1),
  pause(on), play(name, { x, y, gain }), names }`. `handle` gets each frame's events (section 9) and places them by where they are
  against `game.player` (pan, distance). `?mute` must make no sound and no context.
- **Music: new tunes**, in the family of the other Poop Friends tunes (bouncy, cheeky, hand-played feel) but driving, for a fight:
  `title`, `inter` (the tally), `m1` … `m6` (one a level, m6 the last stand), `flop` (a short sting), `clear` (a sting). Each level
  tune at least 64 bars before it loops, its own key and tempo, with a layer that joins while friends are awake near you
  (`game.heat` 0..1) and drops away when it is calm. Not a copy of any existing tune, ours or anybody's.
- **Sounds**: a wet, rude set. Each weapon's fire (7), splats by size (3) and by surface, a drip, friends' cries a friend (woken,
  throw, hurt, flop: short sung or squeaked, pitched by friend), doors, lifts, switch, key wanted, pickups, steps on tile and in
  muck, hurt, flop, secret found, exit. Report loudness and length of each.

## 8. RENDER: `js/render/`

WebGL2, all of the drawing. `export function createRenderer(canvas, { art, cast, splat })` →
`{ setMap(map), resize(), draw(scene, time), lines (picture height in pixels: 200 | 240 | 400), stats, gl }`.

- The picture is drawn small (`lines` high, width by the canvas's shape, up to 21:9) and scaled up sharp. Textures are sampled
  nearest. Field of view 90 degrees across at 4:3, wider on a wide screen, never narrower. No pitch.
- World: floors, ceilings, the three wall parts, masked mids, sky where `ctex` (or `ftex`) is `'sky'`. Heights and light come LIVE
  from `map.sectors` each frame: put them in a small data texture and have the vertex shader read it, so doors and lifts cost
  nothing to move. Pegging as in 4.2. Animated textures by time. Depth buffer for everything.
- Light: the sector's light; the classic dimming with distance, in soft bands, but fading to a light haze colour of the level's sky,
  not to black; walls shaded by which way they face; a little darkening where walls meet floor and ceiling; up to 24 coloured point
  lights (`scene.lights`) that fall on walls, floors, sprites and splats per pixel; glow pictures ignore darkness; `fx` sectors
  flicker/pulse/strobe (GAME changes `light`, you just read it).
- Sprites (`scene.sprites`): upright boards that turn to face the viewer, cut out (no blending), lit by their sector and the point
  lights, `bright` ones unlit. `cover` 0..1 paints brown over the friend through a blotchy mask that grows (same blotches for
  the same `id`). Sorted or depth-tested so they sit right among walls. `scene.drops`: small round poop dots in the air.
- Splats: draw SPLAT's triangles (section 10) after the world, with the same light, on top of their surface without flicker
  (polygon offset), their height read from the same data texture so they ride doors and lifts. If `splat` is not there yet, skip.
- On top: the weapon picture (`scene.weapon`, in 320 x 200 terms, scaled to the picture, lit by the sector Kengo stands in plus its
  own flash), a full-screen tint (`scene.tint`, for hurt, pickup, muck), then the scale-up.
- `scene` (GAME fills it, you only read):
  ```js
  { view: { x, y, z, angle, fov },
    sprites: [{ id, x, y, z, sheet: 'rabbit' | 'things' , frame: 'walk3_r2', flip, scale, cover, bright, sector }],
    drops: [{ x, y, z, size, tint }], lights: [{ x, y, z, r, g, b, radius }],
    weapon: { frame, x, y, bright } | null, tint: [r, g, b, a], haze: [r, g, b] }
  ```
- `?render=debug` draws outlines; `stats` gives draw calls, triangles, sprites, milliseconds.

## 9. GAME: `js/game/`

The rules. No DOM, runs in node. `export function createGame({ map, skill, seed, cast })` → `game`:

- `game.step(input)` advances one DT. `input = { move, strafe (−1..1), turn (radians to turn this step), fire, use, run (held = walk
  instead, running is the default), weapon (0 none, 1..7 pick that one, 'next', 'prev') }`.
- `game.player`: `{ x, y, z, angle, clean, coat, coatKind, ammo: { nuggets, scoops, logs, gas }, has: [weapon ids], weapon, keys: { red,
  yellow, blue }, power: { sauce, boots, fresh, … seconds left }, flopped }`.
- `game.friends`, `game.items`, `game.shots`: the live things (each `{ id, type, x, y, z, angle, … }`). `game.time`, `game.heat`
  (0..1, how much fight is near), `game.state`: `'play' | 'flopped' | 'done'`, `game.stats`: `{ covered, friends, items, itemsAll,
  secrets, secretsAll, time, par }`, `game.message` (the last line for the player, with `game.messageAt`).
- `game.events`: what happened this step (main clears it after everybody has looked). Each `{ type, x, y, z, … }`:
  `fire { weapon }`, `land { x, y, z, nx, ny, nz, size, tint, kind: 'wall' | 'floor' | 'ceil' | 'friend' | 'player', line, side,
  part, sector }` (a shot landed: SPLAT paints, AUDIO splats), `spray { x, y, z, vx, vy, vz, amount, tint }` (droplets to throw
  from a hit friend or a burst), `woke { who }`, `throw { who }`, `hurt { who }`, `flop { who }`, `ouch { amount, from }` (Kengo hit),
  `door { what: 'open' | 'close' | 'locked', key }`, `lift`, `switch`, `pickup { what }`, `secret`, `step { on }`, `boom`, `teleport`,
  `exit`, `flopped` (Kengo), `say { text }`.
- `game.scene`: filled every step for RENDER (section 8): sprites for friends, items, shots, puffs (friends through
  `castFrame`), lights (lamps from the map, shots in flight, muzzle flash, glowing floors near you), the weapon's frame and sway,
  tints, the view (eye height with bob and a soft step-up).
- **Feel, my numbers, tune by measuring:** top speed running about 520 units a second, walking 260; from standstill to most of it in
  about 0.25 s; stopping slide about 0.35 s; strafe as fast as forward; turning by keys 2.6 radians a second; gravity 900; falls do
  not hurt; view bob about 6 units at a run. Sliding along walls must never snag on corners or between two sectors.
- **Use**: the nearest wall within 64 in front: a switch, a door's face, a lift's side. A locked door says which key.
- **Weapons** (`WEAPONS` in the catalog has each one's ammo, rate, damage, spread, speed): everything is a poop you can SEE fly (no
  instant hits), fast ones nearly straight, lobbed ones with gravity. Shots find their own height: if a friend is within about 6
  degrees sideways of the aim and in sight, aim at its chest; else fly level. Each weapon works its own way, as the catalog says: the Squeezy's held
  squeeze, the Bucket's fan that drops and shoves, the Soft Serve's arcing stream, the Log Launcher's log that bounces, rolls and
  bursts (you too, if near; droplets; a big splat), the Honker's drifting clouds that hang and cover what stands in them, the
  Golden Toilet's glob whose landing sends a wave rolling out across the floor (a ring of splats as it goes).
- **Friends** (`FRIENDS` has each one's clean, speed, radius, height, attack): asleep until they see Kengo in front of them or hear
  a shot through open doorways (not `ambush` ones); then they come for him by walking (around obstacles by sliding and a little
  memory, opening plain doors), stop to throw when they see him, wince when hit (a chance a friend), flop when their clean runs
  out (and stay, covered, as a lump you can walk through). Friends' throws can hit each other and start a squabble between them.
  Each of the eight must behave differently enough to be told apart with the sound off (the catalog says how).
- **Pickups** by walking over; only taken when useful. Keys are kept for the level. Secrets count when a `secret` sector is entered.
- Machines and triggers as in 4.3. Splats need nothing from you but the events. Mark `line.seen` for the map as Kengo sees lines.
- `?god`, `?all` (every weapon and key) through `createGame` options `{ god, all }`.
- A bot for tests and for the level designers: `js/game/bot.js`, `export function createBot(game)` → `{ input() }` that plays a
  level to its exit with no cheating beyond `god` if asked (finds its way over the sector graph, uses doors, switches, lifts,
  fetches keys, fights what it sees). `node poofps/dev/game-bot.mjs <level> [skill]` prints whether it got out, how long it took,
  what it found.

## 10. SPLAT: `js/splat/`

What stays on the world. No GL of its own: it makes triangles and RENDER draws them.

- `export function createSplat(map, { max = 6000 })` → `{ handle(events, game), step(dt, time), verts, count, dirty: [from, to] | null,
  clean(), drops, clear(), stats }`.
- On `land`: lay a splat on that surface, sized by `size`, turned at random, CUT to the surface it is on (a wall part's rectangle;
  a floor or ceiling's triangles) and continued onto what touches it within its radius (round a corner, over a step's edge, from the
  wall down onto the floor). On walls, drips: thin runs that grow downwards for a few seconds, then stop (faster when fresh and
  big, none on ceilings: those drip DROPS that land below). On floors, a pool that spreads a little. Many hits in one place build a
  thick patch instead of a thousand layers: merge or skip what would hide under newer ones.
- On `spray`: throw `amount` droplets (`drops`: `{ x, y, z, vx, vy, vz, size, tint }`, gravity, `trace` against the map) that make
  small splats where they land. Kengo running through a fresh pool leaves a few prints that fade out along his way.
- Vertex layout, 16 floats a vertex, plain triangles, in `verts` (a ring: when full, the oldest go):
  `x, y, zoff, ref, u, v, seed, born, kind, size, tint, lightSector, nx, ny, nz, grow`.
  `ref` = `sector index * 4 + how`, how: 0 `zoff` is the height itself, 1 above that sector's floor, 2 below that sector's
  ceiling (so a splat on a lift or a door face moves with it). `u, v` 0..1 over the splat's square; `kind` 0 splat, 1 wall splat
  with drips, 2 pool, 3 print; `born` in game seconds; `grow` how long its growing lasts; `tint` an index into `TINTS`.
- `js/splat/glsl.js`: `export const SPLAT_GLSL`, GLSL ES 3.0 source of
  `vec4 splatColor(vec2 uv, float seed, float kind, float age, float grow, vec3 tint)` → colour and alpha (alpha 0 or 1 in the end:
  pixels, not blur) BEFORE lighting, with shape, thickness shading, a wet highlight while fresh, drip runs that lengthen with age.
  RENDER calls it in its splat shader and lights the result. Self-contained (no textures, no uniforms of its own).
- Budget: a fight may make 50 lands and 300 droplets a second for a short while; `handle` plus `step` under 1.5 ms on average.
  `node poofps/dev/splat-test.mjs` proves: no triangle outside its surface, none floating past an edge, ring reuse, the drip ends.

## 11. UI: `js/ui/`, `css/ui.css`

Screens, the on-screen numbers, and every way of steering. Use the site's clay kit (`/menu/CLAY-UI.md`, classes `pf-*`; copy the
structure of `poodig/js/ui`) and the shared controller helper (`/menu/PAD.md`).

- `export function createUI(app)` → `{ show(screen), input(), handle(events, game), draw(game, time), resize() }`. Screens:
  `loading`, `title` (with `pfClay.home()` top left, the name from `TITLE`, Play, Levels, How to play, Settings), `skill`, `levels`
  (those reached), `how`, `settings` (Music, Effects, then: Picture chunky/fine, Look speed, Turn with mouse on/off, Always run,
  Screen shake, Full screen), `pause` (Resume, Restart, Settings, How to play, Quit to title), `tally` (friends covered, things,
  secrets, time against par; Next), `flopped` (Try again), `end` (after the sixth).
- `input()` returns section 9's `input` for this step from whatever is in use:
  - Keyboard and mouse: WASD or arrows (arrows left/right turn), mouse turns (pointer lock, asked on a click into the game; Esc
    frees it and pauses), left button or Ctrl fires, E or Space uses, Shift walks, 1 to 7 and the wheel change weapon, Tab the map.
  - Controller, through `pfPad.setup({ stick })`: left stick moves, right stick turns (with a curve and the Look speed), fire on
    RT AND on a face button AND on R1 (no trigger-only action: some pads send no triggers), use on A/Cross and L1, weapons on the
    d-pad left/right and Y, map on Select, Start pauses. Menus by the helper. A button held when a menu closes must not fire.
  - Touch (phones, held sideways or upright): a left thumb stick to move, drag on the right half to turn, big Fire and Use
    buttons, a weapon strip, a pause button.
- On the picture: a low bar of our own design (not a copy of any game's): Clean as a bar of soap that wears down and a number,
  Coat, the weapon's ammo, the three keys, Kengo's face (from his cast sheet or a Studio still) getting messier as clean drops and
  looking at where he was hit from; messages at the top; a flash of the pickup's name. Pixel lettering to match the picture
  (draw the bar at the picture's resolution: ask RENDER's `lines`). The map (Tab) draws `seen` lines from above with Kengo's arrow.
- Save in `localStorage['poofps.save']`: settings, the furthest level, best times.

## 12. LEVELS: `js/levels/`

Six levels, ours, made with the kit (4.1) and proved by the checker and the bot. `js/levels/index.js` exports `LEVELS`
(`[{ id, title, blurb }]` in order). Each is a place in the toilet block, bright and silly, a clay model of itself:
1 `e1m1` Out of Order (staff toilets: teaches doors, a key, a switch, one secret; few friends),
2 `e1m2` Boiler Room (pipes, catwalks over muck, lifts), 3 `e1m3` Spin Cycle (the laundry: big machines, a conveyor feel, an
ambush), 4 `e1m4` The Kitchen (counters as high ground, a cold store, three keys), 5 `e1m5` Sewer Works (channels of muck, bleach
pools, bridges you raise), 6 `e1m6` The Throne Room (an arena round a golden toilet; the hippo).
What makes a level good in this school: loops that bring you back to a locked door with its key; seeing a place before you can
reach it; changes of height and light; ambushes that open behind you after a pickup; secrets hinted by an odd texture or a
crack of light; ammo a little short on Messy, plenty on Easy. 4 to 10 minutes a level. Every level must pass `check.mjs` and be
finished by the bot on all three skills, and its designer must have looked at the plan picture and at least eight first-person
pictures of it.

## 13. main (`js/main.js`, mine)

`window.app`: `{ screen, game, map, settings, ui, audio, renderer, splat, start(levelIndex, skill), restart(), next(), quit(),
pause(on), step(n) (n game steps and one picture, for tests), shot() }`. Address options: `?manual` (no clock: only `app.step`),
`?level=<id>` (straight into a level), `?skill=1..3`, `?mute`, `?fresh` (no save), `?god`, `?all`, `?pos=x,y,angle`, `?bot`
(the bot plays), `?render=debug`, `?lines=200|240|400`. A module that is not there yet is skipped with a line in the console, so
every agent can run the page with what exists.

## 14. Settled while building

(mine to write)

- **main is written** (`js/main.js`). What it calls, exactly:
  - `M.map.loadLevel(id)` → map (a promise). `js/levels/index.js` `LEVELS`; until it exists the only level is `test`.
  - `createRenderer(canvas, { art, cast, lines, debug })` (no splat here), then for each level `renderer.setMap(map, splat)`
    (`splat` may be null), each picture `renderer.draw(scene, gameTime)` with `scene.drops` set from `splat.drops`, and
    `renderer.resize()` when the window changes.
  - `createGame({ map, skill, seed, cast, god, all })`; each step `game.step(input)`, then `audio.handle(ev, game)`,
    `splat.handle(ev, game)`, `ui.handle(ev, game)`, `splat.step(DT, game.time)`, then main empties `game.events`.
  - `createSplat(map, {})` once a level. `createBot(game)` from `js/game/bot.js` when the address has `?bot`.
  - `createAudio({})`, not at all with `?mute`; `audio.music(map.music)` at a level's start, `'inter'` at the tally, `'flop'` when
    Kengo flops, `'title'` on the title; `audio.pause(on)`.
  - `createUI(app)`; `ui.show(screen)`, `ui.input()` once a step, `ui.draw(game, time)` once a picture, `ui.resize()`.
    The UI calls `app.start(levelIndex, skill)`, `app.restart()`, `app.next()`, `app.quit()`, `app.pause(on)`.
  - Saving is main's: `app.save = { settings: { music, fx, lines, look, mouse, run, shake }, reached, best: { levelId: seconds } }`
    and `app.store()` writes it. The UI changes `app.save.settings` and calls `app.store()`; it does not touch localStorage.
  - With no UI module the page goes straight into `?level=` (or `test`) with plain keys: WASD / arrows, F or Ctrl fires, Space or E
    uses, 1 to 7 weapons; and a line of text for the numbers.
  - The page's elements: `#stage > canvas#view, #ui`. The UI builds everything else inside `#ui`.

- **CAST is built.** `js/cast/index.js`: `loadCast()`, `castFrame(sheet, move, f, view)`, and `castSheets()` (the same sheets at
  once, without pictures: GAME and node tests use this one). Views: `round(view / 45 degrees) & 7`; r0 front, r1 to r3 the viewer is
  on the friend's LEFT, r4 behind, r5 to r7 on its RIGHT. RENDER must not flip anything. Frames: `stand_rN`, `walk0..5_rN`,
  `throw0..3_rN` (the poop leaves at `throw2`), `hurt_rN`, `flop0..3`, `down`; elephant and hippo also `stomp0..2_rN`; kengo has
  `stand_r0`, `hurt_r0`, `flop0..3`, `down` and `face_<ahead|left|right|wince|grin>_<0..4>` (at most 32 x 32). `walk` loops, the
  others stop on their last frame; a move a friend lacks gives its `stand`. Each sheet's `scale` (units a pixel) makes the top of the
  head equal `FRIENDS[who].h`; ears and horns stick up above that. One walk loop covers about 1.0 x h (the rabbit's hop 0.83 x h, the
  penguin's waddle 0.57 x h): GAME times the walk by distance covered, so feet do not skate. The rabbit's hop and the bird's
  flying are already in the pictures (the bird's walk, throw and hurt are drawn in the air above the anchor: do not lift them again;
  its stand and flop are on the ground). `throw` is each friend's own attack (rabbit a slap, wombat a head butt: use it for the
  charge, elephant the trunk: hold `throw2` while it sprays). Flops fall to the picture's left.

- **UI is built** (`js/ui`). What the others must know:
  - `app.ui.barLines`: how many of the picture's lines the bar covers (32 of 240; a live getter, read it every picture). RENDER
    lifts the weapon picture by that much.
  - `renderer.lines` must be settable: Settings does `renderer.lines = 240 or 400; renderer.resize()`.
  - The UI shakes `#view` with a CSS `transform`: RENDER must not set one on the canvas.
  - GAME: `ouch.from` is `{ x, y }` (where the poop came from) so Kengo's face looks that way; `game.messageAt` is in game
    seconds; picking up `plan` sets `seen` on every line (secret exits excepted).
  - `app.screen` also takes `skill`, `levels`, `how`, `settings` (the UI sets them). main now un-pauses the sound itself in
    `start()` and `quit()`.
  - Controls as built: keys WASD / arrows, mouse turns (pointer lock), left button or F or Ctrl fires, E or Space uses, 1 to 7 and
    the wheel and Q change weapon, Shift walks, Tab or M the map, Esc or P pauses. Controller: left stick moves, right stick turns,
    RT / RB / X fire, A / LB use, Y and d-pad right next weapon, d-pad left previous, Select or d-pad up the map, Start pauses.

- **AUDIO is built** (`js/audio`, eight recordings in `sounds/`). For GAME and main:
  - The `exit` event starts the `clear` sting and `flopped` starts `flop` by themselves; `music('inter')` waits for `clear`.
    A level that ends without an `exit` event (the hippo flopping) needs `music('clear')` first: GAME always sends `exit` when the
    level is done, whatever ended it.
  - Extra event fields it understands: `fire { weapon, charged: true }` (the Squeezy's fat squirt), events `empty` (fire with no
    ammo) and `swap` (weapon changed), `id` on friends' events (`woke`, `throw`, `hurt`, `flop` carry `who` AND `id`),
    `step { on: <floor texture name> }`, `ouch { from: { x, y } }`. `game.map` (the map) lets splats on doors sound like wood:
    GAME sets `game.map`.
  - Menu sounds for the UI: `audio.play('click' | 'move' | 'back' | 'start')`.
  - A page to listen to everything: `/poofps/dev/audio-page.html`.

- **MAP is built** (`js/map`). `index.js` exports `level, loadLevel, sectorAt, trace, sight, gap, linesIn, slide, stand`;
  `check.js` exports `checkMap(map)`. Read `js/map/query.js`'s comments before using them. What differs from sections 4.1 to 4.5:
  - **Wall texture columns: use `side.u1` and `side.u2`** (the finished texture column at the line's point 1 and point 2 for that
    side, `xoff` already in them), so signs read the right way round. Ignore 4.2's sentence about u running from point 1 to 2.
  - Lift walls are pegged `'top'`; door, moving-ceiling and crusher walls `'bottom'`.
  - Sky: a wall texture may be `'sky'` (between two sky ceilings the `upper` is `'sky'`): RENDER draws sky there; `trace` says
    `sky: true` (a shot that lands on sky vanishes without a splat).
  - `trace` returns line and sector OBJECTS; `side.sector`, `sector.lines`, `sector.near` are indexes. `trace` is stopped by
    `block: true`; with `{ bodies: true }` railings (`block: 'body'`) stop it too. `sight(..., { shots: true })` counts bars as
    in the way; plain `sight` looks through them.
  - `slide` also returns `z` (the highest step climbed on the way). GAME settles a body's height with
    `stand(map, x, y, r, z, step, h)` → `{ floor, ceil }` (the highest floor and lowest ceiling the round body touches), not with the
    floor under its middle. A finite `drop` makes a higher ledge a wall from both sides; the flying bird gets `Infinity`.
  - A door must not shut on a body: GAME checks before closing and opens again.
  - A trigger or switch cut into several pieces shares ONE `act` object (`done` applies to all): do not clone it.
  - `map.spots` holds teleport spots (they are not in `things`). `map.stats.friends` is cumulative by skill.
  - Added fields: `map.warnings`, `map.grid`, `sector.at` (where in the level file), `line.name`, `side.u1`, `side.u2`.
  - `L.done({ loose: true })` for tests. The level crib is in section 15.

## 15. How to write a level (MAP's crib)

```
1  export default function build({ level }) { const L = level({ id, title, music: 'm1', sky: 'day', par: 120 }); ... return L.done(); }
2  Paint big to small: a later shape replaces what it covers. Coordinates on multiples of 8.
3  const hall = L.room({ floor: 0, ceil: 128, light: 200, ftex, ctex, wall }, L.box(x, y, w, h));
4  Inside it: L.room({ ...hall.props, floor: 16, step: 'step_edge' }, L.ngon(cx, cy, r, 8));  pillar: L.solid(poly, { wall })
5  Leave 32 of solid between rooms. Doorway: L.room(frame, L.box(512, 160, 32, 64)), then the door, 16 thick, on top:
6  L.door({ ...frame, face: 'door_red' }, L.box(520, 160, 16, 64), { key: 'red' });   frame.ceil (96) is how high it opens
7  Stairs: a loop of rooms 32 deep, each 16 higher. Over 20 is a ledge: down only.
8  L.lift({ ...props, floor: 64, step: 'lift_side' }, poly, { low: 0 });   by: 'walk' cannot be called from below
9  Tag machines: L.room({ ..., tag: 'x', machine: { type: 'floor', to: 0 } }, poly)   also ceil, crusher, light
10 Closet: floor = the room's ceiling height, sinks to 0. Shutter: ceil = floor, rises. Rising stairs: type 'floor'
11 One tag may work many sectors at once. A sector has one tag and one machine.
12 L.switch([x, y], [x, y], { tag, once }): both ends on a wall, 64 apart; it cuts the wall for you
13 L.exitSwitch(a, b);   secret exit: L.switch(a, b, { tex: 'switch_exit', secretExit: true })
14 L.trigger(a, b, { tag, wake, teleport, exit, once }): right across the floor, wall to wall
15 L.line(a, b, { mid: 'bars', block: true }) stops shots;  { block: 'body' } is a railing you shoot over
16 L.wall(a, b, { tex: 'poster_wash' }) dresses a wall;  side: 'left' | 'right' as you walk a to b
17 Secret: secret: true on the room, behind L.door(..., { stay: true }) whose face is an odd wall texture
18 L.thing('penguin', x, y, { angle, skill: 2, ambush: true });  behind bars on purpose: unreachable: true;  spot: L.thing('spot', x, y, { name })
19 node poofps/dev/check.mjs <id> until nothing is WRONG ("no way out" = a pit without stairs); read each "look"
20 node poofps/dev/plan.mjs <id> [out.jpg] [--n] [--only=x,y,w,h], then look at it.  js/levels/test.js has one of everything
```

- **ART is built** (`js/art`, `assets/tex`, `assets/things`). `loadArt()` as in section 5; `data.js` is generated.
  - Weapon frames: `<key>_idle`, `<key>_fire0..n` (last fire frame: mitts, softserve, logger `fire3`; squeezy, horn `fire2`;
    bucket, throne `fire4`); the Squeezy's held squeeze has `squeezy_charge0..1` (while holding) and `squeezy_fat0..2` (the
    fat squirt). The anchor is the bottom middle of the 320 x 200 screen; pictures run about 18 pixels below the edge, so sway and
    bob stay under that.
  - Things: hanging ones (`lamp_hang`, the bulbs, `pipe_drip`) are anchored at their TOP (draw from the ceiling down); shots,
    clouds, splashes and puffs are anchored in their MIDDLE; everything else at the feet. Extra frames: `splash_green0..3`,
    `splash_gold0..3`, `spark`.
  - Textures: plain walls mostly 128 x 128; furniture, doors, signs and switches 64 x 128; flats and small panels 64 x 64. Each
    has `glow` and `glows` (one rectangle a frame) when it shines. One more wall: `tile_crack` (white tile with a glowing crack: a
    hint at a secret).
  - For level designers: signs, switches, posters, the clock and `lamp_wall` sit on a `tile_white` ground at eye height and repeat
    every 128 upwards: put them on wall pieces 128 high (or the picture shows twice) and in white-tiled places. `sewer_slime`,
    `curtain_red`, `boiler`, `throne_wall`, furniture and doors are made for one height: do not stack them.
  - Rebake: `node poofps/dev/art-bake.mjs` (about 35 s); sheet to look at: `/poofps/dev/art-sheet.html?view=walls|flats|things|weapons|sky|glow`.

- **SPLAT is built** (`js/splat`). Section 10's layout stands, with: `how` 2 means z = ceiling minus `zoff`; `size` is the square's
  side (about 1.7 times the event's `size`); `seed`'s whole part is the shape and its fraction the square's size / 512 (pass it on
  untouched); `v` runs below 0 on kind 1 (the drips); for kind 3 `grow` is how much is left on the sole; `count` and `dirty`
  `[from, to)` are in vertices, `max` (default 12,000) in triangles; the buffer is always oldest first from 0 (not a wrapping ring):
  draw 0 to `count` in order, depth writing off, polygon offset on. It reads `land` (kinds `friend` and `player` paint nothing),
  `spray`, `teleport`, and `game.time`, `game.player`. Every land throws 3 to 10 droplets of its own; muck dirties Kengo's feet.
  Look at it: `node poofps/dev/splat-look.mjs real`.

- **RENDER is built** (`js/render`). What it settled:
  - `scene.weapon.x, y` are screen places on 320 x 200 with y down, at rest (160, 200): GAME's convention stands.
  - A sprite's `scale` is world units a pixel, final (0 or missing: the sheet's own). Optional `tint` on a sprite colours its cover.
  - See-through `mid` textures from `L.line` stand on the floor (`peg: 'bottom'`; the kit now sets it), so bars and railings do not
    float.
  - Plates (`switch_*`, `sign_*`, `poster_*`, `clock`, `lamp_wall`) are drawn once, standing on the floor, with plain tile rows above.
  - Changing a switch is `side.mid = 'switch_on'`: texture names are read live. Missing pictures show a magenta checker and are
    listed in `renderer.stats.missing`.
  - Lamps do not shine through solid walls or shut doors. `renderer.pixels(raw)` reads the picture back for tests.
  - Cost on this machine's Intel UHD at 1920 x 1080: about 2 ms of GPU for a busy scene at 240 lines, 10 draw calls; no culling needed
    up to 369 sectors.

- **GAME is built** (`js/game`, with `bot.js`). Its events and `scene` are as sections 8 and 9 say, plus: `empty`, `swap`,
  `stomp { who, id, radius }`, `boom { radius, tint }`, `lift { what: down | up | floor | ceil | crusher, sector }`,
  `door { what, key, sector }` (`key: null` with `locked`: only a switch opens it), `switch { line, side }`, `exit { secret }`,
  `teleport { end: from | to }`, `spray { …, all }` (in every direction). Settled in play: Kengo starts with the Mitts, the Squeezy and
  50 nuggets; he takes half of his own logs' and potties' bursts; muck, bleach and crushers ignore the coat; live friends block him
  (the bird does not), covered ones do not; a thing may carry `say: 'text'`, spoken when it is picked up; switches that work a lift
  or a timed door click back after 1.2 s; friends rest 1.35 / 1 / 0.72 times as long between throws on Easy / Normal / Messy.
- **For level designers.** `node poofps/dev/game-bot.mjs <id> [1|2|3|all] [--god] [--seed=n] [--log]` plays a level and says whether
  it got out (exit code 1 if not); run several seeds. `node poofps/dev/level-shot.mjs <id> <x,y,degrees> … [--out=] [--steps=]`
  saves first-person pictures from places you name (0 degrees looks east, 90 north). `?level=<id>` opens any level by name.
  `js/levels/index.js` (mine) lists the six.

- **After the levels (2027-01-01).** Kengo starts with the Mitts and the Squeezy in hand and 50 nuggets. Friends find him by routes
  (`js/game/routes.js`: a net of places for each size of friend; plain doors yes; lifts, locked doors, ledges and secret doors no).
  Noise floods over connected PIECES of sectors (`js/game/pieces.js`), so a doorway built as the crib teaches no longer leaks through
  its shut door; sound still passes a window line. The weapon picture is lifted by HALF the bar (`js/render/index.js`). A page that
  cannot fetch one of its modules tries again, then reloads itself (twice at most): the local server refuses files when many
  browsers load at once. `dev/level-shot.mjs` loads the page once, restarts the level for each place, and takes `@thing` or
  `@thing#2` as a place (stands near it, looking at it); `app.place(x, y, angle)` is what it uses. `dev/game-shots.mjs [level]
  [skill]` watches a bot play in the page. Known and left: the bot cannot press a switch in a niche under 24 deep, gives up when a
  door worked only from its far side is the shortest way, and will not cross trigger lines while fighting; the checker counts a
  bridge as both up and down, and does not know a running player crosses a gap of about 110.

## 20. 1 v 1: `js/duel/`, `js/ui/duel.js`, `js/ui/hands.js`, `js/levels/a1..a4.js`

Asked for by the owner: "a split screen 1v1 mode with arena like levels ... fairly small but big enough to run and hide with powerups and ammo that regenerate". The rule of section 0 holds here too: the kind of play is free to use, every arena, name, number and picture is our own.

**What it is.** Two friends, one screen, first to 5, 10 or 15 floppings or the most after 3, 5 or 10 minutes. Level when the time is up: the next flopping wins, a draw after a minute without one. Whoever flops comes back after 2 s, clean, at a place far from the other one and out of his sight, with 1.2 s during which nothing sticks (throwing ends it). "You and the computer" is the same match on the whole screen.

**One engine, two players.** `createDuel({ map, seed, cast, who, to, minutes, near })` gives a `g` like `createGame`'s. What belongs to one player (`player`, `hold`, `scene`, `message`, what he has seen) lives on `g.seats[i]`; `g.player` and the rest are windows on the seat whose turn it is, and `g.as(i, f)` gives seat i the turn. The parts of `js/game` are used as they are. Where the rules differ they ask `g.duel`, which the one-player game does not have: `player.soil`, `friends.cover`, `shots` (whose burst), `machines` (nobody walks a lift awake), `weapons.findAim`, `pickups`, `scene`, `bodies.standing`. **Anything new in those files must keep both paths**; `dev/game-bot.mjs e1mN all` must give the same numbers to the step as before.
Events carry `seat`: 0, 1, or -1 for both. New ones: `back` (a thing is there again), `hitting` (your poop got him), `score { by, of, own, run }`, `last`, `over { by }`, `go`.

**Numbers**: all in `duel/rules.js` (times until things are back, lengths of the powers, what a poop takes off, the Golden Toilet at half of that).

**Plates.** Every thing lies on a plate with eight lamps round its edge; they light one by one and all blink just before it is back. Two powers of this mode: roller skates (1.35 times as fast, 16 s), a cloud of steam (the other one sees you only when you throw or are hit, 14 s). Their pictures and the plates were added under the sheet with `dev/art-add.mjs`, without a full bake: the other pictures are the same to the pixel.

**Arenas.** `level({ ..., arena: true })`; `arena-kit.js` writes everything twice, the second time turned half round, so neither side is better. The checker knows them: no way out needed, every place must lead back to the start, at least four `spawn...` spots, none of which sees all the others. Lifts only by Use. Two secrets in each. `ARENAS` in `levels/index.js` lists them; a new one needs a small picture too: `node dev/duel-pics.mjs a5 --set`.

**Hands.** Two controllers: one each. One: the keyboard and mouse, and the controller. None, or fewer than two on a phone: the setup says what is missing. Two on one keyboard was left out: turning with keys alone against somebody with the other half of the same keyboard is no fun. The mouse belongs to the keyboard's player alone. Any controller pauses and steers the menus.

**Picture.** `renderer.split`, `drawTwo(a, b)`: one pair of buffers of the size of a half, used twice. Beside each other when the window is wide, above each other when it is tall (then 180 lines each). Every half has its own `createHud(app, { two })`.

**Tools.** `dev/duel-bot.mjs all 8` (computer players, numbers), `dev/duel-test.mjs` (the page, made-up controllers), `dev/duel-pics.mjs` (pictures, frame times), `dev/plan.mjs` (from above). `?duel=a2,3&who=cow,bird` shows two computer players on a split screen; `&one` only the first one's view.

**What would help later** (not done: optimising waits for the end): each view goes through all sectors and lights again, and sends the sector texture twice a picture; sprites are sorted per view; `drawTwo` could share the animated textures' check; the computer player's net of places takes 0.1 to 0.7 s to make when a match starts (it could be baked with the level).
