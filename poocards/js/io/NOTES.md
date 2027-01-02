# IO: what was settled here

- `io.link.pack` and `unpack` answer Promises (the browser's squeezer is asynchronous). A link is '1' (squeezed) or '0' and then letters, digits, - and _.
  `words.js` turns names and colours into numbers: FROZEN, only ever add at the end, or links already sent change their meaning.
- `pack(card, { pictures: { [key]: 'data:image/webp;base64,...' } })` takes small copies of hand-painted layers along; `unpack` stores them and gives new keys.
- Links round places to 1/1000 of the face, scales to 1/100, letter sizes to 0.1 unit.
- `images.get/now` answer the canvas that was put in this session, or an ImageBitmap once it came from the store. Do not draw on it or close it.
- `io.file.open` and `link.unpack` always give a card a new id, so opening never overwrites a saved card.
- `io.onproblem(text)`: something could not be kept (full, refused); the picture stays in memory. `cards.save` rejects with words to show.
- `io.tidy()` removes pictures no saved card uses: call it at start only, before a card is opened. `io.kept` is false when nothing outlives the page.
- `io.own` (`own.js`; 2027-01-01): the key is a hash of the finished picture, so the same one twice is one. Out of "Mine" is only a mark; `tidy()` removes what no saved card uses. Pictures from somebody else's `.poocard` file are kept but not put in "Mine".
