# Level 5, The Crawl Space: notes and numbers (2027-01-01, second pass)

File: `js/shaft/level5.js`. All numbers are from bots at the new pace with the six poos. Nobody has played it by hand and nobody has heard it.

## The five tables

1. **The Loose Board.** One pair of flippers of varying length, lanes at the sides. Built for: feed the beetle on the right wall, he rolls the poo up and throws it into The Knothole. Chain: pill bug, pegs, beetle, knothole.
2. **The Spider.** Two open holes, four whips. Built for: a poo under the spider goes up and over into The Thimble; a whip tears the cobweb before the top chute. The Vent looks at the wall and only takes what comes off the spring there. Chain: split peg at the gas pipe's outlet, spider, flies, thimble.
3. **The Ant Farm.** Three open holes, six short flippers of varying length. Built for: digging out The Blocked Lane, which then stays open. Two wheels, the lower takes what the upper lets go. Chain: split peg right under the outlet of Behind the Cobweb, upper wheel, lower wheel.
4. **The Roots.** One pair of whips, lanes at the sides. Built for: break the shell, then the beetle fills the nest; plug on a chain between two bells; roofed pocket off the pad. Chain: bells, beetle, nest, pearls.
5. **The Nest.** One pair of flippers of varying length, high over the five places to land. Built for: the beetle feeds the queen; two tunnels to the throne, the right one behind a cobweb. Chain: jelly, pegs, beetle, queen.

## The eleven points

1. Met. Table 5 pays like the toilets, tune `garden`.
2. Met: four flippers on 2, six on 3.
3. Met: whips on 2 and 4 with the 3,000 chutes at the top; `vary` on 1, 3, 5.
4. Met by three: The Knothole (beetle), the pocket (pad), The Vent (spring on the wall). In the shots tried with every flipper of the table, none of the three was had straight. The moments are in the table below.
5. Met: flies, spider and pill bug, wheels (`after` on 3), beetles.
6. Met: pegs on all, cobwebs on 2 and 5, gunk on 3 (walls in The Blocked Lane), shell on 4.
7. Met: a peg zone on every table.
8. Met: hair on 2 and 5, rope on 4, jelly on 5.
9. Met: split pegs on 2 and 3, each right under a chute's outlet.
10. Met: 44, 43, 40, 47, 41 lamps.
11. First pass: third in a run reached by scripted shots on all five tables, sixth only on 2 and 4. Not measured again.

## Numbers

`node dev/shaft-test.mjs 20 level=5` (120 drops a player): every line ok. With 12 a poo also ok (aims 43.6 s).

| player | seconds | points | chutes | throne |
|---|---|---|---|---|
| hands off | 28.0 | 4,650 | 0.1 | 18% |
| random | 45.8 | 10,540 | 1.2 | 42% |
| masher | 36.9 | 7,799 | 0.7 | 28% |
| aims | 44.4 | 28,496 | 3.4 | 80% |

Aims against random: 2.9 times the chutes, 2.7 times the points. Aims is at the top edge of 36 to 44 s (the test rounds).

`node dev/tables.mjs 50 <table> level=5`, 300 drops a player and table. Every way out is taken, nobody is stuck.

| table | hands off, s | largest way, hands off | chutes aims / random | points aims / random |
|---|---|---|---|---|
| 1 | 3.9 | 48% | 76 / 34 (2.3x, NO) | 2,082 / 966 (2.2x) |
| 2 | 4.2 | 52% | 76 / 25 | 5,363 / 2,930 (1.8x, NO) |
| 3 | 4.0 | 50% | 28 / 4 | 1,840 / 1,020 (1.8x, NO) |
| 4 | 4.3 | 48% | 60 / 24 (2.5x, NO) | 3,294 / 1,697 (1.9x, NO) |
| 5 | 4.6 | 41% | 76 / 30 (2.6x, NO) | 4,479 / 3,256 (1.4x, NO) |

Table 5 is low because of the toilets: a fall is paid 500 to 5,000 there, while the tool counts a tunnel's pay and not the throne it leads to. Over whole drops the points made on table 5 are 2.0 times random's.

