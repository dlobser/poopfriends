# Card Shop (`poocards/`): the contract

A greeting card maker for poopfriends.com. The owner's words (2026-12-31):

> Let's make a poop friends greeting card creator. Choose your characters, their pose, their placement on screen, their background (or
> no background) various poop shapes (including poo painting by hand or auto poo paint), Text on the front, and text on the inside in
> various fonts - you can borrow things from our other project - theaibookgenerator.com - you should be able to specify the size and
> prepare to print on a printer that can handle double or single sided prints. Come up with lots of premade templates.

And the same day, a little later:

> the greeting card should be printable but also sharable like the short videos are - the greeting card will float in the air in 3d -
> then when you click it - it opens and plays sounds.

Name on the page: **Card Shop** ("Say it with poop."). The site is a satirical, good-natured toilet-humour arcade in modelling clay:
cute, rude, never cruel. No real brands, no real people, nothing copied from an existing card company. Plain static files, ES
modules, no build step, no server; it must work on a phone, a tablet and a desktop, with touch, mouse and keyboard.

## 0. What it is made from

- **The friends, props, poop shapes and sets** are the Studio's (`poostudio/js/figure` new cast, `poostudio/js/art`, `poostudio/js/render`).
  Card Shop gets its **own copies** under `poocards/js/` (house rule: a game never imports another game's modules, because the site
  caches files and the two would drift apart). Never edit anything in `poostudio/`.
- **Poo painting** is Poopainter's engine (`poopainter/js/render`, `sim`, `tools`, `core`), again as its own copy under
  `poocards/js/paint/engine/`. Never edit anything in `poopainter/`.
