# Pooccer: the contract

The owner's words, which outrank everything here:

> how about a game a little bit like rocket league but in 2d, you're driving a little go cart and there's a ball of poo and there's piles of poo on the course and as the poo ball rolls over the piles of poo it gets bigger and bigger and the bigger it gets the higher score gets when you shoot it into the opponents goal. So - a bit like hockey - maybe call it poockey - or a bit like soccer - pooccer - something like that? [...] make the dynamics of driving and hitting the ball very satisfying.

**The line.** From the game he names we take only the genre idea: cars play football. Not its name, arenas, cars, boost pads' look, sounds, menus, words ("demolition", "aerial") or scoring. Ours: seen from straight above, a bathroom floor, go-karts, two toilets, a ball of poo that grows.

## Who owns what

- **CORE** (built): `js/game/`, `js/core/`, `js/main.js`, `dev/`.
- **LOOK**: `js/stage/`, `js/art/`, `js/render/`, `js/figure/`.
- **SOUND AND SCREENS**: `js/audio/`, `sounds/`, `js/ui/`, `css/`, the thumbs (`js/ui/touch.js`), `index.html`.

Every number, name and word is in `js/core/catalog.js`; the places are in `js/core/arenas.js`. If a number of the driving, the ball or the rules changes, run `node dev/feel-test.mjs` and `node dev/game-test.mjs` afterwards.

## Units

`js/game` knows one pitch, lying down, in **pitch units**: 1440 x 780, `0, 0` its top left corner, x towards the right goal, y down; angles in radians, 0 = facing right, growing clockwise; seconds. `place()` in the catalog says where that lies on the **sheet** (`VIEW`, 1600 x 900 lying down, 900 wide and up to 2000 high upright). On an upright phone the pitch is turned a quarter: the right goal is at the top. Use `toX, toY, toA` to go from pitch to sheet and `pushOf` for a push on the screen; `LAY` holds `upright, x, y, z` (sheet units to a pitch unit), `top` (the strip for the score) and `foot` (what is left below for thumbs).

## The rules, with their numbers

- **Ball**: takes up every pile it rolls over, 10 at most. Radius 24 to 51, weight 0.07 to 0.57 (a kart is 1). Worth `1 + floor(piles / 2)`, 6 at the most, so two piles are one point more. The goal is 188 wide; the biggest ball is 102 across. After a goal: a new, bare one.
- **Piles**: 10 at a kick-off, in pairs that mirror each other through the middle; then one every 1.5 s, 13 at the most. A new one falls for 0.95 s, into whichever half has had fewer; at least 150 from the ball, 70 from a kart, 95 from another pile, 62 from a wall, 170 from a goal. If the ball is under it by then, it hangs in the air until the ball has gone.
- **Match**: 3 minutes (2, 3 or 5 in Settings), most points win. Level at the end: next goal wins. A shot already on its way in when the clock runs out still counts (it gets 1.3 s at most). The clock only runs in play.
- **Kick-off**: a count of 3 s at the start and 1.8 s after a goal; the goal itself is enjoyed for 2.3 s, in which the karts still drive.
- **Own goals** count for the other side.
- **Seats** 0 and 2 are the left team (Pink, drives right), 1 and 3 the right (Teal). One or two a side, any seat a person or a computer.
- **Boost**: 0 to 100, starts at 45, fills by 7 a second, burns 36 a second. Four cans of beans, 45 each, back after 8 s.
- **Ram**: +330 at once for 0.2 s, ready again after 1.5 s; a press up to 0.14 s too early still counts.
- **Spin**: a boosted hit at 540 or more towards the other spins them for 0.9 s; nobody can do it to them again for 1.6 s. Team mates cannot spin each other.
- **Never stuck**: a ball lying slowly by a wall is nudged inward; a ball that has not left a circle of 72 in 3.2 s while karts are at it **burps**: it hops towards the middle and shoves the karts away.

## The feel: targets, what is measured, and why

`node dev/feel-test.mjs` drives the real code and prints all of these and more, with `BAD` where a target is missed.

