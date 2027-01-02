# The editor (`js/main.js`, `js/ui/`): what was settled here

- **One card, one copy.** `store.js` holds it. Everything changes it through `store.change(fn, live)`; `live` changes (a drag, a slider) become one step of undo at `commit()` or after 0.6 s of quiet. Handles, sliders and boxes read the card again each time; nothing about the layout is remembered in the page.
- **Saving.** 0.7 s after a step, and at once when the page is hidden. The small picture is drawn with what is loaded, and once more when everything on the front has arrived. A template or blank card that was opened and never changed is thrown away when the maker goes back to the first screen; opening a kept card and leaving never deletes it. Always throw cards away through `store.drop(id)`, or a late small picture can bring one back.
- **`localStorage poocards.now`** holds the open card as of its last step, written at once; at start the newer of it and the stored card is opened.
- **From the other modules:** `io.tidy()` at start, `studio.rest()` before paint mode, a cleared painting (`out.empty`) removes the layer, `picture.bounds().tip` is where the tail bead sits, a template nobody has edited is laid out again with `fromTemplate` when its size changes.
- **The stage** takes the pointers itself; beads are found by distance (27 px for a finger, 15 for a mouse). A press on the chosen thing moves it even where another lies over it; a tap there chooses the one on top. 44 px of a thing always stays on the card, and a thing nearly off it can be caught by its box. Two fingers only turn once they have turned 9 degrees. Alt switches snapping off, Shift turns in steps of 15.
- **Pair view** is two canvases side by side (or one over the other for a card that opens upward); both can be worked on, and a thing cannot be dragged across the fold.
- **Element ids:** the page's root is `#editor`, not `#app`: an element called `app` would answer to `window.app` before the hooks exist.
- **Poo paint done by hand** goes on top of everything (that is how it looked while painting); painted-for-you goes behind the friends. A switch moves either.
- **Size** last chosen is used for the next template (`localStorage poocards.size`), except "My own size".
- **`#c=` addresses** open `viewer.open(..., { shared: true })` as the page; without the viewer the card opens in the editor instead. A new `#c=` in the same tab reloads.
- **Stand-ins** (`standins.js`) answer for a module that does not load, with a message; `?standins` forces them. The viewer has none: the Share drawer says so.
- **Names on the bar** are short so that eight fit on a phone: "Scene" is Background, "Things" is Poop and things.
- **Tests:** `node poocards/dev/page-test.mjs [desk] [phone] [doors] [standins]`; `doors` is paint mode, the file, the link, the keys and odd window sizes.
- **`page-test.mjs own`** (2027-01-01): the poops' faces and a picture of the maker's own, in four windows.
