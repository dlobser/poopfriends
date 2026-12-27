# clayCraft: the contract

clayCraft is a working tool for drawing and crafting flat clay pieces: shapes with height, surface and
material, lit by editable lights, kept fully editable, and exported as pictures and as data for a game.
It is a professional tool. The interface is quiet, dense and predictable; nothing is a joke or a toy.

Plain ES modules, no build step, no libraries from a CDN. Runs from a static file server.
Dev address: `http://127.0.0.1:8377/claycraft/index.html`.

## Who owns what

| Files | Owner |
|---|---|
| `index.html`, `css/app.css`, `js/main.js`, `js/core/*`, `CONTRACT.md` | the integrator. **Do not edit.** |
| `js/geom/*` | geometry agent |
| `js/render/*` (not `stub.js`) | render agent |
| `js/paint/*` | paint agent |
| `js/tools/*` | tools agent |
| `js/ui/*`, `css/ui.css` | interface agent |
| `js/io/*` | file and export agent |
| `dev/<your module>*` | scratch pages and tests, yours |

Round 2 (see the end of this file): there is no geometry agent; the integrator also owns `js/geom/*` and the new
`js/core/field.js`. The tools agent and the interface agent are separate, as before.

Edit only your own files. If something in the core or in this contract is wrong or missing, do not change
it: work around it inside your module and list it first in your final report under "Contract changes wanted".
Other modules are being written at the same time as yours and will be missing or broken while you work.

## Units and conventions

- Document space is **canvas pixels, y down**, origin at the canvas top left. Heights are pixels toward the viewer.
- Angles are degrees, clockwise on screen (y is down). Colours are `'#rrggbb'` sRGB strings.
- Row 0 of every image and array is the top row.
- An item has a transform (`x, y, rot, scale`). Its path nodes and paint particles are stored in the item's
  **local** space; `doc.toCanvas(item, x, y)` and `doc.toLocal(item, x, y)` convert.
- Lists are bottom first: `doc.layers[0]` is the lowest layer, `layer.items[0]` the lowest item in it.

## The document (`js/core/doc.js`, read it: it is the authority)

```
doc = { format: 'claycraft/1', name,
  canvas: { w, h, bg: { mode: 'transparent' | 'color' | 'image', color, image: assetId | null, lit } },
  reference: { image: assetId | null, show, opacity, x, y, scale, above },   // tracing picture: viewport only, never exported
  render: { exposure, ambient: { color, power }, ao, shadow, bounce, groundShadow, depth, grain },
  paint: { limit },   // the most live blobs one paint item keeps (doc.PAINT_LIMIT = { def: 30000, min: 2000, max: 400000 })
  materials: [ { id, name, kind: 'clay' | 'matte' | 'plastic' | 'shiny' | 'wet', color, color2,
                 rough, spec, coat, sss, lumps, prints, grain, mottle, detailScale } ],
  lights: [ { id, name, on, type: 'point' | 'sun', x, y, z, color, power, size, shadows } ],
  layers: [ { id, name, visible, locked, z, fuse, items: [ item ] } ] }

item = { id, type: 'outline' | 'tube' | 'paint', name, visible, locked,
  material: materialId, color: null | '#rrggbb' (overrides the material's colour),
  op: 'over' | 'add' | 'subtract', x, y, rot, scale,
  surface: { height, bevel: null | px, round: 0..1, fuse: px, soft: px },
  paths: [ { closed, nodes: [ { x, y, ix, iy, ox, oy, c, w } ] } ],   // outline and tube
  width, caps: 'round' | 'flat' | 'taper',                            // tube only
  drip: { on, time, length, speed, angle, runny, trail, fingers } }   // paint only
```

A path is a cubic bezier through its nodes. `(ix, iy)` and `(ox, oy)` are the in and out handles as offsets
from the node. `c = 1` marks a corner (handles move independently; `c = 0` keeps them in line). `w` is the
width multiplier at that node (tubes). An outline's paths are always closed; several paths in one outline
are filled even-odd, so a second path inside the first is a hole. A tube's radius at a node is `width * w / 2`.

What the numbers must look like (this is the spec the renderer is judged by):

- **surface.height**: the height of the item's highest point.
- **surface.bevel**: the width of the rising edge, measured inward from the outline. Inside that band the
  height climbs from 0 to `height`; further in it is flat. `null` = automatic: the band reaches all the way
  to the middle of the thickest part, so the shape is a full pillow and thin parts stay lower than thick ones.
- **surface.round**: the edge profile across the band. 1 = quarter circle (soft pillow), 0 = straight ramp (chamfer).
- **surface.fuse**: how widely the item melts into the other items of its layer. Where two items of one layer
  meet, the join is a rounded fillet about this wide, in the outline and in the height. 0 = they simply overlap.
- **surface.soft**: rounds off the outline itself (corners melt) by about this many pixels.
- **op 'over'** (the default): the item rests on the clay already below it in its own layer, exactly as a
  layer rests on the layers below, so it always shows where it covers. `surface.fuse` > 0 puts a fillet
  where it meets what it rests on. **op 'add'**: the item merges with the clay below it in the layer into
  one lump (the taller surface wins, joined by the `fuse` fillet).
- **op 'subtract'**: the item removes clay from the items below it in the same layer, to a depth of
  `height`, with the same edge profile turned upside down. Where it removes all of it there is a hole.
- **layer order**: a layer rests on whatever is below it. Its clay is added on top of the height already
  there, so an upper layer is always visible where it covers. `layer.z` adds a straight-walled lift under the
  whole layer. `layer.fuse` > 0 puts a fillet of that width where the layer meets what is below.
- **materials**: `rough` (0 mirror, 1 chalk), `spec` (strength of the highlight), `coat` (a glossy clear layer
  on top), `sss` (light bleeding through thin and edge-on clay), `lumps` (broad hand-made unevenness),
  `prints` (fingerprint ridges), `grain` (fine speckle), `mottle` (patchy colour variation toward `color2`,
  or toward a darker shade when `color2` is null), `detailScale` (size of all of that detail).
- **lights**: `point` sits at `(x, y, z)`. `sun` shines from `(x, y, z)` toward the canvas centre from
  infinitely far (only the direction matters). `size` softens its shadows. `render.depth` multiplies every
  height for lighting only; `render.groundShadow` is the strength of the shadow the clay drops on the background.

## Paint particles (`js/core/particles.js`)

A paint item's particles live outside the document, in `store.paint: Map<itemId, set>`:
`set = { n, cap, version, x, y, r, vx, vy, life, seed, run (Float32Array), cr, cg, cb, flag (Uint8Array) }`.
Local space of the item. `life` > 0 means the blob is still wet and may run; `life <= 0` is set. Each blob has
its own colour. A paint item may have no set yet: everyone must tolerate `store.paint.get(id) === undefined`.
Bump `set.version` whenever you change a set; the renderer watches it.
`flag` is a bit field: test `flag & 1` (trail mark) and `flag & 2` (splash droplet), never compare the whole
byte; the paint module keeps its own state in bits 2 to 7. `run` is the paint module's private counter.

`set.baked` is `null` or a field (next section): paint that is no longer in the arrays. **A set with `n === 0` is not
empty if it has baked paint**: test with `field.paintEmpty(set)`. `clonePaint` copies it (cheaply), `bakeBlobs(set, max,
pick)` moves the oldest set blobs into it.

## Baked paint (`js/core/field.js`, also `app.field`; read it: it is short and it is the authority)

Painting never runs out of blobs. When a paint item holds more than `doc.paint.limit` live blobs, its oldest set blobs
are *baked*: added to four running sums on a grid in the item's local space, and removed from the arrays. The renderer
computes everything a paint item shows from exactly those four sums of soft kernels, so baked paint looks the same as
live blobs and keeps obeying height, roundness, material, lighting, and the item's position, rotation and scale. What
baked paint gives up: it has a fixed resolution, it cannot be rewetted, and it is no longer separate blobs.

