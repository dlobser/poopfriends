# Poople

A dice game of nerve for two to eight friends. Every lump you roll goes on the stack. Keep it, or roll again and risk the lot.

## 1. The brief

The owner's words (2026-12-30). They outrank everything below:

> there's a game i like called cosmic wimpout which is apparently a variation of farkle. can you make a game for up to n players based on that. perhaps add a mechanic that lets you do things like - if you have certain rolls, like a double, roll again for something even better - or risk losing it all. Sorry to be vague i haven't played for a while. maybe the players are stacking poo and the poo falls over when you crash out - or something. Can be played with one controller that gets passed between players - or if there are multiple controllers, they all just do the controlling. Maybe - Poople as the name - or something that uses dice in the name...

- **The line not to cross.** Only the shape every folk dice game shares: roll, set scoring dice aside, roll the rest or stop, nothing that scores loses the turn. Nothing else from the named game or any published one: not its symbols, its odd die, its special clauses, its words or its score table. The faces, the numbers, the gambles and the leftovers here are this game's own.
- Two to eight, people and computers in any mix; the redesigned cast (more poses are fine, no redesign).
- One bathroom, all of it on screen. One point is one lump, on the stack and in everybody's heap.
- The gambles are the heart. Their real chance is always shown. Taking one is sometimes right and sometimes wrong.
- Every controller, the keyboard and the mouse act for whoever's turn it is. Between turns input is locked briefly and only a new press counts. Nothing needs a trigger or a clickable stick.
- House rules: clay; the shared menu kit; the way home on the title; at most 60 pictures a second; nothing drawn on menus or while nothing moves; 1280 x 720 and an upright 412 x 915 phone.
- This folder only. It was started as a copy of `poopatrol/`, which was not changed.

## 2. The rules (you can play this with five dice)

Six faces: **Poo, Corn, Bean, Chili, Prune, Fly**. With ordinary dice, 1 to 6 in that order.

**A turn.** Roll all five. Every die that scores is set aside and its lumps go on the stack.

| Lumps | one | three | four | five |
|---|---|---|---|---|
| Poo | 3 | 12 | 24 | 48 |
| Corn | 2 | 8 | 16 | 32 |
| Bean | - | 5 | 10 | 20 |
| Chili | - | 9 | 18 | 36 |
| Prune | - | 7 | 14 | 28 |
| Fly | never scores | | | |

- Three or more of a kind count only when they come in the same roll. Two poos are just 3 + 3.
- **Roll** the dice that are left, or **Keep** the stack: it is yours for good and the next player rolls.
- A roll with nothing that scores is a **poople**: the stack falls and the turn is over.
- All five set aside: a **clean tray**. All five dice are back and the stack stays.

**Gambles.** Some rolls offer one, before anything is set aside. Take the sure thing, or roll once. Win: the prize replaces what the roll was worth, and all five dice are back. Lose: a poople. If a roll could offer more than one, it is the first in this list.

| Gamble | when | the sure thing | the roll | chance | prize |
|---|---|---|---|---|---|
| The Buffet | five dice, all different | 6 lumps, clean tray | all five; the face that was missing must show | 59.8% | 16 |
| The Big Push | five dice, exactly three of one kind | what the roll is worth | the other two; one must match | 30.6% | 4 times the three; 6 times if both match (2.8%) |
| Flies! | two or more flies, and something that scores | what the roll is worth, but every fly eats 1 lump off the stack | the flies; no fly may show | 69.4% (two), 57.9% (three), 48.2% (four) | what the roll is worth |
| Squeeze | four or five dice, exactly two chilis, prunes or beans (in that order), and something that scores | what the roll is worth | all the others; a third must show | 42.1% (three dice), 30.6% (two) | chili 20, prune 16, bean 12 |

**Leftovers** (Settings, on by default). When a stack falls, half of it (rounded down) stays on the floor. The next player whose first roll of a turn scores scoops all of it onto the stack, where it is at risk like the rest. A first roll that is nothing leaves it lying.