| what | target | now | why |
|---|---|---|---|
| rest to 90% of top speed | 0.35 to 0.7 s | 0.53 | It should jump when you push, and still have a weight you can feel. |
| top speed; boosted | 495 to 525; 790 to 840 u/s | 520; 812 | The pitch takes just under 3 s to cross; boost must be plain to see. |
| let go: rolls on for | 120 to 240 u | 194 | Two to three kart lengths: coasting, not braking. |
| handbrake stop | 70 to 170 u | 92 | About one kart length, so there is a way to stop at the ball. |
| asked to go straight back, from rest | 0.05 to 0.4 s | 0.23 | The commonest fix for "stuck with my nose in it". |
| turn-about at top speed: faces round / 90% speed | 0.05 to 0.2 / 0.55 to 0.95 s | 0.13 / 0.78 (was 0.68 / 0.91) | The owner: "the turn is pretty much instant but i would maintain some momentum and slide a bit". |
| the same on the handbrake | 0.05 to 0.2 / 0.6 to 1.3 s | 0.13 / 0.82 | The handbrake no longer turns it quicker: it makes it slide further, and brakes. |
| sideways speed in a right-angle bend | 250 to 520 u/s | 422 | It faces the new way while nearly all its speed is still the old one: the slide. |
| kick from a clean slide | 80 to 180 u/s | 175 | The prize for catching it straight. |
| ram: speed at once; reach | 300 to 360 u/s; 50 to 90 u | 330; 66 | A lunge you feel at once, not a dash. |
| small ball at top speed / rammed / rammed and boosted | 600 to 730 / 880 to 1100 / 1030 to 1250 u/s | 655 / 1003 / 1214 | Three clearly different shots; the best is 2.3 times a kart's top speed. |
| biggest ball, the same three | 330 to 500 / 650 to 900 / 800 to 1050 u/s | 446 / 804 / 947 | Slower and heavier, but still worth shooting. |
| a rammed shot rolls | 1440 to 2400 u | 1507 | The length of the pitch, so a shot from anywhere is a threat. |
| struck 12 / 24 off centre leaves at (small) | 6 to 22 / 18 to 45 degrees | 8 / 21 | Aiming is possible and small mistakes are forgiven. |
| struck 24 off centre (biggest) | 8 to 32 degrees | 12 | A big ball is harder to turn. |
| dribbling: ball gets ahead by | 0 to 90 u | 16 | Herding it over piles must be possible. |
| 10,000 random hits up to 1500 u/s | 0 | 0 | through a kart, out of the floor, or making energy. |
| first hit of a made-up beginner | 0.4 to 3 s | 0.89 | Quarter of a second late, eight directions: still hits the ball at once. |

## The places (`js/core/arenas.js`, 2027-01-01)

The owner asked for "a variety of arena shapes", with "different themes and color schemes, and different floor surfaces" that slide and stick differently. Eight places, all data, all in the same outer box with the same two goals:

| id | name | what stands there | floor | slides on after a right-angle turn at top speed |
|---|---|---|---|---|
| `washroom` | The Washroom | nothing (the old bathroom) | wet tiles | 110 u |
| `squeeze` | The Squeeze | two humps, a neck 360 wide with the launcher in it | waxed wood | 152 u |
| `plunger` | Plunger Pond | a bouncy plunger in the middle | ice | 278 u |
| `sbend` | The S-Bend | a pipe from the top on the left, one from the bottom on the right | slimy stone | 174 u |
| `island` | Poo Island | a long island in the middle | wet sand (the ball stops soon) | 71 u |
| `lounge` | The Lounge | four bouncy pouffes | deep carpet | 47 u |
| `garden` | The Back Garden | four hedges, two slippery puddles | lawn | 87 u |
| `moon` | Number Two Moon | cut corners, two boulders | moon dust | 222 u |