```
field = { res, owner, rev, tiles: Map<key, tile> }     tile = { c: Float32Array(TT * 4), w: Float32Array(TT * 2), owner, rev }
TILE = 64, TT = 4096, REACH = 1.6, FIELD_THR = 0.3714
```
- `res` texels per local pixel (1, 2 or 4; fixed when the field is made). Texel `(i, j)` has its centre at local
  `((i + 0.5) / res, (j + 0.5) / res)`; it is in tile `(i >> 6, j >> 6)` at offset `o = ((j & 63) << 6) + (i & 63)`.
  `fieldKey(tx, ty)`, `keyTX(key)`, `keyTY(key)` convert. Tile coordinates may be negative.
- A blob at `(x, y)` with radius `r` and colour `C` (sRGB, 0..1) adds, with `k = (1 - d^2 / (REACH r)^2)^2` (0 beyond the reach):
  `c[o*4..+2] = C k + c (1 - k)` (colour, premultiplied, newer over older), `c[o*4+3] = k + A (1 - k)` (cover),
  `w[o*2] += k` (kernel sum W; the paint's edge is where W = FIELD_THR), `w[o*2+1] += r k` (mass M, **local** pixels).
  These are the same numbers `render/maps.js` accumulates for set blobs (its mass is `M * item.scale / 64`).
- Tiles are shared between copies of a field (undo snapshots, duplicated items) and copied when written:
  **never write into a tile you got from `readTile` or from `field.tiles`; always go through `writeTile(f, tx, ty)`**
  or `eachTexel`. `tile.rev` and `field.rev` come from one global clock, so a rev never repeats, across undo and copies:
  the same tile object with the same rev has the same content, for good.
- Functions: `newField(res)`, `readTile`, `writeTile`, `cloneField`, `fieldEmpty(f)`, `paintEmpty(set)`,
  `stampBlob(f, x, y, r, cr, cg, cb)`, `fieldSample(f, x, y, out?) -> [r, g, b, A, W, M]` (bilinear),
  `fieldHit(f, x, y, tol)`, `fieldBounds(f) -> local box | null`, `eachTexel(f, x0, y0, x1, y1, fn)` (existing tiles only),
  `eraseField(f, x0, y0, x1, y1, D)`, `pruneField(f)`, `flipField(f, sx, sy)`, `packField(f)`, `unpackField(p)`, `chooseRes(set)`.
- Whoever changes a field bumps the set's `version` (or calls `store.touchPaint(id)`), exactly as for the arrays.

## The store (`js/core/store.js`)

`app.store` = `{ doc, paint, assets, ui, subscribe(fn), update(label, fn, opts), beginGesture(key),
endGesture(), checkpointPaint(label, ids), touchPaint(id), undo(), redo(), canUndo, canRedo, undoLabel,
redoLabel, load(doc, paintMap, assetMap), markSaved(), dirty, select(ids, opts), selectNodes(nodes),
selectLight(id), setUI(patch), item(id), primary(), activeLayer(), addAsset(dataURL, name) }`.

- `store.doc` is immutable: never write into it. Change it with `store.update(label, draft => { ... }, opts)`.
  Each call is one undo step, unless `opts.coalesce` is a key equal to the previous call's key and either a
  gesture with that key is open (`beginGesture(key)` ... `endGesture()`) or under 1.2 s have passed.
  **Every pointer drag is one gesture.** `cancelGesture()` abandons the open gesture and restores the state
  from before it, leaving nothing in undo or redo.
- Objects that did not change keep their identity across updates, so `oldItem === newItem` is a valid and
  cheap "nothing changed" test for items, layers, materials, lights, `doc.canvas`, `doc.render`.
- Subscribers get `(kind, info)`: `'doc'` (document changed; `info.load` on open/new), `'select'`,
  `'paint'` (particles of `info.id` changed), `'ui'` (`info.keys`), `'view'` (pan/zoom only), `'assets'`.
- `store.ui` = `{ tool, layer, selection: [itemId], nodes: [{ path, node }], light, view: { zoom, x, y },
  mode, overlays, brush: { mode, size, flow, lay, splat, varyStart (round 4; scatter and grain are gone), color, drip, vary: { hue, sat, val, freq },
  pressure: { size, flow } }, shape: { material, surface, width, caps, smooth, pressure }, draw: { outline, line },
  simPaused }`. `setUI` merges one level deep only: to change `brush.vary.hue` pass
  `setUI({ brush: { vary: { ...ui.brush.vary, hue } } })`. `doc.normalizeBrush(b)` completes a brush from anywhere. Read it freely; change it only through `setUI`,
  `select`, `selectNodes`, `selectLight`. `ui.shape` and `ui.brush` are what new items start from.
- Particle edits are undoable by calling `store.checkpointPaint(label, [itemIds])` **before** changing them.
- `store.assets: Map<id, { id, name, dataURL, w, h, bitmap: ImageBitmap }>`.

## Commands (`js/core/commands.js`) as `app.cmd`

Use these instead of writing your own version: `addItem(item, layerId?, label?)`,
`paintTarget(label?, x?, y?)` (null when the active layer is locked or hidden), `newPaint()` (a new, empty,
selected paint item on top of the active layer: the next strokes go into it),
`editItems(ids, label, fn, { coalesce })`, `deleteSelection()`, `deleteNodes()`, `duplicateSelection()`,
`duplicate()` (items, or else the selected light), `duplicateLight(id)`, `copy()`, `paste()`, `canPaste()`,
`moveItem(id, layerId, index)`, `arrange(dir)`, `selectAll()`, `flip(axis)`, `tubeToOutline(ids?)`,
`centreOrigin(ids?)`, `addLayer()`, `deleteLayer(id?)`, `duplicateLayer(id?)`, `moveLayer(id, index)`,
`mergeDown(id?)`, `editLayer(id, label, fn, opts)`, `addMaterial(kind, color)`, `duplicateMaterial(id)`,
`deleteMaterial(id)`, `editMaterial(id, label, fn, opts)`, `setMaterialKind(id, kind)`, `addLight(over)`,
`editLight(id, label, fn, opts)`, `deleteLight(id)`, `editScene(label, fn, opts)`.

## The app object and the frame

`window.app` = `{ store, doc (the doc.js exports), particles, field, geom, cmd, els, renderer, paint, io, tools, ui,
toCanvas(sx, sy), toScreen(x, y), viewSize(), fitView(), zoomAt(sx, sy, factor), requestRender(),
status(msg, level), frame(dt), dpr, missing }`.

- `app.els` = `{ topbar, toolbar, left, right, optbar, statusbar, viewport, gl, overlay }`. `gl` and `overlay`
  are two canvases stacked in `viewport`, both sized by main.js to the viewport in device pixels
  (`canvas.width = cssWidth * app.dpr`). `overlay` ignores pointer events.
- View transform: `screenCss = (canvas - [view.x, view.y]) * view.zoom`, relative to `viewport`'s top left.
- Every module is `js/<name>/index.js` with `export function init(app)` (may be async) returning its
  interface. Load order: render, paint, io, tools, ui. A module that fails to load is replaced by a stand-in.
- Each frame main.js calls `paint.step(dt)` while `paint.active` and not `ui.simPaused`, then, if anything
  changed, `renderer.render(frame)` and `tools.draw()`.
- URL switches: `?manual` (no loop; call `app.frame(dt)` yourself: use this for all testing, the browser pane
  throttles animation), `?demo` (loads the sample scene from `js/core/demo.js`), `?mods=tools,ui` (load only
  these real modules, stand-ins for the rest: test with your own module first), `?nocache`.
  Autosave must be off whenever `manual`, `demo` or `fresh` is in the URL.

## geom (`js/geom/path.js`, pure functions, no DOM, also `app.geom`)

Exists now in a simple first version. Keep every signature; improve the insides; add the rest.

```
segPoint(a, b, t) -> [x, y]                       segCount(path) -> n
samplePath(path, tol) -> [{ x, y, w, seg, t }]    flattenPath(path, tol) -> Float32Array [x0, y0, ...]
tubePolygon(path, width, caps, tol) -> Float32Array | { ring: [outer, inner] }
itemPolygons(item, tol) -> { polys: [Float32Array], rule: 'evenodd' | 'nonzero' }     // local space
pointInPolys({ polys, rule }, x, y) -> bool       polysBounds(polys) -> { x0, y0, x1, y1 } | null
simplify(points, eps) -> points                   fitCurve(points, { tolerance, closed, corners }) -> nodes
tubeToOutline(path, width, caps) -> [path]
```
To add: `nearestOnPath(path, x, y) -> { seg, t, x, y, dist }`, `splitSegment(path, seg, t) -> { path, index }`
(inserts a node without changing the curve), `removeNode(path, i) -> path` (re-fits the neighbours' handles),
`setNodeKind(path, i, corner) -> path`, `autoHandles(path, i) -> path`, `transformPath(path, [a, b, c, d, e, f])`,
`pathBounds(path)`, `itemBounds(item, paintSet?) -> local box`, `itemCanvasBounds(item, paintSet?) -> canvas box`,
`hitItem(item, x, y, tol, paintSet?) -> bool` (canvas point), `rectPath(w, h, radius)`, `ellipsePath(rx, ry)`,
`simplifyPath(path, tol) -> path` (fewer nodes, same shape), `smoothPath(path, amount)`, `pathLength(path)`,
`reversePath(path)`. All return new objects; none mutate their arguments.

Results are cached per path and item: the arrays returned by `flattenPath`, `tubePolygon` and `itemPolygons`
(and the point objects inside `samplePath`'s result) are shared, so never write into them. `itemPolygons`
returns the same object while the shape is unchanged. A tube's polygons are non-crossing loops with rule
`'nonzero'`. `rectPath` and `ellipsePath` are centred on (0, 0). Boxes are `{ x0, y0, x1, y1 }` or null.
A tube's `w` runs linearly with distance along a segment. Item boxes ignore `surface.fuse` and `soft`.

## render (`js/render/index.js`)

```
init(app) -> {
  render({ doc, paint, view, mode, width, height, dpr, time })   // draw the viewport into app.els.gl
  readMaps(opts) -> Promise<maps>                                // for export; never touches the viewport
  animating: bool            // true while it wants a frame every tick (progressive passes)
  stats: { ms, ... }
}
readMaps opts = { scale = 1, rect = null | { x, y, w, h } (canvas px), layers = null | [layerId],
  items = null | [itemId], background = false, shadow = true, detail = true,
  maps = ['lit', 'albedo', 'normal', 'height', 'material', 'sdf'] }
maps = { w, h, scale, rect,
  lit: ImageData       // sRGB, straight alpha. Without background: alpha = clay cover, plus (if shadow) the ground shadow as black with alpha
  albedo: ImageData    // sRGB base colour, A = cover
  normal: ImageData    // RGB = n * 0.5 + 0.5 with x right, y DOWN, z toward the viewer; A = cover
  height: Float32Array // w * h, document pixels toward the viewer (not multiplied by scale), 0 where there is no clay
  material: ImageData  // R rough, G spec, B coat, A sss, each 0..255
  sdf: Float32Array    // w * h, signed distance to the nearest clay edge in document pixels, negative inside, clamped to +-64
}
```
`mode` is one of `doc.VIEW_MODES`: `lit`, `albedo`, `normal`, `height`, `material`, `sdf`. The picture is
computed in document space so that an export equals what the viewport shows. Around the canvas the viewport
shows the stage colour (`--stage`, #17191c) and a thin canvas border; a transparent background shows a
checkerboard in the viewport only. The reference picture is drawn in the viewport only.

## paint (`js/paint/index.js`)

```
init(app) -> {
  active: bool (getter)                 // some blob somewhere is still running
  step(dt)                              // advance everything that is wet
  advance(seconds)                      // run the simulation synchronously for that long (settle, tests)
  begin(itemId, brush, x, y, pressure)  // start a stroke into that paint item. Canvas coordinates. brush = a copy of store.ui.brush
  move(x, y, pressure, dt)              // continue it
  end()
  rewet(itemId, seconds?, { fraction }) // make that item's paint run again (default seconds = item.drip.time). Undoable.
  dry(itemId | null)                    // set everything now (null = every item). Undoable.
  wetCount(itemId | null) -> n
  bake(itemId | null) -> n              // round 2: fold every set blob of the item (null = of every item) into its baked paint now. Undoable.
  stats(itemId | null) -> { live, wet, baked }   // round 2: blob counts, and whether there is any baked paint
}
```
Brush modes: `paint` (lay it down where the brush goes), `splatter` (fling droplets around it), `erase`
(remove blobs under the brush), `smear` (push blobs along the drag). The caller makes the stroke undoable
(`app.cmd.paintTarget()` does that and returns the item id) before `begin`.

## tools (`js/tools/index.js`)

Owns every pointer, wheel and gesture on `app.els.viewport` and everything drawn on `app.els.overlay`.
`store.ui.tool` is one of `doc.TOOLS`: `select`, `node`, `outline`, `line`, `paint`, `light`, `pan`.

```
init(app) -> {
  draw()                              // repaint the overlay
  pointer: { x, y, inside }           // last pointer position in canvas coordinates (plain object, kept current)
  stroke(tool, points, opts)          // test hook: runs a whole press-drag-release through the real handlers.
                                      // points = [[x, y], ...] canvas coords; opts = { shift, alt, ctrl, pressure, button }
  click(tool, x, y, opts)             // test hook: press and release at one point
  cancel()                            // abandon the gesture in progress
  busy: bool                          // a drag or pen path is in progress
  back()                              // take back the last pen point
  finish()                            // end the pen path
}
```
Keys owned by tools (the interface module must leave them alone): Space (hold to pan), Escape, Enter,
the arrow keys, and Shift/Alt/Ctrl as modifiers during a gesture. Every other shortcut belongs to ui.

## io (`js/io/index.js`)

```
init(app) -> {
  newProject()                               saveProject() -> Promise        // downloads <name>.claycraft
  toFile() -> Promise<Blob>                  openProject(fileOrBlob) -> Promise
  openDialog() -> Promise                    importImage(file, as: 'background' | 'reference') -> Promise
  formats: [ { id, label, description, options: [ { key, label, type: 'bool' | 'choice' | 'number' | 'scale', default, choices, min, max, step } ] } ]
  export(formatId, options, { download = true }) -> Promise<{ files: [ { name, blob } ] }>
}
```
The interface builds its export dialog from `formats`, so io alone decides what can be exported.
`choices` is `[{ value, label }]`; an option may carry a `description`. Also: `io.dirty` (unsaved work,
including work restored by autosave), and `newProject({ ask })` / `openDialog({ ask })` (pass `ask: false`
when the caller has already asked about unsaved work).

## ui (`js/ui/index.js`, `css/ui.css`)

Fills `topbar`, `toolbar`, `left`, `right`, `optbar`, `statusbar`. Owns every keyboard shortcut except the
tools' keys above. `init(app) -> { refresh() }`.

## Style

Same family as meshcrusher: the tokens in `css/app.css` (`--bg`, `--panel`, `--panel2`, `--field`, `--line`,
`--text`, `--muted`, `--accent` #ffcc44, `--accent2` #5aa0ff, `--danger`, `--ok`, `--on-bg/--on-line/--on-text`
for switched-on buttons, `--sel/--sel2` for selected rows), 12 px system font, 3 px radii, 1 px lines,
section headings 11 px uppercase muted with 1 px letter spacing. No emoji, no jokes, no rounded bubbly
shapes, no gradients on controls. Labels are short plain words; explanations go in `title` tooltips.
Overlay drawing: selected outlines and curves in `--accent`, handles and guides in `--accent2`, nodes
filled `--accent` (white when selected), smooth nodes round and corner nodes square.

## Round 2: paint that never runs out, colour scatter, pressure, paint sub-layers, turning a sun

What the user asked for, and who does what. Everything above still holds; where this section differs, it wins.

### Baked paint (all modules)

Core is done and tested (`js/core/field.js`, `bakeBlobs` in `particles.js`, `node dev/field-test.mjs`). Bounds and hit
tests in `js/geom/path.js` already include baked paint (`itemBounds`, `itemCanvasBounds`, `hitItem`).

**paint.** `MAX_ITEM`, `MAX_TOTAL`, `trim` and the "No room for more paint" message go. Laying paint is never refused
and paint is never deleted to make room. An item with more than `doc.paint.limit` live blobs bakes its oldest set blobs
(`bakeBlobs`) down to about three quarters of the limit, a slice at a time (a few ms per step or pointer move, so that
painting never hitches; `paint.active` stays true while a bake is still owed, so that `step` keeps being called). If an
item is over the limit with nothing set, its oldest wet blobs set where they are and are baked. `erase` also removes
baked paint under the brush (`eraseField`, local coordinates). `smear` also pushes baked paint: move the sums by the
same displacement the blobs get (read from a `cloneField` snapshot, write with `writeTile`). `rewet` and `dry` act on
live blobs only. `bake(itemId | null)` bakes every set blob at once and is one undo step. Strokes stay one undo step
each (the checkpoint the caller makes copies the set; tiles are shared, so this is cheap).

**render.** A paint item's map starts from its baked sums and adds the live set blobs on top (newer over older for
colour and cover, plain sums for W and mass). A set with `n === 0` and baked paint is drawn. Follow changes through
`set.version`, then `set.baked` (the object may be replaced, by undo for instance, or be null), `field.rev` and
`tile.rev`: upload only tiles that changed. The same scene must look the same before and after `bakeBlobs(set)`: this
is the acceptance test. `surface.soft` widens live kernels; for baked paint an approximation is fine, as long as Soft
visibly rounds baked paint too. `readMaps` goes through the same path.

**io.** The project file stores each set's baked field, compactly (16 bits a value is enough; compress if the platform
can). Sets with `n === 0` and baked paint are saved. Old files (no field) open as before. In the game bundle, baked
paint becomes particles too: one per cell step where `W >= FIELD_THR`, radius `M / W` (times the item's scale), colour
`c.rgb / c.A`, kind 1; cell ownership counts baked cover. Say so in `meta.json`.

**tools.** Marquee selection and anything else that walks a set's blobs must count baked paint (`app.field`).

**ui.** Scene inspector: "Live blobs" (`doc.paint.limit`, through `cmd.editScene`). Paint item inspector: its live
and wet counts, whether it has baked paint, and a "Bake" button (`app.paint.bake(id)`). Status bar: say when there is
baked paint. A rewet that finds only baked paint says so.

### Colour scatter and pen pressure (paint, ui)

`brush.vary = { hue, sat, val, freq }`, all 0..1, default 0, 0, 0, 0.5. Each new blob's colour is `brush.color` moved in
HSV by smooth noise over the **canvas** (so neighbouring blobs agree and patches have a size): hue by up to
`+-180 * hue` degrees, saturation by up to `+-sat`, value by up to `+-val`, three independent noises. `freq` sets the
size of the patches: wavelength `400 * 200^-freq` canvas px (0: 400 px drifts, 1: 2 px, every blob its own colour).
Deterministic, no `Math.random`. Paint and splatter both.

`brush.pressure = { size, flow }`, 0..1, default 0.7 and 0.6: size at pressure p is `size * (1 - a + a p)`, the same for
flow. 0 switches pressure off.

Interface: the paint options bar keeps mode, size, flow and colour, and moves the rest into two small popups so that
the bar is not cluttered: **Scatter...** (Spread = `brush.scatter`, Grain, then Hue, Saturation, Value, Frequency; the
button is lit while any of hue, sat, val is above 0) and **Pen...** (Size by pressure, Flow by pressure). A
**New paint** button (`cmd.newPaint()`, with a shortcut, listed in Help) starts a new paint item in the active layer.

### Pen pressure and lines (tools, ui)

- Pressure reaches the brush only from `pointerType === 'pen'`. A pen event with pressure 0 in the middle of a press
  keeps the last pressure (it used to jump to 1). A pen press takes over from a touch gesture in progress (a resting palm).
- A freehand line's width at pen pressure p is `width * (1 - a + a p)`, `a = ui.shape.pressure` (default 0.7): never
  wider than the Width setting (it used to reach 1.8 times it, which the preview did not show). The preview while
  drawing shows the true, varying width, clearly. Mouse and touch lines keep `w = 1`.
- ui: a "Pressure" slider for `ui.shape.pressure` in the line options.

### Turning a sun (tools, ui)

A sun shines from its handle toward the canvas centre. `doc.sunAngles(light, canvas) -> { dir, elev, dist }` and
`doc.sunPlace(light, canvas, dir, elev, dist?) -> { x, y, z }` convert (dir: the way the light travels, degrees
clockwise from +x; elev: degrees above the canvas, 90 = straight down).
- tools: a selected sun shows the circle it turns on (centred on the canvas centre) and its direction; dragging it
  with Shift held keeps it on that circle (turn only); the readout shows direction and elevation.
- ui: the light inspector shows Direction (0..360) and Elevation (1..89) sliders for a sun, which keep `dist`; the
  light options bar says in a few words how to turn a sun.

### Round 2 as built (notes from integration)

- **Project file.** Still `claycraft-file/1`. A paint entry may carry
  `baked: { v: 1, res, n, enc: 'deflate' | 'none', keys: [tx, ty, ...], sizes: [bytes per tile] | null, data: base64 }`
  (`js/io/baked.js` is the authority: half floats, predicted from the left and upper neighbours, one zlib stream per
  tile). `parse(text)` stays synchronous, but compressed baked paint is only in its result after `await p.finish()` or
  `await decodeAssets(p.assets)`; `parseFile(blob)` returns a complete project. `p.damaged` counts tiles that could
  not be read. About 19 KB a tile in the file. Limits: 32,768 tiles a project, 500 MB a file.
- **Game bundle.** Per paint item: baked particles first (one per `cell`, radius between cell / 2 and cell), then its
  live blobs as painted. `meta.json` `particles.baked` is the baked share of `particles.paint`.
- **paint.** Slices are about 3.5 ms (up to 7 ms when paint is laid faster than it bakes). Ordinary baking goes down
  to 75% of the limit; forced setting of wet blobs stops at 95%. A splatter droplet takes its colour where it lands.
  `advance(seconds)` also finishes any owed baking. Lowering `doc.paint.limit` bakes at once; undo restores the
  number, not the blobs.
- **render.** `js/render/baked.js` keeps one GPU copy of a field per item. Exact at `soft = 0`; with Soft above 0
  baked paint is an approximation (a blur), so baking changes the picture there.
- **tools.** `stroke` opts also take `touch`, `id` and `held`. Stretching a paint item with a side handle resamples
  its baked paint (`field.res` may drop during the drag). Browser test:
  `(await import('/claycraft/dev/tools-test.js?' + Date.now())).run()` on `?demo&manual&mods=tools`, in a window at
  least about 900 px wide (one check fails in a narrow pane).
- **ui.** New paint is Shift+N. `js/ui/calc.js` holds the pure sums (`node dev/ui-test.mjs`).
- Node tests: `field`, `paint`, `geom`, `io`, `tools`, `ui` (`node dev/<name>-test.mjs`).
- `cmd.separateMaterial(id, ids) -> newId`: the items `ids` that use material `id` get a copy of their own, in one
  step. The Material section offers it ("Make separate") whenever the material being edited is also used by items
  outside the selection. The Layers header has a sub-layer button (same as New paint, Shift+N).
- Export option type `'scale'`: a number between `min` and `max` (picture px per canvas px); `choices` are only presets.
  The dialog shows the presets plus Width and Height in px. Limits: 16384 px a side and 120 megapixels (`io/read.js`).
- Autosave (`io/autosave.js`): `manual` and `mods` switch it off; `fresh`, `demo`, `open` only choose what the page starts
  with and are removed from the address. Leaving the page writes a small "tail" to localStorage (document and changed
  live blobs) besides the full save; restore puts the tail on top of the full save it was made for.
- `cmd.addImport(label, { name, materials, items }) -> layerId`: new materials and a new layer of items in one step.
- A light selected in the list shows its gizmo in every tool and can be dragged there by its disc and handles (not its ring);
  only the Lights tool selects lights on the canvas.

## Round 3: lights (backlight, reach, spot, highlight size) and see-through materials

`js/core/doc.js` is the authority for the fields and their ranges. Old documents open unchanged and must look
exactly as before: every new field defaults to "as it was".

### Lights

```
light = { ..., type: 'point' | 'sun' | 'spot', x, y, z (may be negative), size, highlight: null | 0..1,
          range: null | px, tx, ty, cone, blend }
```
- **z below 0: a backlight.** The light is behind the clay. It lights no surface from the front (no diffuse, no
  highlight, no cast shadow on the front). What it gives is light coming THROUGH the clay: brightest where the
  clay is thin (edges, thin smears, runny paint) and fading with thickness, tinted by the clay's colour, scaled by
  the material's `sss` (subsurface; 0 = nothing comes through) and, for see-through materials, by how clear they
  are there. It still has position: a point backlight glows strongest in the clay right in front of it and falls
  off around it; a sun backlight is even. The canvas background is not lit by it. `z` is never between -1 and 1.
  `doc.sunAngles().elev` is negative for it and `sunPlace` takes a negative elevation.
- **range** (point and spot; ignored for a sun): `null` = only the falloff it has today. A number = the light has
  faded smoothly to nothing at that distance from the light, measured in 3D (canvas px), so a low light with a
  short range makes a pool. The fade is gentle (no visible ring) and the light keeps its strength near the middle.
- **spot**: sits at `(x, y, z)` and aims at `(tx, ty)` on the canvas plane. `cone` is the full angle of the beam
  in degrees; `blend` is the share of that angle taken by the soft edge (0 = a hard disc, 1 = soft all the way to
  the axis). Falloff with distance and `range` as for a point light. Shadows as for a point light.
- **size** is how soft the SHADOWS of the light are. **highlight** is the size of the highlights it makes,
  independent of the shadows: 0 = a pin point (as tight as the material's roughness allows), 1 = a broad soft
  sheen. `null` = automatic: exactly what the renderer did before this field existed.
- tools: every light type has its gizmo. Spot: the handle, a second handle at the target, and the footprint of
  the cone on the canvas. A light with a `range`: the circle on the canvas where it ends, with a handle to drag it.
  A backlight is drawn differently from a front light (so it is clear it is behind) and its label says so. A
  light whose handle is outside the view gets a marker at the edge of the view pointing to it. A light selected
  in the list shows its gizmo in every tool and can be dragged there.
- ui: type Point / Sun / Spot; Height goes negative ("behind"); sun Elevation -89..89; Reach with an Auto box;
  Shadow softness (`size`); Highlight size with an Auto box; spot: Target X, Target Y, Cone, Edge.

### See-through materials

```
material = { ..., clear: 0..1, density: 0..1, ior: 1..2.5 }      kinds gain 'glass'
```
- **clear** 0 = solid, exactly as before. Above 0 the material lets what is under it show through: the items
  and layers below it and the background, lit as they are, tinted by the material's (or the paint's) colour.
- **density**: how thickness closes it up. The clay's thickness at a pixel is its own height there. 0 = equally
  clear whatever the thickness; higher = thick parts turn opaque while thin parts (edges, flat smears, runny
  paint and its trails) stay clear. At `clear = 1, density = 0` it is clear glass everywhere; at `clear = 1,
  density = 1` only the thinnest film is clear. Colour deepens with thickness the same way (a thin film is a
  pale tint, a thick blob the full colour).
- **ior**: 1 = what is seen through it is not displaced. Above 1 the picture under it is bent by the surface
  slope and the thickness, as through a lens or a drop of water: magnified under a dome, displaced at edges.
- The surface itself keeps its highlights, coat and reflections (that is what makes it read as glass or water).
  A see-through item casts a lighter shadow, tinted by its colour. A backlight shines through it strongly.
- An opaque item above a see-through one still covers it. Several see-through things over each other must look
  plausible (order kept, each tinting what is below); exactness there is not required.
- Exports: lit picture as on screen. Albedo keeps the material's own colour; alpha of the lit picture on a
  transparent canvas is lower where clear clay lies over nothing.
- `cmd.editLight`: while a light is not a spot, its target `(tx, ty)` moves with it (the offset is kept).
- io: `importSVG(fileOrText, { fit }) -> Promise<{ items, materials, notes } | null>`; a dropped .svg is imported as shapes.
- See-through, as built (`render`): thickness is the item's own height; a layer's lift does not count, and an `add`
  piece counts only what stands out of the clay it is melted into. What gets through: `clear * exp(-(t / T)^1.5)`,
  `T = 2.5 / density^3.6` px. Two clear things on each other are exact; deeper stacks share a level (the buried ones
  only tint and dim). Each level of glass costs one more lit picture of the canvas (about 100 MB at 1280 x 720).
- Lights, as built: 12 lights at most. `highlight` does not change with the light's distance; a backlight takes
  `sss` and colour from the top material and passes through the whole stacked height.
- Lines are clay while they are drawn (`tools/draw.js`, free and straight line): the tube is put into the document as
  part of the gesture's one undo step (`T.step`) and remade as the stroke grows, paced by `app.frameMs` (what the last
  drawn frame cost, set by main.js) so the pointer never waits for the picture. Escape, or a stroke that comes to
  nothing, takes it away again with no undo step (`T.revert`). The outline preview shows only what the clay has not
  caught up with. A freehand stroke longer than 1200 cleaned points is fitted piece by piece while drawing and whole
  on release (the release can then move parts of it by a few screen px). Outlines are still previewed as outlines.
- Copy and paste: `cmd.copy()` takes the selected items (with their paint) or else the selected light; `cmd.paste()`
  puts items on top of the active layer, a light beside the copied one. Kept in memory only, not on the system clipboard.


## Round 4: palette, strokes, wavy edges, brush settings, per-stroke scatter, tiling textures

What the user asked for, in their words: build a palette in the colour picker; make a shape and give it a stroke,
simple and elegant; duplicate in place; "different kinds of outlines along the line, sine or noise with frequency
and magnitude"; "more granular control over the paint brush, how random and frequent, and scattered, for paint and
for splatter, add a little settings icon"; "an additional section for scatter on start, so maybe each brush stroke
keeps the same color, but each stroke gets some random assignments on start, two different sets of sliders"; "for
materials, in addition to the noise options, bring in a texture for tiling that can include normals".

The core, the geometry, the commands and the renderer's item walk are done (integrator). Agents: paint, interface,
render, file and export. There is no tools agent this round; the integrator makes the few tools changes.
`js/core/doc.js` is the authority for every field below: read its comments.

### Palette (interface)
- `doc.palette`: `['#rrggbb', ...]`, at most `PALETTE_MAX` (256). Kept with the picture, so it is saved, autosaved and
  undoable. Commands: `cmd.paletteAdd(color) -> index | -1`, `paletteRemove(index)`, `paletteMove(from, to)`,
  `paletteSet(colors, label)`.
- Every colour control (`colorInput` in `ui/controls.js`) gets its own colour popover in place of the browser's:
  a saturation/value square, a hue strip, a hex field, an eyedropper button where `window.EyeDropper` exists, and
  the palette as a grid of swatches. Click a swatch = use that colour. A plus button adds the current colour.
  Right-click (and Alt-click) removes one. Dragging a swatch onto another rearranges. A small "From materials"
  action adds every material colour. The callers of `colorInput` must not need to change.
- Dragging in the square is one undo step for whatever the control edits (as dragging a slider is today).

### Strokes (done in core, geom, render plan; interface and file agent use it)
- `item.stroke` on outline items: `null` or `{ width, material, color, height, below }` (`DEFAULT_STROKE`).
  `material ''` = the shape's own. A line of clay that follows the shape's own paths (closed), so the two cannot
  come apart: edit the nodes and the stroke follows.
- It is not a second item in the document. `doc.strokeItem(item)` gives it as a tube item (id `item.id + '~stroke'`,
  `owner`: the item's id; the same object while the item is the same object), `doc.drawnItems(layer)` gives a
  layer's items as drawn, strokes included, bottom first, and `doc.ownerId(id)` maps a stroke's id back.
  **Everything that draws or exports items walks `drawnItems(layer)`, not `layer.items`.** The renderer already does.
- `geom.itemBounds`, `itemCanvasBounds` and `hitItem` count a shape's stroke as part of the shape.
  `geom.itemPolygons(item)` is the fill only; `itemPolygons(doc.strokeItem(item))` is the stroke.
- `doc.usesMaterial(item, id)`: as its own material or its stroke's. Deleting a material sets strokes that used it
  back to `''`.
- Commands: `cmd.setStroke(patch | null, ids, { coalesce })`, `cmd.detachStroke(ids)` (the stroke becomes a line
  item of its own, selected), `cmd.setType('outline' | 'tube', ids)` (a shape becomes a line along its outline, or
  a line becomes a filled shape; the paths stay).
- Interface: for selected shapes, a Stroke section: on/off, Width, Material ("Same as shape" first), Colour (can be
  none), Height, Below, and "Separate" (detachStroke). For selected shapes and lines, one control that says what
  it is, Shape or Line, and switches (`setType`).

### Wavy edges (done in core and geom; interface)
- `item.edge` on outline and tube items: `{ kind: 'none' | 'sine' | 'noise', freq, amp, mirror, seed }`
  (`DEFAULT_EDGE`, `EDGE_KINDS`). freq = waves per 100 px, amp = px. The path stays clean; `geom.itemPolygons`
  returns the wavy outline, so rendering, hit tests, bounds and exports all follow. `geom.edgeKey(item)` is a text
  that changes when the edge would; `geom.hasEdge(item)`.
- Lines: the wave runs along the centre line, so both sides know where they are. sine: `mirror` false = the line
  snakes, true = it swells and thins. noise: false = each side its own noise, true = both the same.
  Shapes: the edge moves along its normal; a whole number of waves fits round each loop.
- `ui.shape.edge`: what new lines and new shapes start with (a cog in the line and outline tools' options; "For new" in a
  selected item's Edge section hands that item's edge on and keeps the two the same while it is ticked). `store.setUI` merges one level deep only, so
  set it whole: `S.setUI({ shape: { edge: { ...S.ui.shape.edge, amp: 6 } } })`.
- Interface: an Edge group for selected shapes and lines (and in New shapes, for lines): Kind (Clean, Sine, Noise),
  Frequency, Size, Mirror (lines only), and for noise a "New pattern" button (another seed). Frequency is best on a
  logarithmic slider (0.05 .. 50).

### Duplicate in place (done)
`cmd.duplicate()`, `duplicateSelection()`, `duplicateLight()` leave the copy exactly on the original, selected, and
switch to the Select tool. Paste still lands a little further on each time.

### Brush settings and per-stroke scatter (paint, interface)
- `brush.scatter` and `brush.grain` are gone. In their place two sets, every number 0..1:
  `brush.lay = { rate, spread, grain, stray, jitter }` for mode 'paint' and
  `brush.splat = { rate, reach, grain, size, tails, carry, jitter }` for mode 'splatter'
  (`DEFAULT_LAY`, `DEFAULT_SPLAT`; meanings in doc.js). `normalizeBrush` turns an old brush's scatter and grain into
  the spread / reach and the grain of both sets.
- **The defaults must paint exactly as before**: a brush that was `{ scatter: s, grain: g }` and is now
  `{ lay: { ...DEFAULT_LAY, spread: s, grain: g }, splat: { ...DEFAULT_SPLAT, reach: s, grain: g } }` lays the same
  blobs, bit for bit (same random numbers drawn in the same order). New numbers only change things away from
  their defaults.
- `brush.varyStart = { hue, sat, val, size }` (`DEFAULT_VARY_START`): picked once at random when a stroke begins and
  kept to its end: the whole stroke's colour is moved by up to that much (hue 1 = up to half the wheel either way,
  as in `vary`), and `size` scales the brush for that stroke (1 = anything from half to one and a half times).
  `brush.vary` still wanders the colour blob by blob within the stroke, now around the stroke's own colour. With
  all of varyStart 0 nothing changes and no extra random numbers are drawn.
- Interface: in the paint tool's options, a small settings (cog) icon button in place of "Scatter...". It opens one
  panel with four groups: Paint (the lay set), Splatter (the splat set), Colour along the stroke (vary: hue,
  saturation, value, frequency), Colour of each new stroke (varyStart: hue, saturation, value, and size). The button
  is lit while anything in it is away from its default; each group can be reset. `store.setUI` merges one level deep,
  so set `lay`, `splat`, `vary`, `varyStart` whole.

### Textures (render, interface, file agent)
- `material.texture`: `null` or `{ color, normal, height, size, rot, amount, tint, bump, flip }` (`DEFAULT_TEXTURE`).
  `color`, `normal`, `height` are ids in `store.assets` (pictures, decoded: `{ id, name, dataURL, w, h, bitmap }`), any
  of them may be null. `cmd.setTexture(materialId, patch | null, { coalesce })`. `doc.usedAssets(doc)` lists every
  picture a document needs (background, reference, textures): saving, autosave and reading use it.
- Meaning: the picture repeats over the canvas from the canvas origin, one tile `size` canvas px wide (and as tall
  as its own proportions make it), turned `rot` degrees. It lies in canvas space, like the material's noise: it does
  not move or turn with an item. `amount` 0..1 = how much the colour picture replaces the material's (or the
  item's) colour; `tint` = multiply by that colour instead. `bump` scales the normal picture; with no normal
  picture but a height picture, the bumps come from the height picture. `flip` = the normal picture has green
  pointing down. Normal pictures are tangent space, the usual blue kind.
- Render: every lit and colour view shows it, at any export size (the tiling is defined in canvas px, so it is
  as resolution independent as the rest). A picture can arrive after the document that names it (projects decode
  their pictures in the background): draw without it until then, and redraw when the store emits `assets`.
  A document without textures must render exactly as before.
- Interface: in the material section, a Texture group: three picture slots (Colour, Normal, Height), each with a
  small preview, a load button (png, jpg, webp) and a remove button; then Tile size, Turn, Amount, Tint, Bump,
  "Green down". Loading goes `store.addAsset(dataURL, name) -> id`, then `cmd.setTexture`.
- The textures the user will bring come from tileableart.com: colour, normal and height maps, PNG / JPG / WebP,
  256 to 8192 px, powers of two.

### Rules for this round
Edit only your own module's files and your `dev/` tests. Nothing is committed or pushed by agents. Testing in the
built-in browser: open your own tab on `http://127.0.0.1:8377/claycraft/index.html?manual&nocache` (the server is
running; do not start one), add `&demo` for a scene; the hidden pane throttles timers and animation, so drive
frames with `app.frame(dt)` and never wait on chained timeouts. Close your tab when done.

### Round 4 as built (notes from integration)
- New items made by the line tool are named "Line" (older ones keep "Tube"). In the interface a tube is a "line" and an
  outline item a "shape"; "Trace line edge" is the old Tube to outline; Type (Shape / Line) is `cmd.setType`.
- `cmd.separateMaterial` gives the strokes of those items the copy too.
- io: `io.readPicture(file) -> data URL` keeps a png / jpg / webp as it is unless a side is over 4096 px (then it is made
  smaller); textures are loaded through it. Surface maps has the option "Add the material textures". SVG import: a
  closed, solid, evenly scaled fill-and-stroke shape comes in as one shape with a linked stroke; `stats.strokes` counts
  those and `stats.loose` the strokes that had to stay lines of their own. `autosave.restore` resolves to
  `{ lost, damaged }` or `false`; autosave keeps each picture as its own record. Exported lights carry `highlight`,
  `range` and, for a spot, `target`, `cone`, `blend`.
- Game bundle `meta.json`: a stroke is a `tube` entry of its own with `owner`, next to its shape.
- Strokes on a wavy shape: `strokeItem(item).follow` is true, and geom/edge.js then snakes the stroke exactly as the
  shape's edge goes, at its own constant width. A sine line that snakes also keeps its width (its cross-sections turn
  with the wave; where that folds, the result goes through `unionLoops`).
- Paint: `lay.rate` / `splat.rate` also scale the first dab and the feeding while the brush is held still.
  `varyStart.size` applies to paint and splatter only; the brush ring cannot show a stroke's size in advance.
- Textures as built (`render/textures.js`): one layer of a texture array per picture, arrays of 256 .. 4096 px square,
  mipmaps and anisotropy; 8192 px pictures are halved; a 512 MB budget, past which all pictures are kept smaller
  (2048, then 1024) and then the last are left out, each with one console.warn. A height picture becomes a normal
  picture on upload when the material has no normal picture. Shapes, lines, strokes, live and baked paint and
  see-through materials are textured; a see-through piece buried under another of the same level is not. On paint,
  `amount` 1 without `tint` replaces the paint's own colours. The height view and export do not contain the bumps;
  `render.depth` does not scale them. Documents without textures run the old shaders and render byte for byte as
  before. Tests: `dev/render-texture-test.js` (`await X.all()` on `?manual&nocache&mods=render`),
  `dev/render-texture-look.js` (procedural cloth and stone: `await L.set('cloth')` gives asset ids).


## Round 5 (2026-12-26): a piece that does not take on the relief of what it lies on

The owner, looking at a character whose face, belly and body lie over buried arms, legs and joins: "claycraft's ability to
have shapes underneath affect shapes on top is cool in many instances, but here - it's causing all kinds of crazy lumps",
and then: "how to fix claycraft to render shapes on top of other shapes without depth carrying through as an option?"

- **`item.surface.follow`**, 0..1, default 1 (in `core/doc.js`, done; old files read as 1). Only an op `'over'` item uses it.
  1 = today, exactly: the piece rests on the clay below it in its layer and every bump of that clay shows in it.
  0 = the piece lies on a LEVELLED BED: inside its outline no ridge, step, crease or outline of anything buried under it
  is visible in the lit picture, in the height view or in the exported maps. The piece is still about as high as what it
  covers (it does not sink out of sight and does not jump up as a plateau), still covers what is under it, and its rim
  still meets the clay around it with the `fuse` fillet. Values between blend the two beds.
- **`layer.follow`**, 0..1, default 1 (done in the core): the same, for a whole layer on the layers below it.
- 'add' and 'subtract' items, tubes' strokes (they take their owner's value), paint and see-through pieces: `follow` is
  ignored unless the render agent finds it natural and safe; say what was done.
