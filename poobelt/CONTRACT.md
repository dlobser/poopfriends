# Brown Belt: the build contract

A second fighting game for poopfriends.com, at `/poobelt/`. Two fighters stand on the ground, face to face, and cover each other in poop
with moves, combinations and blocks. One player against the computer, or two on one screen. The owner's words, all of them:

> (2026-12-29) "ok - poop fighter is good - we keep it - but I want a second poop fighting game that's more like street fighter, instead
> of jumping all around, you're standing on the ground and doing combinations of power moves and blocks. Just research street fighter or
> mortal combat and use the same idea - moves should be all poop related of course, turning to shoot out of butt, or grabbing poo and
> flinging, the loser is the one covered in more poop so the poop should stick on to the fighters and the more covered they get the more
> splatter comes off of them as they do their moves. the moves should be animated and exaggerated."

So these are theirs and are not to be argued with: it stands beside Poofighter and does not replace it; on the ground, no jumping about;
combinations of power moves, and blocks; every move is a poop move (turning round to fire from the butt, grabbing poo and flinging it);
poop STICKS to the fighters; whoever is more covered loses; the more covered a fighter is, the more splatter flies off them as they move;
the moves are animated and exaggerated. Everything else in this file (the name, the move list, every number) is the main session's reading
and can change.

**It is its own game.** The owner named two old fighting games only for the KIND of game. Take the genre's structure, which belongs to
nobody (section 1.1), and nothing else: no characters, names, moves, move names, poses, stages, sounds, music, words, interface layouts or
button motions that are recognisably from those games or any other. Our fighters are the Poop Friends in their animal suits, and every
move is about poop.

House style: everything is clay, photographed. Mid-century colours (teals, browns, plums, hot pink, bone white), cute and a bit
disgusting, for trouble-making twelve-year-olds. Faces are big black eyes and a mouth, no nose. This first pass is about how it PLAYS and
how the moves LOOK in motion: the owner expects to change things, so no polish rounds on menus.

Ground rules, heat rules and habits: `poodrain/CONTRACT.md` sections 0 and 0.1 (read them; where they say `poodrain`, read `poobelt`; one
builder owns every file in `poobelt/`).

## 0. What it is made from

**A copy of Poofighter.** `poofighter/` already has what this needs: the clay camera with the redesigned cast (`js/clay`: eight fighters
strung together every frame from a rig, `js/art/poses.js`), poop as particles that fly, splat, pile up and are lit (`js/sim`,
`js/render`), a computer player, sound, the clay menus, controllers and the heat rules. Start with `git archive HEAD poofighter | tar -x`
into a scratch folder and copy it to `poobelt/` (from git, not the working copy: another session has files open there). Then:

- throw out what this game does not have: platforms and levels, jumping and flying, boulders, food, clouds, burial, the old cast
  (`js/clay-v1`, `?cast=1`), the flat drawings, and each fighter's Poofighter ability;
- write the rules new (`js/game/`), pure where they can be: section 1;
- add the poses and the in-betweens the moves need (section 1.6): this is most of the work, and where the game is won or lost;
- make poop stick to the figures and come off them again (section 1.5);
- keep the names apart: storage key, IndexedDB names, titles and the Android/desktop back hook must say `poobelt`, never `poofighter`.

Do not edit `poofighter/` at all. If something in the copy is broken or too heavy for a phone, fix it in `poobelt/` and say so.

## 1. The game

### 1.1 What is taken from the genre (and belongs to nobody)

- Two fighters on a flat floor, always facing each other, in a room a little wider than the screen with a wall at each end.
- A move has three parts: wind-up, the moment it can hit, and recovery. Fast moves do little; big moves are slow and leave you open.
- Being hit stuns for a moment; a blocked move stuns less and pushes both apart. That is what makes combinations: a second move that
  comes out before the stun of the first is over cannot be blocked.
