# Bowl Patrol (`poopatrol/`)

Made from `poosnake/` (Don't Step In It): shell, renderer, clay tools, living figures, menu flow, sound desk. Built 2026-12-30.

## 1. The brief

The owner's words, which outrank everything below:

> "Can you make a missile defender type game where there are, say, 3 toilets with objects flying in from the top of the screen that shouldn't go into a toilet that would clog them like, paper towel, hair, a brick - use your imagination, and you (and your friend if multiplayer) are situated to the sides and must shoot poop out of your butt to knock the things off course and away from landing in the toilets. Missile defender was a fairly slow game and I'm thinking this is somewhat more fast paced. similar mechanics to golf and angry poop etc - but a bit more continuous - and maybe you have supplies of different kinds of poop like a stream of pellets or a shrapnel bomb of poop that explodes when you tap again or when you release your key. Maybe there are 4 different kinds of poop and the pellets can be continuous but a bit weaker and the others need a recharge after you use them."

After playing it, 2027-01-01:

> "bowl patrol: fundamentally not working that well, instead of it being so fast paced, we can hew more closely to the original where things come in slowly and you have to aim out in front of them."

This outranks "somewhat more fast paced" above. Rules:
- Only game mechanics are taken from the game the owner had in mind: slow threats on visible lines, a shot that takes its time and bursts where it was sent, a cloud that grows and stays, so many shots a round, a count between rounds. No names, art, sounds, level data, colours or screen layout of another game.
- Three shared toilets; the third thing puts one out of order; all three out of order ends the run. The left seat alone can reach the whole room.
- Each of the four poops is one press away with a mouse, keys and a controller; on glass a button picks one for the next tap. Nothing hangs on a stick click, or on a trigger alone.
- A clear signal when a poop is ready again.
- Where each thing is headed is shown, and the arrow moves as it is knocked. The plunger is the one thing you want in a toilet.
- Clay look; menus from the shared kit (`menu/CLAY-UI.md`); controllers by `menu/PAD.md`; at most 60 pictures a second, none at all on a menu or a pause.

## 2. How it plays (numbers: `js/core/catalog.js`)

- **The mark**: every player has one. It stays where it is put. A shot is thrown so that it is at the mark when it gets there (`launch()` in `js/game/run.js`); dots show the way, a thin ring how far the cloud will reach, and a cross with a closing ring where each bomb in the air was sent.
- **Bomb**: 400 units a second (1 to 3.4 s on the way), over everything, and bursts at the mark. The cloud grows to 92 in 0.5 s, stays 1.1 s, goes in 0.4 s. What it touches is blown out of the room and leaves a smaller cloud (66), which can catch the next. In flush 1 a thing moves about 50 units a second: aimed at where it is, most bombs burst behind it; aimed too far ahead, it drifts into the cloud. A set number each flush (the number on the slot); none are kept.
- **Pellets**: a held stream to the mark, 760 units a second, never empty; each moves a sock about 8 units aside. Weak on purpose: the last resort.
- **Cannonball**: back after 11 s. 1250 units a second, through everything in its line, the heavy things too.
- **Floater**: back after 16 s. Hangs at the mark for 8 s; things bounce off it, a brick or a bowling ball pops it.
- **What falls, by flush**: 1 paper towel, sock; 2 hair (sways), and the plunger; 3 brick (two bombs); 4 rubber duck (bounces off the floor); 5 wet wipes (come apart into three halfway down, unless caught before); 6 phone (buzzes off course); 7 toy car (from the side); 8 false teeth (hop back from the floor); 10 bowling ball (three bombs).
- **Flushes** (`flushOf(n)`, Regular): seconds from top to rim 14, 10, 6.6, 4.4 in flush 1, 5, 10, 15, never under 3.4; 7, 13, 20, 27 things; 12, 19, 28, 37 bombs. They come in groups of up to 2 (flush 1) to 4 (from flush 7), close together. Easy and Nasty: speed 0.85 and 1.3, things 0.85 and 1.25. Two on the seats: a quarter more things, 0.68 of the bombs for each. When nothing that is left does harm, it falls three times as fast.
- **The way ahead** is dotted in flushes 1 and 2 (Easy: always; Nasty: never). The line behind a thing always shows.
- **Between flushes**: a card; the bombs left over are counted one by one (+5 each); then 3.4 s.
- **Plunger**: every 16 to 24 s once something is clogged, mostly straight at the toilet that needs it. A burst that hits it wastes it.
- **Points**: 20 to 120 for a thing by its kind; in one chain +25 for the second, +50 for the third, up to +125; a flush with nothing in: +100; the plunger home: +100; pellets in a toilet 1, a cannonball 5; +15 for a juggle on the floater.
- **Each other**: pellets and cannonballs in the other one's face: 0.8 s of flinching, then 2.5 s in which nothing more happens. Bombs fly over.
- **Best** in `localStorage['poopatrol.save']` (v 2: the bests of the old, fast game are dropped, settings and friends stay), apart for each pace and for alone, with the computer, and two (both scores added).

### Where this leaves the brief
- The bomb no longer bursts on a second press or when the key is let go: it bursts at the mark, which is what makes aiming ahead matter.
- The bomb is the main poop and has the main button; the pellets moved to the second.
- An out-of-order toilet takes nothing more: what lands on it counts as kept out. So does a thing that stays on a rim for 0.45 s.

### Controls
| | The mark | Bomb, pellets, cannonball, floater | Pause |
|---|---|---|---|
| Player 1, keys | W A S D (or the mouse) | Space, E, R, Q | Esc, P |
| Player 2, keys | arrows | J (Enter), K, L, ; (right Shift) | |
| Alone | either set, or the mouse | either set, 1 2 3 4, or left, right, middle button, wheel | |
| Touch, alone | the finger; below the room it pushes the mark about | let go: a bomb there. A button first: that poop instead, once (pellets: as long as the finger is down) | the button |
| Controller | either stick, stays when let go; d-pad slowly | A (RB, RT), X (LB), B, Y | Start |

## 3. Files
`js/core/catalog.js` numbers, names, words, where slots lie. `js/game/` pure rules: `run.js`, `things.js` (how a thing moves, and foresee()), `bot.js`, `rng.js`. `js/stage/index.js` run -> sprite list. `js/art/` sculpted sprites, room, a friend's sheet. `js/render/` one picture of the room and one batch. `js/ui/` screens, HUD, `input.js`. `js/audio/` sounds and tunes. Page switches: top of `js/main.js`.

## 4. Tests
- `node dev/game-test.mjs 12` (rules, the numbers of the flushes, bots; no page; two minutes), `node dev/audio-test.mjs` (clicks and levels), `PORT=8377 node dev/page-test.mjs` (headless Edge; a server of the site's root on that port; writes `dev/shots/*.jpg` and `dev/tile.jpg`), `node dev/look.mjs <folder> [w h "&query" steps]` for a quick look.
- The bots move the mark with a hand that has a speed, wait before each shot and miss by a little (`js/game/bot.js`). `straight` is the good one with no lead at all. Median flush a run ends in, 12 runs each, Regular, lying down:

| | ends in flush | time | kept out for each bomb | went in, flushes 1 to 3 together |
|---|---|---|---|---|
| nobody | 2 | 1:33 | | 7.8 |
| straight at them, bombs only | 4 | 2:40 | 0.31 | 8.6 |
| straight at them, all four | 7 | 4:30 | 0.48 | 4.7 |
| good hands, pellets only | 7 | 4:53 | | 4.3 |
| `first`: 1.2 s to think, misses by about 45 units, leads by two thirds, more or less | 8 | 5:45 | 0.89 | 0.7 |
| `fair`: 0.9 s, 30 units, leads by 0.85 | 12 | 7:51 | 1.06 | 0.1 |
| `good`: 0.3 s, 12 units, leads right, looks for two at once | 22 | 13:22 | 1.26 | 0 |

  Upright 4, 6, 8, 12, 19 (bombs only, all four, first, fair, good). `fair` with the computer 16, two `fair` 15; `fair` on Easy about 16, on Nasty about 10.
- Heat: 2 draw calls a picture, 60 pictures a second at most (a made-up 120 Hz screen), 0 draw calls on the title and the pause.

## 5. Rough, or never checked
- No person has played the slow version. Its difficulty comes from bots only; the top player's runs are long (13 minutes on Regular).
- Nobody has heard it. No sound was made for it: a caught thing, a count and a wasted plunger use sounds that were there.
- No real controller, phone or touch screen; those were made up in a headless browser.
- On a phone the finger covers the mark; the ring round it is wider than a fingertip, and a finger below the room can push the mark instead.
- The elephant is so big that its shelf sits lower and its trunk touches the edge of the screen.
- Turning a phone during a run keeps the room it began with. Two on one phone is not offered a layout (keys or controllers only).