- A document where every `follow` is 1 must render byte for byte as before.
- Interface: one slider "Follow below" (0..100 %), right under Operation in the item's surface section, shown only when
  the operation is "On top"; multi-selection edits like the other surface sliders; one more in the Layer section. Titles
  in plain words ("How much the clay underneath shows through this piece. 100 %: every bump. 0 %: it lies on a smooth bed").
- Export (`io`): game bundle `meta.json` and anything else that lists `surface` or a layer's `fuse` carries `follow` too.

## Round 6 (2026-12-27): groups, points of several shapes at once, shape arithmetic

The owner: "can i boolean shapes? if not, can you add that? In new paint sub layer - the tooltip should just say 'new paint sub
layer'. Can i group things? I'd like to be able to make groups, inside the layers, so i can move things together. I also want to
be able to multi edit points on shapes - not sure what the best way would be for that - maybe - right now when i double click a
shape it puts me in edit mode - maybe i click another shape, i see both points, if i drag select, it should only select points -
not add objects to the selection."

The integrator has done core (`js/core/doc.js`, `store.js`, `commands.js`, test `dev/group-test.mjs`). Read those: they are the authority.

### Data (done)
- `item.group`: `''` or the id of one of its layer's groups. `layer.groups: [{ id, name }]`. Items stay in the layer's one flat
  `items` list; the renderer and the file formats need to know nothing. A group lives in one layer, there are no groups in groups.
