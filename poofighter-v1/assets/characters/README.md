# Putting your own characters into Poofighter

Drop rendered images in this folder, list them in a file called `manifest.json` next to this README,
and reload the page. No code to touch. Do it one pose at a time if you like: any fighter or pose that is
not in the manifest keeps its cartoon placeholder.

## manifest.json

```json
{
  "rabbit": {
    "idle":   { "src": "rabbit/idle.png",   "w": 90,  "h": 120, "ox": 45, "oy": 116, "buttX": -18, "buttY": -25 },
    "run":    { "src": "rabbit/run.png",    "w": 100, "h": 120, "ox": 50, "oy": 116, "frames": 8, "fps": 14 },
    "strain": { "src": "rabbit/strain.png", "w": 110, "h": 100, "ox": 55, "oy": 96,  "buttX": -21, "buttY": -41 }
  }
}
```

| field | what it is |
|---|---|
| `src` | image file, relative to this folder. PNG or WebP with a transparent background |
| `w`, `h` | size to draw ONE frame at, in world units (the screen is 1600 x 900 units) |
| `ox`, `oy` | where the middle of the feet is inside the frame, in world units from its top left corner. Left out: bottom centre |
| `frames` | number of animation frames, side by side in one row, all the same width. Left out: 1 |
| `fps` | frames per second. Left out: 10 |
| `loop` | `false` = play once and hold the last frame. Left out: loops |
| `buttX`, `buttY` | where you painted the bum: world units from the middle of the feet, x to the right, y DOWN (so above the feet is negative) |

## How to draw them

- **Facing right.** The game mirrors them to face left.
- **Resolution:** export at least 2 pixels per world unit, 3 is better. A 90 x 120 unit frame is
  270 x 360 pixels. Keep a strip under 4096 pixels wide.
- **Transparent margins are fine and useful** for ears, tails, trunks and flung-out legs. The size of
  the fighter comes from the table below, not from the picture, so the body should fill that box and
  only the sticking-out bits should leave it.
- **No shadow, no poo and no ground** in the picture. The game adds them. Poo is drawn on top of the
  image, lit and wet.
- Light from the upper left suits the poo. (Mirrored images will be lit from the right. Nobody notices.)

| id | animal | body box, w x h (world units) |
|---|---|---|
| `rabbit` | Rabbit | 50 x 74 |
| `wombat` | Wombat | 62 x 70 |
| `cow` | Cow | 84 x 96 |
| `bird` | Pigeon | 48 x 62 |
| `hippo` | Hippo | 90 x 92 |
| `penguin` | Penguin | 50 x 72 |
| `goose` | Goose | 58 x 86 |
| `elephant` | Elephant | 100 x 110 |

## The bum must be in the right place

That is where the poo comes out. Paint it where this table says and it will look right. Numbers are
fractions of the body box: `x` times the width, `y` times the height, measured from the middle of the
feet (minus x = behind, minus y = up). For the rabbit in `strain`: x = -0.42 x 50 = -21, y = -0.56 x 74 = -41.

If your painted bum is a little off, fill in `buttX` and `buttY` with where it really is and the game
nudges the picture to fit (up to 15 % of the body height). Leave them out and the picture stays put.

| pose | when | bum x | bum y | poo leaves |
|---|---|---|---|---|
| `idle` | standing | -0.36 | -0.34 | back |
| `run` | running | -0.38 | -0.36 | back |
| `jump` | going up | -0.30 | -0.30 | down and back |
| `fall` | coming down | -0.30 | -0.32 | down and back |
| `land` | touching down | -0.38 | -0.24 | back |
| `squat` | laying one on the ground | -0.26 | -0.17 | down |
| `strain` | bent over, winding up a lob | -0.42 | -0.56 | up and back (follows the aim) |
| `lob` | the lob leaving | -0.42 | -0.56 | up and back (follows the aim) |
| `bomb` | pooping in mid-air, legs flung wide | -0.08 | -0.10 | down |
| `slam` | bum-first dive | 0.00 | -0.05 | down |
| `hit` | hit by poo | -0.36 | -0.34 | back |
| `stun` | dizzy | -0.32 | -0.25 | down and back |
| `buried` | under a pile, mostly hidden | -0.22 | -0.30 | back |
| `squashed` | flat as a pancake | -0.42 | -0.10 | back |
| `slip` | on its back, legs up | +0.10 | -0.14 | up and forward |
| `eat` | cheeks full | -0.36 | -0.34 | back |
| `win` | dancing | -0.38 | -0.48 | back |
| `lose` | slumped | -0.30 | -0.18 | down and back |
| `toot` | nothing came out | -0.42 | -0.50 | back |
| `storm` | rabbit: Pellet Storm | -0.42 | -0.52 | up and back |
| `thump` | rabbit: Thump | -0.20 | -0.14 | down |
| `lay` | wombat: Cube | -0.42 | -0.24 | down and back |
| `shield` | wombat: Iron Bum | -0.46 | -0.45 | back |
| `pie` | cow: Cow Pie | -0.08 | -0.10 | down |
| `charge` | cow: Stampede | -0.42 | -0.50 | back |
| `fly` | pigeon: Bombing Run | -0.18 | -0.16 | down |
| `gust` | pigeon: Wing Gust | -0.20 | -0.25 | down and back |
| `spin` | hippo: Tail Propeller | -0.46 | -0.42 | back |
| `flop` | hippo: Belly Flop | -0.34 | -0.40 | up and back |
| `jet` | penguin: Krill Jet | -0.46 | -0.42 | back |
| `slide` | penguin: Belly Slide | -0.46 | -0.30 | back |
| `honk` | goose: HONK | -0.36 | -0.36 | back |
| `carpet` | goose: Twelve Minutes | -0.38 | -0.32 | down and back |
| `mega` | elephant: Mega Dump | -0.28 | -0.20 | down and back |
| `trunk` | elephant: Trunk Hoover | -0.36 | -0.34 | back |

Good ones to start with: `idle`, `run`, `jump`, `fall`, `strain`, `squat`, `bomb`, `slam`, `hit`.
A pose that is missing falls back to the placeholder for that pose, so finish a fighter's main poses
together or it will flicker between the two styles.

(The bum positions come from `js/game/butt.js`. If those numbers change, that file wins.)

## If it does not show up

- `manifest.json` must be valid JSON: double quotes, no comma after the last item.
- Ids and pose names are lower case, exactly as in the tables.
- `w` and `h` are required. An image that cannot be loaded is skipped and the placeholder is drawn.
