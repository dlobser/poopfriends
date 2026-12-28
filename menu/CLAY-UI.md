# The clay menu kit (`/menu/clay-ui.css`, `/menu/clay-ui.js`)

One look for every menu on poopfriends.com: the modelling-clay interface of PooToones (`pootoones/css/app.css`, `pootoones/js/art/icons.js`), packaged so every game can wear it. The user's words (2026-12-28):

> please normalize all menus - make them clay like - liike pootoones - and have return to main menu also be the same throughout - a menu item in the upper part of every main menu - not from everywhere (you have a side button now, not necessary) just a main menu item on all experiences.

## What "clay" means here (taken from PooToones, the reference)

- Nothing has an ink outline. A thing is a lump of its own colour, lit from the upper left: a light inner edge top-left, a dark inner edge bottom-right, a soft cast shadow down-right.
- Real relief on anything big enough to show it: pictures pressed once when the page opens (a slab's skin that repeats, a round dome, a squarish pad, a thumb dent, a slot), laid over the colour with a blend so they have no colour of their own.
- A pressed thing goes in (inner shadow flips); an empty place is a hollow.
- The table everything sits on is a sheet of clay pricked all over with a stick.
- Edges wobble slightly (an SVG turbulence filter), never ruler-straight.
- Palette: ink `#432536`, paper `#F6EBD6`, teal `#22707A`, purple `#8A4A92`, mid `#6E3A76`, lilac `#C09CCF`, hot pink `#F0307F`, yellow `#F8BC34`, mint `#6CC08C`, sky `#3D9DC8`, tan `#E27B3A`.
- Lettering: PooToones is icons only, so the kit adds the words. Rounded, heavy, pressed into or standing on the clay with a soft emboss (light edge one side, dark the other), never an outline stroke. Font stack: `"Arial Rounded MT Bold","Trebuchet MS","Segoe UI",system-ui,sans-serif`, weight 900 for buttons and headings.

## Files

- `/menu/clay-ui.css`: tokens and components. Every custom property is `--pf-*`, every class `pf-*`, so it cannot collide with a game's own names. No rule may touch an element that does not carry a `pf-` class (no bare `button{}`, `body{}`, `*{}`), because it loads into pages with their own styles.
- `/menu/clay-ui.js`: a plain script (not a module; it must work with `<script src>` in any page, including ones with no build step and old inline code). On load it presses the relief pictures and sets them as `--pf-m-skin`, `--pf-m-dome`, `--pf-m-pad`, `--pf-m-dent`, `--pf-m-slot` on `:root`, injects the wobble filter once, and exposes `window.pfClay`. It must cost under about 60 ms on a phone and must never throw into the page: on any failure the CSS still looks right with shadows alone (the `--pf-m-*` default to `none`).
- `/menu/clay-ui.html`: a demo sheet of every component, in every colour and state, for checking at 412x915 and 1280x720. Not linked from anywhere.

Pages include them as `<link rel="stylesheet" href="/menu/clay-ui.css?v=N">` and `<script src="/menu/clay-ui.js?v=N"></script>`; N goes up whenever either file changes (the site caches files for four hours).

## Sizing

Games size their menus differently (some in `calc(var(--u) * N)`, some in px, some in vw). Every component is sized in `em` from its own `font-size`, so a game sets `font-size` on its menu root (or on a component) and everything follows. `--pf-u` may be set to scale shadows and radii with it (default `1px` per unit at 16px type).

## Components (all take colour from `--pf-c`, with helper classes)

| Class | What |
|---|---|
| `pf-table` | The pricked clay sheet as a background. Colour from `--pf-table` (default teal). For a menu screen that covers the game; `pf-table.veil` is a see-through darkened version for menus over a paused game. |
| `pf-slab` | A slab to put things on (panel, card, dialog). `pf-slab.sunk` is a tray pressed into the table. |
| `pf-plate` | A heading plate: a word standing on a small slab. `pf-plate.big` for a screen's title. |
| `pf-title` | The game's name in clay lettering for title screens (large, two-tone emboss), when the game has no picture logo of its own. |
| `pf-btn` | A button: a lump that goes in when pressed. Sizes `sm`, (default), `lg`. Colours `pink` (the one main action per screen), `yel`, `mint`, `sky`, `pur`, `tan`, `paper` (default). `pf-btn.icon` is round, for a single glyph. States: `:hover` (lifts a touch, brighter), `:active` and `.on` (pressed in), `:disabled` and `.off` (flat, dull), `:focus-visible` (dashed yellow ring). Works on `<button>` and `<a>`. |
| `pf-row`, `pf-col` | Simple flex groups with the standard gap; `pf-row.wrap`. |
| `pf-seg` | A segmented choice (several `pf-btn` in one hollow; the chosen one is up, the rest sit in the hollow). |
| `pf-toggle` | An on/off switch (a bead in a slot). On `<button aria-pressed>` or a checkbox. |
| `pf-slider` | `input[type=range]` as a bead on a groove. |
| `pf-field` | A label with its control on one line (settings rows). |
| `pf-list`, `pf-item` | A list of pickable rows (levels, songs, saves): each a small lump; `.on` chosen, `.locked` a hollow with a padlock. |
| `pf-key` | A keycap, for "press Space" hints. |
| `pf-stat` | A number with its label (result screens). |
| `pf-toast` | A small message lump. |
| `pf-home` | The way back to the main page. See below. |

Words on any lump: `pf-ink` (dark words on a light lump) is the default; lumps darker than mid-grey switch to paper-coloured words automatically through `--pf-on`.

## The way back to the main page: `pf-home`

- Exactly one look and one wording everywhere: a paper-coloured lump with the site's poop icon and the words "Poop Friends", with a small back arrow before the icon. `window.pfClay.home()` returns the element (an `<a href="/">`), so nobody draws their own.
- Where: in the upper part of every experience's own main menu (its title screen), top left, the first thing in the menu. Not in pause menus, not during play, not on result screens. (A tool with no title screen, such as Poopainter, PooToones or the Studio, puts it at the left end of its top bar.)
- It is a plain link to `/`. Inside the main page's full-screen frame, the main page already closes the frame when it sees `/` load there, so a plain link is right in both cases.
- The side tab that `menu/home.js` used to add to every page is removed. For the few pages that have no menu of their own and cannot be edited (the old Construct page in `/legacy/`, `/characters/`), `menu/home.js` places the same `pf-home` lump at the top left of the page.

## Rules for whoever applies it to a game

- Look changes, behaviour does not: every button, key, gamepad path and screen that works today still works, with the same ids and the same code paths. Menus must still work with touch, mouse, keyboard and (where the game had it) a gamepad.
- Every menu the game has gets the kit's look: title/main menu, pause, settings, how-to, level or song pickers, result screens, dialogs and toasts. The in-play HUD (score, hearts, meters) may keep its shape but should take the same clay treatment where that is cheap; it must stay readable over the game.
- The same order on every title screen, top to bottom: `pf-home` (top left), the game's name or logo, the one main action (pink), the other choices, then small things (sound, full screen, credits).
- The same order in every pause menu: Resume (pink), Restart, Settings, How to play, Quit to title.
- The same settings rows where the game has them, in this order: Music, Effects, then the game's own.
- Each game keeps its own table colour (`--pf-table`) so they do not all look alike, and its own logo or title art if it has one.
- Never touch `music/` (Scraggle Band is not a Poop Friends page). `poofighter-v1/` is frozen.

## Added after the first games were done

- **The way back answers only a press that began on it.** `pfClay.home()` ignores a click that had no press on the lump just before it. A game's Back button often sits in the same corner and acts when the finger lifts; the title then appears under the finger and the late click of that tap would have left the game. Nothing to do in the game. Other links a game puts on its own title need the same care.
- **What the kit does not have yet** (each game made its own from the kit's tokens; worth pulling into the kit when one of them next changes): a bar that fills (loading, health), a drop-down, a text box and a number box, a button with a small second line, a small tag or bead, a "chosen by player 1 / player 2" colour and ring, a still toast (the kit's always fades in), a dark lump for use over a running game, closer packing for a phone on its side, a pressed look for a plain `pf-btn` driven by `aria-pressed`.