- `doc.tidyGroups(layer)` runs on every `store.update` (through `normalizeDoc`): members of a group always lie next to each
  other, every group with members has its entry, entries without members go. So never rely on an empty group existing.
- Helpers in doc.js: `findGroup(doc, id) -> { group, layer, items }`, `withGroups(doc, ids)` (the ids plus every other member of
  their groups; the last id stays last, so the primary stays the primary), `layerRows(layer)` (what the panel lists, bottom first:
  `[{ group: meta | null, items }]`).
- `store.ui.nodes` is now `[{ item, path, node }]`: picked points of ANY selected item. `store.selectNodes(nodes)` fills in the
  primary's id where `item` is missing (old callers keep working) and drops points of items that are not selected.
  `store.select(ids, { keepNodes: true })` keeps the picked points of items that stay selected (a plain select still clears them).

### Commands (done)
`group(ids?) -> id | null` (one layer only; says so in the status line otherwise), `ungroup(ids?) -> count`,
`editGroup(gid, label, fn)` (rename), `selectGroup(gid, opts)`, `moveGroup(gid, layerId, index)`,
`moveItem(id, layerId, index, group = '')` (4th argument: the group it joins, `''` = none: **the panel must now pass it**),
`arrange(dir)` (a wholly selected group moves as one thing; some members move only inside their group),
`duplicateSelection`, `copy`/`paste`, `duplicateLayer`, `mergeDown`, `deleteSelection` all keep groups right
(a group copied whole becomes a new group; a copy of some members joins the group in the same layer, has none elsewhere),
`deleteNodes()` (points of every item, one undo step),
`boolean(op, ids?) -> kept id | null`: `op` is `'unite' | 'subtract' | 'intersect' | 'exclude'`; it calls
`app.geom.booleanItems(items, op)` with the items bottom-most first, gives the result to the bottom-most one (which keeps its
place, name, material, surface, stroke; a line becomes a shape) and deletes the others. One undo step, status line when it cannot.

