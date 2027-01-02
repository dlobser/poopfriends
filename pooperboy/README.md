# Pooperboy

Serve the site root and open `/pooperboy/`. The shipped game needs no build step. Play solo or compete on the same street with one keyboard, two gamepads, or multi-touch.

| Rider | Steer | Hold and release |
| --- | --- | --- |
| Pink | W / S | Space |
| Blue | ↑ / ↓ | Enter |

Either set works in solo play. A gamepad uses the left stick and A. Escape or Start pauses.

The camera follows both bikes at a shared pace. A throw tracks the next bowl while it is in front of the bikes. Hold to move the landing ring out and back, then release on green. The first delivery claims a bowl. Distance sets its value, gold doubles it, and a streak adds 25 points per consecutive hit up to 100 extra.

## Development

From the site root, run `node pooperboy/dev/game-test.mjs` to check the route simulation. Run `node pooperboy/dev/check.mjs` on Windows with Edge or Chrome to check the menus, controls, results, and arcade link in a muted browser.

The models in `js/art/` use the clay renderer copied from Look Out Below. After editing a model, run `node pooperboy/dev/bake.mjs` to photograph the sprites into `art/`. The game draws the baked sprites over a procedurally textured street using the same orthographic camera as the bake. Run `node pooperboy/dev/tile.mjs` to recapture the arcade thumbnail and `node tools/stamp.mjs pooperboy` after changing game modules or styles.
