### Bugs (`js/shaft/toys/bugs.js`), settled in round 8

None of the four has a body in the physics. They go by nearness (`after`) and push a ball's speed, never its place: nothing to wedge against, nothing that can press a ball into a wall.
All numbers below are the defaults. After every change of a table that has one: `node dev/toy-bugs.mjs level=3` (or `lab=<name>`) throws all six poos from every beetle and spider on it and says what was in the way.

**beetle.** `toy('beetle', { path: [[118, 639], [324, 611]], to: [560, 190] })`
- `path`: along a wall. Write the wall's own points (its middle, as in `wall`) or a line just off it on the side the beetle is to stand on; for the side walls of the table use x 30 or 810. It throws from the LAST point, so the order of the points says which way it rolls. Bends are fine; a piece that turns inwards should be over 80 long. Keep 72 free above the path.
- `side: 'up' | 'down' | 'left' | 'right'`: only when it guesses wrong. It guesses: the side the path is written on; else up; on an upright wall, towards the middle of the table. `side: 'down'` with the wall's own points hangs it under.
- `to: [x, y]` where the ball is to arrive, falling, in the TABLE'S OWN numbers (the toy adds the table's height itself: `to` must not be added to the list the kit word `toy` moves). `high: 70`: how far the top of the throw is above the higher of the two ends. Or `toss: [vx, vy]`, the speed it leaves with.
- `speed: 70` walking, `roll: 230` with a ball (the elephant about half), `times: 3` balls a poo and then it sleeps till the next, `pay: 50` twice (taking, tossing), `size: 1`.

**spider.** `toy('spider', { x: 640, y: 340, to: [200, 560] })`: x, y is where the thread hangs from (the underside of something). `drop: 260` how far down it comes, `hold: 120` how far under y it throws from, `sense: 46` half the width it watches, `to` / `high` / `toss`, `times: 3`, `pay: 50` twice. Leave 60 free either side of the thread from y to y + hold, and end `drop` 150 above the flippers, or it takes balls the player has caught.

**fly.** `toy('fly', { at: [180, 260], rx: 100, ry: 46, n: 3, sec: 7, eight: true })`, or `path: [...]`, a closed line. `n: 1`, `gap: 0.13` laps between one and the next (`1 / n` spreads them out), `sec: 6` a lap (minus: the other way), `away: 6`, `push: 330`, `pay: 50` each, `all: 250` when every one is away at once. A ball slower than 80 they leave alone.

**pill.** `toy('pill', { path: [[518, 761], [684, 789]] })`, a pill bug: `path` and `side` as the beetle's; `speed: 46`, `push: 460` off its ledge, `times: 4` a poo, `pay: 50`.

Events: `bugtake { who, heavy }`, `bugtoss { who, vx, vy }`, `bughit { who: 'fly' | 'pill' }`, `bugswarm { n }`, `bugnap`.
A run lasts 2.2 s between good things: a path up to about 350 long keeps it alive from taking to tossing.