**The end.** Whoever has kept enough starts the last round: everybody else has one more turn. In it you cannot keep less than draws level with the leader. Most lumps wins. A tie is a roll-off: one roll of five dice each, no gambles, most lumps, again if it is a tie again.

| Lumps to win | Short | Regular | Long |
|---|---|---|---|
| 2 to 4 players | 60 | 100 | 130 |
| 5 or 6 | 45 | 75 | 100 |
| 7 or 8 | 40 | 65 | 85 |

Who begins is drawn by lot; it goes round the room clockwise.

## 3. What the numbers do

`node dev/game-test.mjs 3000` makes all of this again.

- Chance of a poople with 5, 4, 3, 2, 1 dice: 9.1%, 16.7%, 28.2%, 44.4%, 66.7%.
- The best average there is, worked out over every roll (`js/game/policy.js`): 8.34 lumps a turn. It keeps from 56, 23, 10, 5 and 5 lumps with 5, 4, 3, 2 and 1 dice left.
- When a gamble is right on average, by the stack before the roll (it depends on the other dice, hence two numbers):

| Gamble | right up to a stack of | right in play | a turn has one |
|---|---|---|---|
| The Big Push | nothing to 4 | 48% of offers | one in 4.5 |
| Squeeze | chili 9, prune 6, bean 3 (three dice); 6, 3, 1 (two) | 60% | one in 2.2 |
| Flies! | 13 (two), 11 (three), never (four) | 73% | one in 4.8 |
| The Buffet | 10 to 12 | 80% | one in 7.9 |

- 3000 games a line; the three temperaments mixed round the table, in the order careful / steady / greedy. Wins: 1.00 is a fair share. Minutes are estimated from the length of the pictures and a person's thinking (2.6 s a choice, 4 s a gamble): **nobody has timed people**.

| leftovers | players | length | to | turns each | min | poople, first roll | later rolls | turns lost | leaders | tallest | lumps a turn | wins |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| on | 2 | short | 60 | 6.2 | 3.6 | 9.3% | 17.5% | 52.0% | 2.4 | 34 | 8.1 / 8.3 / 7.1 | 1.04 / 1.11 / 0.85 |
| on | 2 | regular | 100 | 10.4 | 6.0 | 9.2% | 17.1% | 51.8% | 3.0 | 38 | 8.2 / 8.5 / 7.1 | 1.09 / 1.15 / 0.77 |
| on | 2 | long | 130 | 13.5 | 7.8 | 9.2% | 16.7% | 51.6% | 3.3 | 41 | 8.3 / 8.6 / 7.2 | 1.09 / 1.16 / 0.74 |
| on | 4 | short | 60 | 5.0 | 5.9 | 9.2% | 18.3% | 55.1% | 3.9 | 40 | 8.1 / 7.9 / 7.1 | 0.98 / 1.01 / 1.01 |
| on | 4 | regular | 100 | 8.7 | 10.2 | 9.1% | 17.1% | 53.7% | 5.0 | 46 | 8.3 / 8.1 / 7.2 | 1.03 / 0.99 / 0.98 |
| on | 4 | long | 130 | 11.5 | 13.5 | 9.1% | 16.8% | 53.2% | 5.7 | 49 | 8.4 / 8.2 / 7.3 | 1.03 / 1.03 / 0.94 |
| on | 8 | short | 40 | 2.7 | 6.4 | 9.1% | 20.6% | 60.9% | 4.4 | 42 | 7.7 / 7.7 / 6.7 | 1.00 / 1.06 / 0.94 |
| on | 8 | regular | 65 | 4.5 | 10.7 | 9.1% | 18.7% | 57.5% | 5.5 | 49 | 8.0 / 8.0 / 6.8 | 0.98 / 1.07 / 0.95 |
| on | 8 | long | 85 | 6.1 | 14.5 | 9.0% | 17.9% | 56.1% | 6.2 | 53 | 8.2 / 8.1 / 6.8 | 0.97 / 1.06 / 0.97 |
| on | 3 | long | 130 | 12.3 | 10.8 | 9.2% | 16.6% | 52.7% | 4.7 | 46 | 8.6 / 8.2 / 7.2 | 1.12 / 1.01 / 0.87 |
| on | 5 | long | 100 | 8.2 | 12.1 | 9.1% | 17.6% | 54.5% | 5.6 | 48 | 8.2 / 8.1 / 7.0 | 0.98 / 1.04 / 0.98 |
| on | 6 | long | 100 | 7.9 | 14.0 | 9.0% | 17.5% | 54.8% | 6.2 | 51 | 8.4 / 8.2 / 6.9 | 1.01 / 1.07 / 0.91 |
| on | 7 | long | 85 | 6.3 | 13.1 | 9.0% | 17.7% | 55.7% | 6.0 | 51 | 8.2 / 8.0 / 7.0 | 0.92 / 1.03 / 1.05 |
| OFF | 2 | regular | 100 | 11.1 | 6.5 | 9.2% | 17.2% | 54.0% | 3.0 | 39 | 7.5 / 8.0 / 6.9 | 0.99 / 1.12 / 0.89 |
| OFF | 4 | regular | 100 | 9.2 | 10.9 | 9.1% | 17.3% | 55.8% | 4.9 | 46 | 7.4 / 7.9 / 6.8 | 0.84 / 1.14 / 1.01 |
| OFF | 8 | regular | 65 | 4.7 | 11.3 | 9.1% | 18.8% | 59.6% | 5.1 | 48 | 7.0 / 7.5 / 6.4 | 0.79 / 1.13 / 1.08 |

