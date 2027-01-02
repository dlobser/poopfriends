# Hearts and notes (`/menu/likes.js`)

The owner's words (2027-01-01): "there's a little heart in the corner of each game and if you hover over it you can see how many people have hearted a game. You can click the heart or use a keyboard/controller shortcut ... Make it easy to turn on and off". And a "message the devs" icon: "What's the poop? Send us comments, bug reports, and include your email if you want to be contacted".

`/menu/home.js` loads `/menu/likes.js` on every page that has `/menu/inapp.js`. The counting and the notes live in a Cloudflare Worker, in `/cloud/` (its README says how to put it up, turn it off from there, and read the notes).

## Turning it on and off

At the top of `likes.js`: `ADDRESS` (the Worker; empty means the feature does not exist and no request is ever made), `HEARTS`, `NOTES`. Raise `likes.js?v=` in `home.js` after any change to it. `tools/stamp-home.mjs` does not know this file.

If the Worker does not answer, a page is as it was without any of this.

## What is where

- **Hearts are on the main page only** (the owner, 2027-01-01: "i didn't want the hearts IN the games - i wanted them just in the main menu"). The next four points describe the heart inside a game, which is built and switched off: `IN_GAMES` at the top of `likes.js`, and the line in `home.js` that loads it.
- **A game's page** gets a heart if, and only if, its address is the `href` of a game in `/menu/games.js` (or is listed in `ALSO`: Flushed lives under another address) and the Worker knows the game. Not on Scraggle Band, `/legacy/`, `/characters/`, clayCraft.
- **Which corner:** the `PLACE` table, one line a game, with `tall` for an upright window. It was chosen from pictures of each game's title and play. A game that is not in the table gets `DEFAULT`. When a game's screen changes, look at its corner again.
- **Shortcuts:** F2; on a controller, the right stick held in for a moment (0.35 s, so that a stick pressed by accident does nothing). Poopainter and PooToones already use that button: there `pad: false`, and the controller's pointer can click the heart. Keep F2 and a held right stick free in new games. In Flushed F2 also opened the developer panel: while hearts are on, only the ` key does.
- **A note from inside a game:** "Send a note" in the heart's bubble, a right-click on the heart, or a long press. While the note is up no key, click or controller button reaches the game, and the game is told the window lost the focus (many pause).
- **The main page:** the speech bubble in the logo plate's left corner opens the note. On a computer the slab at the left says how to heart a game and how many have; the tile under the mouse gets a heart to click, and F2 or the right stick heart whatever tile is marked. On a phone there is no such slab, so tiles that have hearts show a small count.

## Trying it without Cloudflare

`node cloud/test.mjs --stay` runs the Worker on port 8540. In the browser's console on a local copy of the site: `localStorage.pfCloud = 'http://127.0.0.1:8540'`, or add `?cloud=http://127.0.0.1:8540` to one page's address (it is remembered; `?cloud=off` forgets it). That only works on localhost.