- **Solids** are pills (a line and a radius), one list for everything: `js/game/pitch.js` runs into it, `js/art/places.js` sculpts it, `js/render/solid.js` keeps splats off it, `js/ui/where.js` draws the small map. A pill with `wall` grows out of the wall, with a soft corner (`FILL`). `bouncy`: the ball comes back at 430 u/s at least, event `bumper`.
- **Floors**: `grip` (tyres in a slide), `push` (engine and brakes), `roll` (the ball), against the tiles = 1. `patches` are round places with another floor.
- **The launcher** (`launch`): a strip across the neck. A ball that rolls through it goes on at 800 u/s at least, towards a spot 128 to the side of the middle of the goal (the mouth is 94): above it from the upper half of the strip, below it from the lower half, so it still wants a touch. Event `launch`.
- **Kick-off**: `balls` are the spots the ball starts at, in turn (beside the obstacle where the middle is taken); `match.spot` is the last one.
- **The way round** for the computers: `way(from, to)` and `far(from, to)` in `pitch.js`, a net of points 60 apart with every shortest way worked out once a place (about 1 MB, first use only).
- `useArena(id)` comes before anything in `pitch.js`; match and drivers do it at every step, so matches in different places can run side by side.
- **The computers' wrists** (`WRIST` in `driver.js`): Regular and Nasty turn their stick at most 9 radians a second, as a thumb does. With turning this quick and no limit, two a side hardly scored (2.9 goals a match for Nasty, 7.8 before). Easy has 30: at 9 it put 16 of 100 goals into its own bowl.
- **To add one**: an entry in `ARENAS`, a list of builders in `DECOR` (`places.js`), perhaps a pattern in `PATTERN` (`js/render/index.js`), then `node dev/arena-test.mjs 3 <id>`.
- Each room is baked when it is first needed and kept in the browser, one picture for each place and way up. Boot bakes only the place that comes next; a match somewhere new shows the loading screen for it.

## The match: `createMatch({ seats, mins, seed, arena })` from `js/game/index.js`

`seats`: 2 or 4 of `{ who: 'person' | 'cpu', friend }`. `match.step()` is one step of 1/120 s; `match.events` holds what happened in that step only.

- `phase`: `'count' | 'play' | 'goal' | 'over'`; `t` seconds in it; `clock` seconds left; `golden` next goal wins; `score [left, right]`; `winner` -1, 0, 1; `time`; `P` the pitch.
- `karts[i]`: `team, who, friend, x, y, a`, last step's `px, py, pa`, `vx, vy, w` (turning), `boost` 0..100, `boosting, gas` (-1..1), `steer` (-1..1, for the front wheels), `slip` (sideways speed), `sliding, slideT, hand` (handbrake), `reverse, ram` (seconds of lunge left), `ramWait` (until ready), `spin` (seconds left), `spinDir, proof, stats { hits, rams, shots, saves, goals, points, own, piles, cans, spins, spun }`.
- `hands[i]`: what drives it: `x, y, boost, ram, brake, scheme ('point' | 'wheel')`. Point: x, y is a push on the pitch. Wheel: x the wheel, y the pedals (-1 = go).
- `ball`: `on` (false between a goal and the next count), `x, y, px, py, vx, vy, r, m`, `s` piles in it, `touch` who touched it last.
- `piles`: `{ id, x, y, r, fall, full, seed }`: `fall` counts down from `full` while it is in the air; 0 = lies there. `cans`: `{ i, x, y, r, on, t }`.
- `match.debug`: `sizeBall(s), burp(), kickoff(), goal(..)`, for tests.

**Nothing outside `js/game` may write to a match**, except `match.hands` through `js/core/input.js`.

### Every event