- **Fonts, print method and print wording** follow the owner's other project, The AI Book Generator
  (`C:\_Main\projects\web\Novel\src\kids\`: `fonts.js`, `layout.js`, `model.js`, read only). Its thirty font families are in our
  catalog; fonts come from Google Fonts links at run time with a fallback each. Its home-printing method is the browser's own print
  with `@page` and manual duplex ("fronts only", "backs only", "reverse backs", "flip on long or short edge").
- **The look of the interface** is the site's clay menu kit: `/menu/clay-ui.css`, `/menu/clay-ui.js` (read `/menu/CLAY-UI.md`; classes
  `pf-*`), with `window.pfClay.home()` at the left end of the top bar. The page includes `/menu/inapp.js`.

## 1. Files and who owns them

| Module | Files | Builder |
|---|---|---|
| core | `CONTRACT.md`, `js/core/catalog.js`, `js/core/model.js`, `dev/browser.mjs` | main session (read only for everybody else; ask for a change in your report, or add what you need in your own module) |
| STUDIO | `js/studio/**`, `js/figure/**`, `js/art/**` (copies), `dev/studio.html`, `dev/studio-test.mjs` | builder 1 |
| PICTURE | `js/picture/**`, `dev/picture.html`, `dev/picture-test.mjs` | builder 2 |
| PAINT | `js/paint/**`, `css/paint.css`, `dev/paint.html`, `dev/paint-test.mjs` | builder 3 |
| PRINT | `js/print/**`, `css/print.css`, `vendor/**`, `dev/print.html`, `dev/print-test.mjs` | builder 4 |
| TEMPLATES and IO | `js/templates/**`, `js/io/**`, `dev/templates-test.mjs`, `dev/io-test.mjs` | builder 5 |
| EDITOR | `index.html`, `css/app.css`, `js/main.js`, `js/ui/**`, `dev/page-test.mjs` | builder 6 |
| VIEW | `js/view/**`, `css/view.css`, `dev/view.html`, `dev/view-test.mjs` | builder 7 |

Each builder writes only its own files. Where a module needs another that is not built yet, it codes against the interface below
and tests with a small stand-in of its own in `dev/`. The main session joins the modules and fixes the seams.

## 2. A card (`js/core/model.js`, `js/core/catalog.js`: read both before anything else)

```js
card = { v: 1, id, name, made, changed, from?,           // from: the template it began as
  sound,                                                  // a SOUNDS id: what it plays when it is opened (section 3.7)
  size: { id, unit: 'in' | 'mm', w, h, fold: 'side' | 'top' | 'none' },   // w, h: the folded card as you hold it
  faces: { front: Face, inL: Face, inR: Face, back: Face } }             // a flat card (fold 'none') uses front and back only
Face = { bg: { id, colors: ['#rrggbb', ...], seed }, items: [Item, ...] }  // items in drawing order: the last is on top
```

**Where things are.** `x`, `y` are fractions of the face (0..1 across, 0..1 down), so a card keeps its layout at any size. Sizes
are in **units**: 1000 units = the short side of the face. Drawn `w x h` pixels, `U = min(w, h) / 1000` pixels per unit.

| Item | Fields beyond `id, x, y, rot (degrees clockwise), al (0..1)` |
|---|---|
| `t: 'fig'` a friend | `who` (CAST id), `pose`, `pt` (seconds into the pose; `null` = its best moment), `mood`, `turn` (-1 back to us, 0 side-on, 1 facing us), `flip` (false: faces right), `mess` 0..1, `shadow` (a soft ground shadow under the feet), `k`. `(x, y)` is the **point between the feet**. One world unit of the figure is drawn `k` units big, so a friend is about `171 * CAST[who].size * k` units tall. |
| `t: 'stk'` a sticker | `s` (a `STICKERS` key), `tint` (`'#rrggbb'` or null), `flip`, `k`. `(x, y)` is the bottom middle for `anchor: 'foot'` stickers, the middle otherwise. It is about `STICKERS[s].size * k` units tall. |
| (the same, since 2027-01-01) | `face`: for the poops of `STICKERS` that have a `face` of their own: one of `FACES` (`'happy'`, `'laugh'`, ... `'none'`), or null for the one it comes with. Old cards have none and look as they did |
| `t: 'pic'` a picture of the maker's own | `key` (`'own.<hash>'` in `io.own`), `name`, `w`, `h` (its shape), `flip`, `k`. `(x, y)` is the middle; its long side is `PIC_SIZE * k` units. It is drawn flat, with no shadow. It can **not** travel in a link (`ownPics(card)` counts them) |
| `t: 'txt'` lettering | `text` (line breaks are `\n`), `font`, `weight`, `size` (letter size in units), `color`, `outline: { c, w }` (w in ems, 0..0.4) or null, `shadow`, `align`, `lh` (line height), `ls` (letter spacing in ems), `wrap` (width in units to wrap at; 0 = only at `\n`), `caps`, `arc` (degrees the line bends: positive arches up like a rainbow, 0 straight), `box` (`TEXT_BOXES`: a shape drawn behind the words and sized to them), `boxColor`, `tail: { x, y }` (face fractions the tail of a `say`/`think`/`shout` bubble points at) or null. `(x, y)` is the middle of the block of words. |
| `t: 'pnt'` poo paint | covers the whole face; not movable. `key` (an image in the image store) or `auto: { kind, seed, color, text }` (painted by the PAINT module when first needed, then kept under a key derived from it). At most one per face; where it is in `items` decides whether friends stand in front of it. |

`normalize(raw)` makes anything into a valid card and never throws; every module may assume cards it is handed went through it.

## 3. Interfaces

All modules are ES modules with named exports. Factories take what they need as arguments; nothing reaches for `window`, the DOM
outside its own host element, the address bar or storage unless this file says so.

### 3.1 STUDIO (`js/studio/index.js`): the clay, as pictures

```js
createStudio({ onload }) -> studio          // onload(): something that was asked for has arrived (the editor redraws)
studio.ready -> Promise                     // the figures are up and the first sprite can be asked for
studio.ok -> boolean                        // false: no WebGL2; every call below then answers null and the page says so
Sprite = { img: canvas | ImageBitmap, ax, ay, ppu }   // (ax, ay): the anchor in img pixels; ppu: img pixels per world unit
studio.figure(spec, ppu) -> Promise<Sprite>           // spec = { who, pose, pt, mood, turn, flip, mess }
studio.figureNow(spec, ppu) -> Sprite | null          // what is in the cache now (a coarser one is better than none); starts the load
studio.sticker(s, tint, ppu, face) -> Promise<Sprite>, studio.stickerNow(s, tint, ppu, face), studio.faceBox(s) /* where its face is */   // clay stickers only (not 'cut.*')
studio.scene(id, w, h) -> Promise<canvas>, studio.sceneNow(id, w, h)               // 'scene.forest' etc. as an opaque picture w x h px
studio.poseTime(pose) -> seconds            // the moment used when item.pt is null
studio.box(spec) -> { w, h, ax, ay }        // a figure's size and anchor in world units (for handles before the sprite is there)
studio.stickerBox(s) -> { w, h, ax, ay }
```
- Figures come from `figures.still(id, pose, t, s, extra)` (transparent, lit). Its picture is capped at about 1232 x 976 px: ask for
  what is wanted, hand back what was made and say its real `ppu`; the caller scales. Round `ppu` to a few steps (so dragging a size
  handle does not render a new sprite per pixel) and keep a cache with a memory limit. A blink must never be caught (see the
  Studio scout's note: with t under about 0.11 the eyes can be shut).
- Clay stickers are wanted **lit and transparent** at up to print size. `art.icons` are lit but 96 px; `art.atlas.albedo` is unlit.
  The way: `createDarkroom()`, `solid()`, `thingOf()` in the Studio's `art/clay.js` and `art/things.js` (`iconPlan` in
  `art/index.js` is a worked example). Prove the edges are clean on a white AND a dark ground.
- Scenes: the Studio's renderer with no figures (`createRenderer`, `art.backdrop(theme, { w, h })`, `VIEW.w/h` set to the shape).
  They are soft at print size; that is accepted. Render at a sensible size and let the caller stretch.
- Everything is rendered one at a time, off the main path (do not freeze dragging for long: yield between sprites).
- `dev/studio.html`: a sheet of all nine friends in a dozen poses on white and on dark, every sticker with and without a tint, every
  scene at 5:7 and 7:5.

### 3.2 PICTURE (`js/picture/index.js`): a face as pixels, in plain 2D

```js
createPicture({ studio, images, paint }) -> picture
picture.draw(ctx, card, faceId, { w, h, guides, hide, onload }) -> { pending }
    // draws the face NOW into ctx (0,0,w,h) with whatever is loaded; what is missing is left out and asked for; onload() when it
    // arrives. guides: { safe: inches | 0, fold: bool } draws the editor's helpers. hide: ids not to draw (text being edited).
picture.ready(card, faceId, { w, h }) -> Promise      // everything this face needs at this size is loaded (fonts too)
picture.render(card, faceId, w, h, { bare }) -> Promise<canvas>   // ready + draw into a new canvas; bare: no backdrop (transparent)
picture.bounds(card, faceId, item, { w, h }) -> { cx, cy, w, h, rot } | null   // its box in pixels, for handles and hit tests
picture.hit(card, faceId, px, py, { w, h }) -> item | null                     // topmost thing under a point; never a 'pnt'
picture.swatch(bg, w, h) -> canvas          // a backdrop alone, for the picker
picture.cut(s, tint, px) -> canvas          // a 'cut.*' sticker alone, for the picker
loadFont(name, weight) -> Promise, fontStack(name) -> css font-family     // js/picture/fonts.js
```
- Order on a face: backdrop, then `items` first to last. `images.now(key)` gives a paint layer's picture (or null and it loads);
  an `auto` paint layer is asked of `paint.auto(auto, { w, h })` once and cached.
- Every backdrop in `BACKDROPS` (except `scene.*`, which come from `studio.sceneNow`) and every `cut.*` sticker in `STICKERS` is
  drawn here as flat, cheerful paper cut-out art with a hand-cut wobble: resolution independent, sharp at 300 dpi, seeded by
  `bg.seed` so a pattern is the same every time. They must look made by the same hand as the clay interface (its palette is in
  the catalog), not like clip art.
- Lettering: real wrapping, alignment, line height, letter spacing, capitals, outline, soft shadow, bending along an arc, and the
  `box` shapes (speech, thought and shout bubbles with a tail to `tail`, a plate, a ribbon, a burst, a strip). A font that has not
  loaded draws in its fallback and is asked for. Words must never be cut off by their own box.
- A friend's `shadow` is a soft flat ellipse under the feet. `mess` is passed to the Studio.
- `dev/picture.html`: every backdrop, every cut-out, every font, a sheet of lettering options, and three whole made-up cards at
  5.5 x 8.5 in, 300 dpi.

### 3.3 PAINT (`js/paint/index.js`): poo painting by hand and by itself

```js
createPaint({ images }) -> paint
paint.ok -> boolean                                   // WebGL2 and float targets
paint.AUTOS -> [{ id, name, needsText, hint }]        // the kinds of automatic painting
paint.auto({ kind, seed, color, text }, { w, h }) -> Promise<canvas>     // transparent, the face's shape, the same for the same input
paint.edit({ aspect, under, existing, title }) -> Promise<canvas | null>
    // Opens paint mode over the whole window: the face (under: a picture of everything else on it, shown beneath) with Poopainter's
    // paint on top, and its own tool bar. Resolves with the finished transparent picture on Done, null on Cancel.
    // existing: the picture painted before; it is shown beneath the new paint and is part of the result unless cleared.
```
- The engine is Poopainter's: copy `render`, `sim`, `tools`, `core` and write a small host in place of its `main.js` (the scout found
  `init(app)` is dependency-injected; `dev/render-harness.html` runs the renderer alone). Room `table` (nothing drips), surface
  `clear`, export with `renderer.exportImage({ transparent: true })` after a `render`.
- Paint mode tools, few and big: squirt (tube), spray, pellets, fling, drip, the swirl stamp; a finger to smear; a wipe; undo; clear;
  size; thickness (consistency); colour from `POO_COLORS` plus corn and sparkle. Then **Auto**: pick a kind and it paints itself
  while you watch (and can be painted over). Done and Cancel are always in reach on a phone held upright.
- Automatic kinds, at least: a swirl pile, a heart, a ring or wreath, a border round the edge, a splatter, a smear across, a star,
  a happy face, footprints, a rainbow of poo colours, the words given (`needsText`: lettered in poo, from the centre-line glyphs in
  Poopainter's `ui/lettering.js`), scribble and a balloon. Build them from points to particles to `renderer.bake` (the harness's
  `tube`, `blob`, `spray`, `curve` helpers are the starting point). `paint.auto` runs with no window on screen.
- Size the paint document from the face's shape: about 1.6 megapixels on a phone, up to about 3.7 on a desktop. Stop the frame loop
  when nothing moves. One GL context, released when paint mode closes.
- No sound, no flies, no gas. Without WebGL2, `paint.ok` is false and the editor hides the door.

### 3.4 PRINT (`js/print/index.js`, pure part in `js/print/layout.js`)

```js
plan(card, opts) -> { paper: { w, h } /* inches, as fed: portrait */, sheets: [Side, ...], steps: [text, ...], warnings: [text, ...] }
    // opts = { paper: PAPERS id, method: 'duplex' | 'manual' | 'single', flip: 'long' | 'short', edge: 'margin' | 'bleed',
    //          marks: bool, copies, reverseBacks: bool }
    // Side = { name: 'Outside' | 'Inside' | 'Sheet', landscape: bool, places: [{ face, x, y, w, h, rot: 0 | 180 }] /* inches on
    //          the sheet as it comes out */, folds: [{ x1, y1, x2, y2 }], cuts: [...] }
methods(card, paper) -> [{ id, name, why }]           // which ways of printing this card on this paper are possible
createPrint({ render /* (card, faceId, w, h) -> Promise<canvas> */ }) -> print
print.open(card, host) -> closes itself              // the print panel: choices, a picture of each sheet side, the steps, the buttons
print.pdf(card, opts) -> Promise<Blob>, print.pngs(card, opts) -> Promise<[{ name, blob }]>, print.print(card, opts) -> Promise
```
- **Ways to print.** `duplex`: the printer turns the sheet itself (one job, two pages; flip on the long or the short edge is a
  choice, with the test below to find out). `manual`: one side, then the owner puts the sheets back and prints the other ("Outside
  only", "Inside only", "reverse the order of the second side", and the book generator's wording for which way up). `single`: a
  printer that will only ever print one side: where the card is at most a quarter of the paper, **all four faces on one side,
  folded twice** (the inside pair upside-down); otherwise the outside alone (the inside stays blank to write in) or outside and
  inside as two sheets to glue back to back: offer both. A flat card: front, and back if it has anything on it.
- The folded card laid open is placed in the middle of the paper. Where it is smaller than the paper: crop marks at its corners
  (outside the art) and a hint of which to cut first. Fold marks: small ticks at the ends of the fold, outside the art where there
  is room. `edge: 'margin'` keeps 0.25 in of every face clear of the paper's edge by scaling the art a little when the card
  reaches the edge of the paper (home printers cannot print the outer 0.2 in or so) and says so; `'bleed'` prints edge to edge.
- **Get the geometry provably right.** `layout.js` is pure and tested in node by folding the paper in code: for every size, paper,
  method and flip, turning the sheet over the way that printer does must leave front backed by inside-left, back backed by
  inside-right, all four the right way up when the card is folded and opened (and for the four-on-one-side way, after both folds).
  Write the test first.
- The pictures: `render(card, faceId, w, h)` at 300 dpi (200 on a phone, or when a face would pass 16 megapixels in all).
  Printing: an off-screen iframe with `@page { size: ...; margin: 0 }`, one sheet side per page, pictures as blob URLs, wait for
  them, then `print()` (the book generator's `DesignPrint.jsx:77` and `layout.js` do this). PDF: vendor jsPDF's browser build
  (copy `C:\_Main\projects\web\Novel\node_modules\jspdf\dist\jspdf.umd.min.js` and its licence into `vendor/`), JPEG pages.
  PNG: each face alone, and each sheet side.
- **A test sheet**: one page, both sides, with arrows, "this way up" and a letter in each quarter, that tells the owner in one print
  whether their printer flips on the long or the short edge and which way to put paper back in. Offer it before the first print.
- The panel says, in plain words and in order, what to choose in the printer's own dialog ("Scale 100% / Actual size", "Margins:
  none", "Background graphics: on", paper size, landscape or upright, two-sided and which edge) and what to do with the paper
  afterwards (cut, score, fold). It remembers the owner's choices (localStorage `poocards.print`).

### 3.5 TEMPLATES and IO

```js
// js/templates/index.js
TEMPLATES -> [{ id, name, occasion (OCCASIONS id), tags: [..], build() -> card-shaped object }]   // normalize() makes it a card
fromTemplate(id, sizeId) -> card            // a fresh card (new ids) at the size asked for
SAYINGS -> { [occasion]: [{ front, inside }, ...] }      // words to offer when somebody is stuck
// js/io/index.js
createIO() -> io
io.images.put(canvas | blob) -> Promise<key>, .get(key) -> Promise<canvas | ImageBitmap | null>, .now(key) -> the same or null (and it loads; io.images.onload), .remove(key)
io.own.add(file) -> Promise<{ key, name, w, h, added, listed }>, .list(), .get(key), .blob(key), .unlist(key)   // js/io/own.js: the maker's own pictures, in a database of their own ('poocards-own'); io.images.get('own...') finds them too
io.cards.list() -> Promise<[{ id, name, changed, thumb }]>, .load(id), .save(card, thumbCanvas), .remove(id), .last() / .setLast(id)
io.file.save(card) -> Promise<Blob>         // one '.poocard' file (JSON, painted pictures inside as data URLs)
io.file.open(file) -> Promise<card>
await io.link.pack(card, { pictures }) -> string, await io.link.unpack(string) -> card | null    // both are async (as built). For the address bar;
                                                // hand paint travels only as a small picture, when the viewer asks for it (viewer.link); auto paint always does
createHistory(limit) -> { push(card), undo() -> card | null, redo() -> card | null, canUndo, canRedo, clear() }
```
- **At least sixty templates**, spread over every occasion in `OCCASIONS`, the usual ones (birthday, thank you, love, get well,
  well done, sorry) getting the most. Each is a whole card: a front with friends in poses that carry the joke, a backdrop, stickers,
  sometimes an `auto` paint layer, lettering in a font that suits it, **and an inside** (inside-right carries the punchline or the
  greeting; inside-left is often bare or has a small picture), and a small "made at poopfriends.com" line with a tiny pile on the
  back. The humour is the site's: puns about poop, farts and toilets, warm underneath. Write real jokes, each different; no two
  templates may share a layout and a line. Use every friend, a wide spread of poses, backdrops and fonts.
- A template is laid out for a tall face and must also read well on a wide one and a square one: keep lettering inside the middle
  80% and give long lines a `wrap`. `dev/templates-test.mjs` checks every template against the catalog (ids exist, text inside the
  face by a rough measure, no duplicate ids), in node.
- Storage: cards and pictures in IndexedDB (`poocards`), small settings in localStorage (`poocards.*`). A failed or full store
  must never lose the card on screen: say what happened and offer the file.

### 3.6 EDITOR (`index.html`, `css/app.css`, `js/main.js`, `js/ui/**`)

The page. Phone first (upright, one thumb), then wide screens.

- **First screen**: the templates, by occasion, as pictures of their fronts (drawn by `picture.render`, a few at a time), with
  "Blank card" first and "My cards" where there are any. Picking one asks nothing more: it opens in the editor at the default size.
- **The editor**: the face being worked on fills most of the window; tabs for Front, Inside left, Inside right, Back (the names
  from `faceList`), and a view of the inside pair or the outside pair together. Tapping a thing selects it: a box with handles to
  move, size (a corner), turn (a knob), plus small buttons for flip, forward, backward, copy and bin. Two fingers size and turn.
  Arrow keys nudge, Delete bins, Ctrl+Z / Ctrl+Y undo and redo, Ctrl+D copies. Things snap gently to the middle lines.
- **The drawers** (a bar of big clay buttons; on a phone a sheet that slides up from the bottom and can be dragged down):
  **Friends** (pick who; then for the chosen friend a grid of every pose as little pictures of that friend, a slider for the
  moment, mood, which way they face and how far round they are turned, how mucky, shadow), **Poop and things** (the three sticker
  groups, with colour where a sticker takes one), **Background** (every backdrop as a swatch, its colours, a "new pattern" dice,
  and "No background"), **Paint** (opens paint mode; "Paint it for me" lists `paint.AUTOS`; in front of or behind the friends;
  remove), **Words** (add a line; then for the chosen line: the words, font by group shown in its own face, size, weight, colour,
  outline, shadow, alignment, spacing, bend, bubble or plate behind it, and "Suggest something" from `SAYINGS`), **Size** (every
  size in `SIZES` drawn to scale against a hand, and "My own size" with width, height, inches or millimetres, and the fold),
  **Print** (opens `print.open`), **Share** (the sound it plays when opened, from `SOUNDS`, each with a button to hear it through `viewer.sound`; and "See it float", which opens `viewer.open(card, host, { shared: false })` over the window with its own Copy link, Share and Save a video), and a menu with New, My cards, Save a file, Open a file, Save a picture.
- **Somebody who was sent a card**: when the address has `#c=...`, `js/main.js` does not show the editor at all: it unpacks the card (`io.link.unpack`), and opens `viewer.open(card, document.body, { shared: true, onMake, onEdit })` as the whole page (the clay still has to bake: a veil that says a card is on its way). "Make your own" goes to the templates; "Change this one" opens it in the editor as a new card of their own.
- Text is edited where it stands: double tap a line and type; the box grows with the words.
- The safe area (what a home printer cannot reach) is shown as a faint line that can be turned off.
- Nothing is ever lost: every change is saved (to `io.cards`) within a second, and undo goes back at least fifty steps.
- It must feel like part of the site: the pricked clay table, clay buttons, the house font stack, no outlines, big touch targets
  (44 px), no hover-only controls. A plain veil with a bar while the clay bakes (the Studio's art takes a second or two).
- Hooks for tests: `window.app = { card, face, select(id), setCard(card), open(drawer), render(), picture, studio, paint, print, io }`,
  and `?t=<template id>`, `?size=<size id>`, `?face=inR`, `?fresh` (ignore what was saved), `?mute` (accepted and ignored).

### 3.7 VIEW (`js/view/index.js`): the card floating in the air, opening, sounding, and going out into the world

```js
createViewer({ render /* (card, faceId, w, h) -> Promise<canvas> */ }) -> viewer
viewer.ok -> boolean                                   // WebGL; without it, a flat stand-in that still opens and sounds
viewer.open(card, host, { shared, onMake, onEdit, onClose, onPrint, onPicture }) -> { close(), openCard(), shutCard(), step(dt) }
    // fills host with the card floating in the air. shared: true = somebody was sent this (a big "Make your own" and a small
    // "Change this one"); false = the maker is looking at their own (Close, and the share buttons).
