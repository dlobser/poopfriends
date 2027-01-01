# Level 3, The Blocked Pipes (`js/shaft/level3.js`)

Everything was measured with the bots and looked at in pictures. Nobody has played it by hand, and nobody has heard it.

## The five tables

1. **The Plughole** (one pair, four ways out). Built for the shot up into the bell in the middle: its mouth is stopped with muck, the best chute (k5, 3500) is inside. Chain: three pegs down opens the cabinet on the left wall, the pocket on the right off the spring pad, the muck, k5, the left chute k6 (2500).
2. **The Hair Trap** (four flippers, two gaps, three ways out: a post stands in the right gap; the outer two are whips). Built for the whip to the vent at the very top (l4, 4000). Chain: the beetle carries a poo to the soap dish, pegs, the hair tears, the pipe behind it (l3, 3500), then the vent.
3. **The Manifold** (six small flippers, three gaps). Built for quick short shots. Chain: a plate on the rail, the row of six pegs, two tiles off, the middle pipe (m4, 3500), which comes out over the wheels of table 4. That is several shots: one shot that rakes the row and then drops into m4 was tried (the row laid on the line of the outer flippers) and hardly ever went in. A trampoline over the middle gap saves a poo once; ledges keep a loose poo off the two side pipes.
4. **The Standpipe** (a pair of whips, four ways out). Built for the whip into the top chute behind tiles (n4, 4000). Chain: the split peg, a cup of the upper wheel, a cup of the lower one, the left chute n5 (2500), n4.
5. **The Main Drain** (one pair over the five toilets). Built for digging out the pipe to the throne (o6, 3500). Chain: bumper, pocket, pegs, the hair on the wall (o7, 2500), the muck, o6, the throne.

## Test lines

`node dev/shaft-test.mjs 12 level=3`, every line ok: hands off 29.4 s, random 44.6 s, masher 37.0 s, aiming 41.0 s; aiming takes 3.9 times the chutes of random and scores 2.4 times as much; every drop ended, none lost, none plunged. Over 216 drops a player: hands 29.5 s, random 44.4 s (one drop of 125 s), aiming 41.9 s, 3.7 times the chutes, 2.5 times the points.

Pay does part of that: chutes are 2500 to 4000 (m5 and m6 2000, l5 1500), lucky things are low (pockets 200, hair 150 and 300, lower wheel 300, a row of pegs on table 3 300).

`node dev/tables.mjs 50 <table> 0.03 level=3`, hands off and aiming:

| table | ways out, hands off, % | hands off | aiming finds a chute | random | its own NO lines |
|---|---|---|---|---|---|
| 1 | 1 / 49 / 49 / 0 | 4.0 s | 59% | 12% | none |
| 2 | 48 / 34 / 18 | 3.7 s | 75% | 35% | chutes 2.1x, points 2.0x |
| 3 | 34 / 16 / 50 | 4.6 s | 51% | 13% | none (4.0x, 2.0x) |
| 4 | 8 / 40 / 45 / 7 | 3.4 s | 38% | 9% | none |
| 5 | 3 / 17 / 26 / 44 / 10 | 3.7 s | 47% | 15% | points 1.3x |

50 games are few: the same table gives 2.3 to 4 times from one set of seeds to the next. Over 900 drops a player, one table alone: table 3 aiming 47.9% and random 14.1% (3.4x), points 1799 and 947 (1.9x); table 2 75.1% and 27.7% (2.7x), points 2.3x.

- **Not met: "no table under 4 s hands off"** on tables 2, 4 and 5. The cap of 30 s for the whole drop pulls the other way.
- Why those NO lines: on table 2 random still gets the vent by the whips (23%); the near right chute l5 is down to 11%. On table 5 the toilets pay everybody.

Stuck: 576 drops a table, 0 shakes on 1, 3, 4, 5 and 1 on table 2. Tight places: 4, the same as before. Movers: room everywhere. Beetle: 72 of 72.

## Shots and windows (share of the flipper, rabbit)

How long the moment lasts, in ms at full pace, best flipper, everything cleared. Really shot, one frame after another: the longest unbroken row of frames that go in. Middle of 4 draws of the flippers (14 for the elephant on k5 to n5), least in brackets.

