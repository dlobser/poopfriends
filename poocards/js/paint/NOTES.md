# PAINT: what was settled here

- `engine/` is a copy of `poopainter/js/{core,render,sim,tools}` (2026-12-31). Changed in the copy, each marked "Card Shop": `render/index.js` has `age(s)` (paint sets without drawing) and `restart()` (clocks to zero, so the same input gives the same bytes), the smear takes its chance from `app.rng`, the sheet starts as `clear` and the surface shader is built only if asked for (it alone took 17 s to build on a cold Intel laptop); `core/doc.js` allows shapes 0.2 to 5 and small sheets; `tools/input.js` drops its listeners when the host's signal aborts.
- `host.js` canvas, context, undo, frame. `pen.js` lines and shapes to particles, and playing them. `autos.js` the 18 recipes. `glyphs.js` letters. `auto.js` the hidden context (let go after 6 s idle). `edit.js` paint mode. `icons.js` its pictures.
- `set()` in a recipe matters most: paint laid before it has dried, so what follows lies ON it with its own edge. Without it everything fuses.
- An automatic painting is at least 0.9 megapixels whatever size is asked, at most 3.7 (1.6 on a touch device). Ask once, at the largest size needed, and scale.
- `AUTOS` ids are in card files: never rename one. `autoOf` also takes everyday words (wreath, frame, splatter, face, footprints, text, fireworks ...); an unknown kind is a pile.
- Letters outside A to Z, 0 to 9 and common signs are filled from the device's own font, so they can differ between devices.
- Old paint opened again is a flat picture: the wipe takes it away, undo gives it back, the finger does not smear it.
- Done with nothing touched answers null (no change). Done after clearing everything answers a blank canvas with `.empty === true`: take the layer off the face.