- Block, hit and grab go round like rock, paper, scissors: a block stops hits, a grab goes through a block, a hit beats a grab's
  wind-up. Standing blocks stop high things, crouching blocks stop low things.
- A meter that fills as you fight and pays for one enormous move.
- Rounds, a clock, best of three.

### 1.2 Covered, not hurt

There is no health. Each fighter has **cover**, 0 to 100: how much of them is under poop. Everything that lands adds cover and STAYS on
them (1.5). A round ends at once when somebody reaches 100 ("Covered!"), or when the clock (60 s) runs out: then the cleaner one wins.
Equal to within 1 is a draw, settled by a short sudden round (20 s, the first new splat decides). Best of three
rounds; cover starts at 0 each round, the floor and walls keep their mess for the whole match.

### 1.3 Hands

Each fighter has left and right, down (crouch) and four buttons. No jump: up does nothing in the first pass.

| | player 1 | player 2 | controller | touch (one player) |
|---|---|---|---|---|
| walk, crouch | A D, S | arrows, Down | stick or d-pad | a stick, bottom left |
| **Fling** (quick) | F | K | X | button |
| **Blast** (big) | G | L | Y | button |
| **Grab** | H | ; | B | button |
| **Block** | Space, or hold away | Right Shift, or hold away | RB, or hold away | button |

One player may use either set. "Hold away" (walking backwards while the other attacks) blocks too, because that is what people who know
the genre will try; the Block button is for everybody else. Double tap towards or away: a short hop-step (a slide on the floor, not a
jump). Two on one phone is not in the first pass: say so on the setup screen instead of offering it.

### 1.4 The moves (every fighter has all of them; numbers in the catalog)

All names are ours. Times are a first guess: tune them by playing the computer against itself and by looking.

| move | how | what happens | notes |
|---|---|---|---|
| **Fling** | Fling | reaches behind, grabs a handful, flicks it: a short splat | fast (wind-up about 0.1 s). Three in a row chain into each other |
| **Low Fling** | down + Fling | scoops along the floor at the shins | low: must be blocked crouching. Trips on the third |
| **Face Smear** | towards + Fling | steps in and wipes a handful across the face | close only; more cover than a Fling; leaves them stunned longest |
| **Butt Blast** | Blast | turns right round, bends over, cheeks wobble, FIRES a burst across the room | the owner's own. Slow wind-up (about 0.5 s), long reach, lots of cover, knocks down. Very open if blocked or missed |
| **Lob** | away + Blast | a slow high arc that comes down on the head | must be blocked standing; goes over a Low Fling |
| **Skid** | down + Blast | drops and slides on the bum, leaving a streak | low, travels half the room, knocks down; the streak on the floor is slippery for a while: walking on it slides |
| **Grab** | Grab, close | grabs them, and (towards) rubs their face in a pile, or (away) swings them over and sits on them | goes through a block. Loses to any hit. Can be broken by pressing Grab in the first 0.15 s |
| **Shake Off** | down + Grab | shakes like a wet dog: a ring of splatter flies off | takes off a part of your OWN cover (the more you had, the more flies), and what hits them sticks to them. A full second open |
| **Code Brown** | Fling + Blast with a full meter | the enormous one: a long exaggerated wind-up, the camera comes in, then a fire-hose that fills half the screen | costs the whole meter. Blocked: a third of it sticks anyway |

**Combinations.** A Fling that hits can be followed by another Fling, a Face Smear or a Low Fling before they recover; any of those by a
Butt Blast or Skid; any Blast that hits by Code Brown. Count them on screen ("3 hits"). Each further hit of one combination adds a little
less cover than the one before, so one opening is never the whole round. A fighter knocked down gets up after a moment and cannot be hit
while down (so nobody is juggled to 100).

**The meter** ("pressure", shown as a gut filling up): fills from landing hits, from being hit (less), and slowly by itself.