viewer.sound(id) -> stops any other and plays that one (for the sound picker); viewer.hush()
viewer.video(card, { seconds, width, height, onprogress }) -> Promise<{ blob, type, name }>   // float in, open, sound, hold, close
viewer.link(card, io) -> { url, dropped: [text, ...] }  // the address to send, and what could not travel in it
```
- **The picture.** One WebGL canvas (so that it can also be recorded): the card as two stiff leaves joined at the fold, each leaf a
  picture on both sides (front / inside-left, back / inside-right, from `render`), with the thickness of card stock, lit softly, a
  shadow under it, in a calm night-arcade air (the site's aubergine, a few slow motes). It **floats**: bobs, turns a little from side
  to side so the back can be glimpsed, leans toward the pointer; a drag turns it. Shut, it shows its front. **A click or tap opens
  it** like a real card (the front leaf swings on the fold; a top-fold card lifts; a flat card flips over) and the sound plays; when
  open it faces us so the inside can be read, and fills the window as far as it can. Another click shuts it. A small burst of
  confetti and one or two tiny poops when it opens. A phone held upright and a wide window both frame it well, shut and open.
- **The sounds** (`SOUNDS` in the catalog; `card.sound`): every one made with Web Audio from nothing, two to six seconds, funny and
  warm rather than gross, never harsh or loud (peak well under full scale, a gentle start). 'birthday' is the tune everybody knows
  on farts; 'none' is silence. The site already has synthesised farts and plops to learn from (`poopainter/js/audio/fart.js`,
  `poostudio/js/audio/sounds.js`; copy, never import). Browsers only allow sound after a click: the opening click is that click.
- **Sharing**, three ways, in a row of clay buttons under the floating card when `shared` is false: **Copy link** / **Share**
  (`navigator.share` where there is one): the address is `/poocards/#c=` + `io.link.pack(card)`; whoever opens it gets this viewer
  with `shared: true` and nothing else on the page. Poo painted by hand cannot ride in an address: `viewer.link` may put a small
  picture of it in (decide a budget; say what a link weighs) and otherwise says plainly that it was left out and offers the video.
  **Save a video**: the float, the opening and the sound as one clip, upright 1080 x 1920 by default (also square and wide), MP4
  where the browser can and WebM otherwise, drawn frame by frame from a clock of its own so that a slow machine still gets a smooth
  clip (the Studio's recorder, `poostudio/js/film`, is the one to learn from; copy, never import). **Save the file** is the editor's.
- Test hooks: `step(dt)` advances the scene without waiting for frames; `?mute` makes no sound at all (tests must never sound).

### 3.8 Round two (the owner, 2027-01-01)

> in the viewer, i want to be able to pinch to zoom and pan. / more variety of poop images please with a variety of facial expressions on
> each. I also want to be able to import my own .png files as things (it's ok if png files i import can't be shared via a link, just make
> that clear when importing).

- **A closer look** (`js/view/zoom.js`, pure numbers; the scene puts it in the projection, the flat card in a CSS transform). Two fingers
  pinch and move; the wheel zooms at the pointer (a trackpad's pinch too); the right or middle button, or Shift, drags it about; `+ - 0`
  and the arrows. One finger and a tap do what they always did. A double tap (only when it is close: then a single tap waits 0.3 s) or
  "Reset view" puts it back, and so does opening or shutting. 1 to 6 times; the middle of the window always has card under it. Close by,
  the card hangs nearly still (`motion.near`) and the sides on show are drawn again, larger, once. The video never sees any of this.
  The shop has no controller support, so there is none here.
- **Poops** (`js/art/poops.js`): 28 sculptures, `poo.*`, and the faces (`pull`). A sculpture answers where its face goes, so any of the ten
  faces, or none, goes on any poop; the piles, the pellet and the cube take them too. `face: null` is the one it comes with (`''` in the
  catalog: the face it was first modelled with). A new poop: a body there, a row in `STICKERS`, its box (`node dev/poops-sheet.mjs
  measure`), and its name at the END of `js/io/words.js` (that list is frozen: links are numbers into it).
- **Own pictures**: "Mine" in the Things drawer. Before the file chooser opens a slab says what such a card can and cannot do. PNG, JPEG or
  WebP, by what is in the file and not by its name; longest side 2400 (1600 on a small phone); always drawn anew, so what a camera wrote
  into it is gone. Nothing is uploaded. A `.poocard` file carries them. Copy link and Share stop first and offer a video, a picture of
  the whole card, print, or the link without them.

## 4. How to test, and what to hand back

- The dev server is running at `http://127.0.0.1:8377/` (do not start or stop it). Your pages: `http://127.0.0.1:8377/poocards/dev/<yours>.html`.
- Node tests for everything that has no need of a browser (`node poocards/dev/<name>-test.mjs`); page checks through
  `poocards/dev/browser.mjs` only (`open({ tag: '<your module>' })`, `go(path, readyExpression)`, `run(code)`, `shot(file.jpg)`,
  `size(w, h, phone)`, `tap(selector)`, `close()`), at 1280 x 720 and 412 x 915 where it is a screen.
- **Look at your own pictures** (save JPEGs to `poocards/dev/shots/<module>-*.jpg`, read them back) and say what you see, including
  what looks wrong. The owner judges this by eye.
- Do not touch anything outside `poocards/` (copying FROM other folders is fine). Do not commit, push or stamp. Other builders are
  working in `poocards/` at the same time: stay in your own files.
- Scratch files: `C:\Users\david\AppData\Local\Temp\claude\s\793682935932\scratchpad\<your module>\` only.
- **The disk** is nearly full (29 GB free of 953). Every headless browser makes a profile folder of 50 to 450 MB. Start a browser
  only through `dev/browser.mjs`, one at a time, and always `close()` it in a `finally`. Pictures are JPEG. Keep scratch under
  200 MB. At the end, look in `%LOCALAPPDATA%\Temp` for folders starting `poocards-<your tag>-` and remove those, and only those.
- Other builders run headless browsers against the same server: if a page fails to load a file, wait a few seconds and try again
  before believing it.
- Write what you settled that this file did not decide into your own `js/<module>/NOTES.md` (short), and end with a plain report:
  what works and what you measured, what you did not check, what looks wrong, what the main session must know to join your module
  to the others (exact imports and calls), and anything in the core files you want changed.

Round two's tools: `dev/poops-sheet.mjs` (every poop with every face), `dev/view-test.mjs zoom` (real touches, wheel and buttons),
`dev/page-test.mjs own` (faces, a real file through the chooser, the share panel, four windows), `dev/io-test.mjs` (own pictures at the end).
Any of them uses another server with `POOCARDS_BASE=http://127.0.0.1:<port>/poocards/`.
