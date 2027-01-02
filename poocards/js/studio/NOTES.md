# STUDIO: what the contract left open

- **World units of stickers.** `stickerBox(s).h` is exactly `STICKERS[s].size`. Anchor: standing things, middle of the box and the floor they stand on; others, middle of the box. The boxes are measured (`boxes.js`): after changing a sculpture run `V.measure()` in `dev/studio.html`.
- **flip.** A friend's `flip` is in the spec and is rendered, so the light stays upper left. A sticker's flip is the caller's. An airborne friend's `ay` may lie outside the picture.
- **Moments.** `moments.js` holds the best second of each pose, chosen by eye on the bear. Blinks are taken out of `figure/poses.js`.
- **Sharpness** goes up in quarter-doublings, never less than asked until the cap: friends about 2000 px on the longer side, stickers 1300, sets 1700 on the short side (then scaled up). Small devices: 900 for stickers, 1000 for sets.
- **Now-calls** return the nearest thing there is and order the right one; `onload` follows. A friend never seen before is drawn small on the spot, within a few ms.
- **Memory** 220 MB (72 on small devices), oldest out first. Finished sets are also kept as JPEG in IndexedDB `poocards-art`: raise its version when a set's look changes.
- **WebGL contexts**: at most two (friends; stickers and sets, closed after 5 s idle). `studio.rest()` frees both; the next call brings them back.
- **Tints** mean the colour the clay looks like once lit. Default poop is the Studio's brown.
- **Shaders** differ from the Studio's: more steps and samples, because a print shows holes and grain that a moving picture hides. The sets have no vignette and need no renderer.
- Test: `node poocards/dev/studio-test.mjs` (`quick`: no pictures).
- **Faces** (2027-01-01): a sprite is kept per thing, colour and face. The boxes in `boxes.js` are measured with the widest faces on, so a poop does not change size when its face does.