**Blocking** is not free: a blocked move still splashes a little cover on (about a tenth), and holding Block for long makes the arms
tire (a guard that has soaked up too much breaks: a second of being open, with a word on screen). So nobody wins by standing still.

### 1.5 Poop that sticks, and comes off again

- What lands on a fighter stays ON THE FIGURE where it landed: on the face, the belly, a leg, the back. It moves with that part of the
  body through every pose. Thin at first (splats), then lumps, then at 80 and more the fighter is a walking heap with eyes. The picture
  must show the cover number honestly: somebody at 30 looks a third covered. This is the centre of the game: get it right before menus.
- **The more covered, the more flies off** (the owner's rule): every move throws bits off the mover's own body in the direction the
  limbs are swinging, and the amount goes up with their cover (none at 0, a storm at 80). Those bits are real: they land on the floor,
  the walls, and on the other fighter, where a little of it sticks (a small amount of cover, capped per move, so it matters without
  deciding rounds). Being hit also knocks bits off.
- Thrown poop that misses lands on the floor and the back wall and stays there for the match (dry it or thin it only as far as the
  frame rate needs).
- How to do it is the builder's choice; the main session suggests: the flying poop stays in Poofighter's particle world; the poop on a
  figure becomes extra clay lumps tied to the figure's own parts in `js/clay` (a fixed number of slots for each part, filled as cover
  grows, each with its own size and place), so that it is lit like the fighter and costs nothing in the particle world.

### 1.6 Moves that are animated and exaggerated (the owner's words)

This is what the owner will judge first. For every move:
- **wind-up you can read**: the whole body goes the other way first (a Butt Blast is a spin, a bend, a wobble of the cheeks, a held
  breath); the bigger the move, the longer and sillier;
- **the hit itself is two or three frames of stretch** (the arm or the stream longer than it could be), and then the world stops for a
  moment (hit-stop: 0.05 s for a Fling, 0.15 s for a Blast, longer for Code Brown) with a shake;
- **being hit is as big as hitting**: head snaps back, body squashes, eyes shut, a stagger; knocked down is a flop and a slow sit-up;
- **faces change**: straining, smug, horrified, eyes shut under a faceful;
- **follow-through**: ears, tails, bellies lag and wobble (the clay figures already do this: use it);
- nothing pops from pose to pose: a move is a string of key poses with in-betweens, timed in the catalog.
The owner watches for arms through bodies (they said of the Studio: "a little is ok - but this is extreme"): measure it over all moves
the way `poofighter` does, and say the number.

### 1.7 The fighters, the room, the computer

- All eight of the cast in the copy (the redesigned ones). First pass: the same moves for all; they differ in size, reach, walking speed
  and how much one hit covers them (big ones are slower and soak up more). A move of their own each can come later: leave room in the
  catalog.
- One room: a clay public toilet turned dojo (tiles, a row of stalls for a back wall, paper lanterns made of toilet rolls). Flat floor.
  The camera frames both fighters and comes in when they are close.
