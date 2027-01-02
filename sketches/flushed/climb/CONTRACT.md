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

## ROUND 11 (2026-12-30): four layouts. This section overrides everything below it.

**The user's words.** "i like flushed - it's pretty good - but the level layouts all feel very similar. Maybe set the current levels aside
and try some tweaks - in one level, the platforms are more vertical with very small ledges on the side so you have to hop up the sides to
get onto skinny tops. Another level can be more open with fewer platforms but you can use rising bubbles to get yourself up. Another level
has much more gooey stuff to eat and fewer platforms - maybe one level has longer more connected platforms so it becomes a little maze
like, stuff like that - maybe plan first, come up with a lot of ideas and go for the best ones - the current design can stay for the first
couple levels - the changes don't have to be huge - it's more about platform size and spacing."

**What this round is.** Stages 1 and 2 (sump, wall) stay exactly as they are. Stages 3 to 6 keep their place, pieces, creatures, tricks,
boss and boss room; each gets a layout of its own: boiler `maze` (R11.2), laundry `towers` (R11.4), bath `bubbles` (R11.5)
and drain `goo` (R11.6, and R11.8 for its cracks and the ones that dig).

### R11.0 Set aside, not lost: the classic switch

- A stage's record may have `layout: { kind, gen, foes, falls }` (stages.js). `gen`, `foes`, `falls` in it come over the record's own, which
  are the first layout's and stay as they were. `staged(stage, tune)` in level.js makes the merged record (`laid: kind`, `plain`: the
  record itself); the level carries it as `level.stage`. Nobody writes `stage.id === '...'`; what is the new layout's own asks `stage.laid`
  or `plot`.
- `tune.gen.classic` (anything true) leaves `layout` out altogether: the very same levels as before the round for the same seed. In the
  game: `?classic`, or the tick box "The old layouts (stages 3 to 6)" in the developer panel (it digs the same shaft number again at once;
  it holds for this visit and is not saved in `flushed.dev`).
- `dev/level-golden.json` holds the classic levels of all six stages (seeds 1 to 40, ten playgrounds) and, under the layout's name (`maze`),
  the new ones. `node dev/level-golden.mjs` checks both; a layout is recorded again with `node dev/level-golden.mjs maze --write`, a stage's
  name never is. `dev/world-golden.mjs` plays the Boiler Room's classic levels.

### R11.1 How hard a layout is to be

**The user's words.** "well - too easy isn't good - if anything - the current variety should be the easiest and any changes should, if
anything, make things harder - but harder technique wise - not in terms of how much poop you can accumulate."

- A stage's classic layout is the floor: its new one is at least as hard, by what the hands do (a run-up, a small landing, something to be
  timed or passed on the way), never by supply. Food, filling at hand, power-ups and hearts are not touched to get there, nor are build gates
  made taller or more.
- `demands()` in dev/level-shape-numbers.mjs counts it over the way through the pads: jumps, jumps that fail with 80 % of his speed and jump, the
  widths he lands on, dangers that run by the clock on the way, creatures near it. `dev/level-play.mjs` over the same 40 seeds says what it costs.
- Hard is not unfair. Found by the bot and forbidden since: a flag beside his way instead of on it (he died at 2472 and woke at 4600); a hot
  pipe wedged in the mouth of a gap; a hot pipe where he steps off steam he has to ride.

### R11.2 The Boiler Room is a maze (`layouts.js`, `maze`)

**What it is.** Storeys, about 180 px apart, of catwalks from wall to wall, each with one way up, and the ways up lie far from each other:
he walks 450 px or more between two of them (about 630 on average), to and fro. Where a side of a floor is not needed for the way it becomes a
room: a dead end behind an upright with a doorway (68 px high), a closed chamber whose doorway is stopped with soft ash (`vault`), or a room
with a hot pipe across its doorway (`hot`: cool it with poop, or turn its valve). In them lie the hearts, the power-ups and food
(`info.treats`). Uprights are the kit's own catwalks turned a quarter (`upright()`); no new kit piece was made. One storey has a trough of
boiling water let into the floor. Three gates as before: a filling to be eaten through (`plug`), a floor 168 to 186 px up with nothing under it
to be built up to (`build`, with two or three heaps of ash beside it to eat), and a coal door or a coal lid.

**What makes it a test** (`LAID.maze` in level.js): `thin`, the share of steps up that are a post or a stub 36 px wide instead of a hung ledge, set
so that a hop of 84 to 92 px is left; `cracks`, floors with a gap across his way, as wide as .8 of what can be jumped under that ceiling or a
little more, or (`stubs`) two jumps with a stub between; `rides`, three storeys with no steps at all, where he has to step into the steam as it
blows and steer off at the top (gate kind `steam`; their vents are `must`, blow by the clock, and a valve can only leave them on, never off).
Hot pipes and creatures prefer `plot.guards`: the landings of gaps, the foot and the head of the ways up. Flags stand there too.

**Light leads.** The first lamps hang one beside every way up (`info.ways`, `lit`); what is left of `lamps` goes elsewhere.

**The rule that makes it climbable.** Every step of the way (floor, post, stub, tank or crate, floor over it) is proven when it is put down by
`joins()`, with plain jumps only, no pools' help and no filling; every floor is one piece from the step he comes up by to the step he goes up
by, or has gaps a plain jump crosses. The three rides are the one exception: there the jet is checked instead (at least 46 px higher than the
storey, clear air all the way, nothing over it that washes or burns). A second way up is proven as the first is. When all the clay is in,
everything is walked once more (`everywhere()`); what cannot be reached is struck off the lists, and with fewer than three dead ends or rooms, two
choices of way (`choices()`: a second stair, or steam in a side room), four vents or six hot pipes the try is thrown away. Late tries may do
with less; if 120 tries give nothing the seed gets its classic level (never seen).

**What must not be forgotten when it is changed.** A step may not reach in under the trough (17 cells clear) or his head sticks between the
two; a hot pipe keeps 200 px off the water of a trough, and out of the hops to dead ends and second ways. The shaft has room for three rides and
one trough, or two and two, not for three and two: then every try fails and every seed is quietly a classic one (`info.count` is missing).

**The numbers** (`dev/level-numbers.mjs`, medians over 20 seeds, classic -> maze). Soft filling 213 -> 200 loads (a gut holds 8): `LAID.maze.fill`, stuffed
into the rooms, the dead ends and under the catwalks, clear of the hops (beside a hop it serves as a step). Food 33, pick-ups 12, hearts 4 in both.
Creatures 51 -> 55, falling things at the old rate: how many there are is not what makes it hard, where they stand is. Jumps on the way 37 -> 33, of them
over 80 % of his reach 10 -> 18; landings 176 -> 144 px wide, the narrowest 60 -> 36; dangers by the clock on the way 4 -> 8; creatures near it 20 -> 17.
Firm 22 -> 23 %, soft 23 -> 21 %, air 56 -> 56 %. Made in 1139 -> 1742 ms (slowest 1822 -> 7313: one seed in twenty takes over 5 s).
Bot (as it is since R11.5), 160 seeds: classic 148 at the first try, 157 within three, 1548 hearts, 147 deaths; maze 155, 159, 1481 hearts, 90 deaths
(1303 before the drips below). The spread of such a sum is about 100 hearts: the two cost him the same. Tried and thrown out, as fresh seeds showed no
effect: creatures nearer the landings, creatures along his walk instead of in the side rooms, throwers beside the gaps, more stubs and a fourth ride.

**What falls** starts from the top of the view, and with a floor every 180 px nearly all of it used to land on a storey over him. `level.drips` are the gaps
and the rides: when he is within 300 px of one, three in four of the things that are due come from the ceiling right there, with the mark where they
will come from (`dripDrop()` in world.js). No more things than before, at the same times.

### R11.3 Tests

- `node dev/level-test.mjs 200 --stage=boiler|laundry|drain|bath [--classic]`: the rules, a level at a time. `node dev/level-golden.mjs`: nothing old changed.
- `STAGE=boiler node dev/level-play.mjs 40 --again=2` (`CLASSIC=1`: the old layout): the bot climbs whole levels in the real world.js.
  Changed this round: it swims out of a pool toward the next platform, not the last; held up at a tank's shoulder a second time it jumps
  properly; it steers off steam that a valve left on; it rides steam where there
  is no other way, eats level through a soft door instead of piling up before it, jumps off a hot pipe, and shakes itself loose after 15 s on one
  spot. So its numbers for the classic layout were taken again too.
- `node dev/level-numbers.mjs 20 boiler`: the numbers above. `dev/level-shapes.html?seed=5[&classic][&stages=boiler]`: all stages as plain shapes, with
  their numbers under them. `dev/level-view.html?stage=boiler&seed=1[&classic]`: one level.
- `[CLASSIC=1] node dev/world-boiler-real.mjs 1,2,3`: vents, pipes, valves and the Stoker in generated levels.
- Every script takes `NEXT=1`, the pages `&next`, the game `?level=next`: the generator's side copy `level.next.js`, while there is one.

- Half on the ledge: since R11.6 every proven hop of the maze, the towers and the goo also works with half of him still on the ledge he leaves
  (`surely()` in layouts.js, asked as a hop is laid and once more with all the clay in; the bubbles have their own `sure()`). Before that one hop a level in
  the maze, and one in three levels of the towers, only worked from the last pixels of a round lip. So every maze and every towers level is another one than
  before for the same seed. Bot, 160 seeds, as they are now: maze 154 at the first try, 160 within three, 1454 hearts, 95 deaths; towers 149, 156, 1448.5, 97.

### R11.4 The Laundry is towers (`layout-towers.js`, `towers`)

**What it is.** Tall thin columns, 40 px wide or a stack of washing machines or folded cloth, hung in the open with air between them. Up their
sides stick small ledges (pegs, 48 px); he hops up from peg to peg between two columns that face each other, comes out on a skinny top, and
goes on by jump, washing line or washer door to the next. The columns are the kit's own ledges turned a quarter (`upright()`) and its blocks
stacked; the pegs are the ends of its ledges, cut off square: no new kit piece. The sheets and the rows of machines of the first layout are not used.

**The way up is made of legs**: `chimney` (two columns face to face, three to five hops, 84 to 91 px each, the pegs now on one, now on the other;
the last hop goes over the gap and a peg's length onto the top, so it rises less, 36 to 58 px), `hop` (from skinny top to skinny top, 84 to
118 px of air), `tub` (a tub of water, or of bleach with stones in it, hung in the middle of the room), and the three gates as before (`plug`, `lid`,
`build`). Tops that have to carry a gate are wide ones (`cap`): the foam of a plug hangs down onto about 100 px of what is under it. Up to nine more
columns are put where they can be reached and are not needed (`extras()`): what lies on them is `info.treats`.

**The rule that makes it climbable.** Every leg is proven by `joins()` as it is put down, with plain jumps from the place before it, no line, belt,
washer door or filling to help; a leg that does not fit is taken back and another tried, and a stretch that fails is begun again. Skinny
places have `few: 2`: three different places to land are enough there, where a broad one must have five. A column is kept about 112 px over what is
under it, so nothing is closed in by one. When the clay is in, everything is walked once more (`everywhere()`, `shut()`), and what stands to
the side and cannot be reached is struck off `treats`. Washing lines, belts and doors come after that and are never needed.

**What must not be forgotten when it is changed.** A hop of 88 px wants 46 to 66 px between the tips of the pegs, and a wall behind the peg; a peg
is no shorter than 12 cells or there is no walking on it. The room for the gates is counted in `cost`: with too little the last leg ends under the
plug. The last top has to be right of 888 px, or between 640 and 1064, or the ledge under the rest cannot be reached. A seed that finds nothing in
120 tries is quietly a classic one (`info.count` is missing): the test looks for it.

A washing line may not cross the way up (`cut > 1` in `washday()`): every hop is a near thing there, and a line in the middle of one catches him. Before
that rule the bot failed at the first try in 23 of 80 levels, with it in 8.

**The numbers** (medians over 20 seeds, classic -> towers). Median place to stand 168 -> 48 px, firm piece 152 x 76 -> 48 x 108 px. Jumps on the way 44 -> 39, of
them over 80 % of his reach 4 -> 21; landings 192 -> 48 px wide, the narrowest 64 -> 40; dangers by the clock 1 -> 1; creatures near the way 24 -> 18. Soft
filling 130 -> 153 loads, scraps of food 29 -> 28, pick-ups 12, creatures 58 -> 56 (more moths, as there is little ground to walk on). Firm 30 -> 20 %,
soft 13 -> 17 %, air 56 -> 62 %. Washing lines about 4, doors 1, belts 2. Made in 1298 -> 1876 ms (slowest 3081 -> 4621). Drawing: no difference (about 10 ms).
Bot, 80 seeds: classic 69 at the first try, 77 within three, 625 hearts, 39 deaths; towers 72, 79, 621.5 hearts, 35 deaths.

Moths, 40 seeds, 174 hearts by where he was when one hit him: on the peg runs 61, of them 23 knocked him down more than 60 px; elsewhere 113. Being knocked off a
peg is not the usual case, so they stay where they are. What the bot used to report without a name is what falls: pegs, bleach, powder.

### R11.5 The Bathroom is bubbles (`layout-bubbles.js`, `bubbles`)

**What it is.** Open air with few things to stand on. Pans of water or blue blow big bubbles, and each carries him 300 to 650 px up to a small landing no
jump reaches. He steps in as it leaves, steers it round a bar of soap or a roll that hangs in the way, and gets off at the top.

**The way up is made of legs**: `hop` (one or two small things, a gap of .62 to .98 of what he can clear), `nook` (an alcove in the side wall beside a small
thing: where he waits for the flush), `ride`, and the gates as before (`plug`, `lid`, `build`). Three or four rides a level.

**The rule that makes it climbable.** Everything that is not a ride or a gate is proven by `joins()` with plain jumps as it is put down. A ride is a course
(`pool.way`, a point every 24 px, `pool.lifts` px high from `pool.liftX`): clear air for a bubble with him in it all the way, never further to the side
than he can steer, ending level with the landing and within reach of it. The room is kept free (`plot.still`): no filling, creatures or lamps in it.

**What the world does for it**, only where `pool.lifts > 1`, so the small bubbles of other stages are as they were: a new bubble once the last is 230 px up;
none when a flush would catch it on the way; the flush pops those that are not under cover; soft stuff in the mouth, the way or at the landing is
fizzed away; such a pan never runs dry. The first hit in a bubble costs the heart but not the ride. Pans and landings are `iron`: he cannot eat them.

**Shelter.** At least four alcoves; no place above the ground floor is more than three places from one. Along the way the furthest he ever is from cover is about
2700 px (classic: 4400), on average 550 (1430). A flag hangs in an alcove, and is his from the ledge before it (`flag.reach`, 300 px); hearts
are refilled only at the flag itself. Small tops carry no food: a scrap there is a stumbling block in front of a near-limit jump.

**Not in it:** stepping stones over long pools. With the alcoves and the rides there is no room for them in 1200 px.

**What must not be forgotten when it is changed.** A hop has to work with half of him still on the ledge (`sure()` in layout-bubbles.js), not only from the last
pixel of a round lip, where he slides off first. Before that rule two listed layouts made most of the bot's failures. After any change to the kit or the
generator make the list again: `node dev/level-seeds.mjs seeds bubbles` (R11.7). Without it the slowest seed took 33 s.

**The numbers** (medians over 20 seeds, classic -> bubbles). Firm 27 -> 15 %, soft 21 -> 22 %, air 53 -> 62 %. Filling 211 -> 211 loads, scraps of food 34 -> 33,
pick-ups 15 -> 15, creatures 75 -> 72, what falls as before. Jumps on the way 36 -> 24, of them over 80 % of his reach 8 -> 3; landings 196 -> 136 px wide, the
narrowest 96 -> 68; dangers by the clock 1 -> 4; creatures near the way 33 -> 16. In the browser, 60 seeds: median 3.1 -> 3.2 s, slowest 4.4 -> 4.4 s;
40 of the 60 came from the list (classic: 47). Drawing: no difference (about 12 ms).
Bot, 160 seeds: classic 144 at the first try, 160 within three, 2895 hearts, 338 deaths; bubbles 136, 156, 2756 hearts, 381 deaths.


