# Bowl Patrol (`poopatrol/`)

Made from `poosnake/` (Don't Step In It): shell, renderer, clay tools, living figures, menu flow, sound desk. Built 2026-12-30.

## 1. The brief

The owner's words, which outrank everything below:

> "Can you make a missile defender type game where there are, say, 3 toilets with objects flying in from the top of the screen that shouldn't go into a toilet that would clog them like, paper towel, hair, a brick - use your imagination, and you (and your friend if multiplayer) are situated to the sides and must shoot poop out of your butt to knock the things off course and away from landing in the toilets. Missile defender was a fairly slow game and I'm thinking this is somewhat more fast paced. similar mechanics to golf and angry poop etc - but a bit more continuous - and maybe you have supplies of different kinds of poop like a stream of pellets or a shrapnel bomb of poop that explodes when you tap again or when you release your key. Maybe there are 4 different kinds of poop and the pellets can be continuous but a bit weaker and the others need a recharge after you use them."

Rules that came with it:
- Only the idea of defending things on the ground from falling things is taken. No names, art, sounds, level shapes or rules peculiar to another game.
- Three shared toilets; the third thing puts one out of order; all three out of order ends the run. The left seat alone can reach the whole room.
- Aim is continuous and stays where it is put. Each of the four poops is one press away on every kind of control. Nothing hangs on a stick click, or on a trigger alone.
- A clear signal when a poop is ready again (the owner's words about another game, the same day).
- Where each thing will land is shown, and the mark moves as it is knocked. The plunger is the one thing you want in a toilet.
- Clay look; menus from the shared kit (`menu/CLAY-UI.md`); controllers by `menu/PAD.md`; at most 60 pictures a second, none at all on a menu or a pause.

## 2. How it plays (numbers: `js/core/catalog.js`)

- **Shots**: all four leave at 1580 units a second and fall at 1300, so one dotted arc is true for all. The room is 1600 x 900 lying down, 900 x 1440 upright.
- **Pellets**: one every 0.09 s while held; the stream widens over 1.6 s; never empty.
- **Bomb**: 4 s. Held: bursts when let go. A tap (under 0.16 s): bursts on the second press; with a mouse or finger, also when it passes the pointer. Always on contact and after 1.7 s. Reach 215, 12 pieces of shrapnel.
- **Cannonball**: 3 s. The only thing that sends a brick far (about 520 units a second; a second of pellets gives it about 40).
- **Floater**: 7 s. Stops where let go (or at the pointer, or after 1 s), hangs 5 s; a brick or bowling ball pops it and is slowed.
- **What falls, by flush**: 1 paper towel, sock; 2 brick (and the plunger); 3 hair (half the pellets go through), rubber duck (bounces); 4 wet wipes (a hard hit makes three); 5 phone (buzzes off course; its mark jumps); 6 toy car (from the side); 7 false teeth (hop back from the floor, twice at most); 8 bowling ball.
- **Flushes**: 29 s plus 1.5 s each time, at most 40; then what is in the air comes down; then 3.4 s with a card. Paces Easy, Regular, Nasty: a thing every 2.35, 1.75, 1.3 s at first, quicker every flush; two on the seats: 0.9 of that.
- **Plunger**: every 20 to 30 s once something is clogged, 80 to 120 units beside the toilet that needs it most. Sooner after a toilet goes out of order.
- **Points**: 20 to 120 for a thing by its kind, to whoever hit it last; +25 if it was knocked by another thing; +15 for each juggle after the first; a flush with nothing in: +100; the plunger home: +100; a pellet in a toilet 1 (one per toilet per 0.4 s), a big one 5.
- **Each other**: a hit on the other player: 0.8 s of flinching, then 2.5 s in which nothing more happens. A falling thing can bonk you as well.
- **Best** in `localStorage['poopatrol.save']`, apart for each pace and for alone, with the computer, and two (both scores added).

### Where this leaves the design it was given
- The computer on the right is chosen before a run, beside the pace, not in Settings: it changes the run and its best score.
- With a mouse or finger, a tapped bomb and the floater go off or stop at the pointer.
- An out-of-order toilet takes nothing more: what lands on it counts as kept out.
- False teeth and the wipes' split are additions of the same kind as those asked for.
- A thing balanced on a rim for 0.45 s counts as kept out (otherwise a flush could never end).

### Controls
| | Aim | Pellets, bomb, cannonball, floater | Pause |
|---|---|---|---|
| Player 1, keys | W up, S down (A is W) | Space, D, F, G | Esc, P |
| Player 2, keys | arrows up, down | J (Enter), K, L, ; (right Shift) | |
| Alone | either set, or the mouse | either set, 1 2 3 4, or left, right, middle button, wheel | |
| Touch, alone | drag in the room; below it the cross is pushed about | four big buttons | the button |
| Controller | either stick, stays when let go; d-pad finely | A (RB, RT), X (LB), B, Y | Start |

## 3. Files
`js/core/catalog.js` numbers, names, words, where slots lie. `js/game/` pure rules: `run.js`, `things.js` (how a thing moves, and foresee()), `bot.js`, `rng.js`. `js/stage/index.js` run -> sprite list. `js/art/` sculpted sprites, room, a friend's sheet. `js/render/` one picture of the room and one batch. `js/ui/` screens, HUD, `input.js`. `js/audio/` sounds and tunes. Page switches: top of `js/main.js`.

## 4. Tests
- `node dev/game-test.mjs 20` (rules and bots, no page), `node dev/audio-test.mjs` (clicks and levels), `node dev/page-test.mjs` (headless Edge, dev server on 8377; writes `dev/shots/*.jpg` and `dev/tile.jpg`), `node dev/look.mjs <folder> [w h "&query" steps]` for a quick look.
- 20 runs each, half last (lying down): nobody 0:34 on Regular; the beginner bot 6:09 Easy, 3:52 Regular, 2:21 Nasty; the good bot 17:00, 8:29, 5:07. Two good bots 5:53 on Regular, beginner with the computer 4:12. Upright, Regular: 0:36, 4:41, 7:32.
- Heat: 2 draw calls a picture, 60 pictures a second at most (a made-up 120 Hz screen), 0 draw calls on the title and the pause.

The frame limiter in `js/main.js` differs from the one it was copied with, which let its schedule slip early and drew up to 61.5 a second here.

## 5. Rough, or never checked
- No person has played it. The pace and difficulty come from bots only.
- Nobody has heard it: the sounds and the new tune were only measured.
- No real controller, phone or touch screen; those were made up in a headless browser.
- Two players last a little less long than one good player, because more falls and they hit each other. May want tuning.
- The elephant is so big that its shelf sits lower and its trunk touches the edge of the screen.
- Turning a phone during a run keeps the room it began with.
- Two on one phone is not offered a layout (keys or controllers only).
- Not on the main page, not stamped, not in the Android or Windows bundles.