- The computer: three levels (names in the house's manner). It plays by the same hands as a person, sees with a delay, and must use
  every move, block sometimes, punish a blocked Butt Blast, and Shake Off when well covered. Level 1 is for a child who mashes buttons.
- Two players: pink for player 1 and teal for player 2 on the bars and name plates.

### 1.8 What is on screen

Top: each side's name plate with a COVER bar that fills brown from the middle outwards (and the number), round wins as pips, the clock
in the middle, the pressure gut under each bar. Words in the middle for what matters (round start, "Covered!", "Guard broken!", the hit
count, the round's winner). The first round of a first match shows the hands for six seconds. Help: four cards (move and block, the
moves, grabs go through blocks, cover is what loses) with a list of all moves and what to press for the hands in use.

## 2. How it is built

As Poofighter is built (plain ES modules, WebGL2, no libraries, its module shell and `window.app`), with these fixed points:
- `js/game/` owns the rules and is testable under node with made-up hands: `createBout({ fighters: [idA, idB], cpu: [0..3, 0..3], seed })`,
  `bout.step(dt)`, `bout.hands[p] = { x: -1|0|1, down, fling, blast, grab, block }` (buttons are levels; the rules find the presses),
  `bout.fighters[p] = { x, facing, cover, meter, move, t (time in the move), state, combo, guard, wins }`, `bout.state`, `bout.events`.
  The same seed and hands give the same bout. Whether poop that flies is counted by the rules themselves or by the particle world is the
  builder's choice, but cover must come out the same on every machine for the same bout if it can.
- `js/core/catalog.js`: every number and name: the move table (wind-up, active, recovery, reach, height, cover, stun, block stun, push,
  knock-down, what it chains into, hit-stop), the fighters, the hands.
- URL hooks as Poofighter: `?manual`, `?start` (`&mode=one|two &cpu=1..3 &f=rabbit,cow &seed=`), `?auto[=level]` (the computer plays
  both), `?mute`, `?fresh`, `?debug`, plus `?move=<name>` on a dev page that plays one move in a loop, slowly, for looking at it.
- Clay menus: the site's kit (`/menu/CLAY-UI.md`, `/menu/clay-ui.css?v=1`, `/menu/clay-ui.js?v=1`, `pfClay.home()` at the top left of the
  title) and the controller helper (`/menu/pad.js?v=3`, `/menu/PAD.md`), as the copy already has them.
- **Heat**: Poofighter's rules stay (60 pictures a second at most, nothing drawn behind menus, one last picture when paused or settled).
  Poofighter is the heaviest thing on the site: this game has a flat room and two figures, so it should be lighter. Measure draw calls
  and frame time in play on the wide and the upright sheet and say what you found; if the particle world is the cost, give it fewer
  particles before anything else.

## 3. How to test, and what to hand back

- `node poobelt/dev/game-test.mjs`: the same seed twice; every rule of section 1 (each move's reach and timing, high and low blocks, a
  grab through a block, a hit beating a grab, a broken grab, the chain rules, a knock-down that cannot be hit, the meter, guard break,
  Shake Off, a round ending at 100 and on the clock, a draw, best of three); the computer against itself at each pair of levels (rounds
  finish, the better one wins more, how long a round is, how often each move is used, how rounds end); `step` time.
- `node poobelt/dev/page-test.mjs <out folder>`: headless Edge (take `poohockey/dev/browser.mjs`: it replaces `navigator.getGamepads`,
  because a real controller is plugged into this machine) at 1280 x 720 and 412 x 915: title, setup, a whole bout by made-up hands,
  pause, result; frames and draws on title, play and pause at a made-up 120 Hz; pictures saved.
- **A picture strip for every move**: eight to twelve frames across its whole length, side by side, both fighters in view, saved as
  `dev/moves/<name>.jpg`, and the same for being hit, blocked, knocked down, and for a fighter at cover 0, 30, 60 and 90. Look at them
  yourself and say what you see, including what looks wrong. The main session and the owner will judge the game from these first.
- Every test page is opened with `?mute`. Nothing may sound on the owner's machine, and nobody on this build can hear: say plainly that
  no sound was listened to.
- `dev/tile.jpg`, 480 x 360: one good picture of a hit landing, for the site's main page (the main session puts it there).
- Do not touch anything outside `poobelt/`. Do not commit, push or stamp. Do not start or stop the dev server
  (`http://localhost:8377/poobelt/`). The main session runs headless tests of other games on the same server: if a page fails to load a
  file, wait a few seconds and load it again before believing it, and run only one browser at a time.
