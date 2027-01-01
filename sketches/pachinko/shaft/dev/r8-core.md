# Round 8, the core: two poos, whips, flippers that differ, hooded chutes, runs, five levels

Files: `js/shaft/sim.js`, `js/shaft/layout.js`, `js/game/world.js`, `js/main.js`, `js/ui/screens.js`, `js/ui/result.js`, `js/shaft/levels.js`, `level3.js` to `level5.js` (stand-ins, made by `standin.js`), `js/shaft/lab/core.js`, `dev/toy-core.mjs`.
To look at it: `?lab=core` (six flippers, hoods) and `?lab=core&table=2` (four whips).

## How a level uses it

    runs: true                                                        // in the head: bumpers, plates, cups, snacks, gold pins and tulips pay through the run
    flipper('a.L', 'L', 222, 1082, 1, 164, { vary: { len: [0.85, 1.2], tilt: 0.12 } });     // another length and slope every game
    flipper('a.L', 'L', 60, 1068, 1, 72, { more: [56] });             // a whip of two pieces
    flipper('a.L', 'L', 60, 1068, 1, 72, { more: [34, 22] });         // of three. 72 is the first piece; more: the ones on springs. Also spring: 26 (stiffness), snap: 0.22 (how much harder the end throws)
    chute('a5', 'Left hood', [92, 420, 44], [-0.5, -1], via, to, out, { hood: true });      // a roof over it, and three arrows of lamps that show the way in
    toy('pegs', { pts: [[420, 170, 'split']] })                       // splits the poo; or from a toy: sim.split(ball)

- **Room between tips.** With `vary`, leave more than 76 between two tips even when both are at their longest, or shut the gap (under 30). Sizes that work: 3 slots: 62 long at x 52/268, 312/528, 572/788; 2 slots: 124 long at 60/392 and 448/780, whips 128. A gap of 61 held the elephant.
- **Dividing post.** Put its point a few units off the middle between the flippers (6 is enough): a square poo balanced on an exact middle.
- **A hood's roof and a bumper.** Leave more than 80 between them, or none at all: on a stand-in table with a bumper 60 lower the elephant lay wedged there (63 shakes in 288 drops; 0 after moving it). Run `node dev/stuck.mjs 12 level=3 3` on every table with a hood.
- **A hood needs air.** Nothing within about 120 in front of the mouth, and about 90 clear beside the roof; a hood at y 300 with a bumper near it could hardly be shot at from short flippers, at 400 it could.
- **Why a whip:** its end throws a poo to the very top of the table, where no plain flipper gets it. Put a chute up there. The poo leaves 0.1 s after the press, so it feels like a whip and not like a bar.
- Four, six or eight flippers: one hand works every flipper of its side.

## Two poos

- `sim.split(ball)` -> true when it did. Never more than two, only out of the air. `sim.twin` is the second or null, `sim.balls` the ones in the air. They pass through each other.
- Score, run, path and clock are shared; place, speed, stuck watch and `ball.last` are each ball's own. The count of shakes (`nudges`) is shared too.
- The first to leave is paid what its way out pays. The other is `sim.poo` from then on, the same object, so a toy that holds it still holds it. Do not keep a `const q = sim.poo` over many steps: look again.
- Events: `split { animal, by }` (by: the kind of toy, `'pegs'`, or undefined), `split-gone { how: 'chute' | 'bottom' | 'slot', id, animal, main }`. Whatever happens to the second one has `twin: true`. `chute` and `out` have `gone: true` when it was one of two.
- The bottom does not break a row of chutes while the other one is still up. In the toilets the first one is paid its bowl as well.

## Also

- A toy that is no longer stepped (the poo has left its table) has its moving bodies stopped for it.
- `sim.openGate(id)` opens a gate; for a toy that clears a way.
- On a level with `runs` the dots look 300 steps ahead (2.5 s), and the picture shows them over the top of the lob and 90 units down again. Levels 1 and 2 keep 190 steps and the 32 dots they had.
- `shot()` also gives `toy` (what it ran into), `vx`, `vy`. The `aims` bot takes a line that ends in hair or gunk within 200 of an open chute as a shot at that chute.
- The `dev/` tools take `level=1..5`, `lab=<name>` and `pace=0.8`.
- On levels 1 and 2 the dots of a plain flipper are up to 100 units off at the far end of the line (they always were). On the new levels this is put right; there it was left, because the levels were to stay as they are.

## Measured

`node dev/toy-core.mjs [split | whip | vary | six | hood]`; `node dev/stuck.mjs 12 lab=core 1`. All by the simulator, six poos; nobody has played it.

- Levels 1 and 2 at the old pace (`pace=0.8`), 288 drops' worth of printout each: the same to the letter before the first change and after the last.
- At the new pace: level 1 hands off 29.4 s a drop, aiming 40.4 s; level 2 28.8 and 37.6. The only line not met is "aiming: about 45 to 55 s", a length set for the old pace.
- Split: 360 drops, 842 splits. In each pair one went first and the other played on, none lost, 0 shakes. The original went first 426 times. 652 out at the bottom, 190 by a chute. 36 of 36 repeat.
- Whips, highest point (0 is the top of the table; rabbit wombat goose cow penguin elephant): plain 260 283 248 307 239 346; two pieces 28 52 24 86 21 132; three 24 26 24 32 20 39. The poo leaves 92 and 117 ms after the press. Dots off by 0, 5 and 8 units at most.
- Whips, caught, let go and flipped at eight moments: 12 of 12 sweep steadily from back over the hinge to across the table, and repeat exactly.
- Flippers that differ, 50 games: 1800 of 1800 drops ended, 1 shake; no trap between tips; hands off takes every bottom way in 50 of 50; every chute can be shot in all 50, by the smallest and the biggest.
- Hoods: 450 poos dropped on five: none got in, none stayed up.
- Six and eight flippers: the hands and the dots pick the right ones every time.
- Stuck: lab table 1, 288 drops, 0 shakes; table 2, 2 events (one shake, and one rabbit the bot kept up for 60 s until the plunger came). Stand-in levels, five tables, 1440 drops: 0.
- One look ahead of 300 steps costs under 0.1 ms.