### GEOM (`js/geom/*`, new test `dev/bool-test.mjs`)
`booleanItems(items, op) -> paths | [] | null`, exported from `js/geom/path.js` like the rest (so it is `app.geom.booleanItems`).
- `items`: document items of type `outline` (paths closed, several paths filled even-odd: holes) or `tube` (its drawn outline:
  width, per-node `w`, caps, as `tubeToOutline` makes it), each with its own `x, y, rot, scale`. Use `doc.toCanvas`/`toLocal`.
  A wavy `edge` and an attached `stroke` are ignored: the arithmetic is done on the paths as their nodes define them.
- `unite`: covered by any. `subtract`: items[0] minus all the others. `intersect`: covered by all. `exclude`: covered by an odd number.
- Returns closed paths **in the local space of items[0]**, right under an even-odd fill (outer loops and their holes, nothing
  overlapping), each `{ closed: true, nodes: [newNode...] }`. `[]` when nothing is left; `null` when it cannot be worked out.
- The curves must survive: a stretch of the result that runs along an original curve IS that curve (split where others cross
  it), not a row of short straight pieces. New corners where two outlines cross are corner nodes (`c: 1`). The edge of the result
  lies within 0.05 px of the true edge, and the node count stays near the originals' (two circles of 4 nodes unite into about 8).
  `js/io/svg.js` already traces a union back onto its curves (`retrace`), and `js/geom/union.js` finds the crossings: build on them.