- Scratch files: `C:\Users\david\AppData\Local\Temp\claude\s\712389835437\scratchpad\belt\`.
- **The disk.** The owner's disk filled up on 2026-12-29, partly with what test runs left behind: every headless browser makes a
  profile folder of 50 to 450 MB, and a script that does not remove it leaves it in the temp folder for good. So: start a browser only
  through `dev/browser.mjs` (copy `poohockey/dev/browser.mjs` from the WORKING copy, not from git: its `close()` was fixed today to wait
  for Edge and retry the removal) and always call `close()`, also when a test throws (`try/finally`); never write a one-off script that
  starts Edge another way. Pictures are JPEG, not PNG. Keep the scratch folder under 300 MB and delete from it what is no longer needed;
  at the end, look in `%LOCALAPPDATA%\Temp` for profile folders your runs left (they start with the prefix your `browser.mjs` gives
  `mkdtempSync`: make it `belt-`) and remove those, and only those.
- Write section 4 of this file as you go ("Settled while building": every choice of yours that this file did not make, newest last),
  and end with a plain report: what works and the numbers you measured, what you did not check, what looks wrong, what you would change
  next.

**If time runs short, this is the order that matters:** two fighters walking, blocking and doing Fling and Butt Blast with real wind-ups
and hit-stop; cover that sticks and shows; splatter that grows with cover; rounds; then the other moves; the computer; menus last.

## 4. Settled while building

**Shape.** The rules (`js/game/bout.js`, `cpu.js`, numbers in `js/core/catalog.js`) run at a fixed 1/60 s with a seeded rng and know nothing of the picture. They leave events; `js/render`, `js/ui/hud.js` and `js/audio/director.js` read them. `js/art` poses, `js/clay` figures and cover, `js/look` the room, `js/sim/bits.js` flying poop, `js/core/input.js` all hands, `js/main.js` boot, save, layout and loop.

**Rules.** Best of three; 100 ends a round, at time the cleaner one takes it, dead even goes to one more hit. Stuns .36 (light) and .50 (heavy). Bigger animals are slower and soak a little. A direction counts from the moment the button goes down. Both buttons with a full gut: Code Brown. The mess in the room stays for the whole match, the fighters start each round clean.

**Cover.** Painted in the marching shader by body part, front or back, plus stuck lumps, drips and a heap on the head, so the bar and the body tell the same story (strip `dev/moves/cover.jpg`). Splatter flying off grows with cover.

**Screen.** Wide: the fight fills the window. Upright: the fight is the top part (at most half the height), stick and buttons on the clay table below; Code Brown gets its own button when the gut is full. Two players are not offered to thumbs, and the setup screen says so. The result moves both fighters to the middle of the room so neither hides behind a card; the splats on the wall stay where they were.

**Quality.** Settings, Picture: at most about 0.42, 0.92 or 1.7 million pixels, and a budget for the figures (4.5, 7.5, 12 ms) under which they get more samples a pixel. They step down by themselves.

**Heat.** At most 60 pictures a second, about nine draws each. Title, setup, pause and result are one still picture.

**Sound.** Poofighter's made sounds without its recorded ones; a new director for this game's events; a small made drum pattern as music that gets busier as somebody gets covered. Tests are always muted, so it has never been run in a browser or heard.

**URL.** `?start&mode=&cpu=&f=a,b&seed=`, `?auto[=1..3]`, `?manual` with `app.step(dt)`, `?mute`, `?fresh`, `?debug`. `dev/move.html?move=blast&f=rabbit,cow&speed=0.25&cover=40,20` loops one move.

**Checks.** `dev/game-test.mjs` rules and the computer; `dev/arms-test.mjs` arms through bodies; `dev/page-test.mjs <out>` a whole bout at both sizes; `dev/hands-test.mjs <out>` two players, made-up controllers, touch, speed; `dev/strips.mjs` the strips in `dev/moves/`; `dev/pictures.mjs` help pictures and `dev/tile.jpg`.

**Known.** Low flings of the round animals put an arm through the belly; the rabbit and the bird win too little (37% and 27%), the elephant and the wombat too much; pushed right together, two heads overlap; the hands line covers the feet on the wide two-player setup screen.
