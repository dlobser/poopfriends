# Templates: what was settled here

- A template is written for the tall Half Letter face (1000 x 1545 units) with the short words in `lib.js`. `fit.js` (`refit`) lays it out again for the
  size asked for, inside `fromTemplate`: friends shrink to the height there is, what touches a friend moves with it, broken lines are joined on a wide face.
  `resize()` in core does not do this. A card that nobody has changed yet should be made again with `fromTemplate(card.from, newSize)`.
- `measure.js` guesses how wide words are (measured with the real fonts, wide end) and `arrange` sets free words out in the room above and below the
  picture. Words in bubbles or on plates, bent words with paint, and any face with paint stay where the template put them.
- `figbox.js` is measured from the Studio's pictures, one list per friend in the order of `POSES`. Measure again if poses are added in the middle or redrawn.
- `sounds.js` gives every card its sound: the occasion's, unless the joke wants another.
- British words (Mum, colour, nappy, loo) because the catalog says "Mum and Dad" and "colour".
- `node dev/templates-test.mjs` checks all; `list` prints every joke, `tight` words near friends. `dev/templates.html?o=love&size=square` shows them.
