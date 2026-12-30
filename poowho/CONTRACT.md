# Who Dealt It?: the build contract

A hide-in-the-crowd game for two at poopfriends.com/poowho. A waiting room for the only toilet, twenty times the same friend in it. Two of them are
the players. Deal five without being caught, or point at the other one.

The owner's words (2026-12-29), about the whole collection:

> "if this is going to be worth a steam purchase I think it's going to need more like 20 mini two player games for couch co-op or online, maybe via
> steam share however that works."

The game, its name and every rule here are the main session's design and the builder's, not the owner's: all of it can change.
Our own room, rules, words, look and sounds. The characters are work in progress: do not redesign them.

**One shared screen.** Nothing may be hidden from either player, and nothing on the screen may say which animal somebody is.

## 1. The rules (numbers: `js/core/catalog.js`, TUNE)

- Twenty animals. Everybody walks at one speed, in eight directions (a stick is snapped to them), turns at one rate, and all bodies obey `game/body.js`:
  it does not know who is a player.
- **Find yourself**: 5 s at the start of the first round (4 s after that) in which you can only walk.
- The owner, 2026-12-29, after playing the first version (hold and let go, a cloud 1.5 s later and off to one side, a ring round the clock, a score
  3 to 7 s late): "it's kind of confusing - like - i fart - but then - i don't fart right away? And there's a counter that doesn't seem related to
  anything?" So the three rules below are new. There are no big ones any more.
- **The bell**: a ring at the top with a cloud in it fills every 8 s. When it is full, both players have one to let go (one held at most, so after
  a bell everybody has exactly one) and the tag under the ring says "Gas!" for a moment. The time left hangs under the ring as 1:23. Nothing shows
  who has used theirs.
- **Let one go**: a press, and the **cloud** is there at once, where the dealer stands (10 units off at most). Worth 1. The button has to be let go
  before the next. Anybody standing still near a cloud waves a hand (players' animals too, by themselves); most of the game's animals then move off.
  The game's animals deal as well: 1.8 for each bell.
- A cloud counts when it shows, but the **score** at the top only counts up at a bell, and only clouds that are 2.5 s old by then: so the score
  does not say which cloud it was.
- **Accuse**: points at the nearest animal in front (95 units, 50 degrees to each side). Nobody there: nothing happens. Everything stops for a second.
  Right: the round is won. Wrong: the accuser stands blushing for 3 s and the accused walks out in a huff.
- **Fidgets**: whoever has not got 50 units away from one place for 9 s (sitting 16 s) starts hopping from foot to foot until they go. The game's
  animals always go within 2.5 s of that.
- Standing still at a chair sits you down; at the water cooler, the notice board, the magazines or the toilet door it turns you to it.
- **A round** lasts 90 s. Won by a right accusation, or by five dealt; at the end of the time by whoever dealt more. Equal: a draw, played again.
- First to **three** rounds. Each round another friend is the crowd, in another arrangement of the room.
- One player: the computer is the other one, three levels. It plays from `game/watch.js`, which only holds what is on the screen.
  Dozy only looks for the first half minute.

## 2. Files

```
index.html  css/app.css  css/ui.css
js/main.js            the shell: canvas, loop, save, settings, window.app
js/core/catalog.js    every number and name
js/game/              the rules: pure logic, runs under node
  room.js (furniture, spots, the grid)  path.js (A*)  body.js (what every body obeys)  brain.js (the game's animals)
  watch.js (what can be seen)  odd.js (what looks unlike the crowd)  cpu.js (the computer player)  round.js  match.js  rng.js
js/stage/             index.js: what is on the screen and when; sheet.js: one friend in every pose and direction, baked for a round
js/figure/            the clay figures (Skid Marks'), with this game's poses added
js/art/               the room and the furniture, baked once and kept in the browser (IndexedDB 'poowho-art'); pics.js: the menus' pictures
js/render/            one draw call: sorted quads out of four textures; debug.js: plain shapes for ?render=debug
js/ui/                index.js (flow, keys, controllers) screens.js hud.js input.js frame.js (where room, score and touch controls go) logo.js dom.js
js/audio/ sounds/     sound: rendered by a worker, played by engine.js

dev/                  tests, person.mjs (scripted players), tile.jpg
```

## 3. Interfaces

```js
createMatch({ mode: 'one'|'two', cpu: 1..3, seed, tall: bool, friend? }) -> match
match.round, match.score [a, b], match.n (which round), match.friend, match.log [{ winner, why, pts }], match.over, match.winner
match.count()                      // a round is over: into the log and the score
match.peek()                       // { friend, room } of the next round, to bake it ahead
match.next()                       // count it if nobody has, and make the next round (nothing when match.over)
createRound({ seed, tall, friend, layout, first, cpu: [0..3, 0..3] }) -> round
round.step(dt)                     // fixed steps of 1/60 inside
round.input[p] = { dir: -1..7, hold: bool, accuse: bool }    // main writes these; accuse is a press, eaten by the step
round.phase 'find' | 'run' | 'point' | 'over', round.left (s), round.gasT (s to the next gas), round.shown [a, b] (the score at the top)
round.bodies [{ id, x, y, face 0..7, moving, pose, poseT, seat, fidget 0..1, wobbleT, waveT, blushT, huff, gone, away }]
round.clouds [{ x, y, big, t, life }]
round.me [ia, ib]                  // HIDDEN: which body is whose. Stage and ui may read it only when phase is 'over'
round.over { winner: 0|1|-1, why: 'caught'|'dealt'|'time'|'draw', by, target, pts }
round.events                       // emptied each step(): find, go, gas, deal(hidden: never shown or heard), cloud, wave, point, right, wrong, huff, out, sit, over, tick
```
Directions: 0 east, then clockwise on the screen (1 south-east, 2 south ... 7 north-east). y grows down.

Stage: `createStage({ round, sheet, things }) -> { items, itemN, view, tags[2], step(dt), place(x, y, w, h), toSheet(x, y, out) }`: 16 numbers an item.
UI: `createUI(app) -> { show(name), screen, resize(), place(), progress(f, label), update(round, stage), handle(events, round), key(e), input }`;
`input.write(round)` once a step. Audio: `unlock, handle(events, round), music(scene, extra), setVolume, pause, play`.

**Nothing may leak.** `deal`, `wobble` and `wave` have no sound and no words. A cloud is heard when it is seen, from the middle. No meter shows a charge or
who has gas. The buttons on a touch screen do show a press to whoever looks at the other's thumbs: that is the game.

## 4. Heat
The loop runs only during a round, at most 60 pictures a second. Title, menus, pause and the cards draw nothing. One draw call. No endless CSS animation.

## 5. Testing
- `node poowho/dev/game-test.mjs`   rules, movement, furniture, fidgets, determinism
- `node poowho/dev/tell-test.mjs`   can movement alone give a careful player away? and is a careless one spotted?
- `node poowho/dev/cpu-test.mjs`    computer against computer, level against level
- `node poowho/dev/audio-test.mjs`  every sound and tune is made, and none belongs to a deal
- the page: `?manual` (then `app.step(n)`), `?start&mode=one|two&cpu=1..3&seed=&f=cow`, `?mute`, `?fresh`, `?render=debug`, `?auto[=1..3]`, `?q=0..2`, `?debug`.
  `app.start(opts)`, `app.pause(on)`, `app.step(n)`, `app.bench(n)`, `app.screen`. ALWAYS `?mute`.
