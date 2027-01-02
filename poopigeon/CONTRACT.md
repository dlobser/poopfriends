# Look Out Below: the build contract

A pigeon with a job to do, for poopfriends.com/poopigeon. You fly over a park full of people and poop on the one you were told to. The
owner's words, all of them:

> (2026-12-30) "how about a pigeon pooping game where you're in a tree and people are wandering down below - maybe you get an
> assignment - poop on the redhead - and then you have a limited time to fly back and forth, soaring as you go, then divebombing, aiming
> with trajectory onto your target with extra points for splatter onto other things and fewer points for missed target but hitting
> someone and other points for things like pooping in the cup of coffee or other things. I think the world would be fairly large and you
> fly around somewhat zoomed in - will want some controls for that when testing."

> (2026-12-30, after seeing it) "the bird in the pooping on people game needs to be a poop friend of course, not an actual bird"

> (2027-01-01, after playing) "Look out below: to start, make the navigable area a bit smaller and the characters you should poop on should
> be in a more constrained area. In general, the targets need to be a little easier to identify and more clearly different than other
> non-poopable characters. Please add some different environments and worlds: tokyo, mountain village, park slope brooklyn (half city half
> park), the suburbs."

What came of that is section 5. **Where section 5 and sections 1 to 4 differ, section 5 holds** (the size of the world, "no arrow, no
picture" on a card, one park only).

So the flier is Splat, the friend in the bird suit (the redesigned cast: teal hood with the face in it, a crest, a band round the chest, coral
feet), and what it drops is brown. "Pigeon" in this file and in the code's names means that friend. The people below stay people.

So these are theirs and are not to be argued with: you are a pigeon and you start in a tree; people wander below; you get an assignment
that describes somebody ("poop on the redhead"); the time is limited; you fly back and forth and SOAR, then DIVE-BOMB; you aim along a
trajectory; splatter onto other things is extra points; missing the target but hitting somebody is fewer points; there are other points
for things like a cup of coffee; the world is fairly large and seen somewhat zoomed in; and there are controls for the zoom and the
camera for testing. Everything else in this file (the name, every number, every list) is the main session's reading and can change.

**It is its own game.** There are older games about birds and droppings. Take nothing from any of them: no characters, names, levels,
sounds, words or layouts. Ours is a clay park, our own people and our own pigeon.

House style: everything is clay, photographed. Mid-century colours (teals, browns, plums, hot pink, bone white), cute and a bit
disgusting, for trouble-making twelve-year-olds. Faces are big black eyes and a mouth, no nose. This first pass is about how it PLAYS:
how flying feels, whether a dive and a drop are satisfying, whether you can find your target. Keep pictures simple and readable, no
polish rounds. The owner expects to change things.

The ground rules, the heat rules and the habits are those of `poodrain/CONTRACT.md` sections 0 and 0.1 (read them; where they say
`poodrain`, read `poopigeon`; one builder owns every file in `poopigeon/`). The skeleton to copy is `poohockey/` (shell, clay darkroom,
sprite renderer, clay menus, controller, audio engine, headless tests), from the working copy: nobody is changing it now.

## 1. The game

### 1.1 What you see

A park and the street beside it, seen from the side, like a long diorama: sky above, a strip of ground below, a few layers of depth
(far houses, trees, the path the people walk on, things in front). The world is about **14 screens wide** at the normal zoom and two and
a half screens high (ground to high sky). It does not wrap: a tall tree stands at each end.

Places along it, left to right (a first guess; each gives the people there something to do and you something to hit): the bus stop, a
row of benches, the home tree, the café terrace with tables, the fountain, the statue of a general, the market stalls, the bandstand
with a busker, the car park, the wedding on the lawn.

### 1.2 Flying

You are always moving once you have left a branch. This must feel good before anything else is built.
- **Left / right**: which way you head. Turning is a quick bank, not an instant flip.
- **Nothing held**: you soar. Wings out, level, losing height very slowly, keeping your speed. This is the resting state and it should
  be pleasant: a long glide over the whole park is possible from high up.
- **Up**: flap. You climb and slow down. Flapping has a rhythm (the body bobs with each beat).
- **Down**: dive. Wings tucked, nose down, speed builds fast. Let go and you swoop out of it, trading the speed for height again:
  a dive and a pull-up is a U, and the bottom of the U is where you drop.
- The ground, roofs and trees stop you with a bump and a few feathers, never an end. Lamp posts and wires likewise.
- **Perch**: fly slowly into a marked branch (three trees have one) or a lamp post and you sit. Any direction takes off again.

### 1.3 The drop

- **Poop button**: a tap drops at once. **Held**, it shows where it would land: a dotted arc from under your tail to the ground (the
  poop keeps your speed and falls, so in a fast dive the arc is long and flat, in a hover it is straight down) and a mark where it ends;
  while held the world runs at 60 % for up to 1.5 s, then drops by itself. Letting go drops.
- The arc is the truth: what the dots show is where it goes, unless something walks into it.
- **The closer you are, the surer the shot**, because a falling poop takes time and people move. But fly low over people and they notice
  (a "!" over the head): they look up, duck away, and anyone with an umbrella puts it up for a few seconds. So: glide high to find them,
  dive, drop at the bottom, pull up.
- **Your belly holds three.** It shows on screen. Sitting on a branch of any marked tree for a second fills it (you peck berries).
- A poop that lands makes a **splat** where it hits and a ring of smaller splatter around it. Splats stay where they landed: on the
  person (who carries it around for the rest of the run), on the table, the car, the statue, the ground.

### 1.4 Assignments

A run is **six assignments**. You start on the home tree; the first card comes up there: "Poop on the redhead". After each one is settled
the next card comes wherever you are.

- A card is a few words and nothing else: no arrow, no picture. Finding the right person in the crowd is half the game. The words are
  made from what people actually look like and do (1.6), and exactly one person in the park fits them at that moment.
- **Time**: 40 seconds a card on Regular (50 Gentle, 30 Spicy). The clock is on the card. At 10 s it ticks.
- Cards get harder through a run: 1 and 2 are a plain look at somebody standing or strolling ("the redhead", "the man in the yellow
  hat"); 3 and 4 move or hide ("the jogger", "the lady with the umbrella", "whoever is eating the hot dog"); 5 and 6 are two things at
  once or a trick shot ("the bride", "the redhead's coffee", "the general": that is the statue).
- The card is settled by your first poop that hits a person or a named thing, or by the clock. A poop that lands on plain ground does
  not settle it: try again while you have time and belly.

### 1.5 Points (the owner's rules, with first-guess numbers)

| what | points | word on screen |
|---|---|---|
| the target, on the head | 100 | "Bullseye!" |
| the target, anywhere else | 60 | "Got 'em!" |
| a thing named on the card (the coffee, the cake) | 150 | "In the cup!" and the like |
| **splatter**: each other person or thing the ring of splatter reaches | +15 each, counted up on screen | "+3 splattered" |
| **missed the target but hit somebody** | 25, and the card is over | "Wrong one!" |
| time left | 2 a second, only with the target hit | |
| **specials**, any time, card or no card, each once a run | | |
| into a cup of coffee on a table or in a hand | 150 | "In the coffee!" |
| on an ice cream, a hot dog, an open sandwich | 80 | "Extra topping!" |
| on an open newspaper or book | 60 | "Breaking news!" |
| into the busker's tuba | 200 | "In the tuba!" |
| on the general's head | 50 | "At ease!" |
| a windscreen, an open convertible | 60 / 120 | |
| the wedding cake | 300 | "Something new!" |
| clock runs out | 0 | "Too slow!" |

A special does not use up the card (unless the card named it). At the end of a run: the total, a line for each card, the best special,
and a rank in the house's manner. Best totals are kept for each pace.

### 1.6 People

About 40 in the park at once, simple clay figures (a body, a head with two black eyes and a mouth, hair or a hat, two legs that walk),
made from parts so that words can tell them apart: hair (red, black, yellow, grey, none), hat (none, yellow, bowler, cap, sun hat), coat
colour, and at most one thing: a coffee, an ice cream, a hot dog, a newspaper, an umbrella, a dog on a lead, a pram, a briefcase, a
balloon. And what they do: stroll, sit on a bench, sit at a café table, jog, queue at the bus stop, cycle through, stand and listen to
the busker, dance at the wedding. Specials: the busker with the tuba, the bride and groom, a waiter carrying a tray, a park keeper.

- They walk to places and stop there for a while, then go somewhere else. Enough of them move that the park is alive, enough stand that
  a first card is easy.
- **Being hit**: a big reaction, different for a few kinds (freeze and look up slowly, shake a fist, run in a circle, drop the ice
  cream). Whoever is splattered nearby jumps. The splat stays on them.
- People under a tree, an awning or an umbrella are covered from above: the arc ends on the cover. You can still get them with a flat,
  fast shot from the side.
- No prams or small children as targets or as hits: a poop that would land on one lands on the ground beside it.

### 1.7 The camera, and the controls for it (the owner asked for these)

- The camera follows the pigeon, looking a little ahead of where it is going, and shows about a fourteenth of the park: "somewhat
  zoomed in". It eases out a little when you are high or fast and in when you are low and slow.
- **Zoom is in the player's hands while this is unfinished**: `-` and `=` (and the mouse wheel, and the bumpers on a controller) step
  the zoom between five settings from close to far; the one chosen is kept. Settings has the same choice, and a "Camera eases by
  itself" switch. On touch there are two small buttons.
- **`M`** (or Select on a controller): the whole park at once while held, with the pigeon and, in debug, every person marked.
- With `?debug`: `I J K L` move a free camera and `U` gives it back to the pigeon; `T` stops and starts the clock; `N` deals the next
  card; `G` puts a mark over the present target; `B` fills the belly; `P` shows what each person is (the words that fit them); a click
  puts the pigeon there. A line in the corner shows zoom, speed, height, people drawn and draw calls.
- URL: `?zoom=0..4`, `?at=<x>` (start the pigeon there), `?card=<name>` (deal that card first), `?seed=`.

### 1.8 Hands

| | keys | controller | touch |
|---|---|---|---|
| head left / right | A D or arrows | stick or d-pad | a stick, bottom left |
| flap / dive | W S or up / down | stick or d-pad | the same stick |
| poop (tap, or hold to aim) | Space | A | a big button, bottom right |
| zoom | - = , wheel | bumpers | two small buttons |
| whole park | M | Select | a small button |

The first run shows the hands on a card for six seconds. Help: four cards (flying, the drop and the arc, cards and the clock, points).

### 1.9 Two players (second in order: only when one player feels right)

Two pigeons in the same park, the screen split in an upper and a lower half (left and right on an upright screen), each with its own
camera. Both get the same card: whoever hits the target first takes it, the other gets nothing for that card; specials are for whoever
gets there first. Pigeons bump each other in the air. Player 2: arrows and Enter, or the second controller; player 1 then has A D W S and
Space only. If there is no time for this, leave the setup screen with one player only and say so in section 4.

## 2. How it is built

Plain ES modules, WebGL2, no libraries. The house layout: `js/core/catalog.js` (every number, name, word and card), `js/main.js` (shell,
loop, save, `window.app`), `js/game/` (the rules: flight, the drop, people, cards, points; pure, runs under node, the same seed and
hands give the same run), `js/stage/` (what is on screen and when, the camera), `js/art/` and `js/render/` (clay pictures baked once and
kept in IndexedDB `poopigeon-art`; the sprite renderer), `js/ui/` and `css/ui.css` (screens with the site's clay kit and nothing else:
`/menu/CLAY-UI.md`, `/menu/clay-ui.css?v=1`, `/menu/clay-ui.js?v=1`, `pfClay.home()` at the top left of the title), the controller
helper (`/menu/pad.js?v=3`, `/menu/PAD.md`), `js/audio/` and `sounds/`, `dev/`.

```js
createRun({ players: 1 | 2, pace: 'gentle' | 'regular' | 'spicy', seed }) -> run
run.step(dt)             // any dt up to 0.1: fixed steps inside, the rest carried over
run.hands[p] = { x: -1|0|1, y: -1|0|1, poop: bool }      // levels; the rules find the press and the release
run.birds[p], run.people, run.things, run.poops, run.splats, run.card, run.state = { phase, n, clock, score, ... }, run.events
```
`window.app`: `start({ mode: 'one' | 'two', pace, seed })`, `again()`, `menu()`, `pause(on)`, `step(n)` (n sixtieths), `bench(n)`,
`zoom(i)`, `screen`, `run`, `stage`, `save`, `setVolume`, `setQuality`, and `window.appBack()` for a phone's Back button.
URL: `?manual` (no loop), `?start` (`&mode= &pace= &seed=`), `?auto` (a bot flies, for tests and pictures), `?mute`, `?fresh`, `?debug`,
and those of 1.7.

**Heat** (`poodrain/CONTRACT.md` 0.1, all of it). A big world must not mean a big cost:
- only what the camera sees is drawn; everything in one or two sprite batches; no post-processing; nothing large uploaded each frame;
- people who are far off screen still walk in the rules (cheaply), so the park is the same wherever you look;
- splats are sprites tied to what they hit, with a cap (the oldest on the ground fade when there are more than about 150);
- the loop runs only during a run, at most 60 pictures a second; title, menus, pause and a settled result draw nothing;
- no allocation in `step()` or `draw()` after the first second.

## 3. How to test, and what to hand back

- `node poopigeon/dev/game-test.mjs`: the same seed twice; every rule of section 1 (soaring loses height slowly, a dive gains speed, a
  pull-up gains height, the arc shown is where the poop lands, a hit on the head and on the body, splatter counted, the wrong person,
  each special once, cover from an umbrella and an awning and the side shot under it, the belly and the refill, the clock, six cards
  and a total; exactly one person fits every card dealt, over 500 runs); a bot that plays whole runs (how many cards it settles, how
  long a card takes, points by kind), so the paces can be judged; `step` time.
- `node poopigeon/dev/page-test.mjs <out folder>`: headless Edge at 1280 x 720 and 412 x 915: title, a run by the bot, a dive and a hit,
  the whole-park view, each zoom, pause, the result; frames and draws on the title, in play and on pause at a made-up 120 Hz display;
  pictures saved. Look at the pictures yourself and say what you see, including what looks wrong.
- Every test page is opened with `?mute`. Nothing may sound on the owner's machine, and nobody on this build can hear: say plainly that
  no sound was listened to.
- `dev/tile.jpg`, 480 x 360: one good picture of a poop on its way down to somebody, for the site's main page (the main session puts it
  there).
- Do not touch anything outside `poopigeon/`. Do not commit, push, or stamp. Do not start or stop the dev server
  (`http://localhost:8377/poopigeon/`). If a page fails to load a file, wait a few seconds and load it again before believing it.
- Scratch files: `C:\Users\david\AppData\Local\Temp\claude\s\712389835437\scratchpad\pigeon\`.
- **The disk.** The owner's disk filled up on 2026-12-29, partly with what test runs left behind: every headless browser makes a
  profile folder of 50 to 450 MB, and a script that does not remove it leaves it in the temp folder for good. So: start a browser only
  through `dev/browser.mjs` (the copy from `poohockey/dev/browser.mjs`: its `close()` waits for Edge and retries the removal; give its
  `mkdtempSync` the prefix `pigeon-`) and always call `close()`, also when a test throws (`try/finally`); never write a one-off script
  that starts Edge another way; one browser at a time. Pictures are JPEG, not PNG. Keep the scratch folder under 300 MB; at the end,
  remove from `%LOCALAPPDATA%\Temp` the `pigeon-*` profile folders your runs left, and only those.
- Write section 4 of this file as you go ("Settled while building": every choice of yours that this file did not make, newest last),
  and end with a plain report: what works and the numbers you measured, what you did not check, what looks wrong, what you would change
  next.

**If time runs short, this is the order that matters:** flying that feels good (soar, flap, dive, swoop) over a big park with the
camera and its zoom controls; the drop with its arc and a splat that stays; people who wander and react; cards, the clock and points;
specials; the computer's test bot; menus; two players last.

## 4. Settled while building

Newest last.

- **Two players are not built.** One pigeon only: no split screen, no second pair of keys. The run already keeps lists of birds and hands and
  the renderer already draws several views, so there is a place for it.
- **The world is two screens high** (1800 units), not two and a half: from higher up nobody below could be told apart.
- A soar loses about 16 units a second and levels out over people's heads instead of landing. The ground never hurts.
- **Treetops and roofs push the pigeon over or under them** and cost it speed and feathers; they never turn it round. (Bouncing back, as
  first built, got it stuck: 94 bumps a run for the bot.)
- Held after landing, a direction does not take off again at once: a new press does, or holding it a second.
- The drop happens on letting go of the button. A tap is a drop straight away; the dots come when it is held. They turn pink, with a ring,
  when they end on somebody or on a special. The slow motion while aiming lasts a second and a half at most.
- A poop that is still in the air when the clock runs out counts.
- **Eight specials**, not more: coffee, ice cream or hot dog, newspaper, tuba, the general, a windscreen, the open car, the wedding cake. No
  sandwich and no book. Prams and dogs are never hit and never counted.
- The splatter and the specials of a card count for it even when it ends in the wrong person, so a wrong one can be worth more than a bullseye.
- The first card of the first three runs is the redhead, near the first tree.
- **The camera** keeps the path in the picture by drawing back as the pigeon climbs, and looks 0.2 s ahead of a climb. In the two
  closest zooms it draws back less, so high up the ground leaves the picture there: that is what closer means. Upright every zoom is 0.7 of
  what it is lying down.
- **The whole park is folded**: three rows lying down, six upright. In one row people would be four pixels high.
- The hands (which key does what) are shown for the first six seconds of every run, at the foot of the picture, or under the card upright.
- With `?debug`, `P` writes the words on people (Escape pauses), and a run in which a testing key was used sets no record.
- Three belly-fulls are three poops; berries fill it in one second. Berry branches are ringed when it is empty, and always on the map.
- Ranks are set against the bot's scores (about 1000 a run on Regular).
- Sound: this game's own effects and its own tune for the run; the title and result tunes and the voices are the shared ones. Measured by
  `dev/audio-test.mjs`, listened to by nobody.
- `dev/tile.mjs` takes `dev/tile.jpg`.

## 5. Five worlds, a smaller area, and targets you can see (2027-01-01)

- **Worlds are data**: `js/core/worlds.js` (size, the stretch for targets, ground and hills, what stands where, who is there, what counts as a
  special, what moves, the sky and what is far off). Their scenery and ground strips are in `js/art/worlds.js`, costumes and props in
  `js/art/gear.js`. The park; Tokyo (dusk, signs with made-up marks, crossing, vending machines, shrine gate, a train overhead); Mountain
  Village (the path goes up and down, chalets, church, goats, cable car, snow at the far end); Park Slope (brownstones and stoops up to the
  arch at x 7000, meadow and pond beyond it: half and half); The Suburbs (houses, drives, cul-de-sac, pool, barbecue, sprinklers).
- **Sizes**: 13600 to 14000 wide and 1300 to 1400 high (was 22400 x 1800). Everybody and everything a card can name stays between two
  flags, 5250 to 5900 apart (was about 21000). `dev/find-test.mjs`, a made-up flyer with a picture 1600 wide: 2.2 to 2.9 s to a target (was 16.5).
- **Two sorts of people.** `mark`: a card can name them; bright coats, and outside the park a costume or a big prop each. The others: grey and
  brown coats and hair, no hats, a little paler, and fewer of them between the flags.
- **The one the card means** has, all at once: a yellow rim inside a dark one, a bobbing yellow arrow, a light on the ground, and a strut with a
  hop. Their picture is on the card (`js/ui/portrait.js`, drawn once a card). A thing gets the arrow and a ring. All of it is on the map too.
  Settings, "Mark the target: No" takes the marks away and leaves the picture.
- **Running order**: the result has "Next: <place>", round and round; every place is open from the start. Bests are kept for each place and
  pace; the old bests became the park's.
- **Specials are each world's own** (6 to 9). Train, cable car, swan boat and mower carry the splats they get.
- A target is hit 9 units wider than a bystander (`TUNE.kind`).
- Three bumps in a row let the pigeon slip through for 0.7 s: between an awning and a parasol it could be wedged for good.
- The map is two rows lying down, four upright. Heights are measured from the ground under the pigeon (`world.at(x)`).
- Pictures are baked a world at a time, the first time it is flown, and kept; only the last two worlds stay in memory.
- `?world=park|tokyo|village|brooklyn|suburbs`. `dev/worlds.mjs` takes the pictures for the page of places (`worlds/*.jpg`; then count `PICS` in
  `js/ui/setup.js` up). Tests on another port: `PIGEON=http://127.0.0.1:8491/poopigeon/`.
- Nobody has flown the new worlds by hand, heard them, or held them on a real phone or a real controller.