Leftovers stay: a game is a little shorter, about two in five of the lumps that fell are won back by somebody, a turn often begins with something to lose, and careful play stops being the worst seat at a big table (0.79 to 0.98 with eight). They cost nothing to understand, because they lie there.

## 4. My choices

- **Controls.** Controller: A rolls and takes a gamble, B or X keeps and takes the sure thing, Start pauses. Keys: Space or Enter, and K or Backspace; Escape or P pauses. Mouse and finger: two clay buttons. Input is taken only when the pictures have caught up (`stage.busy`) plus 0.35 s.
- **No "pick your own dice".** It would need a third control and a cursor. Left out.
- Length is chosen with the seats, not in Settings: it depends on how many sit down.
- The computers: **Clencher** (careful: keeps at half the best height, no gamble under 40%), **Clockwork** (steady: plays the best average), **Gusher** (greedy: waits for nearly double, weighs a gamble half as much again). In the last round all three do what gets them past the leader. Playing the best average is not the same as winning, which is why Clockwork does not win much more.
- The heat: 60 pictures a second while things move, 24 while only the stack sways, none after 20 seconds of nobody pressing, none on menus.
- Test hooks: `?manual&start&mute&fresh` with `app.step(n)`, `?auto`, `?seed=`, `?players=`, `?humans=`, `?length=`, `?left=0`, `?f=rabbit,cow`.

| File | |
|---|---|
| `js/core/catalog.js` | every number, name and place |
| `js/game/` | rules, match, best play, computers: no time, no pictures |
| `js/stage/index.js` | plays what the match said, one thing after another |
| `js/render/`, `js/art/`, `js/figure/` | the renderer, the clay (made once, kept in IndexedDB), the friends |
| `js/ui/` | menus and HUD |
| `js/audio/` | sounds and tunes, all made here except the owner's recordings in `sounds/` |
| `dev/` | `game-test`, `page-test`, `audio-test`, pictures, `tile.jpg` |

## 5. Rough, or not checked

- No person has played it. Pace, length and whether the gambles are fun are guesses from numbers and stills.
- Nobody has listened: the sounds and tunes are only measured (clicks, loudness, length).
- Tried in headless Edge only, with made-up controllers and touches; no real controller, phone or Safari.
- The title, winning and losing tunes are Bowl Patrol's. The tune of the game is new.
- A heap far past the target grows above its flag.
- There is no version stamp in `index.html` yet; the site's stamp tool adds it.