| chute | flipper | rabbit | wombat | goose | cow | penguin | elephant |
|---|---|---|---|---|---|---|---|
| k5 | k.L | 75 (75) | 75 (67) | 83 (75) | 67 (58) | 83 (83) | 58 (50) |
| k6 | k.R | 88 (83) | 108 (100) | 83 (75) | 104 (100) | 75 (75) | 117 (108) |
| l3 | l.R1 | 92 (92) | 92 (92) | 100 (92) | 75 (75) | 108 (100) | 67 (58) |
| l4 | l.L1, l.R2 | 58 (58) | 83 (83) | 50 (50) | 50 (50) | 58 (58) | 58 (58) |
| l5 | l.L2 | 58 (50) | 58 (50) | 58 (58) | 50 (50) | 58 (50) | 50 (42) |
| m4 | m.R2 | 83 (75) | 96 (83) | 83 (75) | 79 (75) | 88 (75) | 75 (58) |
| m5 | m.R1 | 58 (50) | 67 (50) | 63 (58) | 54 (50) | 67 (58) | 50 (42) |
| m6 | m.L3 | 58 (58) | 63 (58) | 63 (58) | 50 (50) | 67 (58) | 50 (42) |
| n4 | n.L | 58 (58) | 58 (58) | 58 (58) | 50 (50) | 58 (58) | 50 (50) |
| n5 | n.L | 92 (92) | 92 (92) | 92 (92) | 83 (83) | 83 (83) | 75 (75) |
| o6 | o.R | 54 (50) | 58 (42) | 58 (42) | 50 (42) | 54 (42) | 54 (33) |
| o7 | o.L | 58 (42) | 63 (42) | 58 (42) | 54 (42) | 58 (42) | 50 (42) |

m5 from m.R2 and m6 from m.L2, across the table, last 108 to 138 for everybody but the elephant (25).

Uncleared, the moment to hit what stands in front (worked out from the line, not shot; rabbit / elephant): k5 83/75, l3 175/183, m4 92/100, n4 83/67, o6 133/142, o7 108/108. The others have nothing in front.

The cabinet of table 1, gate open, shot from k.R at 71 to 76, up to 30 ms off: caught 202 of 216 (elephant 28 of 36).

Before the second round: into a target from above, everything cleared, 2250 drops, no pins: 15 went in (l4 4, m4 2, m5 3, pocket of table 5 6). So nearly none, not none.

## How often each thing is met, per drop (random / aiming)

Chutes: k5 .01/.04, k6 .21/.50, l3 .05/.22, l4 .14/.53, l5 .06/.07, m4 .09/.13, m5 .03/.10, m6 .06/.27, n4 .01/.06, n5 .09/.43, o6 .06/.07, o7 .11/.42. Soap dish .39/.49. Cabinet opened .18/.14, its cup .04/.02: the bots do not aim at it, they only fall in by luck. Trampoline used .22/.13. 150 drops a player.

From the first round, not counted again: at the end of a game of six, aiming: muck of table 1 gone in 55% of games, hair of table 2 85%, tiles of table 3 28%, tiles of table 4 23%, muck of table 5 62%, hair of table 5 95%. Aiming takes about 2.0 chutes with the first poos and 2.4 to 3.1 with the last three. The run reaches 6 in 53% of aimed drops, 30% of random ones.

## The eleven points

1. Five new tables, pin bands, runs, sewer tune, toilets on 5. 2. Four flippers on table 2, six on table 3. 3. Whips on 2 and 4, each with a top chute; lengths and slopes vary on 1, 2, 3, 5. 4. Pockets on 1 and 5, hooded chutes on all. 5. Beetle (2), rail (3), two wheels (4), slider (5), nothing on 1. 6. On every table; walled in: k5, m4, n4, o6. 7. Pegs on 1 to 5, knobs on 2. 8. Hair on 2 and 5. 9. Table 4. 10. 44, 44, 45, 48, 42 lamps, none on a pipe or a plate (measured). 11. The chains above.

## The page and the pictures

The aiming bot played a game of six in the page (seed 11), bowl to result, no console error. Pictures: `dev/shots/r8-l3-phone-1..5.jpg`, `r8-l3-wide-1..5.jpg`, and with the exits drawn `1x..5x`, all taken again after the last change.

What looks wrong: the price lies over the muck, the hair and the tiles; on tables 1 and 4 a gold pipe passes over a way out at the bottom and behind a flipper; the vent's pipe on table 2 passes close to the soap dish; two or three pegs lie on gold pipes; on a wide screen everything is small; in `?exits` the names of ways out 2 and 3 run into each other on tables 1 and 4.

Loading: with many programs using the dev server, the page often failed to load one module ("Failed to fetch"), another one each time. Every file answered by itself. The pictures were taken with a reload.

## Changed outside the level

Nothing. No toy, sim, layout, world or tool file.

One thing for others: a cube that comes down at full speed on a thin slope can be pulled through it (one drop in 1200 on table 4, then shaken for a minute). This level's slopes are 32 thick for that reason; levels with thin slopes may have it.

## Not checked

By hand, by ear, on a real phone, with a controller. Levels 1 and 2 were not compared, as nothing shared was touched. One aimed poo on table 4 was kept up a full minute until the plunger, in one of several runs of 240.

## What I would change next

Something on table 3 that really makes one long shot a chain. A second place for the elephant to shoot from on l5, m5 and m6. Draw the price beside a blocked chute instead of over it.
