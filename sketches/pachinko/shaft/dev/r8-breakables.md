### Breakables (`js/shaft/toys/breakables.js`; try it: `?lab=breakables`, `node dev/toy-breakables.mjs 50`)

**What is what**
- `pegs`: gone at ONE touch, however soft, so nothing can lean on one and they may stand anywhere, close together too. Back for the next poo (`stay: true`: only once all are down).
  plain (blue) 20 points, kick (red burr) throws at 600, slow (green, runs) leaves 16 % of the speed, split (two violet halves) asks `sim.split` and is a kick of 420 when it gets false, pearl (white in an ice-blue ring) 100.
  A ball flipped less than 1.6 s ago goes THROUGH a plain peg or a pearl with 94 % of its speed, so a shot rakes a row; a ball that only falls hops off it like off a pin.
- `gunk`: a hit takes 1 to 6 blobs (speed / 130), and whatever then hangs on nothing. A poo that lies about on it for 0.5 s is burped off and takes two along. Open when a ball of radius 26 finds a way: the rest drops, for the whole game.
  Blobs pay through `good` only when hit from below or within 1.6 s of a flip; a ball that merely fell on it gets them through `add`. The bonus is always `good`.
- `shell`: tiles, one hit each, off for the whole GAME: a poo breaks one to three of eight, so if they came back nobody would get in; this way early poos work for late ones. `back: true` for the other way.
- `knobs`: solid, scattered, for good. The plain use of `scatter`.
- `scatter` keeps BIG + 6 (78) from walls, pins, spots, parts with all their swing, and the toys made BEFORE it, so list scattered toys last. It also keeps out of mouths and the 170 before them, the way out of a cup, bottom paths and the catch over a flipper.

**Kit lines** (every option; all but the place may be left out)

    toy('pegs', { id: 'row', pts: [[x, y], [x, y, 'kick'], ...], pick: 6, mix: { pearl: 1, kick: 1 }, bonus: 150, opens: 'gate id', name: 'Clean sweep!', stay: true })
    toy('pegs', { id: 'bits', zone: [x0, y0, x1, y1], n: 6, keep: 30, mix: { kick: 1, slow: 1, split: 1, pearl: 1 } })
    toy('gunk', { id: 'plug', a: [x, y], b: [x, y], thick: 80, pay: 10, bonus: 300, opens: 'gate id', name: 'Unblocked!' })      // a, b: the two faces of the gap (not the middles of the walls)
    toy('gunk', { id: 'nest', at: [x, y], r: 104, hole: 44 })
    toy('shell', { id: 'shell', at: [x, y], r: 66, n: 9, arc: [0.5, 1], gone: 1, pay: 30, bonus: 200, opens: 'gate id', w: 20, size: 44, back: true })      // arc in turns: 0 right, 0.25 down, 0.5 left, 0.75 up
    toy('shell', { zone: [x0, y0, x1, y1], ... })      // a box of tiles
    toy('knobs', { zone: [x0, y0, x1, y1], n: 3, r: 18 })
    scatter(sim, { zone, n, r, keep, table })      // in a toy's make(): zone as the toy gets it. -> [[x, y] ...], fewer than n when it is full

`node dev/toy-breakables.mjs line=z.L,0.55 lab=breakables` (or `level=3`) prints places 60 apart along the shot from 0.55 of flipper z.L: paste them as `pts`.

**Events**: peg { id, what, n, of, split }, pegs-down, gunk { n, left, of, soft, blobs }, gunk-burp, unblocked, tile { left, of }, shell-off. A lamp string with the toy's id fills twice when it is done.