How long the moment for each chute lasts, in ms, the best flipper for that poo, by the way of `dev/reach.mjs` (pace 0.8) with cobweb, gunk, shell, pegs and flies taken away. The last three cannot be had straight; they are from flips played out at full pace in steps of 17 ms.

| | rabbit | wombat | goose | cow | penguin | elephant |
|---|---|---|---|---|---|---|
| The Mouse Hole | 83 | 67 | 83 | 75 | 83 | 58 |
| The Gas Pipe | 75 | 67 | 75 | 75 | 75 | 67 |
| The Gnawed Hole | 117 | 117 | 117 | 133 | 108 | 142 |
| Behind the Cobweb | 75 | 67 | 75 | 58 | 75 | 75 |
| The Blocked Lane | 67 | 58 | 67 | 58 | 67 | 50 |
| The Root Cellar | 75 | 67 | 75 | 75 | 75 | 75 |
| The Root Hole | 67 | 83 | 75 | 58 | 83 | 50 |
| The Burrow | 158 | 167 | 150 | 175 | 150 | 200 |
| The Left Tunnel | 92 | 100 | 108 | 83 | 100 | 83 |
| The Right Tunnel | 83 | 83 | 92 | 75 | 92 | 67 |
| The Knothole (beetle) | 50 | 83 | 50 | 83 | 67 | 67 |
| The Vent (spring wall) | 67 | 83 | 100 | 100 | 67 | 100 |
| the pocket (pad) | 117 | 133 | 83 | 100 | 100 | 83 |

`reach.mjs` itself still says out of reach for The Knothole and The Vent: it knows no bounces. So does the aiming bot: it gets The Vent in 1% of drops, by accident (random 9%).

Met per drop (120 whole drops), aims / random: all flies on 2 0.59 / 0.47, on 3 0.08 / 0.04; bell 0.34 / 0.33 (hands off 0.44); split on 2 0.41 / 0.19, on 3 0.29 / 0.04 (hands off 0 and 0.05); beetle on 1 0.13 / 0.21, on 4 0.22 / 0.30, on 5 0.23 / 0.21; spider 0.51 / 0.38; pocket 0.01 / 0.06.

- `stuck 12`, 288 drops a table: 0, 0, 0, 2, 1 shakes. One plunger: random on table 5 kept the poo up past the time limit.
- 40 games with other seeds, 240 drops each for aims, random and hands off: all 720 ended, no plunger, 1, 1 and 2 shakes. Middle game total 182,955 / 66,185 / 31,140.
- `tight`: 3 places: the post tip on table 2 (touches on purpose, twice) and 75 between the root cellar's roof and the lane wall on 3. `room`: room everywhere.
- `toy-bugs`: spider 72 of 72, beetle on 5 72 of 72. **Beetle on 4: NO, 0 of 72, because the shell is still round the nest.** Without the shell, and the beetle on 1: every throw lands.

In the page, second pass: four whole drops by the aiming bot (two phone, two wide with the same seed), all ended, no console error. One page did not load in time while the machine was busy; it loaded on the next try.

## Pictures (`dev/shots/r8-l5-*.jpg`, phone and wide, 1..5 and 1x..5x), looked at

Flippers, ways out, chutes and targets can be told apart at phone size. What looks wrong:
- Table 2: The Vent's plate (4) stands above its roof, a little away from the mouth.
- Table 5: "5 to go" lies over the price of The Right Tunnel while the cobweb is hit.
- `?exits` only: the two names at the middle post overlap on 1 and 4.
- Pipes of the chutes run behind flippers on 1, 2, 3 and 4.

## Not checked

Feel, sound, a hand on a real phone, heat and speed of these tables, and the colours on a real screen. The page drops did not cover all six poos.

## What I would change next

Aiming is at the long end (44 s). The flies on table 3 are still rarely all got. Random feeds the beetle on table 1 more often than aiming does. The bell is rung as often by chance as by aiming.
