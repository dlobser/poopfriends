# Flushed live test: contract between the three modules

One room, playable, to answer: can a world of flattened clay layers, with ONE live layer that is a true
particle simulation, lit by 2D bounced light, run at 60 frames a second on integrated graphics and feel right?

Folder: `sketches/flushed/live/`. Plain ES modules, no build step, no dependencies, no network.
`consts.js`, `main.js`, `index.html`, `mockbake.js`, `stubworld.js` are written and FIXED: do not edit them.
If the contract is wrong or missing something you need, say so in your report; do not work around it by
changing a shared file or another module.

## The picture, back to front

1. `far`    finished picture of everything behind the back wall (lit, blurred, hazed). Never changes.
2. `wall`   the back wall just behind the action: fixed shapes, but LIT LIVE (the bulb moves), and it
            receives the play layer's shadows. Has holes (alpha 0) through which `far` shows.
3. play     the live layer. Fixed pieces (`set`: floor, ledge, pool, pipe) + clay grid + loose chunks
            + cubes + sprites (hero, bulb, actors). All of it is relief: flattened clay with height, lit live.
4. `fg`     finished blurred foreground overlay. Never changes.
5. HUD      three hearts and the gut, drawn by the renderer from `world.hero`.

World units are pixels of a 1280 x 720 picture, y down. See `consts.js` for W, H, CELL (4), GW x GH
(320 x 180), CUBE (40), HERO box (30 x 54), GUT (8), MAT ids and MATERIALS colours, FRAMES names.

## Images

Every image is an `ImageData` (straight, non-premultiplied RGBA, row 0 at the top). Never a canvas: canvas
storage premultiplies alpha and would wreck the relief data.

- albedo image: RGB = surface colour (sRGB), with baked contact occlusion allowed; A = cover (0 = nothing here).
- relief image: RGB = unit normal * 0.5 + 0.5 with x to the right, y DOWN the screen, z toward the viewer;
  A = height above the layer's back plane, 0..1, where 1.0 = 40 world pixels toward the viewer.
  Where cover is 0, A is 0.

## bake.js   `export async function bake({ progress }) -> BakeResult`

`progress(fraction, label)` may be called while working. Must not block the page for more than about
200 ms at a time. Budget: under about 6 s on Intel UHD graphics. Owns its own hidden WebGL canvas and
releases it (loses the context) before resolving, so the renderer's context is the only one left alive.

```
BakeResult = {
  W: 1280, H: 720,
  far:  ImageData 1280x720, opaque,
  wall: { albedo, relief },          // 1280x720; slightly soft (it is just behind focus)
  set:  { albedo, relief },          // 1280x720; sharp; the fixed play-layer pieces
  fg:   ImageData 1280x720,          // finished, straight alpha
  solid: Uint8Array(GW*GH),          // 1 where the fixed set is solid to walk on / bump into
  clay:  Uint8Array(GW*GH),          // material id (MAT.*) of the EDIBLE clay at the start; 0 elsewhere.
                                     // The edible clay is NOT drawn into `set`: the renderer draws it from the grid.
  water: { x0, x1, y0, y1 },         // the pool's water volume (y0 = surface). Its look is baked into `set`.
  sprites: { atlas: { albedo, relief }, frames: { name: { x, y, w, h, ax, ay } } },
                                     // atlas pixels = world pixels. (ax, ay) = anchor inside the frame.
                                     // Required names: consts.FRAMES. Sprites face RIGHT.
                                     // kengo.*: anchor = middle of the feet; body+head about 64 px tall, antlers above.
                                     // cube.N: a CUBE x CUBE block with margin; anchor = its centre.
                                     // bulb: anchor = centre of the glass.
  actors: [ { frame, x, y, face } ], // fixed sprites to place (e.g. 'junji.sit'); extra frame names are fine
  lights: [ { id, x, y, radius, color: [r,g,b] linear, power, movable, anchor?: {x,y} } ],
                                     // 'bulb' first (movable, hangs from anchor), then fixed ones (pipe daylight...)
  ambient: [r,g,b] linear,
  spawn: { x, y },                   // hero feet at the start, standing on the floor
}
```

Suggested layout (the stand-in uses it; the real set should stay close so nothing else needs retuning):
floor top y = 588 on both sides of a pool spanning x 388..768 (water surface y 600, bottom 700); two fixed
stepping piles in the pool with tops near y 550..560; high ledge x 930..1280 with its top at y 308; wall or
pillar under the ledge at the far right; exit pipe above the ledge; edible mound on the left, about x 0..340,
y 250..588; bulb hanging near (745, 170); spawn near (860, 588) with free floor around it for a tower.

## world.js   `export function createWorld(bake) -> World`

CPU only, no drawing except `debugDraw`. Deterministic for a given input sequence (own seeded random).

```
World = {
  step(dt, input),      // dt = 1/60. input = { x: -1|0|1, y: -1|0|1 (up = -1), jump, eat, poop, spray } (held booleans;
                        // the world detects presses itself)
  pointer(x, y, down),  // mouse in world px; dragging near the bulb moves it, releasing lets it swing back
  grid:  { w: GW, h: GH, cell: CELL,
           mat: Uint8Array,   // material id per cell
           amt: Uint8Array,   // how full, 0..255 (solid to stand on from 128)
           cut: Uint8Array,   // 0..255: how freshly cut / exposed this cell is (rim of a bite shows the flesh colours)
           version: int,      // +1 whenever anything in the grid changed
           dirty: {x0,y0,x1,y1} | null },   // cell rectangle changed since the renderer last set it to null (union)
  parts: { n, max, x, y, vx, vy, r: Float32Array, mat: Uint8Array, seed: Float32Array },   // loose chunks, live count n
  cubes: { n, max, size: CUBE, x, y (centres), vx, vy, rot (visual tilt, rad): Float32Array, sleep, variant: Uint8Array },
  hero:  { x, y (feet middle), vx, vy, face: 1|-1, pose, frame (a frame name), onGround, gut: Uint8Array(GUT) of MAT ids, hearts, t },
  lights: [ { id, x, y, radius, color, power } ],   // live copies of bake.lights; the bulb swings and can be dragged
  stats: { live, awake, simMs },
  debugDraw(ctx2d),     // whole state as flat shapes on a 1280x720 2D canvas, for testing without the renderer
}
```

## render.js   `export function createRenderer(canvas, bake) -> Renderer`

WebGL2 on the given 1280x720 canvas.

```
Renderer = {
  draw(world, t),       // one finished frame. Reads world state; sets world.grid.dirty = null after using it.
  finish(),             // block until the graphics card has really finished (for honest timing)
  setQuality(q),        // 0 low, 1 medium, 2 high
  stats: { quality, gpuMs? },
}
```

## Testing

A server is already running. Never start or stop one.
- `http://127.0.0.1:8377/sketches/flushed/live/index.html?bake=mock&world=stub&render=debug&manual`
  swap any of the three for the real module by dropping its parameter.
- The test pane throttles animation while hidden, so use `?manual` and, in the page, `app.step(n)`,
  `app.press({ x: 1, eat: true })` / `app.press(null)`, `app.bench(n)`; `app.world`, `app.renderer`, `app.bake`.
- If the built-in browser tools refuse a new tab ("Tab cap reached"), test in headless Chrome with a
  throwaway profile instead and say so. Close any tab you opened when you finish.