| type | fields | when |
|---|---|---|
| `hit` | `k, x, y, nx, ny, power, ram, boost, v, size, front, near, was` | a kart strikes the ball. `n` points from kart to ball; `power` 0..1; `v` the ball's speed after, `was` before |
| `nudge` | `k, x, y, v, size` | a touch too soft for a hit (dribbling); often |
| `wall` | `x, y, nx, ny, v, power, size` | the ball off a wall or a post |
| `bumper` | `x, y, nx, ny, v, power, size` | the ball is thrown back by something bouncy |
| `launch` | `x, y, dir, v, size` | the ball runs into the launcher; `dir` 1: towards the right goal |
| `bump` | `a, b, x, y, nx, ny, v, power` | two karts |
| `spin` | `k, by, x, y, v` | k was spun out |
| `kartWall` | `k, x, y, nx, ny, v, power` | a kart into a wall |
| `ram` | `k, x, y, a` | the lunge begins |
| `boost` | `k, on, x, y` | boost goes on or off |
| `slide`, `slideEnd` | `k, x, y, hand`; `k, x, y, clean, t, wide, kick` | `kick` 0 or the speed it gave |
| `pileFall`, `pile` | `id, x, y, t`; `id, x, y` | starts to fall; lands |
| `grow` | `id, x, y, size, pts, more, k` | the ball took a pile; `more`: it is worth a point more now |
| `can`, `pickup` | `i, x, y`; `i, k, x, y, boost` | beans are back; taken |
| `shot` | `k, goal, own, t, v, pts, x, y` | the ball is on its way into goal `goal`, there in `t` s |
| `save` | `k, from, pts, x, y, t` | k stopped such a shot |
| `goal` | `team, side, by, own, pts, size, v, x, y, score` | `team` gets the points, `side` is the bowl it went into |
| `kickoff`, `count`, `go` | `n, golden`; `n`; `n` | `count` with 3, 2, 1 |
| `golden` | | level at the end |
| `last` | `n` | each of the last 10 seconds |
| `burp` | `x, y, size` | see "never stuck" |
| `whistle` | `winner, score, golden` | the end |

## How a frame goes (`js/main.js`)

At most 60 times a second, only while a match is on screen and not paused: `app.ui.write(match)` puts the hands in, then the drivers and `match.step()` as often as time asks (two for a 60th), all their events in one list, then `stage.step(dt, events, match)`, `audio.handle(events, match, stage)`, `ui.handle(events, match)`, then `renderer.draw(stage, match, alpha)`. The title and the pause draw nothing.

`alpha` (0..1): draw everything that moves between `px, py, pa` and `x, y, a`.

**Hit-stop** belongs to the picture. After `stage.step`, main looks at `stage.hold` (seconds) and lets the match stand still that long; the stage goes on being stepped with no events. `stopOf(event)` in the catalog is the recommended length: 0 for soft hits, up to 0.085 s for a full ram, 0.14 for a goal. `?nohold` turns it off, `?slow=4` slows the match to look at hits.

### For LOOK