### R11.6 The Kitchen Drain is goo (`layout-goo.js`, `goo`)

**What it is.** The drain is clogged. Four masses of leftovers lie right across it, 340 to 500 px thick, and the way up goes through them: he eats it. In each lie two
or three rows of cutlery and crockery that nobody can eat (the kit's own pieces in an `inedible` copy of their material), now and then a knife whose edge hurts,
so he has to steer. Between them are caverns with little to stand on, and most of that is goo as well.

**The way up is made of**: `clog` (a mass; two of the four have a dish of water or grease let into the top), `shelves` (hops onto goo grown out of the wall or round a
small firm thing: bitten away it is gone; one in four is firm), `bridge` (goo between two firm ends, longer than a jump, with a curtain of goo hanging down onto it: he eats
through the one and must leave the other, gate `door`), `heap` (a firm place 168 to 186 px over the goo: he builds the pile, gate `build`).

**The rules that make it climbable, and not a matter of boring straight up.**
- A tunnel as wide as his bite leads through every clog, clear of everything he cannot eat and of every edge (`burrow()`, kept as `pad.dig`; nothing hard is put into it later).
- No upright column as wide as he is goes through a clog without cutlery in it (`shafts()`), so nobody gets up by holding two keys.
- All room for his body, in air or in what can be eaten, hangs together from the start to the rest. What he cannot eat never moves, so a way he came can be gone back, and from
  anywhere he can get to there is a way to the top. Not proven: that he has enough in him to build with; half of the place is food, so he can go and get it.
- The hops between are proven by `joins()` and `surely()` as elsewhere.

**What falls** never got to him under a mass, so `level.drips` (R11.2) has it come from the ceiling over the gap of a hop and on both sides of the pile he builds.
Surges run on the clay as it is: a tunnel dug up under one gets wet.

**What must not be forgotten when it is changed.** After any change to the kit or the generator make the list again: `node dev/level-seeds.mjs seeds goo` (R11.7).
One try in twenty-five gives a level; after `bound` flights a seed gets a listed one. Goo that touches nothing fixed would hang in the air: shelves grow from the wall or round a core.
The bot of dev/level-play.mjs finds its way through goo with `burrow()` too, on the clay as it is at the time.

**The numbers** (medians over 20 seeds, classic -> goo). Soft 23 -> 49 %, firm 29 -> 16 %, air 49 -> 34 %. Filling 219 -> 490 loads, eaten through on the way 356 -> 1360 px.
Scraps of food 31 -> 29, pick-ups 12, creatures 65 -> 69, things that fall a little more often (`falls.rate` 1.15 -> 1.35). Places 20.7 -> 17.8 per 1000 px, jumps on the way
35 -> 16, landings 200 -> 148 px wide. Surges 4 -> 3. Made in the browser, 40 seeds: median 3.1 -> 4.0 s, slowest 4.5 -> 6.0 s;
29 of 40 from the list (classic: 22). `bound` (4e5) is what decides that: at 8e5 fewer come from the list and the median is 5 s. The maze and the towers have lists now
too (`bound` 1.2e6), for their slowest seeds.
Bot, 160 seeds: classic 146 at the first try, 159 within three, 1979.5 hearts, 224 deaths, 403 s; goo 135, 158, 1418 hearts, 134 deaths, 279 s: nearly as many hearts a minute (1.65 -> 1.58),
fewer in all, as the climb takes him less time. He fails at the first try more often, mostly when he has lost his way inside a clog.

**Made harder (2026-12-31).** The goo cost the bot 1418 hearts over 160 seeds against the classic drain's 1979.5. The rule is that a new layout may be harder, by what the hands must do, and never
easier. Now a clog has two or three rows of cutlery (more often three), and up to four `nests`: hollows 26 to 40 cells wide on the very tunnel that leads through it, with somebody living in each, so
he bites through a wall and has to fight where he cannot back away. What sits in a nest is there on every setting of the crowd (`rank` below 1/3), and so is somebody at the hops between
the clogs; those who were always there somewhere aside come with the crowd instead. The number of creatures, the filling (490 -> 510 loads) and the food (29 -> 30) are as they were.
Bot, 160 seeds: 1418 hearts, 134 deaths -> 1963 hearts, 255 deaths (classic 1979.5 and 224; an earlier run with another list in `seeds.js` gave 2000 and 270: call it level with classic),
hearts a minute 1.58 -> 1.76 (classic 1.65), 128 climbs at the first try, 156 within three (before: 135, 158).

### R11.7 The list of known seeds, and no level twice (`seeds.js`)

**The owner's words.** "the levels take a long time to load - why?" and "if there's a ready proven list - make sure the player doesn't run out of levels - otherwise yes, speed it up when ready."
Then: "loading time is important but it can also be done later - i feel like more things are going to change and final optimizing is kind of a last thing to do".

- `seeds.js` has 400 seeds for every layout (the six first ones and the four of this round) that give a level within their first three tries; each of them is that seed's own level.
- `main.js` (`nextSeed`, THE WALK) gives a player one after the other, from a place in the list of his own, kept in `localStorage['flushed.walk']`. So no level comes twice before 400 of that
  stage have been played; after that it is fresh seeds. `level.js`, `one()`, makes such a level in one try, 0.3 to 0.6 s, where a seed out of the blue took 1.4 to 2.7 s (and 8 at worst).
- `generate()` takes a level from the same list when a typed seed has used up its `bound`, as before, only that the lists were 24 to 60 long.
- **After a change to the generator or a kit** run `node dev/level-seeds.mjs seeds [layout]` (half an hour for all ten), then `check`. An old list does no harm: a seed of it that
  does not come out is made by `generate()`, only slower.

**For later: loading.** What a player waits for (this machine, headless Edge, other work going on at the same time; seconds, median over 4 openings or 12 levels, before this section; `now`: with the list; the openings
were not measured again; `node dev/load-times.mjs`):

| stage | open to playing, first visit | the same, warm cache | one level to the next (slowest) |
|---|---|---|---|
| sump | 34 | 2.7 | 1.8 (3.3), now 0.6 (1.2) |
| wall | 41 | 2.8 | 1.9 (2.0), now 0.6 (1.0) |
| boiler | 42 | 7.4 | 2.9 (8.5), now 0.8 (0.9) |
| laundry | 35 | 3.1 | 2.8 (5.1), now 0.6 (1.0) |
| drain | 31 | 4.3 | 3.1 (3.7), now 0.8 (1.4) |
| bath | 38 | 3.7 | 3.1 (3.4), now 0.7 (1.0) |

Nearly all of a first visit is the baking of the kit (12 to 26 s, in a worker) and then the cast (4 s and more, in the page), and every new stage has that wait once, behind "On to ...". Making the level is
what is left on a warm visit; its pictures take 0.1 to 0.2 s. In the order of what they would bring:
1. **Ready-baked clay.** The kits and sheets as files instead of baking them on the player's machine. Tried: the pieces and panels packed on one sheet 1280 wide, cut into strips of 2048 rows, every channel of relief and
   material as a grey webp of its own (q .9; in colour a webp halves the sharpness of the normals), albedo in colour at .92, its alpha without loss, the cast without loss. 5 to 7.5 MB a stage, 41.5 MB for everything; off by
   1 to 1.5 of 255 on average, no cell different; unpacked in 1 to 1.2 s in a worker. A boiler room opened with kit and cast in 3.0 s with the machine busy, instead of about 30. Not taken: it makes the repository and both apps
   40 MB bigger and has to be redone with every change to a kit or a figure. Each file must carry the key of what it was made from (`hashOf` of the kit, `version()` of a sheet), so that a stale one is left alone.
   Half the price: only the first stage, or only the kits.
2. **Kit and cast at the same time** instead of one after the other: 15.6 s instead of 23.4 (one run, boiler). Not taken because two graphics contexts at their largest at once were not tried on a phone.
3. **Levels in a worker, early.** One worker that keeps the kits (the page needs them for nothing else) lays out the next level while he plays and the next stage's first one while he fights the boss; only the pictures are
   made when asked for, because a level with pictures is 150 MB. Tried, and it worked with a new level in 0.7 s on a machine under full load; not tested enough to go live. Everything a worker hands over must be plain data: give `level.stage` back in the page,
   `main.js` and `world.js` compare it. Keep two kits, not six. Between two tries the generator has to let other questions in; it keeps its sizes in module variables (`sizeOf`, `work`), so they are set anew before each try.
4. **The stamp and workers.** A worker does not see the page's import map: what it imports comes without `?v=`, so from the browser's cache, up to four hours old. The worker that bakes the kits has that hole today. The way: the
   page hands the worker the stamp, and the worker fetches every module by its stamped address, puts the addresses of the finished ones into its import lines (and its own address for `import.meta.url`) and imports the result as a blob.
   Written, not tested. The test to write: a server that lets everything be kept for hours, two visits, only `consts.js` changed between them.
5. **The list on other machines.** The pieces' cells are cut from baked pictures. Two bakes here gave the same cells; another graphics chip may round an edge differently, and one cell is enough for another level: then the
   seeds of the list fail there and the level comes from `generate()`. Nobody has looked at a phone. Ready-baked kits would end it; otherwise keep the cells in a file of their own.
6. **Dressing a listed level from the player's own seed** (clay, food, creatures, pick-ups; not the way up) would make each seed of the list many levels. The place for it is in `attempt()` where the way is finished, before the filling. Not needed while there are 400.

### R11.8 The Drain's clogs get a crack, and what lives in the goo digs (2027-01-01). Overrides R11.6 where they disagree.

**Why.** The user, after playing the goo: "the kitchen drain has so much blockage that it's not really all that fun anymore, you just spend most of the time slowly eating
through stuff. there should always be a way to jump through areas, even ones that are clogged up, and if, as you go up, there are bugs in the thick clumps, maybe they can
eat their way through to you, opening up channels for you to walk through?"

**What it is now.**
- Five masses instead of four, each 250 to 370 px thick, so that what lies between them is as short as it was. `fill` .5 -> .38.
- **The crack** (`stairs()`): through every mass a flight of steps in the open, from the place below out onto the top. A hop is 48 to 64 px up onto a step 40 to 56 px wide
  (now and then a landing), with 104 px of room over it. At a wall, or by chance, the flight turns: one more step, and from that back up onto a step that hangs over the way
  he came. Under the mass the steps hang from it as a tongue of goo. Every clog is proven with `climber`, jumps alone, at nine tenths of his speed and jump (`C.weak = .9`).
  A clog is no gate any more: `pad.gate` is null and `pad.crack` holds the middle of every step's top. The gates of a level are the place he builds up to and the bridge.
  He may still eat a way of his own: all of it is soft.
- **Cutlery**: every row runs from wall to wall with gaps of 64 to 176 px. Nothing is laid in the crack (a knife keeps 40 px away), in a nest, or between a nest and the steps.
  `shafts()` is gone and `burrow()` proves nothing any more (it is still exported: dev/level-play.mjs imports it).
- **The dish** on a clog goes where the crack does not come out; a smaller bowl where the big one has no room.
- **Nests** (`nests()`): up to four hollows in a clog, shut all round, 128 to 400 px from a step on the side its flight comes from (over the lower steps: there a tunnel
  comes out into the room over them, not under a step). In each lives one walker of the stage, `level.enemies[].digs = true`: never a thrower. Most are there on every setting (level.js swaps ranks so that they are);
  where nobody was left to swap with, one comes only with the bigger crowd and its hollow stands empty (about one in six at `enemyCount` 1).
  A hollow is `noFill` and `route`: the clay that is laid far from his way filled two up again, and a grater was stood in one.
- **Digging** (world.js, `gnaw()` and `nibble()`): one that digs smells him through the goo, 440 px to either side, 230 px above it to 330 px below. It heads for him and eats
  what is in its way: a tunnel 76 px high, level or one in two up or down, at 62 px/s times `enemySpeed`; straight over or under him it goes on past and turns. What it eats is
  gone (`burnt`) but for crumbs that fly out behind it, and he hears it bite. It eats only what he could eat. At anything else, or a pool, it tries level, then the other
  slope, then the other way, and after three of those it rests for 7 s. Where its tunnel meets a drop it is out: it rests 3 s and is a walker like any other. The tunnel stays.
- **The crack is not theirs** (`level.keep`, boxes in px; `noDig` in world.js): the room over every step, the step itself 28 px deep and its riser. What digs eats none of
  that; when its tunnel touches it, it has eaten up to it and is out. So the way he can jump stays whatever they do. (Before this, the first one I watched in the page ate
  the step he stood on.)
- Hints `crack` and `nest` replace `plug`.

**What must not be forgotten.**
- Never sort with a comparator that draws from `rnd()`. Node and a browser's engine ask a different number of questions, and the level is another one: `level-seeds.mjs check`
  said 8 of 40 held and none was the same. Draw once, then sort.
- `keep` boxes are exact to the cell. One cell more round the room over a step is a skin of goo nobody who digs may eat: the tunnels ended one cell short of the crack.
- Every step must hang on the mass (`held2()`: 400 cells or more hang together with it). A turn step near the top of a clog can float free, and level.js clears
  away what floats and is small (`hang()`): three of 24 levels had lost their last step, and with it the last hop was 100 px.
- world.js is one closure with hundreds of functions: a second `function bore` silently took the place of the one that lets a shot bore through clay.
  dev/world-golden.mjs caught it (5 runs differed). The digging is `gnaw()` and `nibble()`.
- Test on 60 levels, not 24: the hollow that was filled up and the one with a grater in it showed only there (seeds 27 and 59).
- After any change to the generator: `node dev/level-seeds.mjs seeds goo`, then `check goo` (R11.7), then `node dev/level-golden.mjs goo --write`.

**Tests.** dev/level-test.mjs, the goo block: five clogs and none a gate; every crack has three steps or more, each hop no more than 64 px up and 104 px aside, ground under
every step and 76 px of room over it (a meal may lie on a step), no knife beside it; every one that digs sits in a hollow shut all round; 2 to 4 places he must eat or build;
jumpable share .85 to .98. New tools: dev/goo-look.mjs (a picture of the cells of each level, and why tries fail), dev/goo-dig.mjs (he stands near each one that digs: what it
eats, whether its hollow is open afterwards, whether he can walk its tunnel, whether a step was lost), dev/goo-same.mjs (the same seeds here and in a headless Edge).

**Numbers** (all by machine; nobody has played it).
- About 28 % of seeds give a level (400 of 1453, found in 58 s). From the list a level takes 407 ms (slowest 691); 40 of 40 hold in the
  browser and are the same as in node. dev/level-test.mjs on 60 levels: 22242 passed, 0 failed. Per level: 33 to 38 steps, 12 to 25 pieces of cutlery, 1 to 8 nests, 1 to 8
  that dig, soft share .39 to .43, 382 to 431 loads of filling, 27 to 41 meals.
- The bot (dev/level-play.mjs, 128 levels, seeds 1 to 128, each layout):

  | | first try | median time | deaths | hearts lost |
  |---|---|---|---|---|
  | goo, R11.8 | 115 of 128 | about 190 s | 155 | 1563.5 |
  | classic Drain | 111 of 128 | 359 to 419 s | 200 | 1688 |

  So it costs a little less than the classic Drain in hearts (7 %) and is climbed in half the time. The rule was "at least as hard as classic, by technique": by the
  bot it is just under. Not tuned further before the user has played it; if it is to be harder, more rows or narrower gaps, never less food.
- What digs (dev/goo-dig.mjs, 14 levels, he stands on the nearest step for 14 s): 62 dig, 40 open their hollow to the open (65 %), 22 come right up to him, he
  can walk the tunnel of 53 (85 %), no step was lost. dev/level-golden.mjs: every other layout and all classic stages exactly as they were; goo recorded anew.
  dev/world-golden.mjs: the old stages play exactly as they did.
- Not checked: play by hand; an upright phone; whether crumbs or a mass that falls after a tunnel can shut a crack for a while; how it sounds when three dig at once.


## ROUND 9 (2026-12-27): the last three levels: the Laundry, the Kitchen Drain, the Bathroom. This section overrides everything below.

**The user's words.** "you can make the next level of flushed when you're ready"; "make sure that with each level, the designs and shapes
are a bit different - they should feel like different worlds"; "maybe you can spin up several agents to make all the levels of flushed."
Standing words that still hold: on the bosses, "i like the hand at the end - mushroom and monkey are good - washer is fine - but replace
the others with animals ... some animal that is the disposal - maybe a shark with a big open mouth and rows of teeth"; levels "should
all feel different and get more difficult as you go"; the friend freed is "just decorative"; "characters will be a WIP ... don't go too
crazy designing them"; in a boss room there was "still not enough food"; any crackle or pop in the sound is read as a fault; music is
"more nostalgia, a little more uplift, and charm ... music for an adventure" (not pentatonic, not funk or jazz).

**What this round is.** Three new stages in stages.js, each with `wip: true` (not on the title, not led to from a win; `?stage=<id>`
plays it): `laundry` (4, the Washer), `drain` (5, the Disposal: a shark), `bath` (6, the Hand; `last: true`). Read their records and
comments. Their sprite names are `FRAMES_LAUNDRY`, `FRAMES_DRAIN`, `FRAMES_BATH` in consts.js (each described there); pools `grease`
and `blue` are new in `POOLS`. The stages `sump`, `wall` and `boiler` must play exactly as they do now.

### R9.0 Rules for every agent

All of R7.0 and R8.0 hold (your files only; never leave a module that fails to import: side copy, prove, swap in one step; at most 8
samplers a program; nobody writes `stage.id === '...'`; test in your own tab with `?manual&start&seed=N&stage=<id>&mute`, close it
when done; never start or stop the server; heavy node tests one at a time; your report goes to the main session; never copy a
creature, a level or a look from an existing game). And:
- **Many agents share this folder now.** Who owns what:
  - PLACE: `level.js`, `dev/make-kit.mjs`, `dev/level-*`, and joining the kits to the generator.
  - KIT-4, KIT-5, KIT-6: one kit each: `kitdoc-laundry.js` / `kitdoc-drain.js` / `kitdoc-bath.js` and the `.claycraft` built from it.
    A kit agent touches nothing else. If `dev/make-kit.mjs` needs a line to know a new kit, ask for it in your report; do not edit it.
  - WORLD: `world.js`, `boss-monkey.js`, `boss-mushroom.js`, `boss-stoker.js`, new `boss-washer.js`, `dev/world-*` of its own.
  - BOSSES: new `boss-shark.js` and `boss-hand.js` with `dev/world-shark-test.mjs` and `dev/world-hand-test.mjs`. Nothing else: what
    a boss needs from `world.js` it asks WORLD for in its report, and stands in for meanwhile.
  - CAST: `sprites.js`, `live.js`, `dev/sprites-view.html`, `dev/live-view.html`. LIGHT: `render.js`, `audio.js`, `music.js`, `songs/`.
  - Main: `main.js`, `index.html`, `consts.js`, `stages.js`, `touch.*`, `dev/stamp.mjs`, this file. Want a name or a number changed
    there? Say so in your report.
- **Order.** Stage 4 first, then 5, then 6. An agent that works on all three reports after each stage so main can join and play it.
- **Goldens.** PLACE and WORLD: once round 8 is settled, the goldens cover `boiler` too; all three old stages keep passing to the end.
- **Each level is a different world** (the user's rule). Not only its colours: its SHAPES. What a platform is, what its outline is,
  what the wall behind is made of and how the room is put together must be this stage's own. A screenshot of any stage in grey must
  still be told from the others. The six shape languages:
  | stage | what the ground is | outlines | the room |
  |---|---|---|---|
  | sump | lumps of mould, mushroom caps, slime | blobby, dripping | a cave with pools |
  | wall | plaster ledges, curves and hills | plain, rounded | a wall cavity |
  | boiler | iron catwalks, round tanks, pipes | long straight runs, rivets, big circles | zigzag floors |
  | laundry | machine tops, sagging sheets, folded piles | soft: catenary curves, stacks of rounded slabs, round doors | two towers of machines with washing hung between |
  | drain | forks, spoons, plates, bones, bottle caps | thin, tilted, pointed; discs on edge | a bent pipe with two wide trap rooms |
  | bath | porcelain curves, tile shelves, soap, rolls | big smooth sweeps against a square tile grid | a pipe that opens into a tiled room |
- **Stand in for what is not there yet**, and say so: a frame not baked is a plain lump; a level without this round's lists has none;
  a boss without its world feature fakes it in its own test room.
- **A boss fight is measured in a REAL room** (round 8's lesson: the Stoker took 100 to 180 s in its test room and about 7 minutes in
  generated rooms, because the room got in the way). Every boss room carries `level.perches = [{ x, y }, ...]`: at least two standing
  places, one each side, out of the boss's reach, with a clear shot at what the player has to hit. A fight should take a script with
  a plain cannon 120 to 200 s in generated rooms; report the time, the hearts lost and the tries over at least 6 seeds.
- **The route never needs a new thing.** Lines, belts, chutes, noodles, cooled or turned or eaten anything are shortcuts and the way
  to treats. The generator's proof of a climb uses plain jumps; hazards are things he may not touch.

### R9.1 Stage 4: the Laundry, and the Washer

The laundry in the basement: bright, clean, soft and a bit silly after the dark Boiler Room. **Colours**: white and pale blue tile,
powder-blue and mint enamel machines with chrome doors, cream sheets, and the washing itself as the loud colour (red socks, striped
towels, a yellow rubber glove, pink pants). Cool white light. **Shapes** (see the table): there is hardly a plain ledge. Firm ground is
the TOPS OF MACHINES stacked in two towers up the sides (washers and dryers with round glass doors, some stacked crooked), shelves of
folded towels (stacks of rounded slabs: stairs), and wicker baskets (bowls). Between the towers hang SHEETS: cloth slung from two
corners, a soft catenary he stands in the bottom of (`dip` and `wave` pieces of cloth; they are level clay: firm, edible, tough 1.5).

What is new to play, each one small:
- **Washing lines** (`level.lines = [{ x0, y0, x1, y1, sag }]`): a rope between two hooks, hanging `sag` px (30 to 60) at its middle.
  It is not in the clay grid. He lands on it from above and walks along it; it dips up to 26 px more under him and springs back, and a
  jump from a line that is on its way up goes up to a fifth higher. He passes up through it from below, and drops through with Down.
  Enemies and poop ignore lines. Washing (`wash.*`) hangs from lines as decoration and sways as he passes.
- **Belts** (`level.belts = [{ x0, x1, y, v }]`): a run of ledge top that carries whatever stands on it at `v` px/s (40 to 110, either
  way; always less than his run). Enemies, food and loose things ride too. Drawn as `belt.0/1`.
- **Chutes** (`level.chutes = [{ x, y, to: { x, y }, vx, vy }]`): a washer door (`door.*`). Up or Down in front of one: he hops in, it
  spins for 0.7 s (`door.spin`), and he is shot out of the door at `to` (always higher) with `vx, vy`. One way. Never the only way.
- **Suds and soap**: the filling is soft foam (`Suds`, toughness 0.5: eating it makes white poop) with bars of hard soap in it
  (`Soap`, toughness 3, its top slippery). Some ledge tops are soapy (`gen.slick`).
- **Who lives here**: socks (walkers), irons (hoppers), moths (drifters); they throw buttons. From above: pegs, bleach drops, washing
  powder (edible). Pools are water or bleach.
- **Shape** `gen.shape: 'hang'`: towers of machines at the sides rising in uneven steps, the way up crossing the room on sheets;
  lines give a second, quicker way across; chutes skip a floor.

**The Washer.** A huge, old, front-loading washing machine with a face: cream enamel gone a little yellow, two dials for eyes, a soap
drawer for a brow, the round glass door its mouth and belly, a drain hose it waves about like a trunk, four short feet. About 330 px
tall and 300 wide. It gets about by rocking and hopping. Pompous and house-proud: it cannot bear a dirty wash, and that is how it loses.
- `sleep` (switched off against the back wall) until he comes near, then `wake`. Its enamel shrugs poop off (a quarter of its worth);
  poop on its DOOR GLASS counts in full. Touching it costs half a heart.
- Its programme, with pauses that shorten as its health drops:
  - `fill`: the hose rears up and sweeps a jet of soapy water across the room in an arc for about 1.4 s (`soapjet.*`; half a heart and
    a shove; a tell of 0.6 s). It leaves `sudspatch` on the floor: slippery for 6 s.
  - `spit`: the door swings open (`washer.open`, a tell of 0.5 s) and it spits three to five balls of laundry at him (`ball.*`: half a
    heart). Where they land they are food (`Food sock`). **While the door is open, poop that goes in stays in**: `dirt` 0..1 on the
    boss, about 24 bits to fill (`grime.1/2/3` on the glass). The door is open for about 2.2 s.
  - `hop`: two or three hops toward him; each landing sends a `shock` both ways along the floor (jump it; half a heart).
  - `spin`: it shuts the door, winds up for 0.8 s and slides the width of the floor like a curling stone (one heart; get on a ledge).
    Hitting the wall stuns it for 1 s (door glass exposed).
- **A dirty wash throws it off balance.** If `dirt` is over a half when it spins, the spin goes wrong: `wobble` (it lurches about the
  floor for 2 s, a panel falls off: from then on poop on its body counts a half), then `dizzy` for about 5 s: stopped, the door
  hanging open, socks spilling out. Event `bosseat` (`stage.text.open`). Dizzy, everything counts three times, and **biting the
  washing out of its door** is the big one: each bite as much as a second of poop, and it fills the gut. Then it shakes itself,
  `dirt` is 0, it is about 12% quicker. Three dizzy spells with a plain cannon should win.
- The first time poop bounces off its enamel main is told (`bosshint`); the room has a sign: "Poop in its door when it opens. It hates a dirty wash."
- `out`: on its back, door open. The friend is not in a jar here: a net laundry bag on a hook on the top ledge (`stage.props.jar:
  'bag'`: frames `bag`, `bag.open`, used exactly as `jar`, `jar.broken`). Friend `rabbit`.
- Room: `level.boss = { kind: 'washer', x, y }`, a flat floor the width of the room with nothing standing on it, ledges up both sides
  from 150 px up (its spin passes under them), `level.perches`, `level.friend`, food falling in while the fight is on.

### R9.2 Stage 5: the Kitchen Drain, and the Disposal

Under the kitchen sink of a busy restaurant: the waste pipe, the grease trap and everything that went down them. **Colours**: wet
slate and dull stainless steel for the pipe, dark bottle green in the shadows; the colour is the FOOD: tomato red, mustard, pea green,
noodle cream, beetroot, burnt orange; amber grease that glows where light comes through it. Cold daylight from the strainer above.
**Shapes**: nothing is level and nothing was built. The ground is cutlery and crockery jammed across the pipe: forks (he walks the
handle; the tines are a comb), spoons (the bowl is a dip), broken plates on edge (arcs) and flat (tilted discs), chopsticks (thin
ramps), bones, bottle caps, a colander (a bowl full of holes), a whisk. Slopes of 8 to 25 degrees are the rule; the kit's `ramp`,
`arc`, `dip`, `wave` and `bowl` kinds carry the level, `ledge` is rare. The pipe is narrower than the other shafts (about 900 px of
the 1280 is open, the rest pipe wall) and bends: it widens twice into a trap room with a wide pool.

What is new to play:
- **Noodles** (`level.ropes = [{ x, y, len }]`): a fat noodle hanging `len` px (120 to 320) from a fixed top. Up while touching one
  grabs it; Up and Down climb at 150 px/s; Jump lets go with a hop; it swings a little. Eating at a noodle eats it from the bottom
  up (it is food: `Food noodle`, cream poop). Not in the grid. Enemies ignore them.
- **Blades** (cells of a material with `sharp: true`: `Blade`): knives and graters stuck in the wall. Touching the edge costs half a
  heart and throws him off, as a hot pipe does, and it never cools; it cannot be eaten. The flat and the handle are ordinary clay.
  (WORLD: one rule for `hot` and `sharp` cells.)
- **Surges** (`level.surges = [{ x, w, y0, y1, period, on, phase }]`): a fall of water down a stretch of the pipe that runs for `on` s
  (about 2.5) in every `period` (about 7): somebody upstairs is rinsing plates. It pushes him down as a stream does, harder; poop piles
  under it wash away. A gurgle and a trickle warn 1 s before.
- **Leftovers**: the filling is soft scraps in many colours (`Scraps *`, toughness 0.7: his poop goes every colour here) with bones in
  it (`Bone`, toughness 3.5). The most food of any level and the most enemies so far. Greasy tops are slippery.
- **Who lives here**: roaches (walkers, quick), meatballs (hoppers), flies (drifters); they throw pips. From above: forks, hot grease,
  banana skins (edible). Pools are grease (slow, harmless) or water.
- **Shape** `gen.shape: 'tilt'` as above; the proof of the climb has to hold on slopes (he slides on a greasy slope steeper than 18
  degrees: such tops are never the only way).

**The Disposal.** A big shark who lives in the grease trap and eats whatever comes down: slate-blue clay with a pale belly, small
round eyes set wide, a grin with ROWS OF TEETH (three rows), a notch in the back fin, a fork stuck in its side that it has not
noticed. About 360 px of it shows at the top of a lunge. Greedy, cheerful, not clever. The house rule holds: no nose (nostrils no).
- The room: the floor is under water. `level.sea = { x0, x1, y, depth }`: plain water from wall to wall, its surface at `y`, about
  170 px deep; he can wade and swim in it as in any water (slowly). Ledges up both sides start about 90 px above the surface, the
  first row within the shark's lunge, the higher ones not; `level.perches` are above its reach. A jar with the friend on the top ledge.
- Only what is above the water is drawn (the frames say so). It swims (`shark.fin*`) along under the surface, `peek`s, and does one of:
  - `lunge`: the fin circles under him for 0.7 s, bubbles rise, then it comes up under him with its mouth open (`lunge0`, `lunge1`),
    to about 330 px above the surface, and falls back with a `splash` (a wave runs both ways: jump it or be shoved; no hurt). Caught
    in the mouth: one heart, and he is spat out across the room.
  - `gulp`: at the surface, head back, mouth wide for about 2.4 s: a `whirl` on the water and everything loose in the room, him
    included, is pulled toward the mouth (he can run against it on a ledge; in the water he cannot). Swallowed: one heart.
  - `spit`: blows four to six pieces of rubbish up in an arc (`trash.*`: bone and can cost half a heart; fishbone and core are food
    where they land).
  - `thrash`: rolls and slaps the water: two waves along the first row of ledges (jump them; half a heart).
- **Its teeth are its health.** Three rows of eight. Poop on its hide counts a quarter. **Poop that goes into its open mouth** (the top
  of a lunge, all of a gulp) knocks teeth out: one tooth for about every 6 bits (`tooth` flies out; it lands as hard food, `Tooth`,
  toughness 3, white poop). The boss bar is drawn as teeth (main: `world.boss.teeth = { rows, left }`).
- **A row gone: toothache.** `ache` for about 5 s: it lies still at the surface near a wall, a flipper on its jaw, the back fin up.
  Event `bosseat` (`stage.text.open`). Everything counts three times, and **biting its back fin** is the big one (it can be reached
  from the first row of ledges or from the water): each bite as much as a second of poop. Then it dives, the next row of teeth has
  moved forward (a shark's do), and it is about 12% quicker. Three rows: `out`, belly up with a gummy grin. A plain cannon and three
  spells of toothache should win. On easy it grows four teeth back when he is flushed.
- The first time poop slides off its hide main is told (`bosshint`); a sign: "Its teeth are its health. Poop in its mouth when it opens wide."
- Friend `cow`, in a jar as usual.

### R9.3 Stage 6: the Bathroom, and the Hand

The last climb: up the soil pipe, through the cistern and out into the bathroom itself, where everybody was flushed from. The
brightest level. **Colours**: white porcelain and white tile with pale grey grout, chrome, and bathroom pastels: mint, baby blue,
lilac, a pink bath mat, a yellow duck; toilet-cleaner blue in the pools; daylight at the top. **Shapes**: big and smooth. The ground is
sweeps of porcelain (wide `arc`, `dip` and `bowl` pieces, glossy, slippery when wet), with a SQUARE TILE GRID behind and tiled
alcoves and shelves set into the walls (the only flat ground, and the only shelter); soap bars, toilet rolls (round, on their sides),
a chain of big chrome beads hanging down the middle of one stretch (decoration), a float ball. Everything is at giant scale: a
toothbrush is a bridge.

What is new to play:
- **THE FLUSH** (`level.flush = { period, warn, dur, drop }`, from `gen.flush`): somebody upstairs keeps flushing. Every `period` s:
  a rumble and the room shakes a little for `warn` s (main shows "Flush coming: get under something!" the first two times), then a
  torrent comes down the whole width of the shaft for `dur` s (`torrent.*`). **Under cover he is safe**: cover is solid clay within
  150 px above his head and at least as wide as he is. Out of cover he is washed down: carried at about 300 px/s until the torrent
  ends, he grabs a ledge that has cover, or he has fallen `drop` px; no hearts lost. Loose things, poop in the air and enemies out
  of cover are washed down too; set poop stays. Events `flushwarn`, `flush`, `flushend`. The flush stops while a boss fight is on
  (the Hand has its own), and never comes in the first 20 s of a level.
  PLACE: every flag is under cover, and from any place on the route there is cover within about 4 s of travel (`level.covers =
  [{ x, y }]`: a standing place under each alcove, for the proof and for hints).
- **Wet porcelain**: slippery tops (`gen.slick`), and he slides down any porcelain slope steeper than 14 degrees.
- **Paper and limescale**: the filling is soft wet paper (`Paper`, toughness 0.5, white poop) with limescale in it (`Scale`,
  toughness 3.5).
- **Who lives here**: rolls (walkers), plungers (hoppers), puffs of air freshener (drifters); they throw blue tablets. From above:
  toothpaste, combs, and the wall stage's ducks (dirty ones too). Pools are cleaner (`blue`: hurts) or water. The most and the
  toughest enemies of the game.
- **Shape** `gen.shape: 'bowl'` as above; the top fifth of the shaft opens out from pipe to tiled room.

**The Hand.** Whoever keeps flushing. A giant hand in a yellow rubber glove (a frilled cuff, a little too big) that comes down into
the room from above on a long arm; about 420 px from wrist to fingertips. It never speaks; it acts: drumming fingers, a wagging
finger, a fist. It cannot bear to get dirty, and that is how it loses.
- The room is the inside of the toilet bowl and the bathroom above it: `level.rows = [y, ...]` (the floor and at least three rows of
  ledges and alcoves; every row has at least one place under cover), `level.lever = { x, y }` (a flush lever high on one wall, out of
  his reach but not out of a cannon's), `level.boss = { kind: 'hand', x, y }` (where the wrist comes in: top middle),
  `level.perches`, `level.friend` (a jar, top ledge).
- It hangs over the room (`hand.wait*`), follows him, `point`s, and does one of:
  - `slap`: a `shadow` shows on the row he is on for 0.7 s, then the flat hand comes down on it (one heart; a `shock` runs both ways
    along the row). The hand stays down for 1 s: its fingers are there to be pooped on.
  - `grab`: an open claw comes for him, slower, wherever he is (a tell of 0.6 s). Caught: it squeezes (half a heart) and throws him
    down to the floor. Dodged: the fist closes on air and is still for 0.8 s.
  - `flick`: it flicks three bath toys at him one after another (`toy.*`: half a heart; they do not turn to food).
  - `pull` (from its second spell on): it reaches for the lever (`reach`, 1.2 s) and hauls it down: the room is flushed for 2.6 s by
    the shaft's rule (cover is safe; out of cover he is washed to the floor and loses a heart; poop piles go). **Poop on the lever**
    (about 8 bits, `smear`) makes its grip slip: that flush does not happen and the hand shakes itself off (1 s still).
- **Its fingers are its weakness.** Poop on the glove's back and palm counts a quarter. Each of the five fingertips has `dirt` 0..1
  (about 8 bits to soil one: `smear` on it, and that finger curls away, so the next slap and grab have a gap there). **All five
  soiled: DISGUST.** `eww` (2 s) then `wipe` (3.5 s), low over the floor, not looking. Event `bosseat` (`stage.text.open`).
  Everything counts three times, and **biting a finger** is the big one: each bite as much as a second of poop (`hand.hurt`). Then
  it is clean again, shakes its `fist`, and is about 12% quicker. Three spells of disgust with a plain cannon should win.
- The first time poop slides off the glove main is told (`bosshint`); a sign: "It hates dirty fingers. Poop on all five."
- `out`: limp, the glove half off, a floppy wave, and it is pulled up out of sight; the lid opens (daylight comes down); the friend
  is freed (`wombat`). The stage has `last: true`: main plays the ending (all the friends, by name, cheer on the rim) in place of
  "On to ...". Tune `finale`.

### R9.4 What each agent makes

- **KIT-4, KIT-5, KIT-6** (one stage each; model: `kitdoc-boiler.js`, `kitdoc-sump.js`, `dev/make-kit.mjs`): the kit document of the
  stage, by the stage's shape language above: the same layers by role and the same piece KINDS as the other kits (ledge, ramp, arc,
  dip, wave, bowl, block, stone; nine wall panels; far panels ending in `coarse`; front pieces), so that the generator can use it,
  but every piece drawn for this place; plus the stage's own kinds: laundry `machine` (washer or dryer body with a round door, three
  sizes; its top is ground), `stack` (folded towels), `basket`, `sheet` (cloth dips, three widths); drain `fork`, `spoon`, `plate`,
  `stick` (chopstick ramps), `cap`, `blade` (its edge cells are `Blade`), `trap` (the pool room's bowl); bath `sweep` (wide porcelain
  arcs and dips), `alcove` (a tiled recess with a roof: cover), `soap`, `rollp` (a toilet roll on its side), `brush` (a toothbrush
  bridge). The boss rooms' fixed pieces: laundry none (a bare floor), drain the trap's rim and ledges, bath the bowl's rim, the
  lever's plate, the lid. Materials by name prefix as now, with the stage's own (R9.1 to R9.3), `sharp: true` on `Blade`. Signs as
  the other kits have them. Open the built kit in clayCraft (`/claycraft/index.html?open=<address>`), look at every piece, and send
  the main session a picture or two with your report. Report the bake time cold and cached, and every piece kind with its sizes.
- **PLACE**: after round 8. The three shapes (`hang`, `tilt`, `bowl`) as per-stage section tables; the lists of R9.1 to R9.3
  (`lines`, `belts`, `chutes`; `ropes`, `surges`; `flush`, `covers`); the boss rooms with `perches` (and `sea`, `rows`, `lever`);
  enemies, falls, food by the stage records; `dev/level-test.mjs` and `dev/level-play.mjs` for all six stages; the kits joined as
  they arrive (until one does, a stand-in kit recoloured from an old one, said so).
- **WORLD**: lines, belts, chutes; the new kinds by what they move like (sock as soap, iron as sponge, moth as bubble; roach, meatball,
  fly; roll, plunger, spray), their throws and falls; `sharp` with `hot`; ropes; surges; the sea (swimming is as in any water);
  THE FLUSH and cover; `stage.props.jar`; `stage.last`; `boss-washer.js`; registering `shark` and `hand` in `BOSSES` and giving
  BOSSES what its report asks for. `world.debug` helpers for each new thing. Tests per stage as in round 8.
- **BOSSES**: `boss-shark.js` (R9.2) then `boss-hand.js` (R9.3) on the `BOSSES[kind](api)` seam, modelled on `boss-stoker.js`, each
  with a node test in its own test room (every state, the opening, the three spells, `out`, the friend) and
  `world.debug.boss(state)` support. Report what you need from `world.js` that is not there.
- **CAST**: `FRAMES_LAUNDRY`, then `FRAMES_DRAIN`, then `FRAMES_BATH`, each baked for its stage only, with everything every stage
  needs. The three bosses have to be characters at a glance (R9.1 to R9.3) and their openings have to read: `washer.dizzy`,
  `shark.ache*`, `hand.eww*`. Friends `rabbit`, `cow`, `wombat` from the pictures named in consts.js, three poses each, behind their
  names. See-through frames marked as such. `dev/sprites-view.html?stage=<id>`.
- **LIGHT**: picture: `grease` and `blue` pools by their fields; `look.motes.bubbles` (soap bubbles: round, rimmed, drifting up);
  see-through sprites (`torrent.*`, `soapjet.*`, `whirl.*`, `shadow`, `grime.*`, `smear`) not writing depth; the pictures and frame
  times of the old stages unchanged. Sound for every event of R9.1 to R9.3 (nothing may click or pop: count steps over 0.15). Seven
  tunes with the site's own tool (never edit `/music/`): `climb-laundry` (a bouncy waltz, music-box and whistle, a washing machine's
  slosh for a beat), `boss-washer` (the same going round too fast); `climb-drain` (sneaky and jaunty, a low reed, plucked strings);
  `boss-shark` (a big comic chase, NOT two alternating low notes); `climb-bath` (bright, hopeful, the nearest to a theme tune:
  nearly home); `boss-hand` (grand and silly); `finale` (the theme tune, all out, 30 to 40 s).

### R9.5 Settled while building

**From main (2026-12-27):** the boss bar is a row of teeth when `world.boss.teeth` exists (`#bossteeth`: as many as `teeth.left`
was when first seen, the lost ones drop out from the right); the ending (`stage.last` and the boss beaten): the win card reads
"Flushed no more!", names every stage's friend (`FRIEND_NAMES` in main.js: rabbit Bun-Bun, cow Patty, wombat Cubby) and its
button starts again from the Sump; `flushwarn` shows "Flush coming: get under something!" the first two times (not in the
boss fight); the pause menu has "Quit to title", the title has the site's way back ("Poop Friends", `pfClay.home()`; all menus wear the clay kit, `/menu/CLAY-UI.md`, since 2026-12-28), and `window.appBack` is the Android app's Back
(play to pause, pause to title, title: false). A made-up Escape no longer puts the thumb controls away.

**From PLACE, the Boiler Room (round 8's level, live in `level.js` since 2026-12-27 22:48):**
- Tests: boiler 200 seeds 0 failed (with the climb proof); goldens for wall and sump "all 50 exactly as they were"; sump 200
  seeds 0 failed; wall 1 failure (seed 167, the same with the committed `level.js`: older than this work). PLACE's bot finishes 181
  of 200 first try, 190 within two, median 274 s; never finished: seeds 29, 41, 66, 67, 68, 151, 158, 172, 188, 192 (all pass the
  climb proof; only 66 and 192 were looked at: food lower down that the bot does not use). Generation 2.2 s median; kit about 20 s
  cold, 0.55 s cached; level data 160 MB (wall 167).
- The Stoker's room: a link ledge each side onto the furnace top, a ledge at 228 px each side (above his touch, 153 px); he sleeps
  at x 1000 (or mirrored); the friend on row 5; the exit above row 6 on the right. `FLUE` in `ROOMS.stoker` (the wall flues' mouth
  height) is 104: from the 228 ledge there is no clear line to a wall flue; at 200 there is, but WORLD's script then does worse
  (524 s, 6 of 36 not won) because it never goes to that ledge. Kept at 104 until somebody has played both.
- **The fight in real rooms (WORLD's script, 36 seeds): 317 s on average, 15.1 hearts, 1 not won in 900 s** (the old room: 397 s,
  18.9 hearts, 2 not won). Still far over 120 to 200 s: WORLD tunes `SHARE` / `DOZE`, and lowers his touch by 4 px (the link ledge
  is at 152, his touch reaches 153).
- Wisps: two in five removed in the top third (`fewer: { wisp: .4 }`). Seed 9's last platform was reachable all along (a bot fault).
- New names: piece kinds `catwalk`, `flue`; `climber.hot`; material `Food coal` (his thrown coals; the seams are `Coal`). Kits with
  catwalks get a new cache key. Test limits relaxed for the boiler: up to 10 fewer foes; the Stoker needs 116 px of headroom and
  260 px to the wall.
- Known: some seeds have few machines (vents 1 to 9, median 6; hot pipes 1 to 7, median 5; valves always 5). The furnace still
  splits the floor: you cross over the top. The boiler still uses some plain ledges, arcs and clay masses beside its catwalks,
  tanks, portholes and brick arches.
- Not checked: nobody has played it by hand; sound, touch, an upright screen; the boss room on any seed but 3.

**From WORLD, stage 5 (done 2026-12-27; `shark` registered; own test rooms only; new `dev/world-drain-test.mjs` 56 ok):**
- **PLACE: the lowest ledges of the shark's room are 90 px over the water** (`SEA_HOP = 665` takes him 109 px over the surface).
  **List the sea in `level.pools` too** (`kind: 'water'`, the same box): the renderer draws pools, the world counts the two as
  one. Keep a noodle's ledge narrow or its landing ledge lower: right under a wide one he bumps his head when he hops off.
- On `world` (empty when the level has none): `ropes[]` `{ x, y, len, cur, a, av, s, skip }` (`cur` = px still there, `a` = swing
  in radians), `hero.rope`, `hero.byRope`; `surges[]` `{ x, w, y0, y1, period, on, phase, state: 'off'|'warn'|'on'|'tail', t }`
  (their water goes through `world.water`); `sea` (also in `world.pools` with `sea: true`; never drains or fills); `hero.slide`
  -1 / 0 / 1; `boss.teeth = { rows, left }`.
- Events: `noodle`, `climb` (every 34 px), `letgo`, `cut`, `surgewarn`, `surge`; hot grease uses `scald`. Lent to bosses:
  `pull(m, v, reach, dt, who = hero)`. Debug: `rope(k, s)`, `surge(k)`, `fall(kind, x)`, `tilt()`, `sharp`, `pull`.
- Chosen: a noodle can be grabbed with its end up to 14 px above his head; Jump lets go even with Up held; he can shoot from a
  noodle and the recoil swings it; a hit knocks him off; a bite takes 40 px. Peel is harmless, slippery and edible. Under a surge
  he jumps about a fifth as high; a ledge overhead keeps him dry. The 14 degree `Porcelain*` slide is already in (he can stand on
  the middle and ends of a sweep); greasy slopes over 18 degrees slide (`Slime grease*`, `Grease*`). Blades cannot be eaten,
  burnt or blown up.
- Shark with ledges at 90 px, 6 seeds: careful 6 of 6, 151 s (85 to 219), 11.4 hearts; first timer 6 of 6, 108 s, 8.5 hearts.
  **A player who never uses the mouth or the toothache could get stuck at the bare-gums stage** (4 teeth grew back every time):
  main's decision: the regrowth shrinks each time (4, 3, 2, 1, 0).
- main (done): while `hero.byRope` or `hero.rope` is set, `W` is sent as Up and not as Jump (Space still jumps), so WASD
  players can climb.
- Not checked: a real Drain level; anything in motion in the page; blades and the new enemies in the page; touch on a noodle.

**From BOSSES (done 2026-12-27: `boss-shark.js` exports `shark(A)`, `boss-hand.js` exports `hand(A)`, with
`dev/world-shark-test.mjs` (57 ok) and `dev/world-hand-test.mjs` (67 ok); node only, own test rooms, never seen in a browser):**
- **Needs from WORLD:** register both kinds; lend `A.covered(x, y)` (true / false; the Hand has its own copy of the 150 px rule
  marked STAND-IN); `world.torrents` as an array that is NOT rebuilt each step without keeping others' entries (the Hand adds and
  removes one of its own); keep the shaft's flush off during the fight (the Hand's room flush is done inside `boss-hand.js`: a
  heart, washed down, uncovered piles removed); `level.sea = { x0, x1, y, depth }` wall to wall, never draining (without it the
  shark assumes 170 px of water).
