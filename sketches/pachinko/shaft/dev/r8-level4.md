# Level 4, The Fairground (`js/shaft/level4.js`), round 8, second pass

Timing: most of what pays goes round or to and fro, so the shot is not where but when. Nobody has played it by hand and nobody has heard it. Everything below is bots, numbers and pictures; none of it says how it feels.

## The five tables

1. **The Big Wheels** (two flippers, four ways out at the bottom). Lob into a cup of the top wheel, it drops into the wheel below, then the chute across. Two split pegs of three places.
2. **The Duck Shoot** (two slots, four whips). Shoot a duck out of the way or shoot between them into Top Prize at the very top. A roofed pocket off its pad, a bag on a rope between two bells.
3. **The Carousel** (three slots, six flippers). Four cups on one ring in the middle, two flocks turn about; the plates and the bumper of the first pass are gone. A chute at each side, 4,000 each. One split peg of four places.
4. **The High Striker** (two whips at two heights, four ways out). Trampoline, cup of the wheel that rides a rail, then The Bell (left whip) or The Dodgem Gate (right whip).
5. **The Coconut Shy** (two flippers over the toilets). Knock a tile off the shell, then The Coconut behind it. A cup that goes up and down; a roofed pocket that does too, entered off its pad.

The main lever of this pass is `phi` of a flipper: a narrower range turns the shot more slowly along the bar, so the moment lasts longer.

## How long each chute's moment lasts

Shortest to longest over the six poos. `reach` runs at 0.8 of the page's pace, so its milliseconds are a quarter longer than the player's; `fair moments` is at the page's own pace with ducks, tiles and pegs out of the way (shortest / middle).

| chute | best flipper | reach, ms | fair moments, ms |
|---|---|---|---|
| 1.5 Ticket Window | left | 67 to 92 | 50 / 67 |
| 1.6 Helter Skelter | left | 75 to 92 | 50 / 67 |
| 2.3 Shooting Range | right outer | 117 to 133 | 92 / 100 |
| 2.4 Top Prize | both outer | 8 to 17, a duck in the way | 75 / 83 |
| 3.4 Lost Children | right of slot 1 | 150 to 175 | 117 / 133 |
| 3.5 Cash Box | left of slot 3 | 150 to 183 | 108 / 133 |
| 4.5 The Bell | left | 50 to 92 | 67 / 67 |
| 4.6 Dodgem Gate | right | 75 to 100 | 58 / 67 |
| 5.6 Log Flume | left | 92 to 117 | 67 / 83 |
| 5.7 The Coconut | both | none, shell in the way | 42 / 50 |

With the ducks going, the moment for Top Prize lasts 17 to 42 ms in the middle case; a flip when the dots end in it, finger up to 30 ms late, still went in 72 % of 29 (64 % of 36 in another run).

## Waited for against any moment (`fair timed`)

| | waited for | any moment | rolls in which it came |
|---|---|---|---|
| 1 top wheel | 68 % of 22 | 4 % | 46 % |
| 2 pocket | 98 % of 48 | 10 % | 50 % |
| 2 a duck | 59 % of 29 | 9 % | 30 % |
| 2 Top Prize | 72 % of 29 | 5 % | 30 % |
| 3 swans / geese | 73 % of 49 / 63 % of 56 | 8 / 8 % | 34 / 39 % |
| 4 wheel | 57 % of 7 | 4 % | 15 % |
| 5 pocket | 88 % of 24 | 4 % | 50 % |
| 5 The Coconut, shell gone | 100 % of 48 | 8 % | 100 % |
| 5 the cup that goes up and down | never came | 8 % | 0 % |

## Table by table

`tables 30`, five layouts of the pegs for each poo (table 5: 24 drops a poo, after its last change).

| table | hands off, busiest way | aims / random, chutes | times | points, times |
|---|---|---|---|---|
| 1 | 46 % | 65 / 18 % | 3.5 | 2.1 |
| 2 | 54 % | 57 / 19 % | 3.0 | 2.0 |
| 3 | 44 % | 36 / 13 % | 2.7 | 1.6 |
| 4 | 52 % | 53 / 26 % | 2.0 | 1.5 |
| 5 | 57 % | 65 / 30 % | 2.2 | 1.3 |

Table 3 with a new layout for every drop (480 drops): 39 / 11 %, points 1.9 times. So 1.6 or 1.9, by how it is counted. That count starts the ring at the same place each time.
Hands off in whole drops (192): busiest way 45, 58, 42, 55, 52 %. An earlier count over 384, before the last changes to table 5: 46, 53, 41, 58, 51 %.

`shaft-test 12 level=4`: every line ok. Hands off 29.3 s, random 40.7 s, aims 37.4 s, 2.9 times the chutes, 2.2 times the points. One aiming drop used the plunger: rallies on table 2 reach the 60 s limit about once in 150 to 250 aiming drops there.

Split met in a drop (`met 12`, tables 1 and 3 added up): hands 38, random 25, aims 25, waits 31 %. The run before: 31, 33, 29, 35 %.
Not from above (`above 25`): 0 into any pocket, 0 into any chute on table 5; tables 1 to 4 were 0 too. Table 5's pocket in whole drops: off its pad aims 17, random 15, waits 35 %; not off its pad 1, 0, 0 %.
Room everywhere, no tight places. `stuck 12` to `16`: 0 shakes on tables 1, 3, 4 and 5; table 2 no shake, one plunger on an earlier run. `anew 20`: every chute in sight, 120 of 120 drops ended by themselves.

## Lamps

56, 42, 48, 62, 45. New: table 3 a string in the mouth of each slot, one up to each side of the ring, one under the ring; table 4 strings from both whips to what they shoot at, under the trampoline, and between the whips.

## Pictures and page

`dev/shots/r8-l4-{phone,wide}-*.jpg`, all twenty taken anew. Looked at: phone 1 to 5, wide 3 and 4. The phone 1, 3 and 4 looked at were from before the last small moves of lamps. In the page: 14 drops with flippers going at random, phone and wide, no console error; the result card was not looked at this time.

## Still says NO, and not checked

NO: table 3's points by `tables` (1.6); table 4's and 5's chutes and points; The Coconut at 42 to 50 ms at the page's pace; Top Prize under 60 ms while a duck is in the way. The cup on table 5 cannot be aimed at. Not checked: by hand, sound, a real phone, a controller, the secrets, the tip texts on screen.

## Files

`js/shaft/level4.js`, `dev/fair.mjs` (`node dev/fair.mjs [room | met | lobs | anew | moments | timed | above] [games = 12] [table 1..5]`), this file, `dev/shots/r8-l4-*.jpg`.
