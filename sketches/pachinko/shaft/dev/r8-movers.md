## Movers (`js/shaft/toys/movers.js`; builder's part of section 8)

Measured with `node dev/toy-movers.mjs [lobs | pocket | stuck | rules | room] [games]`. Lab: `?lab=movers&start&table=1&manual&mute`, and `&set=wheels | one | rails | rounds | pockets | bare`.

### How a level writes them (all y are the table's own; `circle`, `rail`, `pad` too)

    toy('wheel', { id, name, x, y, n: 3, r, sec: 9, dir: 1, phase, pay: 100, bonus: 500, hold: 0.5, after, rail: { path | circle, sec } })
    toy('rail', { id, path: [[x, y], ...] | circle: [x, y, r], closed, sec: 8, dir: 1, phase, carry: 'bumper' | 'plate' | 'cup' | 'ledge' | 'pocket', n: 1, gap, bonus: 300, ...what rides })
    toy('pocket', { id, x, y, side, roof: true, pad: { y0, y1, push: 330 } | false, pay: 300, hold: 0.7, rest: 3, out: [vx, vy] })

- wheel: r is worked out from n when left out (n 3: 88, n 4: 108, n 5: 130; smaller leaves no room between cups). phase left out: by luck, new each game. `after: '<id>'`: a wheel further down the list and
  straight below; it copies r, sec and dir and is timed so that a ball the upper one lets go lands in a cup. Use y + 335 for r 88; less than 2r + 150 is too near.
- rail: an open path goes there and back, easing at the ends, and several riders keep `gap` between them. A closed path or a circle goes round at an even speed, riders spread evenly. Riders:
  bumper { r: 28, points: 25 }; plate { w: 56, up: true stands it on end, pay: 100 }; cup { pay, hold, out: [0, 120] }; ledge { w: 124, wait: 1.5, to: -1 | 1 (the side it tips to), pay: 50 }; pocket { side, pad: {} gives it a pad along the whole rail }.
- pocket: the mouth goes to the nearer wall. Put the middle about 148 from the wall (x 178 or 662). The roof joins the wall: nothing falls in from above.

### Settled
- A cup takes what comes down on it within 69 degrees of straight above; from the side and below it is a bumper (10 points). One that is lit pays a quarter. All lit: the bonus, and they go out.
- The pad throws a ball up to the height of the mouth. With the lid shut (3 s after it let one go) the pad is dead, or it juggles the elephant.
- Something pressed against a moving part by more than 6 units goes through it for a third of a second.
- While the poo lies on a flipper, the cup (plate, pad) that a flip now would meet first lights up, further ahead than the dots reach.
- The simulator stops stepping a toy when the poo leaves its table, and a kinematic body would drift off at its last speed. The toy halts itself just before (`go`). Anything else kinematic needs the same.
- Lobs peak at y 240 to 350: nothing above y 300 can be hit from the bottom flippers. A wheel wants its top at y 360 or lower and to one side (x 600 to 660, or 180 to 240): in the middle every shot meets it from below.
