# Stall Wars: contract

A turn-based artillery duel for two on one screen (or one against the computer). Each friend shoots poo out of a toilet stall with a slingshot,
over a clay landscape that can be dug away, at the other one's stall. Turns, wind, planks that fly about, best of a few rounds.
Folder `poowars/`, page `/poowars/`. Plain ES modules, no build, no libraries, WebGL2.

## 0. Why, and what it came from
The owner, 2026-12-29: "if this is going to be worth a steam purchase I think it's going to need more like 20 mini two player games for couch co-op or
online, maybe via steam share however that works." This is one of the first three. The design (name, stalls, everything below) is the main session's
and the builder's, not the owner's.
It is a copy of `angrypoop/` (the first Angry Poop, frozen) with its buried "Poo Wars" mode made into a game of its own. The solo campaign and Take
Turns are gone: their levels, level map, screens, songs, scoring by toilets. NEVER import from another game's folder: copy, and say where from.
The menus follow `poodrain/js/ui/` and the kit in `/menu/CLAY-UI.md`; controllers follow `/menu/PAD.md`.

### 0.1 Rules that outrank the rest
- HEAT (the owner about another game: "my phone got hotter than i wanted to"). Title, menus, pause, the upgrade cards and a settled result draw nothing at
  all. The loop runs only while something moves and draws at most 60 pictures a second on any screen. While somebody only thinks (`aim`, no pull, nothing
  touched for a second) it draws IDLE_FPS (12) a second. No CSS animation that never ends.
- Original: no names, art, maps or weapons taken from an existing game.
- The characters are work in progress: do not redesign them.
- `?mute` on every test page.

## 1. Modules (`js/<name>/index.js`)
| module | what | from |
|---|---|---|
| `core/catalog.js` | every number and name; `VIEW` is live (1600 x 900 lying, 900 x 1035..2000 upright) | angrypoop, trimmed; `door` material, `panel` and `beam` shapes, `WARS`, `CPUS`, `LANDS` new |
| `phys/` | rigid bodies, 120 Hz, deterministic | unchanged |
| `game/` | the rules. No DOM, runs under node. `world.js` sling, camera, input, drawing; `wars.js` turns, rounds, clock, cards; `warsim.js` two people with health, digging, stalls; `sim.js` what moves and breaks; `cpu.js`; `terrain.js`; `fx.js`; `draw.js`; `rules.js` | angrypoop |
| `levels/` | `warsMap(seed, land?, theme?)`: seven landscapes, two stalls; `check.js` | `wars.js` new shapes |
| `art/`, `figure/`, `render/`, `audio/` | sculpted sprites, live figures, the picture, the sound | angrypoop, trimmed |
| `ui/` | screens in the clay kit, HUD, overlay | new; dom.js and the flow from poodrain |
| `js/pad.js` | the shot with a controller | angrypoop, turns by controller |
| `js/main.js` | boot, save, `window.app`, the frame loop | angrypoop |

## 2. A match
`app.start({ wins, cards, players: [{ animal, name, cpu }, ...], land, seed, clock })`
- `wins`: rounds needed (1..3). `cards`: experience and upgrade cards. "Quick duel" is `{ wins: 1, cards: false }`, "Full match" `{ wins: 2 or 3, cards: true }`.
- `cpu`: 0 a person, 1 Sleepy, 2 Steady, 3 Sharp. `clock`: seconds for a shot, 0 for none (default: the setting, 30).
- `land`: one of `LAND_IDS`, or left out: the seed picks. Same seed and the same shots give the same match.
The seed tosses for who starts round 1; after that the loser of the last round. A drawn round counts for nobody and is played again, at most DRAWS (3) times.

Phases (`world.state.phase`): `intro` (a look at the other side) | `cards` (pick one of three) | `walk` (he sits down and loads) | `aim` | `pull` | `flight` |
`settle` | `over`. Between rounds the phase is `settle` with `state.between > 0` (the round card).
Caps, so that nobody waits: a poo flies at most WARS.airMax s, then goes off where it is; the rubble gets at most WARS.settleMax s after the last bang, then the next
turn begins while it rolls on (it cannot hurt anybody any more). The shot clock counts in `aim` and `pull`: at zero a real pull is let go, otherwise the turn is
lost ("Too slow").

`world.state`: phase, turn, shot, shooter, hp[2], xp[2], rank[2], perks[2], held[2] (snacks), fed, cards, wind, round, rounds[2], wins, useCards, walkLeft, clock (seconds left, or -1),
between, lastWin, winner, done, trick { ready, left }, canSkip, look, stalls[2] (0..1, how much still stands).
Events: angrypoop's, less the solo ones, plus `timeout { player }` and `river` (something fell in the water).

## 3. Damage
A shot bursts on what it hits: ground, a plank, a person (not a toilet: that is a bowl). Direct hit 38, blast 30 falling to 0 at 110 units, crater 46, all times the cards; in a quick duel (no cards to grow with) people are hurt WARS.quick (1.7) times as much.
- **Cover.** A plank between the bang and a person leaves WARS.cover of the blast. That is what a stall is for.
- **Own stall.** A shot goes past the planks of the shooter's own stall, their toilet and anything loose that fell on them until it has left the stall: nobody is ever shut in. After that everything counts, themselves too.
- A falling plank hurts a little (up to 16). A plop in any toilet heals 25, once each round.
- Off the bottom (the river, a hole dug through) is out.

