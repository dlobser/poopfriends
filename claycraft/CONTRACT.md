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
  mode, overlays, brush: { mode, size, flow, scatter, grain, color, drip, vary: { hue, sat, val, freq },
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

