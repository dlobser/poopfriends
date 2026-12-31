# PICTURE: what the contract left open

- **Files.** `kit.js` scissors and paper (shapes are lists of points, wobbled; pure down to "drawing"), `backdrops.js`, `cutouts.js`, `text.js` (layout is pure and is handed a way to measure), `fonts.js`, `index.js` (needs, caches, order, bounds, hit).
- **`none` draws nothing**: `draw` clears the face first, so bare paper is see-through. Whoever shows it or makes a JPEG lays white under it.
- **bounds**: words plus the body of their bubble, not the tail; for a bubble with a tail the answer also has `tip: { x, y }` (px), a place for a handle. Clicking the tail still hits the words. Friends and stickers: the tight box of what can be seen, once the sprite is there. Shadows are never counted.
- **hit** looks through the see-through parts (the hole of a frame, the gaps between flies) with a few pixels' grace.
- **Wrapping**: centred words are evened out (same number of lines, no word left over); left and right break as they come. A word wider than `wrap` stays whole. `picture.lines(item)` gives the lines, for a text box laid over them.
- **(x, y) of words** is the middle between the first line's capitals and the last base line. Letters are measured at 100 px and scaled, so lines break alike at every size.
- **Bend**: letters keep their spacing at half the height of a capital; the longest line sets the radius, and it is never allowed past 330 degrees.
- **weight** goes to the nearest one the family has.
- **flip**: a friend is asked of the Studio already flipped (its light stays put); stickers are mirrored here.
- **Automatic paint** is asked for at 1200 px on the short side, or 420 for pictures under 420 px, and kept.
- **Caches** are limited by pixels (backdrops 14, single things 16, automatic paint 14 megapixels). A print keeps nothing.
- Test: `node poocards/dev/picture-test.mjs` (`pure`: no browser). `dev/picture.html?s=cards&real` uses the real Studio.