## 4. Stalls
Two walls of two `panel`s stood on end, a `beam` across, two boxes on top, a toilet inside. Blocks carry `stall: 0 | 1`; collision categories STALL and STALL2.
Painted wood (`door`), tinted in the colour of the player. The planks are nailed: `static` bodies until a push of more than TEAR (330 units/s), 25 damage at once, or the loss of what they
stand on tears them off (`unnail` in warsim.js); from then on they are loose blocks like any other. (Loose from the start, they fell down by themselves within a turn or two.)
Experience: 7 for a plank of the other one's stall broken, 40 for a plop, 15 for a snack, damage done. Levels at WARS.xp. Both stalls are always the same. They stand again each round, and so does the ground.

## 5. Landscapes (`LANDS` in the catalog)
valley, hill, cheeks (two hills), cliffs, islands (a river below), tunnel (really a hill that hangs over a level passage: over it or under it), towers. Both spawns are level, 1700 to 2150 units apart. `warsMap` throws a map away that
`check` finds fault with and tries the next.

Seven more since 2027-01-01 (the owner: "needs some more levels, some of which can have more destructable obstacles between the players"), in `js/levels/places.js`, each
with a theme of its own (`LANDS[..].theme`; the first seven stand in any of `SHARED_THEMES`) and a backdrop in `js/art/rooms2.js`:
depot (racks, walls of boxes, heaps of tubes that roll), site (a hill with a gantry, loads on hooks, two scaffolds), fair (three stages, crates on balloons), snow (a slope to a deep crack,
ice walls), hothouse (steps, glass posts, pots), desert (rocks at different heights, one like a mushroom), pier (a wooden pier over water, `L.river`: fall in and you are out).
- **Nailed carpentry**: any block may have `nail: true` and `on: [indices]` (`Builder.nail`, `storey` in places.js), as the stalls do: it stands still until something strong knocks it off or what it is
  nailed to goes, and then all it carried comes down. Without `on` it goes when the ground under it goes.
- **Hooks**: a `balloon` gadget with `of: <block index>` is a hook under that block (`Builder.hook`): no shot pops it, it lets go when the block does.
- `check` leaves nailed blocks with `on` alone when it asks what holds a thing up. In a level with a river anybody more than 40 under its surface is out.
- All of it is mirrored about the middle, near enough, so that neither side is better off.

### The wind you can see (`js/game/air.js`)
Every theme has an entry in `KIT`: what drifts (leaves, paper, steam, snow, confetti, petals, feathers...), what hangs on the line from pole to pole (washing, paper, a windsock, scarves, bunting, flags...), the
colour of the streaks. All of it follows `sim.wind`, eased over a third of a second: how flat the hanging things stand, how fast things drift, how many streaks (none under a quarter of the strongest).
Layer 0: behind the ground, the blocks and the players. Nothing in it may look like a target (no flies, no bubbles). No rng of the match, no physics. A new theme needs an entry here, in `rooms2.js`, in `UP` (render/index.js) and in `ROOMS` (audio/engine.js).

### The computer player and cover (`cpu.js`)
`simulate` also gives `chew`: the damage done to blocks that are nobody's. It counts a little, and a lot more after two shots in a row that did no harm (`dry`); then the arcs are also shifted at random, so it does not fire the same useless shot for ever.

## 6. Camera and screens
Lying down both stalls are in view while aiming where that is not too small (zoom 0.5); upright only the shooter, with a marker at the edge that points to the other one, and the
eye button (V, LB) shows it all. HUD sizes: `--u` from `ui/index.js` (as poodrain).

The setup screen's Where: arrows to step, or the button between them for the sheet of all places (`createPlaces`, ui/setup.js): a small real map of each, and Surprise. Arrow keys, mouse, touch, controller.

## 7. URL
`?manual` (`app.step(n)`), `?start` (straight into a match), `&cpu=0..3`, `&seed=`, `&land=`, `&quick`, `&f=rabbit,cow`, `&auto=1..3` (the computer plays both), `?fresh` (no save read or kept), `?mute`, `?q=0..2`, `?render=debug`, `?debug`.
`window.app`: `start(opts)`, `pause(on)`, `retry(newGround)`, `menu()`, `kick()` (wake the loop), `touch()` (somebody has a hand on it: full speed), `how()` ('mouse' | 'touch' | 'pad'), `step(n)`, `bench(n)`, `world`, `view`, `save`, `toScreen`, `toWorld`.
`world.debug`: `fire(angle, power)`, `simulate(angle, power)` -> `{ damage: [p1, p2], wreck, end, time }`, `run(seconds)`, `toAim`.

## 8. Tests (`dev/`)
`tile.jpg` is the picture for the main page. `node poowars/dev/rules-test.mjs [maps a shape] [matches a shape] [pairs a level step] [even duels a shape] [only these shapes]`: same match twice, every map from both sides in three winds, stalls, caps, computer matches and levels.
