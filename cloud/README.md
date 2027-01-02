# Hearts and notes: the part that runs at Cloudflare

A small program (a "Worker") and a small database that count the hearts on each game and keep the notes people send. The site's side of it is `/menu/likes.js` (see `/menu/LIKES.md`). It fits well inside Cloudflare's free plan for a site of this size.

Until the steps below are done, the site shows no hearts and no note button and asks nobody for anything.

## Putting it up (once)

You need a Cloudflare account (free) and Node, which this computer has. Open a terminal **in this folder** (`cloud`) and do these in order.

1. `npm install`
   gets Cloudflare's tool, Wrangler, into this folder.
2. `npx wrangler login`
   opens the browser; log in and press Allow.
3. `npx wrangler d1 create poopfriends`
   makes the database. If it offers to add it to the config for you, say **no**. It prints a `database_id`. Open `wrangler.toml` and put that id where it says `PASTE-THE-DATABASE-ID-HERE`. (The id is not a secret.)
4. `npx wrangler d1 execute poopfriends --remote --file=./schema.sql`
   makes the tables. Say yes when it asks.
5. `npm run deploy`
   puts the Worker up. The first time it may ask you to pick a name for your `workers.dev` address. At the end it prints the Worker's address, such as `https://poopfriends-cloud.NAME.workers.dev`. Copy it.
6. `npx wrangler secret put ADMIN_TOKEN`
   asks for a password: this is what lets you, and nobody else, read the notes. Use a long random one from your password manager and keep it there. It is not written into any file here.
7. Open that address with `/likes` at the end in a browser. You should see `{"on":true, ...}` and a list of games with 0.
8. In `/menu/likes.js`, near the top, put the address between the quotes: `var ADDRESS = 'https://poopfriends-cloud.NAME.workers.dev';`. In `/menu/home.js` raise the number in `likes.js?v=1` by one. Push the site.

## Reading the notes

Open <https://poopfriends.com/cloud/inbox.html> (nothing links to it). Paste the Worker's address and the token, once; that browser remembers them. Newest first, with a Delete on each, and the count of hearts for every game. "Forget the token" makes the browser forget. Use it on your own computer only.

## Turning it off and on

- **Without touching the site:** two tick boxes at the top of the inbox page, one for hearts and one for notes. The site follows within a minute (for pages opened after that).
- **In the site:** `HEARTS` and `NOTES` at the top of `/menu/likes.js` (`false` is off), or an empty `ADDRESS` for everything.

## When a game is added to the site

Add it to `/menu/games.js` as usual, then run `npm run deploy` here: it makes the Worker's list of games (`src/ids.js`) again from that file. Until you do, the new game simply has no heart.

## What is kept, and what is not

- A heart: the game, the time, and a random id the visitor's browser made up. No cookies, no names.
- A note: the words, the email if they gave one, the time, the game and page it came from, and which browser they have.
- An IP address is never stored. To stop floods the Worker counts how much one address sends (40 hearts a minute and 400 a day; 5 notes in ten minutes and 30 a day) under a scrambled form of the address. The scrambling changes every day and the old counts are thrown away at the first heart or note of a new day.
- Requests are not logged (`observability` is off in `wrangler.toml`).

Only pages from poopfriends.com, this computer, the Android app and the Windows program may send. Somebody determined can still fake hearts with a script; the limits only make that slow.

## Trying it on this computer

`npm test` runs the Worker here with a throwaway database and tries everything. `node test.mjs --stay` leaves one running on port 8540 for trying the site with (see `/menu/LIKES.md`). Neither touches your Cloudflare account.
