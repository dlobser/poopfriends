# PRINT: what was settled here

- **Files.** `layout.js` (pure: where every face goes, the words, page order), `sheet.js` (pages as pictures, test sheet, print iframe, PDF), `fold.js` (the sheet folding on the screen, cut from the real page pictures), `panel.js` (the screen), `index.js`.
- **Turning.** A sheet turned over an edge that runs along the fold has its second page upright, otherwise half a turn round. "Long edge" is a side edge of an upright page and the top edge of a landscape one. Default for `duplex`: whichever leaves the inside upright (short edge for most cards, long for DL on A4). Default for `manual`: long (turned like a book page, the same end first).
- **`crossed`** (extra option): the test sheet found that the printer turns paper the other way from its setting. Kept per method and per page direction (`tested` in `poocards.print`).
- **`single`** (extra option): `'four' | 'outside' | 'glue'`; `methods()` lists the possible ones as `ways` on its `single` entry.
- **`part`** (extra option of `pdf`, `print`, `test`): `'first' | 'second'`, one side at a time by hand. `pageList(plan, part)` is the page order with copies.
- **Side** also has `title` (Front/Back for a flat card, whose `name` stays Outside/Inside), `w`, `h`, `bleed`, `marks` (the short lines really printed; `folds` and `cuts` are the whole lines).
- **Slightly too big** (half Letter on A4, A5 on Letter) is printed smaller, down to 88%, and says so; beyond that it is refused (`plan.refused`, the same text in `warnings[0]`, no sheets, `methods()` empty).
- **Margin.** The laid-open card is scaled about its middle, so folds and the two sides still meet. A card that is the whole sheet keeps its size and gets a white edge; one that is cut out is cut at the picture and comes out a little smaller.
- **Past the cut** the last row of the picture is carried on 1/16 in, so a cut that is a hair off shows no white.
- **`reverseBacks`** is accepted, but all copies are one card, so it changes nothing; the panel does not show it.
- **PDF** carries "actual size" and the right two-sided setting as its reader's first choice. Not every reader listens.
- **In the Android app** (`window.IN_APP`) there is no Print button, only the PDF and the pictures.
- Test: `node poocards/dev/print-test.mjs`. Look: `dev/print.html` (options in its first comment).