- Hard cases that must work: shapes that only touch, shared edges (two squares side by side), one inside the other, identical
  shapes, a shape with holes, more than two items, a self-crossing outline, slivers (drop pieces under about half a square px).
- Fast: two shapes of 200 nodes each well under 50 ms.
- The test compares areas with a brute-force count on many random pairs (rotated, scaled, with holes, lines of varying width)
  and measures how far the result's edge is from the true one.

### TOOLS (`js/tools/*`)
1. **Points of several shapes.** The node tool works on every selected item that has paths, is visible and not locked ("the
   set"), not only on the primary. All their points are drawn. `ui.nodes` entries carry `item`.
   - Click a point: it alone is picked (Shift: toggled). Its handles show as now. Drag a picked point: every picked point of
     every item moves with it (the same movement on the canvas, each converted into its own item's space), one undo step.
   - Click the body of a shape that is NOT in the set: it joins the set (`store.select([id], { add: true, keepNodes: true })`)
     and so shows its points. Shift+click the body of one that is in the set: it leaves the set (never the last one).
     A grouped shape joins by itself, not with its group.
   - Drag starting on empty canvas, or on a body away from any point, handle or curve: a marquee that picks **points only**, of the
     set's items; it never changes `ui.selection`. Shift adds to the picked points.
   - Click on empty canvas: no point is picked any more; the set stays.
   - Everything the tool did for one item works for each of them: handles, curve dragging, adding a point on a curve, width
     handles of lines, arrow keys (move every picked point), Delete (already `cmd.deleteNodes`), Escape as now.
   - Double-click with the select tool still starts point editing: with the selection as it then is (a group: all its shapes).
   - It must stay quick with 50 shapes and 2000 points in the set (do not test or draw what is off the screen).
2. **Groups in the select tool.** A click on a member selects its whole group (`doc.withGroups`); Shift+click adds or removes the
   whole group; Ctrl (Cmd) + click picks that one piece only. A marquee takes the whole group of anything it catches; with Ctrl
   only the pieces. Moving, turning and sizing a group is the multi-selection you already have. Alt-drag copies use
   `cmd.duplicateSelection`, which makes the copy a group of its own.

### UI (`js/ui/*`, `css/ui.css`)
1. The tooltip of the paint sub-layer button is exactly `New paint sub layer`.
2. **Layers panel.** `doc.layerRows(layer)`: a group is a row of its own with its members indented under it. The group row: a
   caret to fold it (the panel's own memory, not saved, not an undo step), its name (double-click to rename, `cmd.editGroup`),
   eye and lock for all members at once (`cmd.editItems`; show a mixed state), click = `cmd.selectGroup` (Shift adds), drag to
   reorder or to another layer (`cmd.moveGroup`), and it is marked when all its members are selected. A member row behaves as an
   item row does now and selects that piece alone. Dragging an item into a group, out of one, or between members passes the right
   4th argument to `cmd.moveItem`.
3. **Group / Ungroup**: buttons where the other item actions are, Ctrl+G and Ctrl+Shift+G (prevent the browser's own), greyed when
   they would do nothing.
4. **Shape arithmetic**: four buttons with icons, Unite, Subtract, Intersect, Exclude, where two or more shapes or lines are
   selected (greyed otherwise), calling `cmd.boolean(op)`. Tooltips in plain words, e.g. Subtract: "Cut the upper shapes out of
   the bottom one". The existing Operation control (On top / Merge / Cut) stays: that one is live and can be undone by changing
   it back; these four make one new outline.
5. Everything that reads `ui.nodes` (`actions.js` setNodeKind, simplify...; `bars.js`) works on points of several items.

### For all three
- The page is in use: never leave a module unloadable. Build beside, swap in when it loads. `node --check` does NOT catch a name
  declared twice in a module: parse with `node --experimental-vm-modules -e "new (require('vm').SourceTextModule)(require('fs').readFileSync(f,'utf8'))"` or load the page.
- Test in your own tab of the browser pane at `http://127.0.0.1:8377/claycraft/index.html?manual&nocache` (the dev server is
  running: do not start or stop one), with the test hooks (`app.tools.stroke`, `app.tools.click`, `app.cmd`, `app.frame(dt)`);
  reset the viewport and close the tab at the end. Keep the node tests passing (`dev/*.mjs`, including `dev/group-test.mjs`).
- Only your own files. Something you need in another module: say it under "Changes wanted", do not edit it. No git commands that
  change anything. Until GEOM delivers, `cmd.boolean` answers "Shape arithmetic is not there yet."

### Round 6 addition (2026-12-27): "Follow below" at 0 means nothing below shapes the piece

Owner: "follow below is not working 100 percent - if follow below is at 0 - it shouldn't be affected by anything below it".
Before, 0 meant the levelled skin and dome of round 5, which still carried the broad lie of what was under the piece (a bar under half of a disc showed as a slope and two lumps at the rim), and the fillet still crept onto the clay below.

- `bed.js` now also works out ONE flat height for a piece: the highest clay that its outline passes over (channel g of the bed; r is the skin and dome as before). A layer has one such height for each of its pieces that lie apart (`FLOOD`), so a piece on bare ground does not float as high as one that lies on something.
- The slider: 1 the relief below, .5 the skin and dome (what 0 was), 0 the flat height, right up to the outline. In between they mix (`level()` in `shaders.js`).
- The fillet where the piece meets what it rests on fades over the lower half of the slider (`STIFF`): none at 0.
- Clay that is higher than the outline's highest point and wholly inside the piece is buried under it, not shown. Files saved with follow 0 look flatter than before; with follow .5 they would look as they did.
- (same day, later) A piece with follow below 1 does not follow the LAYERS below either. Before, the piece was levelled only against the clay of its own layer, and its layer then draped over the layers under it (a shoe at 0 in one layer still showed the dent of a microphone in the layer below). `stage.js` draws the layer's pieces with follow below 1 into a mask (`STIFFMASK`: distance inside, follow), the layer gets a bed where those pieces are, and `STACK` takes the least of the layer's follow and the piece's (`gF`).

## Typed numbers past the slider (2026-12-27)

The user: "i want to be able to type in a number and have it go above or below what the slider can do and i want that value to stick".

- `core/doc.js` exports `LIMITS`: the hard limits of what the document keeps, `[lowest, highest]` per kind of value. `normalizeDoc` uses it, and so does the
  interface (`ui/controls.js`: `typed(kind)` gives `{ lo, hi }` to spread into a slider's options). One table, so a typed value is never taken and then cut
  back when the file is opened again. A slider's `min`/`max` stay the useful range; its number box takes anything inside the hard limits.
- Wider than the slider: height, bevel (0 to 2000), fuse (0 to 400), soft (0 to 240), layer lift (0 to 2000), line width (0.1 to 2000), edge frequency and size,
  lumps / fingerprints / grain / mottle (0 to 4), detail size (0.02 to 50), refraction (1 to 4), texture tile size and bump (-20 to 20), light power, shadow
  softness and reach, exposure, ambient power, bounce (0 to 4), depth (0.01 to 20), picture grain (0 to 4).
- Round takes -1 to 2 (above 1 the edge bulges, below 0 it is scooped out).
- Not widened, on purpose: fractions with no meaning outside 0..1 (follow, clear, density, opacities, the brush's shares); occlusion, shadows and ground
  shadow (tried up to 3: the light goes negative and the picture breaks); rough above 1 (still chalk); a spot's cone; everything of the brush and the drips.
- Checked in the page at each new end (the wombat file, 149 pieces): no GL error, nothing blank. Very wide fuse or soft on many pieces at once takes seconds
  to rebuild (all 149 at fuse 400: 3.5 s).
- Later the same day ("i can't change material values"): shine takes 0 to 4, coat and subsurface 0 to 2. The stage's material buffer `Mt` went from rgba8 to
  rgba16f for it (8 bits cut them off at 1).

## Transforming picked points (2026-12-27)

The user: "i need to be able to transform points together when they're selected".

- `tools/node.js`: two or more picked points (of any items in the set) get a box round them, 12 screen px clear: square handles scale (corners) and stretch
  (sides) from the opposite side (Alt: from the middle; Shift: both ways alike), the round knob above turns them round the middle (Shift: 15 degree steps).
  The sums are done on the canvas, so points of items with different rotation or scale move as one; each point's curve handles are carried through the same
  map. Tube widths are left alone. A point or a curve handle under the pointer wins over a box handle, a box handle over a curve.
- `core/store.js`: an undo step remembers the picked points and gives them back (those that still exist), where it used to clear them.

- Rough takes -1 to 1 ("i want negative roughness - my highlights are still too soft"). Below 0 the LIGHT shader narrows every highlight by `shp` = 1 + 0.72 rough
  (0.28 at -1; 0.08 was tried and left highlights thinner than a pixel): the material's own width, what the bend of the surface adds, what the light's size or highlight size adds, and the coat's highlight.
  The peak rises by 1 / sqrt(shp), so a tighter highlight does not look dimmer.

## Dotted seams on sheer edges (2026-12-27)

Seen on the user's rabbit file: where one piece stands on another with a sheer step, a slanted edge showed a dotted light line, because
the 3 x 3 slope differs from texel to texel along the staircase and a tight highlight lit every other one. Two changes in `render/shaders.js`:
- NORMAL: above a slope of `CLIFF_LO` (2 px per px) the slope goes over to a 5 x 5 neighbourhood (fully at `CLIFF_HI`, 6). Gentler
  surfaces and creases are computed as before.
- LIGHT: highlights (material and coat) fade out on walls whose normal has z between `WALL_HI` (0.42) and `WALL_LO` (0.31), that is
  on steps steeper than about 6 to 20 px per px, which are one texel wide and seen edge-on.