- **From main:** the shark's bar is drawn from `world.boss.teeth = { rows, left }`.
- **For PLACE:** in the sea he gets only 59 px out of the water with today's world.js (the shark's test ledges are at 48 px); a
  stronger hop out of water (`SEA_HOP`, in WORLD's side copy) is meant for ledges at 90 px, untested. In the Hand's room leave
  clear headroom where he must jump the shock: a step 78 px up blocks the jump.
- Level fields read. Shark: `sea`, `arena { x0, x1, y0, floor, door, ledges }`, `rows`, `boss.x`, `exit.x`. Hand: `lever { x, y }`,
  `boss { x, y }`, `arena { x0, x1, y0, floor, door }`, `exit` (not `rows` or `perches`: it finds the ground under him).
- "Mouth open" goes by state, not by frame. The Hand draws `hand.arm` upward every 128 px before the hand.
- Events (all `x, y, v`). Both: `boss`, `bosshit`, `bossroar`, `bosseat`, `bossdown`, `bosshint { text }`. Shark: `circle`, `lunge`,
  `snap`, `chomp`, `gulp` (at the boss's x), `suck`, `gulpdown`, `cheeks`, `spit`, `thrash`, `wave`, `shove`, `splash`, `tooth`,
  `row`, `finbite`, `teethback`, `dive`, `munch`, `land`. Hand: `slapwarn`, `slap`, `shock`, `point`, `grab`, `clench`, `squeeze`,
  `flick`, `toy`, `reach`, `pull`, `slippery`, `shake`, `finger { n }`, `smear` (the lever fully dirty), `finbite`, `eww`, `wipe`,
  `lidopen`, `flushwarn { dur }`, `flush { dur }`, `flushend`; and `washed`, `thrown`, which have NO SOUND yet (LIGHT).
- Choices beyond R9.2 / R9.3, kept unless play says otherwise: the slap hurts only within 110 px of the palm (the shadow's width)
  and cover does not protect from slap or grab; slap and fist knock away poop piles where they land (players walled themselves
  in); the Hand hangs lower as its long fingers get dirty so the thumb can be reached; food falls near him in both fights; after
  each disgust the Hand's next move is always the lever; on easy the shark regrows 4 teeth and the Hand regains 12 health when
  he is flushed (fewer after repeated deaths), and its fingers stay dirty.
- Measured in TEST ROOMS, plain cannon, 6 seeds: shark careful 170 s, 12.0 hearts, 3.3 lives; first timer 174 s, 17.6 hearts, 4.7
  lives; never using the opening 435 and 1720 s. Hand careful 146 s, 10.8 hearts, 3.2 lives; first timer 121 s, 9.0 hearts, 2.8
  lives; glove only 495 s. **All three round 9 fights cost a script about three lives: to be tuned in real rooms.**

**From CAST, a follow-up (2026-12-27):** `shock` (a strong blue wave with a navy rim and foam caps, the same in both rooms),
`sudspatch` (cobalt edge, rimmed bubbles), `roll.*` (blue printed band, dots, stripes) and `spout.chrome` (dark steel) redrawn so
they show on pale floors and white tile. Names, frame sizes, anchors and atlas sizes unchanged; nothing else in any sheet changed.

**From WORLD, stage 4 (done 2026-12-27: `world.js`, new `boss-washer.js`, `dev/world-laundry-test.mjs`):**
- On `world` (live arrays, empty when the level has none): `lines[]` `{ x0, y0, x1, y1, sag, dip, v, at, on, wash: [{ u, f, a }] }`
  (a level may give `wash: [{ kind, x or u }]`; otherwise the world hangs washing where there is room); `belts[]` `{ x0, x1, y, v,
  run }`; `chutes[]` `{ x, y, to, vx, vy, state: 'idle'|'in'|'spin'|'out', t, near }`; `suds[]` `{ x, y, w, t, T }`; `hero.line`,
  `hero.chute`, `hero.belt`. Washer: `boss.dirt` 0..1, `open`, `panel`, `door: { x, y, r }`, `jet: { x, y, a, len, on } | null`,
  `shocks: [{ x, dir, d }]`.
- Events (all with `x, y, v`): `line` (v = how hard he lands), `twang`, `chute`, `chuteout`; Washer: `hose`, `soapjet`,
  `dooropen`, `spit` (v = ball number), `doorshut`, `dirt` (each quarter), `hop`, `shock`, `windup`, `spin`, `bump`, `wobble`,
  `panel`, `bosseat`, `shake`, and the usual `boss`, `bosshint`, `bosshit`, `bossroar`, `bossdown`.
- Debug: `chute(k)`, `fall(kind, x)`, `lather(x, y, w, secs)`, `lineY`, `beltAt`, `boss(<state>)` for every Washer state.
- **New on the boss seam (for BOSSES):** `lend` also gives `foodId`, `wetBurst`, `rollBall`, `lather`; `flatten(a, b, keep, food)`
  (`food` 0 sweeps food away too); an optional `boss.meets(i)` replaces the `gap` test for his poop, so a chunk can pass in front
  of a body to the opening it is heading for.
- Departures from R9.1, kept: the drum fills in about 1.6 s of steady hits (`LOAD`), not 24 bits; the jet's tell is 1 s; one dizzy
  spell takes at most 30 of 100 health and a bite 4.5 (two to four spells win); the spin sweeps the floor clean, laundry included;
  a fixed programme between spells; the darkest grime shows exactly when the wash is dirty enough to spoil the spin.
- Measured in WORLD's TEST ROOM only (plain cannon, seeds 1 to 10): careful script 10 of 10 won, mean 163 s (68 to 256), 10.3 hearts
  lost; first-timer 10 of 10, mean 151 s (71 to 395), 11.5 hearts. **Too many hearts and too wide a spread**: to be re-measured in
  PLACE's real room and tuned (`WORTH`, `SHARE`, `BITE`) so the careful script loses about 6 hearts or fewer.
- For PLACE: the Washer is 336 px tall and stops 158 px from each side wall: no ledge lower than about 340 px near the walls
  (standing 150 px up or more is safe from the spin). Give the room ledges that shade others from the hose (it starts about 387 px
  up, 174 px in front of the machine).
- Not seen in the page by anybody: a whole fight, anything in motion, a chute ride, him on a line, the friend in the bag.

**From CAST, the Bathroom (done 2026-12-27; all `FRAMES_BATH` names are baked, and one more):**
- **The arm has to be drawn by whoever draws the Hand.** Each `hand.*` picture carries only a short piece of arm, cut flat at
  `wx, wy` (`wy` is always -172). `hand.arm` (now in `FRAMES_BATH`): draw it at (hand.x + wx, hand.y + wy) and again every 128 px
  upward until off the top of the screen, BEFORE the hand (anchor bottom middle; each piece reaches 8 px below its anchor to hide
  the joint). Every pose's arm leaves straight up.
- Fingertips `f0..f4` sit on the drawn tips in every pose; in the fist poses (`grab1`, `fist`, `pull`, and all but the first
  finger in `point`) they are the folded tips on the front of the fist. In `hand.hurt`, `f1` is the bitten finger.
- `hand.slap1`: the lowest paint is about 122 px below the anchor: put the palm about 120 px above the row it slaps.
- Facing: the thumb is on the right and `reach` / `pull` go right. Flip for a lever on the left: `f*`, `wx` and the arm mirror too.
- `pw, ph` is the upright box round the turned palm: a little generous in tilted poses. `wipe`: the towel is in the picture.
- `torrent.0/1` tile without a seam (blue, so they show on white tile). Sizes that differ from the brief: `plunger.1` 68 x 100
  (mid-hop, feet about 14 px up), `lever.1` 100 x 100, `shadow` about 220 x 50.
- Weak spot: `roll.*` and `spout.chrome` are pale on white tile.
- Atlas 1152 x 1604; bake about 3 s cold, 0.2 s cached. All five older stages' sprites are pixel-identical to before.
- Not checked: anything in motion, the arm pieces moving with a hand, the fight, phones.

**From LIGHT, all three stages (done 2026-12-27; tried on stand-in levels only):**
- Picture: pools `grease` and `blue` by their fields (`POOLS.blue.tint` is now `[0.24, 0.62, 0.98]`: the first one read as ink);
  `look.motes.bubbles`; steam, jet, soapjet, torrent, whirl and shadow drawn as film, `grime.*` and `smear` only add colour. Old
  stages differ by one brightness level at most; frame times unchanged (sump 15, wall 11.5, boiler 11.5 ms); stand-ins of the new
  stages 13 to 14.5 ms; at most 8 samplers.
- **Event names the sound listens for.** An unknown name is silent; other spellings go in `ALIAS` or `VOICES.<boss kind>` in
  audio.js. Read from WORLD's code and settled: `line`, `twang`, `chute`, `chuteout`, and what the Washer and the shark emit (the
  shark's `gulp` is told from the hero's by being at the boss's x). **Assumed, so WORLD and BOSSES use these names**: Drain:
  `noodle` (grab), `climb`, `letgo`, `cut` (a blade), `surgewarn`, `surge`. Flush: `flushwarn`, `flush`, `flushend`, with `dur` on
  the first two. Hand: `slapwarn`, `slap`, `shock`, `point`, `grab`, `clench`, `squeeze`, `flick`, `toy`, `reach`, `pull`,
  `slippery` (its grip slips off the lever), `finger` (`n` 0 to 4: a fingertip soiled), `finbite`, `eww` (or `bosseat`), `wipe`,
  `shake`, `lidopen`, `bossroar` (a fist), `bosshint`. Repeating noises follow `boss.state` (`HABITS`): for the Hand `wait`,
  `sleep`, `idle`, `wipe`. Belts have no sound of their own.
- Tunes, all in `THEMES`: `climb-laundry` (63 s), `boss-washer` (60), `climb-drain` (122), `boss-shark` (96), `climb-bath` (128),
  `boss-hand` (100), `finale` (35; the Bathroom's victory tune). 86 new sounds; 0 sample steps over 0.15 in them.
- **The flush is drawn by LIGHT as one sheet of falling water, not as tiles** (main's decision on LIGHT's proposal): WORLD exposes
  `world.torrents = [{ x0, x1, top, bottom, strength }]` (world px; `strength` 0..1 rising over the first 0.3 s and falling over
  the last 0.4 s; an empty list when nothing falls), for the shaft's flush and for the Hand's. `torrent.*` sprites stay as the
  stand-in until LIGHT has drawn it.
- Nobody has heard any of it, or seen it on a real level of the three stages.

**From KIT-4, the Laundry kit (done 2026-12-27: `kitdoc-laundry.js` exports `buildLaundryKit` and `MACHINES`; `kit-laundry.claycraft`,
sheet 4096 x 3932, 60 materials, 83 pieces; pictures in `dev/shots/kit-laundry-1.png` and `-2.png`). What PLACE has to add before
the generator can use it:**
- `dev/make-kit.mjs`: `import { buildLaundryKit } from '../kitdoc-laundry.js';` and at the front of the name choice
  `process.argv.includes('laundry') ? ['kit-laundry.claycraft', buildLaundryKit] : `.
- `level.js` kinds: `PLATFORMS` gets `'machine', 'stack', 'basket', 'sheet'` (until then those 31 boxes are silently skipped).
- `level.js` materials: `readKit` does not know `Suds ...` (0.5, the soft filling) or `Soap ...` (3, slippery top): until it does
  there is no foam (`pal.mould` is empty). A platform look whose material starts with `Sheet` needs toughness 1.5 and not `fixed`
  (platform looks are fixed at 6 today).
- The kit cache: the new kind names into the cache key, as for the other two kits.
- Own kinds: `machine` 124 x 120, 172 x 180, 236 x 244 (blue washer, mint dryer, white washer); `MACHINES = [w, h, door radius,
  door middle below the top]`: the door's middle is the machine's middle in x; the middle size has a 110 px door centred 108 px
  below its top, which is where a chute's `door.*` sprite goes. `stack` (folded towels) 104 x 40, 136 x 80, 168 x 120, and one 252 x
  120 that is three 40 px steps rising to the right (needs jumps; its mask is NOT a flat pad; flip for the left). `basket` 152 x 88,
  216 x 104, 300 x 120 (the washing in it dips 20 px). `sheet` 260 (sag 40), 380 (60), 520 (80), three cloths each.
- The usual kinds are all redrawn for this place (machine tops, folded towels, wicker trays, ironing boards, quilts, pillows, sinks
  as bowls with 68 px lips). The wall is fish-scale tile. No boss-room pieces (a bare floor), no signs.
- Materials: platforms `Enamel powder blue / mint / white`, `Towel cotton`, `Wicker` (6); `Sheet cream / pink / lemon` (1.5);
  filling `Suds white / blue / pink`, `Soap rose / green / amber`.
- Bake: 23 to 34 s cold with other agents running, 0.33 s cached; platform memory about 10% over the Boiler's (total not measured).
- Not checked by anybody: the kit in the game's own renderer; the four new kinds placed by a generator, climbed or bitten; fit
  with CAST's sprites.

**From CAST, the Kitchen Drain (done 2026-12-27; all 47 `FRAMES_DRAIN` names are baked):**
- `shark.*` carry `s, mx, my, mw, mh, tx, ty, tw, th, bw, bh`, all finite. `mw` and `mh` are 0 whenever the mouth is not an
  opening (`peek`, `snap`, `spit`, `thrash`, `ache*`, `out`). **`shark.hurt` has an open mouth too (`mw`, `mh` not 0): if "mouth
  open" is read from the frame, do not count that one.**
- The numbers differ a little from the stand-in table in `boss-shark.js`: read them from the frames. Biggest differences: hit
  boxes in `ache` about 310 x 127, `out` 330 x 124; the `lunge1` mouth is 160 x 128.
- The picture stops flat at the waterline with a row of foam along it. The fork in its side shows in `lunge*`, `snap`, `ache*`,
  `hurt`, not in `gulp*` or `spit`. In `ache*` it has a spotted red cloth tied round its head (CAST's addition, so toothache
  reads from far off).
- `whirl.*` are 264 x 88 (taller than asked); `splash.0` 196 x 176, `splash.1` 216 x 120. `fork.*` and `spout.elbow` use the same
  anchors as `brush.*` and `spout`.
- Atlas 1152 x 1264; bake 2 to 4 s cold, about 0.12 s cached. The older stages' sprites hash the same as before.
- Not looked at in the real renderer: `shark.lunge0`, `gulp0`, `ache1`, `fin1`. Nothing seen in motion; no noodle on a real rope.

**From KIT-5, the Kitchen Drain kit (done 2026-12-27: `kitdoc-drain.js` exports `buildDrainKit`; `kit-drain.claycraft`, sheet 4096 x
3508, 70 materials, 77 pieces; pictures in `dev/shots/kit-drain-1.png` and `-2.png`). What PLACE has to add before the generator can
use it:**
- `dev/make-kit.mjs`: `import { buildDrainKit } from '../kitdoc-drain.js';` and in the name chain
  `process.argv.includes('drain') ? ['kit-drain.claycraft', buildDrainKit] : `. (Until then `node dev/make-kit.mjs drain` falls
  through and REBUILDS THE WALL'S KIT under its own name: do not run it.)
- `level.js` kinds: `PLATFORMS` gets `'fork', 'spoon', 'plate', 'stick', 'cap', 'trap', 'rim'`; `EXTRAS` gets `'blade'`.
- `level.js` `readKit`, before `mushroom cap`: names starting `scraps` into `pal.mould` (toughness 0.7); `bone` into `pal.coal`
  (3.5); `blade` kept as its own cells with the metal settings and `sharp: true` (a `.claycraft` material carries no game flags, so
  `sharp` comes from the name `Blade`, as `hot` comes from `Hot pipe`); names starting `knife ` kept as their own cells (toughness 6,
  fixed, ordinary ground).
- The kit cache: as for the Bathroom kit: the new kind names have to be in the cache key (or a new version suffix), or a browser
  that cached the kit early keeps 48 of its pieces.
- Pieces are drawn already tilted and each slopes one way only: the generator flips them. Own kinds: `fork` 292 x 136 (12
  degrees), 396 x 92 (-9), 484 x 188 (14): the handle is the way, the tines are a comb with real gaps (steps up to 20 px); `spoon`
  276 x 108, 392 x 120, 496 x 156 (the bowl is a dip); `plate` tilted discs 192 x 88 (19 degrees), 292 x 96 (13), 396 x 92 (9), a
  slid stack 284 x 116, half plates on edge 204 x 116 and 280 x 164; `stick` (chopsticks) 236 x 56 (10 degrees) to 404 x 188 (24);
  `cap` (bottle caps) 84 to 116; `trap` 760 x 200 (basin 128 deep; ONE piece: both trap rooms share it, flipped); `rim` (flange out
  of a side wall, for the boss room) 120, 180, 252 by 72, bracket on the left; `coat` (grease over a LEVEL top only; on slopes paint
  `Slime grease` cells).
- **Blades**: six pieces (the record asks for 8: reuse): two knives edge down (he walks the back) 296 x 104 and 388 x 120; two
  edge up (only the handle is safe) 256 x 80 and 336 x 108; a cleaver edge down 292 x 108; a grater 144 x 168 (safe top, both sides
  sharp). `Blade` cells are a band about 13 px wide.
- The 24 degree chopstick and the 19 degree small plate are over the 18 degree grease limit: never greased on the only way up.
- Materials: platforms (toughness 6) `Cutlery steel`, `Crockery white`, `Kitchen wood`, `Gnawed bone`, `Enamel tomato / mustard /
  pea green`, `Pasta sheet`; `Slime grease` is slick already by its prefix; filling `Scraps tomato / mustard / pea / noodle /
  beetroot / orange` and `Bone`; `Food noodle`. `Tooth` is in the kit for its colour only: its toughness (3) and white poop belong
  in the generator's `thrown` table.
- Bake: 24 to 25 s cold with other agents running (the Boiler's 29 to 33 s on the same page); piece memory as the Boiler's.
- Not checked by anybody: the new kinds in a generated level, blades hurting, the kit in the game's own renderer, any seed but 1,
  a bake of the final file (one fork and one spoon were shortened after the last bake).

**From KIT-6, the Bathroom kit (done 2026-12-27: `kitdoc-bath.js` exports `buildBathKit`; `kit-bath.claycraft`, sheet 4096 x 3660,
60 materials; pictures in `dev/shots/kit-bath-1.png` and `-2.png`). What PLACE has to add before the generator can use it:**
- `dev/make-kit.mjs`: `import { buildBathKit } from '../kitdoc-bath.js';` and, at the front of the name choice,
  `process.argv.includes('bath') ? ['kit-bath.claycraft', buildBathKit] : `.
- `level.js` kinds: `PLATFORMS` gets `'sweep', 'alcove', 'soap', 'rollp', 'brush', 'floatb'`; `EXTRAS` gets `'rim', 'plate', 'lid'`.
- `level.js` `readKit` fillings: `Paper pulp ...` (toughness 0.5, into `pal.mould`) and `Scale ...` (3.5, into `pal.coal`). **Match
  `paper pulp`, not `paper`**: the wall's kit has a prop material `Paper white`, and a plain match would change the wall stage.
- The kit cache: a kit baked by a `level.js` that does not know the new kinds is stored without them and reused. `hashOf` needs
  the new kind names in its key (as the `"catwalk"` trick did), or a new VERSION.
- **Alcoves**: one C-shaped solid (roof, back, floor), open to the right; flip for the other wall. The number in the box name
  (164) is the drop from the roof's top to the floor's top; `readKit` puts it in `box.par` but `pieceOf` does not pass it on. Its
  `line` is the ROOF: place it 164 px above the floor wanted. Headroom 132 px (inside the 150 of the cover rule). Widths 176, 248,
  336, 440.
- **Sweeps**: `sweep arc` 520 (60 high) and 760 (84); `sweep dip` 520 (76 deep) and 760 (100). The second word is not kept by
  `readKit`: read it from the box name or the shape. Level at the middle and at both ends.
- **Slopes** (the 14 degree slide rule): steepest over any 40 px: sweep arc 22, sweep dip 27, wave 27, arc 22 and 31, dip 35, ramp
  39 and 42, bowl about 50. Porcelain ramps always slide: never the only way up.
- Other kinds: `soap` 132 x 56 and 200 x 72; `rollp` round 128 and 176, side view 236 x 136; `brush` (toothbrush bridge) 420 and
  620 by 48; `floatb` 232 x 136; boss room `rim` 344 x 168 (flat top, out of a wall to the right), `plate` 176 x 176 (the middle
  140 free for the lever sprite), `lid` 640 x 92.
- Materials: platforms (toughness 6) `Porcelain`, `Porcelain mint`, `Tile white`, `Chrome`, `Bath pink`, `Bar pink / mint / lilac`,
  `Tissue`, `Duck yellow` (WORLD: slippery porcelain is a name starting with `Porcelain`); boss room pieces are the material `Iron`
  coloured white. No `hot`, `sharp` or `glow`.
- The wall is a square grid of 100 px that lines up only while panels follow every 600 px.
- Bake: 25 to 31 s cold with other agents running (the Boiler's took 42 s in the same tab), 0.27 s cached; memory as the Boiler's.
- Not checked by anybody: a generated level using the new kinds, the kit in the game's own renderer, the last three front
  cut-outs after their final edit.

**From CAST, the Laundry (done 2026-12-27; all 55 `FRAMES_LAUNDRY` names are baked):**
- `washer.*` carry `s, fx, fy, dx, dy, dr, bw, bh` as asked (`dr` = 75), and also `hx, hy`: the mouth of the hose, where the jet
  starts in `washer.fill`. Body box 276 x 336; `washer.out` is 330 x 286 (it has fallen over backwards onto its side, top to the
  left, face to us).
- `washer.hop` is drawn with its feet about 14 px above the anchor. In `washer.open`, `washer.spit` and `washer.dizzy` the door
  swings out to the LEFT: the frame reaches about 190 px left of the anchor. `washer.spit` already has a small ball in its mouth.
- `grime.*` are 80 x 80 with `s: 2` (about 150 px across in the world): whoever draws them must respect `frame.s`. `grime.1` is faint.
- `door.1`: the anchor is the middle of the hole, not of the whole picture.
- `bag` is a net with real gaps: draw the friend BEHIND it, as with the jar. `bag.open` lies on the ground.
- Atlas 1152 x 1620; bake 3 to 7 s cold, about 0.12 s cached. The old stages' sprites hash the same as before.
- Not looked at in the real renderer: `washer.hop`, `spit`, `wobble1`, `hurt`; the flat, stuck and splat frames; `moth.pop`, `rope`,
  `pegpost`, `spout.tap`. Nothing seen in motion.

### R9.5 continued: from LIGHT: quieter water, the flush drawn, a lighter picture (`render.js`, `audio.js`)

**Water is kept down** (the owner: "the water sound effects are too loud"). In `audio.js`, `WATER` lists every wet noise and
`sound()` plays them at half (`WET`), the heaviest (`HEAVY`: flush, flushwarn, glug) at .37. `LEVEL` still holds what each came to
before. The beds have their ceilings in one line: `STREAMS, RAIN, FIZZ, BOIL, SLIDE`; all the streams on screen share
`STREAMS`, however many there are, and give way while he stands under one. A new wet noise belongs in `WATER`.
Offline, dB: one stream -37 to -45, six -30 to -40, under a stream -27 to -35, splash -22 to -28 (a jump is -24.5, music -20 to -22).

**New noises**: `washed`, `thrown`, `finale`. Heard wherever they are (`ANYWHERE`). `unshower` has none on purpose (it ends a bed).

**The flush** (`TORRENT`, `RAINED`, `drawTorrents()`; lush levels only). Every entry of `world.torrents` is drawn as ropes of falling
water that bend what is behind them, with a ragged front at `bottom` and froth on what they hit; `strength` thins them to strands.
`render.js` sets `world.drawsTorrents = true` itself. What lies under a roof is left DRY, for about 100 to 170 px below it, so the picture
shows where to stand. While `world.flush.state` is 'warn' a few trickles fall already, growing with `flush.left`, and leave the same
places dry. The roofs are looked for in the clay and set of the picture, set poop included; `covered()` does not count set poop.

**Lighter `shade`**: the lamps' light in the air and in liquids is reckoned once a coarse cell (`AIRL` into `R.air`) and looked up;
the small shadows are only traced where the distance field says something is near (`clr`; `unknown()` boxes round what that
field leaves out); the rim round swimmers only near something. `shade` reads 10 textures now (13 is the limit), so the check
"no program reads more than 8 textures" of `dev/render-test.js` fails until its number is raised.

## ROUND 8 (2026-12-27, night): the Boiler Room and the Stoker. This section overrides everything below.

**The user's words.** On the six-level plan (1 the Sump and the Big Mushroom, 2 Behind the Wall and the Monkey, 3 the Boiler Room,
4 the Laundry and the Washer, 5 the Kitchen Drain, 6 the Bathroom and the Hand): "i like the hand at the end - mushroom and monkey are
good - washer is fine - but replace the others with animals - maybe some creature that runs the boiler, or some animal that is the
disposal - maybe a shark with a big open mouth and rows of teeth". I proposed a salamander stoker for the boiler; they answered
"Build level 3". Standing words that still hold: levels "should all feel different and get more difficult as you go"; the friend freed
is "just decorative"; "characters will be a WIP ... don't go too crazy designing them"; in the monkey's room there was "still not
enough food"; any crackle in the sound is read as a fault; music is "more nostalgia, a little more uplift, and charm ... music for an
adventure" (not pentatonic, not funk or jazz).

**What this round is.** One new stage, `boiler` (stages.js: read its record and comments), built on round 7's seams. The stages `sump`
and `wall` must play exactly as they do now: same shafts for the same seeds, same fights, same picture. The record has `wip: true`:
the title does not list it and no win leads to it; `?stage=boiler` plays it. Main takes `wip` off when it has played the level.

### R8.0 Rules for every agent

All of R7.0 holds (your files only; the user may be playing from this folder, so never leave a module that fails to import: side
copy, prove, swap in one step; no more than 8 samplers a program; nothing new as wide as the level in float textures; nobody writes
`stage.id === 'boiler'`; test in your own tab at 1280 x 720 with `?manual&start&seed=N&stage=boiler`, close it when done; never start
or stop the server; your report goes to the main session). And:
- **Goldens first, for both old stages.** Before you change anything, make your golden test cover `sump` as well as `wall` with the code
  as it is (PLACE: `dev/level-golden.mjs`; WORLD: `dev/world-golden.mjs`), and keep both passing to the end.
- Run heavy node tests one at a time: three other agents share this machine.
- Until another agent's part exists, stand in for it and say so: a frame that is not baked yet is a plain lump (sprites.js already does
  that); a level without `steam`, `pipes`, `valves`, `flues` has none; a sound that is not there is silence.
- Never copy a creature, a level or a look from an existing game.

### R8.1 The Boiler Room: what it is

The boiler house in the cellar of the building: hot, loud, brassy, a little grand. **Colours**: a warm brick wall in terracotta and
dusty rose, sooty toward the top of each panel; riveted iron plates and catwalks in deep navy-charcoal; copper and brass pipes, some
gone verdigris green; cream enamel gauges with red needles; the orange of fire wherever something is hot. Amber bulbs in wire guards.
Against the Sump's pale green and the wall stage's teal and pink this one is the warm, dark one, but it must stay readable: the
play layer brighter than the wall behind it. Clay, photographed, as always.

What is new to play, each one small:
- **Steam vents** (`level.steam`): a round grate in a ledge top. It blows a column of steam straight up, on for about 2 s and off for
  about 2.5 s in turn (each vent has its own phase). Warm, not hot: it does not hurt. In the column he is carried up, to about 280 px
  above the grate at most; he can steer and step out. Enemies and loose things are carried too.
- **Hot pipes** (`level.pipes`): a run of pipe across part of the way, glowing orange. Touching one costs half a heart and throws him
  off it. It cannot be eaten. **Poop that lands on it cools it**: it sizzles, goes dark and is safe to stand on for about 6 s, then
  heats up again over a second (it blinks first).
- **Valve wheels** (`level.valves`): each is wired to one hot pipe or one vent within about 260 px of it. Poop on the wheel turns it
  (about a third of a second of a plain cannon): its pipe goes cold for good, or its vent blows without stopping.
- **Boiling pools** (`POOLS.boil`) hurt as bleach does. Some pools are plain water.
- **Ash and coal**: the filling is soft ash (toughness 0.8) with seams of coal in it (toughness 3; eating coal makes black poop).
- **Who lives here** (`stage.foes`): cinders (walkers), embers (hoppers), wisps (drifters); more of them wear helmets, carry shields
  and throw (`spark`) than on the wall. From above (`stage.falls`): scalding drops, lumps of clinker, a little edible goo.
- **The route never needs a vent, a cooled pipe or a valve.** They are shortcuts and the way to treats. The generator's proof of a
  climb uses plain jumps only, with hot pipes and boiling pools as things he may not touch.
- **Shape**: `gen.shape: 'zigzag'`: long catwalks that leave a gap at one end, the gap changing sides floor by floor, so he crosses the
  room again and again round big tanks and boilers, with chimney-narrow stretches between. Tighter than the wall stage: rises up to
  88 px and gaps up to 120 px are used more often (the limits in consts.js `MOVE` still hold).

**The Stoker** (boss room, as tall and as locked as the others). A big fire salamander who keeps the furnace: glossy black clay with
fat yellow-orange blotches, a broad flat head, big black eyes, a wide mouth, no nose (the house rule), a soot-smudged flat cap, a coal
shovel. About 340 px tall on his hind legs, about 170 tall and 420 long on all fours. A big clay puppet like the monkey, pleased with
his job. He is cold-blooded: **the fire is his strength, and the player puts it out.**

The room: the **furnace** stands on the middle of the floor against the back wall: level clay (iron, cannot be eaten), about 300 wide
and 210 tall, its top a platform; its door (`fire.*`) faces the player. Three **flues** (`level.flues`): one straight up out of the
furnace's top, one out of the left wall and one out of the right wall at about the height of the first ledges, mouths open to the
room. Ledges up both sides to the exit, as in the other boss rooms; a jar with the friend on the top ledge.

- `heat` 0..1 (on the boss: `boss.heat`). Each flue that is plugged takes a third off what the fire can reach. **Plugging a flue**:
  poop that goes into its mouth counts; about 18 bits (a second of a plain cannon) plug it (`flue` -> `flue.half` -> `flue.shut`).
- `sleep` (curled by the furnace) until he comes near, then `wake`. While the fire burns he does one of these, with pauses that
  shorten as his health drops and each time he has been cold:
  - `stoke`: two shovel-loads into the door. The fire climbs back toward what the open flues allow. (His other moves are slower when
    the fire is low.)
  - `fling`: three to five glowing coals lobbed at the hero in high arcs (`coal.hot`: half a heart). Where they land they glow for
    3 s (still hot to touch), then go dark (`coal.cool`) and are **food** (rich: one fills two slots of the gut).
  - `valve` then steam: he heaves a wheel for about 0.8 s (the tell), puffs hiss at the wall pipes of the row he has picked (the
    floor, or one of the ledge rows: the one the hero is on), then steam blasts along that whole row for about 1.6 s (`jet.*`; one
    heart). The other rows are safe.
  - `lash`: if the hero is close on the floor, he spins and whips his tail along it (a tell of about 0.5 s; jump it; one heart).
  - He scuttles (`walk`) between the furnace door and wherever he does these from; touching him costs half a heart.
- **While the fire burns, poop barely hurts him** (a quarter of its worth: it bakes off him). The first time that happens main is told
  (`bosshint`), and the room has a sign.
- **All three flues plugged**: the fire chokes (`fire.out`), event `cold`. He goes `cold` (hugs himself, shivers, slows to a crawl for
  about 1.5 s) and then `doze`: asleep on his shovel for about 5 s. Event `bosseat` (main shows `stage.text.open`: "His fire is out:
  get him!"). Asleep, everything counts three times; and **biting his tail** is the big one: each bite as much as a second of poop,
  it fills the gut, and after three bites the tail comes off in his mouth (a salamander's does; it has grown back when he wakes).
- Then `relight`: he wakes, blows a spark into the door, the plugs burn out of the flues one after another (a pop each, about 0.4 s
  apart), the fire is back, and he is about 12% quicker than before. Three cold spells with a plain cannon should win the fight.
- Food, as in every boss room: plenty falls in while the fight is on, and cooled coals are a meal.
- `out`: he flops onto his back asleep, the furnace goes dark for good, the exit opens. `friendfree` as in the Sump (the jar cracks,
  Momo hops out, cheers, climbs into the exit pipe). Stage `friend: 'momo'`.
- On easy he regains 15% when the hero is flushed, as the mushroom does; the flues stay as they were.

### R8.2 The place (`level.js`, `kitdoc*.js`, new `kitdoc-boiler.js`, new `kit-boiler.claycraft`, `dev/make-kit.mjs`, `dev/level-*`: agent PLACE)

- **The Boiler kit** (`kitdoc-boiler.js` -> `kit-boiler.claycraft`, built by `dev/make-kit.mjs boiler`): the same layers by role and
  the same piece kinds as the other kits (ledge, ramp, arc, dip, wave, bowl, block, stone; nine wall panels; far panels; front pieces)
  in R8.1's colours. Ledges are riveted iron catwalks and brick shelves. New piece kinds: `tank` (a big round-ended boiler or tank,
  two or three sizes: solid, part of the play layer, he walks over and round it), `hotpipe` (a straight run of pipe with collars,
  a few lengths), `furnace` (R8.1's, for the boss room). Far and front layers: pipes with gauges and valve wheels, brick arches,
  chains, a coal heap, a ladder. Far layers end in `coarse` (quarter size) from the start. Materials by name prefix as now, plus:
  `Ash` (soft filling, toughness 0.8), `Coal` (toughness 3, edible, `Food coal` if that is how food is told: say which), `Iron`
  (cannot be eaten or blown up), `Hot pipe` (`hot: true`, `glow: [1, 0.38, 0.12]`, cannot be eaten) and `Cold pipe` (the same clay
  with no glow and no `hot`: the world swaps a run's cells between the two, so they must look alike but for the glow). The level's
  material records carry `hot` and `glow`. Open the kit in clayCraft yourself and see that it looks like one place and like clay.
- **The shaft** (R8.1): `gen.shape: 'zigzag'` as a per-stage section table of yours; `gen.steam`, `gen.hot`, `gen.valves`,
  `gen.coal`; pools from `gen.pools`. What the level carries for the world (y down, level px):
  - `level.steam = [{ x, y, h, period, duty, phase }]`: the middle of a vent's top; `h` the column's height (240 to 300), `period`
    about 4.5 s, `duty` about 0.45. Only where there is clear air above, never where it would carry him into a hot pipe, a boiling
    pool or past a flag.
  - `level.pipes = [{ x0, y0, x1, y1, mat, cold }]`: the box of a run of hot pipe in the grid (its cells are `Hot pipe`; `mat` and
    `cold` are the two material ids). Never across the only way up: the proof of the climb treats them as walls he may not touch.
  - `level.valves = [{ x, y, to: { pipe: i } | { steam: i } }]`: a wheel on the wall within reach of a shot from a ledge nearby and
    within about 260 px of what it works.
  - In the boss room: `level.boss = { kind: 'stoker', x, y }` (where he sleeps, beside the furnace), `level.furnace = { x, y, w, h }`
    (the middle of its foot; the clay is in the grid), `level.door = { x, y }` (the middle of the fire door: where `fire.*` is drawn),
    `level.flues = [{ x, y, dx, dy }]` (the middle of each mouth and which way it opens: (0, -1) up, (1, 0), (-1, 0)),
    `level.rows = [y, ...]` (the floor and the ledge rows the steam can blast along, from the floor up; at least three, and at least
    one safe place to stand on every row but the blasted one must be reachable in 0.8 s from any other), `level.friend`.
  - A sign in the boss room: "Poop in the flues to choke his fire." and one early in the shaft: "Poop cools a hot pipe. Poop turns a valve."
- Lamps as `stage.props.lamp`, spouts as `stage.props.spout`, enemies by `stage.foes` (`cinder` placed as soap is, `ember` as the
  sponge, `wisp` as the bubble), food and power-ups by `gen`.
- `dev/level-test.mjs` and `dev/level-play.mjs` run for all three stages (200 seeds each); `dev/level-view.html?stage=boiler&seed=N`.
  Report: seeds that fail to generate, generation time, kit bake time cold and cached, the level's memory against the wall's.

### R8.3 The world (`world.js`, `boss-*.js`, new `boss-stoker.js`, `dev/world-*`: agent WORLD)

- **Steam** (`world.steam`, each with `on`): the lift (rises at up to about 300 px/s, eased; no hurt; carries enemies and loose
  things; poop passes through), the puffs to draw (`steam.*` rising in the column, and the `vent` grate), events `steam { x, y }`
  when one comes on.
- **Hot pipes**: touching a `hot` cell (standing, head or side) costs half a heart with the usual mercy and throws him clear; enemies
  are not hurt. Poop landing on a run cools it for 6 s (swap its cells to `cold`; event `sizzle { x, y }`); it blinks for the last
  second, then is hot again (event `reheat`). Poop does not stick to a pipe that is hot.
- **Valves** (`world.valves`, each with `turn` 0..1 and `done`): poop hitting the wheel turns it; done at about 6 bits: its pipe is
  cold for good or its vent is always on. Event `valve { x, y }`. Drawn as `valve.0/1` while turning, `valve.done` after.
- **Kinds**: `cinder` walks as soap does, `ember` hops as the sponge does, `wisp` drifts as the bubble does; `spark` is thrown as suds
  are; `scald` falls as the bleach drop does (half a heart); `clinker` falls as the brush does and is edible coal once stuck.
  `POOLS.boil` by its fields.
- **`boss-stoker.js`** (R8.1) on round 7's `BOSSES[kind](api)` seam, with `heat`, `flues: [{ fill 0..1, shut }]` on it; events as
  the others' (`boss`, `lock`, `bosseat` when he dozes, `bossdown`) plus `stoke`, `fling`, `valveturn`, `jet { y }`, `lash`,
  `flue { i, fill }`, `cold`, `relight`, `plugpop { i }`, `tailoff`, `bosshint`. Draws the fire door (`fire.0/1` by heat, `fire.low`
  under a half, `fire.out`), the flues, the coals, the jets (tiled `jet.*` along the row, with a hiss of `steam.*` first), himself
  (flip him to face the hero; mirror the x values). The friend and the jar as in the Sump (`friend.momo.*`).
  `world.debug.toBoss()` works; `world.debug.boss(state)` forces each state for pictures and tests.
- Sprites arrive from another agent during this round: until `level.sprites.frames` has a name, draw the nearest old one (cinder as
  soap, ember as sponge, wisp as bubble, the Stoker as the monkey or a box of his size).
- Tests: the old ones for all three stages; a new `dev/world-boiler-test.mjs` (a vent's lift height, a hot pipe's hurt and cooling
  and reheating, a valve, each boss state, plugging the three flues, the cold spell, the tail, relight, the friend); a bot run of a
  whole Boiler shaft with `dev/level-play.mjs`. Report: lift height, time to beat the Stoker with a plain cannon by script, hearts
  lost, and how a script that never plugs a flue fares (it should take very long but not for ever).

### R8.4 The cast (`sprites.js`, `live.js`, `dev/sprites-view.html`, `dev/live-view.html`: agent CAST)

- Bake `FRAMES_BOILER` (consts.js: each is described there) for the stage `boiler`, with everything every stage needs, cached per
  stage; `jar` and `jar.broken` too. The atlas no bigger than the wall's. Sizes, anchors and frame counts of the three small enemies
  and the falling things as the ones they move like. `glow` (0..1) on what shines: the bulb's glass, `ember.*`, the cracks of
  `cinder.*`, `spark`, `coal.hot`, `fire.0/1` strongly, `fire.low` a little; `steam.*`, `jet.*`, `wisp.*` and `jar` are see-through.
- **The Stoker has to be a character** (R8.1): fat and low, a broad flat head with the eyes set wide, a long thick tail, short arms
  with four fat fingers, glossy black with yellow-orange blotches, a pale belly, the cap, the shovel. Fifteen frames with
  `s, fx, fy, hx, hy, tx, ty, tw, th, bw, bh`. `cold` and `doze` must read at a glance: the blotches gone dull, the black gone
  blue-grey, the eyes half shut then shut. Stills only (no need for `live.js`). Kept behind the name `stoker` so he can be swapped.
- **Momo**: the friend from the old Poop Friends material (the menu has pictures: `/menu/momo.png`, `/menu/momo-stand.png`). Three
  simple poses, as Junji has. Behind the name `momo`.
- `dev/sprites-view.html?stage=boiler`: every frame on a grid at game size on the Boiler's brick colour; look at each, and at the
  boss frames in order as a flip-book. Report the bake time and the atlas size, cold and cached.

### R8.5 Picture and sound (`render.js`, `audio.js`, `music.js`, `songs/`, `dev/render-test.js`, `dev/audio-*`: agent LIGHT)

- **Picture**: `look: 'boil'` for pools (clear blue-green, a hard rolling boil of small bubbles, wisps of steam above the surface;
  cheap: it may share the bleach look's code with other numbers); materials with `glow` already shine: check that a pipe that the
  world swaps between `Hot pipe` and `Cold pipe` changes on screen at once; `look.motes.rise`: the specks drift UP and flicker
  (sparks); the room should feel lit by its bulbs, its pipes and its fire. See-through sprites (`steam.*`, `jet.*`, `wisp.*`) must
  not write depth or darken what is behind them. The pictures of `wall` and `sump` must not change (compare screenshots of the same
  seed and place before and after); frame time stays where it is: report before and after for all three stages, and the sampler count.
- **Sound**: boss voices by `world.boss.kind` as before. New: steam coming on and its hold (a soft hiss that never clicks on or off),
  the sizzle of poop on a hot pipe, a pipe reheating, a valve squeaking round and its clunk, a scald drop, clinker landing; for the
  Stoker: shovel into coal, the stoke, the fling's whoosh, the wheel, the blast of steam, the tail's whip, a flue filling (three
  rising steps) and plugging, the fire going out, his shiver and his snore, the spark and each plug popping, the tail coming off,
  `bossdown`, and Momo's cork, glass and cheer (the Sump's will do if they are keyed by event). **Nothing may click or pop**:
  record each and count sample steps over 0.15; report the counts.
- **Two tunes** with the site's own tool as before (`dev/audio-make-themes.mjs`; never edit `/music/`): `climb-boiler` and
  `boss-stoker`, in `THEMES` so `stage.music` finds them. For the Boiler Room: a cheerful work tune with the chug of an engine
  under it, an oompah of low brass, a bright lead (glockenspiel or whistle) you could hum; the boss tune the same engine running
  too fast. Within the user's direction above.

### R8.6 The shell (`main.js`, `index.html`, `consts.js`, `stages.js`: main session)

Done before the agents started: the `boiler` record with `wip`, `POOLS.boil`, `FRAMES_BOILER`, the title leaving out a stage that
is being built. To do when the modules are in: play it, show `bosshint` ("He shrugs it off while the fire burns: poop in the flues"),
take `wip` off, stamp, push.

### R8.7 Settled while building

(The main session writes here what the agents report.)

- **From CAST (done, 2026-12-27).** All of `FRAMES_BOILER` is baked, plus `stoker.stub` (doze with the tail off; now in consts.js).
  `wall` and `sump` bake byte for byte as before. `bakeSprites` is a wrapper round the old function, whose text is part of the cache
  key: **do not edit the inner `bakeSprites` or the shader strings unless every stage should bake again.** Boiler atlas 1152 x 1604,
  cold 2.5 to 4.5 s, cached under 0.2 s.
  - **The Stoker**: every frame has `s: 2` and faces right; read `fx, fy, hx, hy, tx, ty, tw, th, bw, bh` from the frame (no numbers
    of your own). About 330 tall standing, 176 asleep, 190 on all fours, about 470 long. `hx, hy` is a hand, not the blade, in `valve`,
    `lash`, `cold0/1`. In `valve` and `lash` his back is to the hero; the big wheel is painted into `stoker.valve` (draw no other);
    in `lash` the tail reaches about +394 px in front of the anchor.
  - Sizes that differ from what they stand in for (anchors mean the same points): `wisp.0/1` 60 x 56 (30, 28); `wisp.pop` 72 x 72;
    `spark` 60 x 48; `scald.splat` 44 x 36 (22, 24); `clinker.0` 60 x 104 (30, 52); `clinker.stuck` 72 x 108 (34, 99); `lamp.bulb`
    84 x 92 (42, 58); `vent` 84 x 52 (42, 22); `jet.*` 220 x 84 (0, 42), repeats every 220 px: one of the two frames for a whole row
    at a time (a faint seam between `.0` and `.1`); `friend.momo.*` 96 x 128 (48, 120).
  - `glow`: `lamp.bulb`, `spark`, `coal.hot`, `fire.0/1` 1; `ember.0/1` .8; `cinder.0/1`, `fire.low` .5; the flat ones .3;
    `clinker.*` .15; `wisp.*` about .1. Steam, jets, wisps and the jar are see-through.
  - **World**: `friend.momo.*` before `jar` on the same foot point; turn `flue` by -90 degrees for the one that opens up.

- **From LIGHT (done, 2026-12-27).** `look: 'boil'`, rising sparks (`look.motes.rise`), see-through `steam.*` and `jet.*` (no
  height, no shadow) are in; a pipe swapped to the cold material goes dark on the next frame; most samplers in a program still 8;
  frame times unchanged (wall about 11.7 ms, sump about 13.7, boiler about 11.2 at medium on the Intel laptop). Every new sound
  measures 0 steps over 0.15 alone; a low roll for boiling pools and the furnace follows `boss.heat`. Tunes `climb-boiler` (132 s)
  and `boss-stoker` (84 s). Nobody has heard any of it. Asked of the world: events `scald { x, y }` and `clinker { x, y }`; jets
  laid every 220 px. Asked of the kit: `art: true` on both pipe materials; `boil` pools. Tested on dressed-up levels only, not in play.

- **From WORLD (done, 2026-12-27).** `world.js` runs steam, hot pipes and valves; `boss-stoker.js` is the Stoker. Goldens for `sump`
  and `wall` are unchanged; `dev/world-boiler-test.mjs` and `dev/world-boiler-real.mjs <seeds>` (`SECS=` sets the fight limit) cover the boiler.
  - Numbers: a vent lifts the hero up to 280 px at 300 px/s (less where the vent is shorter), on for 2 s of 4.5. A hot pipe costs half a
    heart and throws him towards its nearer end; poop makes it safe for 6 s, then it heats up again.
  - World events: `steam`, `sizzle`, `reheat`, `squeak {v}`, `valve`, `scald`, `clinker`.
  - Boss events: `boss`, `bossroar`, `bosshit`, `bossdown`, `stoke`, `fling`, `valveturn`, `jet`, `lash`, `flue {i, fill}`, `cold`,
    `bosseat`, `relight`, `plugpop {i}`, `tailoff`, `bosshint`, `sizzle`, `land`; around him as before `lock`, `unlock`, `friendfree`, `bite`.
  - `world.steam[]`: `x, y, h, period, duty, phase, on, always, since`. `world.pipes[]`: `x0, y0, x1, y1, mat, cold, cells, hot, cool,
    done, shown, wait`. `world.valves[]`: `x, y, to, turn, done, squeak`.
  - `world.boss`: `kind, name, hp, max, x, y, state, phase, awake, heat, flues[{x, y, dx, dy, fill, shut}], coals[{x, y, vx, vy, t, hot,
    down, rot, gone}], door, jet {y, on, reach, t} | null`. States: `sleep, wake, idle, stoke, fling, valve, lash, walk, cold, doze,
    relight, out`; `world.debug.boss(state)` forces one. New optional boss members: `catches(i)`, `boomed(x, y, size)`.
  - Beyond R8.3: for `valve` he goes to the side of the furnace away from the hero; on relight, and when the player is flushed, the fire
    burns old poop off the room; he loses at most 36 % of his health in one doze; when he flushes the player he regains 15 %, and on easy
    his resistance drops a little each time so somebody who never plugs a flue still wins; after the first meeting he wakes as soon as the
    hero is in and clear of the door; his first three moves are always fling, stoke, valve.
  - The materials named "Hot pipe", "Cold pipe" and "Iron" (or any with `hard: true`) are protected by name: PLACE keeps those names.
  - Open: by script the fight took about 417 s and about 19 hearts in real rooms (seeds 1-12, all won), far longer than in the test room,
    because the furnace blocks the floor and the far flue has no good firing ledge out of his reach. Nobody has played it by hand.

## ROUND 7 (2026-12-27): a level becomes data, and the Sump. This section overrides everything below it.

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

### R9.5 continued: from WORLD (stage 6 and the Stoker close-out, 2026-12-28)
- **Stoker, 36 real rooms, careful script, 900 s limit:** now 35 of 36 won, mean 200 s, median 177 s, 8.3 hearts (was 317 s, 15.1 hearts). Part of the gain is a better script (finer ledge sampling, reach 150). Tuning: `SHARE` .36 to .52, `DOZE` 5 to 9, rests 3.1 / 2.63 / 2.16, warnings fling 1.08, valve 1.55, lash .78, touch 4 px lower. While the fire burns an open flue bakes its mouth clear every 2 s (missed shots or a fish could block the chimney for good); `scorch` takes an optional `food` flag. `FLUE` stays 104 (decided). The room not won is seed 9: the script ate the left link ledge away. Asked of PLACE: the two 152 px link ledges uneatable (36 of 36, 152 s, 6.5 hearts with that, in memory), and about 20 px more between furnace and link ledge (seed 26).
- **`boiler` goldens** are in `dev/world-golden.json` (two climbs, two fights, level hashes): they move if PLACE changes boiler generation.
- **Shark:** regrown teeth shrink 4, 3, 2, 1, 0; bare gums can be hurt whenever no ache is coming. The player who never uses the opening wins 10 of 10 seeds in 558 to 1164 s.
- **Stage 6 on `world`:** `world.flush` (null unless the level has `flush`): `{ period, warn, dur, drop, state: 'off'|'warn'|'on', t, left, safe, n }`; `world.torrents` `[{ x0, x1, top, bottom, strength }]` (the Hand adds its own); `hero.washed` null or `{ dir, ... }`; `world.last`, `world.saved`; `A.covered(x, y)` for bosses; `debug.covered`, `debug.flush(secs)`. Kinds `roll`, `plunger`, `spray`; drops `tab`, `paste`, `comb`. Events `flushwarn { dur }`, `flush { dur }`, `flushend`, `washed`, `finale`; `win` carries `last: true`.
- **WORLD's choices:** cover is terrain over his full width within 150 px above his head (his own poop is no roof; pools shelter, bowls do not); washed: pushed to the nearer edge at 270 px/s, falls at 300 px/s, no hearts lost, ends under cover, at flush end or after `drop` px; enemies and loose chunks wash down too; first flush never before 20 s; none while the boss is awake, in the boss room or after.
- **Wanted:** LIGHT draws `world.torrents` then sets `world.drawsTorrents = true`; `washed` and `thrown` have no sound. PLACE: the Bathroom level must carry `flush`, `covers`, `lever`, `rows` (the live one has none, so it never flushes).
- **Scripts in test rooms:** Hand careful 146 s, 10.8 hearts; Shark at 90 px careful 151 s, 11.4 hearts: both above 6 to 8 hearts, to be tuned in real rooms.
- **Tests (WORLD's run):** all 13 suites exit 0 (`world-golden` 23, `world-flush-test` 50, `world-hand-test` 67, `world-drain-test` 56, `world-shark-test` 57, `world-shark-90` 57, `world-test` 69, `world-boss-test` 121, `world-cannon-test` 95, `world-sump-test` 61, `world-view-test` 46, `world-laundry-test` 73, `world-boiler-test`). Not played by hand by anybody.

### R9.5 continued: the Kitchen Drain arrives, and the Stoker's room (PLACE's report and main's checks, 2026-12-28)
- **PLACE's report (stage 5 live in `level.js`):** a bending pipe about 900 px wide of slanted forks, spoons, plates and chopsticks with bottle caps between; usually two grease traps, noodles, surges, knives, greasy slopes; a median of 5 plain ledges in about 40 platforms. Level test 40 seeds, 0 failures; `wall` and `sump` goldens unchanged; Laundry 8 seeds, 0 failures. Layout time: median 3.1 s in node, but the slowest 5% over 12 s and the worst 20 s (misses the 3.5 s budget on some seeds). Bot: 2 of 6 climbs finished (308, 343 s); with blades made visible to it seed 5 finishes (221 s); seed 2 still sticks at the far side of a trap, a level fault not ruled out.
- **The Disposal in real rooms (WORLD's careful script, 8 seeds, 300 s limit):** 7 of 8 won, median 189 s, 16 hearts, 4 tries (an earlier run 8 of 8, 162 s, 14 hearts). Time is in range, hearts far over 6 to 8: the shark still has to be tuned in real rooms. Real ledges sit 88 to 90 px over the water, so main changed the script's `Y - 70` to `Y - 110` in `dev/world-shark-test.mjs` (three places).
- **Main played `?stage=drain&seed=4` at 1280x720:** lays out in 1.5 s in the page (H 4800, 10 noodles, 2 blades, 4 surges, 4 pools, 66 enemies, 5 flags). Reads as its own world. Walked and jumped the first plates; a noodle is grabbed, climbed and left by a hop; a surge pours over him and costs nothing (by design: weight, and a layer of poop); the grease trap is slow going and he gets out the far side; a blade costs a heart and throws him back; the shark wakes on entry, swims over and lunges (one heart). Frame cost: 15.5 ms mid-level (62 live), **16.9 ms in the shark's room, worst 29.8** (the Laundry's boss room was 8.8): the sea is dear, for LIGHT to look at. Not done by hand: the whole climb, the fight, seed 2's trap.
- **Stoker's room (PLACE):** the two link ledges are iron and the gap to the furnace is about 66 px (was 48). Main ran `dev/world-boiler-real.mjs` on seeds 1 to 36: **36 of 36 won** (was 35), mean 176 s, median 150 s (was 200 and 177), hearts mean 8.5, median 7.8, worst 21.5 (seed 30, 361 s); every shaft's vents, pipes and valves work. `boiler` goldens re-recorded by main (`node dev/world-golden.mjs --write boiler`); the full golden run then passes, the old stages exactly as before.
- **Open:** tune the Disposal in real rooms (hearts); the sea's frame cost; slow layouts on some Drain seeds; seed 2's trap; the Bathroom (`flush`, `covers`, `lever`, `rows`) is next from PLACE.

### R9.5 continued: the Washer and the Disposal in real rooms, and poop as a roof (WORLD, 2026-12-28)
- **How it is measured:** `node dev/world-laundry-real.mjs 1-24`, `node dev/world-drain-real.mjs 1-72` (shared: `dev/world-rooms.mjs`): the careful script in rooms from `level.js`, 900 s limit. `ROOMS=<folder>` keeps the rooms, so before and after are the same ones. Means over 24 seeds wander by about 1.5 hearts and 20 s: judge the Disposal on 72.
- **Washer, seeds 1 to 24:** was 22 of 24 won, 439 s, 34.9 hearts; now 24 of 24, 163 s, 6.2 hearts. Seeds 49 to 72, never tuned on: 24 of 24, 173 s, 6.1.
- **Disposal, seeds 1 to 24, same rooms:** was 21 of 24, 236 s, 18.8 hearts; now 24 of 24, 142 s, 7.8. Seeds 1 to 72: 72 of 72, 137 s, 7.9. In PLACE's newer `level.js` (812729a6): 72 of 72, 129 s, 7.3, but its first 24 alone are easy (109 s, 5.5), so the script exits 1 on `1-24`.
- **Washer, rules:** it hurts when it moves (hop, spin); idle, spitting or filling its side only pushes him away. In a hop its touch does not rise with it, so the lowest ledges are safe. **Numbers:** `JET_L` 1150 to 520; `TELL` 1 / .6 / .5 / .85 to 1.4 / .84 / .7 / 1.2; `REST` 1.7 / 1.4 / 1.15 to 2.4 / 1.95 / 1.6; `OPEN` 2.2 to 3.4; `LOAD` 60 to 30; `DIZZY` 5 to 6; `SHARE` .3 to .4.
- **Disposal, rules:** a wave washes the lowest ledges clean (a heap there kept him in the water); a lunge at a swimmer boils `WET` .9 s longer; the gulp pulls a swimmer at 70, not 205 (he swims 85), so he can get off; the lunge's bite is 20 px narrower on each side. **Numbers:** `BITS` 4 / 4 / 5 to 3 / 3 / 4 (the food is a fish or a core by turns), rubbish lives 1 s, not 1.6; `WAVE_V` 400 to 340; `REST` 2.1 / 1.75 / 1.45 to 2.6 / 2.2 / 1.8; `SHARE` 5 to 4.
- **His own poop is a roof against the flush once it has set** (replaces "his own poop is no roof" above). `covered()`: any solid cell of the grid; set poop that has been cut loose and is about to fall does not count. Poop still in the air or dripping is chunks, not cells, and is no roof. Same for `A.covered` and `debug.covered`.
- **Scripts:** both no longer jump at one-cell crumbs on a ledge's side; the Washer's shoots while the door is open; the shark's bites its way out when walled in on the lowest rim. With the old rules the better scripts alone did not help the hearts (Washer 33.0, Disposal 19.7).
- **For PLACE, optional:** in the Drain's boss room the rim at 228 px hangs over the lowest rim as far out as it reaches (x1 212), so a standing jump from the lowest rim to the ledge at 152 works only from its last 20 px or so; farther in he hits his head and lands in the sea. Rims at 228 about 40 px shorter would open it (not tried).

### R9.5 continued: the Hand in real Bathrooms (WORLD, 2026-12-28)
- **How it is measured:** `node dev/world-bath-real.mjs 1-72` (the careful script of `dev/world-hand-test.mjs`, 900 s limit). **Result:** 72 of 72 won, mean 128 s, 6.4 hearts, worst seed 8 (14 hearts, 188 s). Seeds 49 to 72 alone: 24 of 24, 128 s, 6.4.
- **The Hand's numbers are unchanged.** Before: 72 of 72, 129 s, 8.8 hearts, with a script that reached cover and then wandered out for food as the water came. Now it stays under the roof until the water stops, and reads the floor from the arena (it was fixed at 1000, real rooms have 1120).
- **One rule is new:** a roof of set poop within 60 px of him holds for the whole of the Hand's flush and is washed off with the last of the water. Before, the flush ate it over his head. All his other piles go as before.
- **Camping under such a roof does not win cheaply:** the slap and the claw reach him under it. With a free roof, rebuilt every 5 s, and endless poop, one who never leaves it still loses 3.5 to 14 hearts.
- **The lever** need not be seen or reached to win: the script never soils it. It is an extra: poop on it makes the Hand slip, no flush. The warning is the Hand going there (`flushwarn`). The view stands still in this fight, so the lever is always at the same place on screen, x 80 (or 1200), y 110.

### R9.5 continued: the Washer at the wall (2026-12-30)
- **The owner, after playing:** "in the laundry level, the washing machine will walk up to the left or right side of the screen and park itself and i just get completely stuck and unable to do anything while it's there - not sure if it's intentional but doesn't seem like great enemy design."
- **The rule, for every boss:** no boss rests at a wall where that shuts him in or leaves him nothing to do; the player is never pinned.
- **Causes:** (1) every spin ended 158 px from a wall and it stayed there through stun, `fill`, `spit` and often `hop`: 17 to 22 s. (2) Standing, its side pushed him AWAY from its middle: between it and the wall that is into the corner, a pocket about 25 px wide, no ledge in reach, too tall to jump. Up to 24 s with all keys working, and once his belly was empty nothing to do. (3) It hopped toward him, so standing in the corner kept it there. (4) Smaller: 8 px of crumbs under a lowest ledge (84 px) lift his head against it and he crawls or stops.
- **Now:** only a spin takes it to a wall. It bounces straight off (`REEL` .5 s) and stands `EDGE` 340 px out with its door knocked ajar for `STUN` 1.5 s: poop goes in and stays in. Hops, idling and wobbling stay inside `EDGE`; woken at the wall it waddles out. While a side of it is shut (`SHUT` 540 px or less to the wall) whoever it touches there is bundled PAST it to the open side, no hurt; blows throw him that way too. A push that is blocked lifts him over a rim, flattens the heap, and after .15 s gives way for 1.2 s. Crumbs under a low ledge are trodden flat after half a second (`tread`).
- **Tuned after it** (the new opening made it too easy): `LOAD` 30 to 42, `WORTH` .48 to .45, `SHARE` .4 to .34, `REST` 2.4 / 1.95 / 1.6 to 2.1 / 1.7 / 1.4, `STUN` 1.1 to 1.5.
- **Fights, real rooms, careful script:** seeds 1 to 24: was 24 of 24, 163 s, 6.2 hearts; now 24 of 24, 146 s, 4.1. Seeds 49 to 72: was 24 of 24, 173 s, 6.1; now 24 of 24, 146 s, 4.2.
- **Test:** `node dev/world-pinned-test.mjs walls 1-12` (the Washer put at each wall in each state, him in every place there) and `node dev/world-pinned-test.mjs all 1-12` (a runner who goes from corner to corner, all six bosses). Pictures: `node dev/world-pinned-shots.mjs 3`, into `dev/shots/washer-wall/`.
- **The other five, looked at and left alone:** the mushroom is rooted in the middle; the Stoker keeps to the furnace, never near a wall, and does not push; the shark swims off; the Hand hangs in the air and blocks nobody. The monkey does sit near a wall (31 s at most), but always leaves room beside him and can be hurt from everywhere: nobody was cut off by him for more than 1.6 s.

## R10: all six stages open (main, 2026-12-28)

- `wip` is off `boiler`, `laundry`, `drain` and `bath` in `stages.js`: the title lists six stages and a win leads on to the next, to the ending after the Hand.
- Checked by main in the page at 1280x720: each stage won in turn (boss forced `out`, hero put on the exit), every hand-off, the ending card ("Flushed no more!", five friends named, "Play it all again"). Nobody has climbed stages 3 to 6 by hand with real controls, or fought their bosses by hand: that rests on the bots (Stoker 36 of 36, Washer 24 of 24 at 6.2 hearts, Disposal 72 of 72 at 7.3, Hand 72 of 72 at 6.4).
- `main.js`: `?mute` starts silent. The hearts and gut step aside for the Bathroom's lever (`hudDodge`): lying down they shrink to 0.6 and sit between the lever and the boss's bar; upright they move below it. `renderer.hud` gained `y0`, `s0`, `up` (main's own notes on the object; render.js reads only `x`, `y`, `s`).
- Proven layouts: Drain and Bathroom take a layout from a list after about 2 s of failed tries (since R11.7: `dev/level-seeds.mjs`). Changing a kit or the generator for those stages makes the list stale: slow seeds come back, nothing breaks.
- Open: the kit's dip piece touches the edge of its box (2 level-test failures on the Bathroom); the Drain's boss room has a rim at 228 px overhanging the lowest rim (a standing jump to the 152 ledge only works from the last 20 px); worst single fights still cost 14 to 24 hearts; nobody has listened to anything.
