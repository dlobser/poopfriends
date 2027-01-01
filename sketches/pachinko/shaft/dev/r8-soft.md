### Soft things (`js/shaft/toys/soft.js`, lab `soft`, test `dev/toy-soft.mjs`)

- They feel balls and nothing else: not walls, pins or each other. Nothing can wind round a pin, but a weight swings THROUGH a wall: leave it room.
- A ball going into the trampoline or the jelly has its speed set from how deep it is, not from summed-up forces: the same arrival is the same throw, and it cannot blow up. The Verlet points follow the ball.
- **Hair**: above 300 a ball tears one hair a step and pays 140 of its speed for each; under 300 it hangs, sinks out at 95, and pulls one hair out by its weight (after 1.1 s all that hold it). 70% gone: "Unblocked!", the rest falls,
  open for the whole game. Measured: 500 tears 2, 750 tears 3 or 4, 1000 tears 5 or 6. The aiming dots stop at hair, so the bot `aims` does not shoot at a clogged chute.
- **Trampoline**: closed from above only; from below a ball lifts it and passes. Pale piece: a full-speed fall goes up 608 (elephant) to 685 (penguin); 40 off the middle of a band 144 long, about 390 to 440.
  The ball sinks up to 46 below the line of the posts: the zone of a bottom path under it must lie at least 54 lower (`{ y: ... }` of `drain`), or it is swallowed in mid-sag.
- **Rope**: pendulum; one hit of 900 rings the bell, 700 does not; two hits of 600 do if the second comes while it still swings away (up to about 0.4 s). Only a ball's hit in the last 1.6 s makes a ring pay.
- **Jelly**: gives back 42% of the speed, 170 to 330; hit again within 2.6 s it pays 1, 2, 3, 4 times `pay`.
- The cost, lab table, a ball always in something: about 190 ms for 10,000 steps of all five.
