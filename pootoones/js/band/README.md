# The band

Thirteen people in animal suits, in clay, dancing. The API is in `../../CONTRACT.md` ("BAND"); it is exported through `js/art/index.js`.

| file | what |
| --- | --- |
| `look.js` | all LOOKS: colours, sizes, heads, tails, body marks; which internal id is who |
| `moves.js` | the dance library: `MOVES`, `REPERTOIRE`, `strike()` (phase in, pose out) |
| `figure.js` | the rig: a pose and a look become lumps of clay |
| `face.js` | eyes and mouths |
| `lumps.js` | the lumps: ball, box, ring, coil |
| `gpu.js`, `shaders.js` | the renderer (WebGL2) |
| `flat.js` | the drawing used without WebGL2 |
| `stills.js` | heads, poses, what lies over a photograph's edge, props, as URLs |
| `props.js` | the props |
| `index.js` | `band`: actors, springs, the shared sheet |

## Who is who

trike hippo, fox wombat, raccoon bird, hedgehog rabbit, bear elephant, frog penguin, owl goose, trex Kengo, witch soap bubble, bat monkey,
snail rubber duck, moose cow, cat sponge.

## Moves

Grooves: bounce step sway twerk spin worm point moonwalk shimmy headbang shuffle robot stomp flap twist floss wave cancan belly headspin roof
cossack waddle. Accents: jump clap kick dab. Holds: hold.wide hold.point hold.sing. Also: enter leave idle poo.squat poo.shake poo.proud.

`band.REPERTOIRE[actor.id]` = `{ grooves: [8 names], accent }`, what suits him. `MOVES['poo.squat'].drop` and `MOVES.jump.land` are phases.
A new move: one entry in `moves.js`. If it has parts that do not meet, add the beat to `JOINS`. It must end where it begins if it loops.

## Props

`propURL(name, px)`: `poo.1` (swirl) `poo.2` (log) `poo.3` (pellets) `poo.4` (splodge with corn) `cube` (the wombat's)
`pellet` (the rabbit's) `pile` `splat` `fly` `mop` `roll` `plunger`.

The picture is px square (rounded to 16, 16 to 512), the thing as big as fits, standing on the bottom edge. After loading they are all made ahead
in idle moments, at the sizes `js/stage/props.js` asks for: 160, mop 420, fly and pellet 72. Change a size there: change `AHEAD` in `stills.js`.

## Extras beside the contract

`band.TALL`: figure units of the tallest one, so `scale = px / band.TALL`. `band.stats`, `band.camera.stats`: for test pages.

## Things to know

- The sheet is fetched from WebGL once a frame, onto a 2D canvas. Do not draw from the WebGL canvas or its ImageBitmap per figure: each
  `drawImage` then costs a transfer of its own.
- The GPU timer does not see that transfer. Measure with `bench()` in `dev/band.html`, which waits for the 2D canvas as well.
- The sheet has two sizes (`SMALL`, `LARGE` in `gpu.js`) and never shrinks. Making its textures anew when somebody walks into the shot is what
  long frames in the film were made of. Who is in the shot only changes who gets which cell.
- Most of the cost is MARCH (finding the surface), so texels count and shading hardly does. The EDGE pass smooths outlines and colour borders;
  that is why few texels are enough.
- Making a still wipes the live sheet; the next `render()` takes everybody again.

## Test page

`dev/band.html`; with `?hold` nothing moves until told to. In the console: `strip([['trike','twerk']], { n: 9, px: 125 })` draws film strips,
`bench()` measures, `showStills(hue)` shows the pictures.