- `js/art/index.js`: `bakeArt({ progress(0..1, label), arena, upright, cache }) -> art`, once behind the loading screen; `art.room(arena, upright)` for any other place.
- `js/stage/index.js`: `createStage({ match, friends, art }) -> { hold, step(dt, events, match), settle(), resize() }`. It may keep anything it likes: bits, marks, shake, squash, heads that turn. A new one for every match.
- `js/render/index.js`: `createRenderer(canvas, { art }) -> { draw(stage, match, alpha), setMatch(match), resize(), stats }`. The canvas is `#view`, sized by main; the stand-in uses 2D, so a WebGL renderer simply asks for its own context instead.
- `js/render/gl.js`, `js/art/clay.js` (the site's darkroom) and `js/figure/` (the friends; `app.portrait(id, px)` uses it on a canvas of its own) are there and untouched.
- Must stay readable: whose kart is whose (team colour and a mark for each person), the size number on the ball, boost left, whether the ram is ready, piles still in the air, which goal is whose.

### For SOUND AND SCREENS

- `js/audio/index.js`: `createAudio() -> { unlock(), handle(events, match, stage), music(scene, extra), setVolume('music' | 'fx', 0..1), pause(on), play(name) }`. Scenes: `title`, `play`, `result` with `'won' | 'lost' | 'draw'`. The engine, bank, worker and voice files are the site's sound desk; `bank.js` and `worker.js` import a `sounds.js` and a `tunes.js` that do not exist yet.
- `js/ui/index.js`: `createUI(app) -> { screen, show(name, data), handle(events, match), write(match), key(e), resize(), progress(f, label) }`. Screens: loading, title, setup, where, how, settings, play, pause, result.
- What screens may call: `app.start({ arena, size, level, seats, friends, mins, seed })` (arena: an id or `'random'`), `app.again()`, `app.menu(screen)`, `app.pause(on)`, `app.setVolume, app.setQuality, app.saveNow()`. What they may read: `app.save { vol, quality, scheme, mins, seen, last, played, won }`, `app.game`, `app.match`, `app.result`.
- **Input** is `js/core/input.js` (`app.input`). `of(n, count)` says what person n plays with, `order` which controllers have joined. Touch: write `input.touch = { on, x, y, boost, ram, brake }`, x and y as a push on the screen, -1..1; nothing else is needed.

## Controls

| | drive | boost | ram | handbrake |
|---|---|---|---|---|
| keys, player 1 | W A S D | Space or F | G or E | H, left Shift or Q |
| keys, player 2 | arrows | Enter or K | right Shift or L | / , right Ctrl or ; |
| controller | left stick or d-pad | A | X or B | LB or RB |
| thumbs (one person) | left thumb | Boost | Ram | Slide |

One person alone may use everything at once. With more people, controllers go to player 1, 2, .. in the order they press something on the setup screen; whoever is left gets the keys (two at most). Start or Escape pauses. **Point** (default, "By screen"): push where you want to go; the kart faces that way at once, the speed it had wears off as a slide. It never reverses. **Wheel**: left and right steer, up goes, down brakes and reverses.

## The computers

Same karts, same physics, only `match.hands`. **Easy** follows simple rules: drives round behind the ball, pushes it on at three quarters throttle, never boosts, rams now and then. **Regular** and **Nasty** look ahead: several times a second they play a handful of ways to drive through the real physics for a moment and take the best. Regular decides less often, misjudges, rams and boosts about half the time; Nasty decides about six times a second, boosts back to save, and takes the ball round by the piles when nobody is near. In 2 against 2 one goes for the ball and the other holds back between ball and goal.

## Tests

The dev server must be up on 8377 for the page tests (or set `POOCCER_BASE` to another address of the game).

- `node dev/feel-test.mjs`: the table above.
- `node dev/game-test.mjs [N]`: every rule, then N whole matches of each of 11 pairings on six threads (60 by default, some minutes; 0 = rules only).
- `node dev/arena-test.mjs [N] [id]`: every place: the same for both sides, everything fits, nothing gets out or stuck, how its floor slides, and N matches of each of four pairings.
- `node dev/page-test.mjs`: the page in a headless Edge; writes the pictures in `dev/shots/`.
- `node dev/look.mjs <folder> [w h] ["&query"] [steps,..]`: pictures of any moment. Queries are listed at the top of `js/main.js`.

## What the computers' matches look like

120 whole matches of 3 minutes for each line, from `node dev/game-test.mjs 120`, after the work on own goals (below). In the uneven ones the sides swap ends every other match.

| pairing | goals a match | points | wins | goals worth 1/2/3/4/5/6, % | own goals (before) | touches apart: middle, 95 of 100, longest (s) | burps a match |
|---|---|---|---|---|---|---|---|
| Easy, Easy | 7.2 | 9.5-8.8 | 63-57 | 35/26/15/7/6/11 | 4% (12%) | 1.2, 2.8, 11.7 | 0.20 |
| Regular, Regular | 14.2 | 16.4-14.5 | 66-54 | 49/22/12/7/3/8 | 3% (7%) | 0.8, 2.0, 3.7 | 0.04 |
| Nasty, Nasty | 19.6 | 18.3-19.5 | 56-64 | 55/22/11/6/3/4 | 2% (7%) | 0.7, 1.8, 3.3 | 0.03 |
| Easy, 2 against 2 | 4.2 | 7.2-7.5 | 62-58 | 24/18/12/8/6/31 | 10% (31%) | 0.9, 2.2, 7.2 | 0.33 |
| Regular, 2 against 2 | 5.3 | 8.2-9.1 | 57-63 | 27/20/12/8/6/27 | 9% (33%) | 0.6, 1.4, 3.0 | 0.12 |
| Nasty, 2 against 2 | 6.4 | 10.7-9.9 | 60-60 | 30/18/11/8/6/27 | 7% (19%) | 0.6, 1.3, 2.7 | 0.13 |
| Regular, Easy | 13.7 | 23.7-4.9 | 119-1 | 47/25/14/6/3/5 | 3% (11%) | | |
| Nasty, Regular | 19.9 | 29.5-8.8 | 119-1 | 54/22/11/5/3/4 | 2% (6%) | | |
| Nasty, Easy | 21.3 | 34.8-2.0 | 120-0 | 56/27/10/4/2/1 | 3% (7%) | | |
| Regular, Easy, 2 against 2 | 7.5 | 18.1-2.1 | 117-3 | 33/27/13/7/4/15 | 12% (20%) | | |
| Nasty, Regular, 2 against 2 | 6.5 | 15.6-4.4 | 111-9 | 32/19/11/7/5/25 | 6% (22%) | | |

Left and right win equally: 364 of 720 over the even pairings.

### Own goals

Nearly all came from a driver **upfield of the ball, on its way home past it, clipping it in from less than 200 units**; only about a third of those in 2 against 2 had a team mate's touch just before. Behind it: the look-ahead knew no way to go round the ball and stay off it; the one that holds back never stood nearer than 95 to its line, so with the ball deeper than that it stood on the wrong side of it; and with the ball on the line there was no room "behind" it.

Now: `round` is one of the ways the look-ahead weighs up; a touch from upfield in front of the own bowl counts against a way; the one that holds back goes right into the mouth; a mate on the wrong side of the ball is slower to be the one that goes. And at every level `look.mind()` asks many times a second whether the next half second (`mind` in the levels' table) would knock the ball towards the own bowl, with the other karts rolling on as they go now, and steers aside if so. It only moves the same stick and buttons.

In 90 matches each of 2 against 2, own goals with no opponent on the ball, no bump and no spin in the last half second were 6 of 465 goals at Regular and 6 of 573 at Nasty. The rest are deflections in a crowd.

## Left plain for the next two

- All art: floor, walls, toilets, karts, friends in them, ball, piles, cans, words, marks, bits. The logo.
- All sound. Everything is silent.
- The HUD and all screens work and are readable, but nobody has made them beautiful. The four cards of How to play have pictures of unequal height.
- The thumbs: a stick where the left thumb lands and three buttons. Never held in a hand.

## Rough or unchecked

- **Nobody has played it.** The feel numbers are measured on the real code, but whether it is *satisfying* needs hands on it, first of all on a controller.
- How hard the three levels are for a person is a guess; only their order against each other is measured. Each step up is large (about three times the points).
- In 2 against 2 between computers 7 to 10% of the goals are still own goals, nearly all deflections with an opponent on the ball, and most kick-offs end in a scrum.
- Only made-up controllers were tried, two at the most. Three or four people at once were never tried on the page; nor was a real controller, a real phone, or any browser but Edge.
- With a controller, the title, setup, a match, pause and quitting were walked through; changing seats, teams and settings with one was not.
- One person with thumbs only. On a phone lying down the buttons lie over the pitch; that was never looked at.
- `?start` shows the loading screen fading over the first moment of the match.

## The look

The picture reads the match and its events and never writes to them. WebGL2, one pass, no post-processing.

**What is drawn how**
- *Sprites* (`js/art/`): karts, wheels, bumper, heads, arms, piles, can, crumbs, corn, puff, flame, star, fly, paper, bubble, bean are modelled in the site's darkroom (`clay.js`) once, behind the loading screen (about 3 s, then kept in the browser's IndexedDB `pooccer-art`; `?nocache` bakes again) as a colour sheet and a relief sheet, and lit while playing, so that the light stays in the upper left whichever way a kart points. `heads.js` puts the site's own heads (`js/figure/heads.js`) at the wheel; nobody was redesigned.
- *The room* (`things.js`, `ROOM`): one baked picture for each way the pitch can lie. The renderer puts it on dark clay in a texture 70 units larger than the screen on every side; it is composed again only for a new match or size.
- *The ball* (`js/render/ball.js`): ray-marched, a sphere and up to 44 lumps and corns, turned by how far it has really rolled. Every pile leaves a lump in its own shade and some corn, where it was touched. Its worth stands on it, upright, at least 35 units high, gold from 4.
- *The floor* (`js/render/paint.js`): poo and rubber are thicknesses in one field (1024 x 572), lit in 16 x 9 cells, only those that changed. Poo of thickness 1 is gone after 60 s, rubber after 26 s, and both dry faster the fuller the floor is (twice as fast at 7 % covered): that is the cap.
- *Everything else* is one batch of at most 1000 sprites (`js/stage/list.js`), drawn below and above the ball; a busy moment has about 230. The batch program reads 4 textures, no other reads more than 1.

**What a hit does** (p = `event.power`, sheet units)
| | |
|---|---|
| the match stands still | `stopOf(event)`; the picture's own time runs at 8 %, the shake at full speed |
| push along the hit | spring thrown by 3 + 24 p^2, +5 a ram, +12 a boosted ram; at most 52 |
| shake | 13 p^1.6, +3 a ram, gone in about half a second |
| nearer | above p 0.62: 0.012 + 0.05 (p - 0.62), +0.012 a boosted ram |
| ball | flattened by 0.07 + 0.36 p along the hit, held while the match stands, then rings out; drawn out by up to 17 % along its flight; a streak from 430 u/s, fiery after a ram |
| at the contact | ring, crumbs (2 + 12 p), a glint above p 0.3, a splat above p 0.34, up to 17 p^2 flung splats that land along the hit |
| a ram | gold crumbs and lines; boosted: a second, fiery ring |

Below p 0.12 only the ball gives and two crumbs fall. A wall flattens the ball by 0.05 + 0.42 p, leaves a mark above p 0.2 and moves the picture above 0.3. Kart on kart: gold sparks both ways, from p 0.25 a glint and a push. A spin-out throws stars and leaves stars and flies going round. A slide lays rubber and dust; a good end gives sparks as large as `clean`. Wheels that went through a pile leave brown for 280 units. Boost: green cloud, two flames, lines on the floor, the kart 9 % longer (a ram 20 %). A goal: a push of 20 + 4 pts, the ball round and down the bowl in 1.15 s, water, bubbles and paper, `+N` larger with N, the scorers' half flashes three times.

**Marks to read by.** A person's kart has a ring in the team's colour that is also the boost gauge (P1.. above it when there are several people). The bumper is gold when the ram is ready. A pile in the air has its shadow and a closing ring under it; a taken can leaves a ring that fills until it is back; a shot on its way in makes that toilet's rim blink. Words the picture writes: the number, `+N`, Saved!, Burp!, Beans!. The rest is the screens'.

**The shake setting** is `FEEL.shake` in `js/core/catalog.js`, 0..1, read every frame: it scales push, shake and zoom together. The hit-stop is not part of it.

**Kept between frames** by the stage: springs of every kart and of the ball, the lumps on the ball and how it is turned, the camera, bits, puffs, rings, lines, glints and words in fixed stores (the oldest makes room), the dabs laid since the last picture (2048). Springs snap to exactly nothing, `settle()` clears everything. The floor belongs to the renderer and starts clean with each match; a lost graphics context comes back with a clean floor. `app.step(n)` draws only once: to see what the floor becomes, call `app.step(1)` n times.

**Cost** (Intel UHD laptop graphics, two a side, floor well used, the card waited for after every picture, two other builders' browsers running): a step of the game and its picture 2.6 ms in the middle and 4 ms at nine in ten at 1280 x 720; 3.4 and 4.6 at 412 x 915 (765 x 1699 pixels). Redrawing one still moment 400 times: 2.1 and 2.7 ms a picture; the plain stand-in took 2.2 and 1.6. Single pictures of 20 ms and more came as often when the same moment was only redrawn, so they were put down to the machine.

**Checks**: `node dev/look-test.mjs`, with `pictures` also `dev/shots/look-*.jpg` and `dev/tile.jpg`.

**Rough or unchecked**: never seen on a real phone or by a person playing; the tank of a toilet is cut off by the edge of a 16:9 screen; in crowded matches the brown trails of wheels are many.

## Sound (`js/audio/`)

- `index.js` maps the match's events onto sounds, and every third frame sets what goes on all the time (engines, boost, tyres, crowd). `sounds.js`: every effect as numbers, `SOUNDS[name] = [make, takes, steps]`. `kit.js`: the instruments. `score.js`: the tune, a pure function of section, step and mood. `band.js`: plays it. `motors.js`: the engines. `engine.js`, `bank.js`, `worker.js`: the desk, the store and the kitchen (made in a worker on loading, about 3.5 s here).
- `createAudio({ context, light })` also takes an OfflineAudioContext: that is how `dev/sound-test.mjs` measures it. `light` (phones): 14 voices instead of 24, no reverb, one oscillator for other people's engines.
- A hit is one of 12 takes: 4 strengths by 3 ball sizes. A person's own things play at full, anybody else's lower.
- The match tune: F major, 140 a minute. Heat 0, 1, 2 for a ball worth 1-2, 3-4, 5-6 adds players; in the last 30 seconds it goes to 152 and up a whole tone. `TRIM` in `band.js` is its loudness against the effects.
- Rules that `dev/sound-test.mjs` holds: no step over .15 between two samples, every sound starts and ends at nothing, the staged loudest moment under full scale, the number of living nodes does not grow over five minutes. A source must be `start`ed before it is `stop`ped.
- Only two recordings are used (`sounds/fart-4b.wav`, `sounds/deep-wet-3.wav`).
- Nobody has listened to it.

## Screens and touch (`js/ui/`, `css/`)

- Buttons (`data-act`): `quick` (title: at once, you against a Regular computer), `setup`, `go`, `again`, `change`, `title`, `how`, `settings`, `back`, `pause`, `resume`, `full`. The old `one` and `two` are gone.
- `app.save` has two more: `shake` (0, .5 or 1; written into `FEEL.shake`, which the stage reads) and `keys` (false: the card with the keys never comes up). The card comes up in the first five matches, and always with more than one person. The default level is `fair`.
- The big words in the middle (count, Go!, Goal!, Next goal wins, Time!) are the HUD's. The words on the pitch (Saved!, Beans!, +n, P1 to P4) are the stage's.
- A controller that presses something on the setup screen gets the next person, and a seat turns into a person if there are more controllers than people.
- Thumbs: the stick stands where the left one lands. Upright, the three buttons are under the pitch; lying down they stand in a column beside it where there is room (915 x 412), otherwise see-through in the corner (667 x 375). A thumb may slide from one button to the next.
- `dev/screens-test.mjs`: every screen at five sizes (cut off, overlapping, too long), the whole game by controller only, a second controller, thumbs. Its pictures are `dev/shots/screens-*.jpg`.

## Steering by kart (2026-12-30, after the owner played)

**2027-01-01:** the owner: "the screen based controls are what's needed, the relative steering isn't good". By kart is now only in Settings and off; a save from before (version 1) is put back to By screen once. It keeps its old turning circle. The switch is gone from Pause.

The owner: "please add a steering setting - right now it's based on the screen - but i want an option so that turning right always turns it right, not screen right." The second scheme was already there as Wheel but hard to find and needed a gas held on the same stick. Now: the two are called **By screen** (`point`) and **By kart** (`wheel`) on screen; the switch is in Settings and in Pause; and in `js/core/input.js` a stick, a d-pad or a thumb on By kart needs no gas: any push that is not a pull back (more than 0.38 down and within about 55 degrees of straight down) is also the gas, by how far it is pushed, so a stick hard over is a full turn at full gas. The keys are as they were (up is the gas, down brakes and reverses, left and right alone do nothing to a kart that stands). The setting is one for everybody at the table, not one each.
