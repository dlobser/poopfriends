# Controllers for every game (`/menu/pad.js`)

The user's words (2026-12-29): "make sure that controllers work well with every game". Before that, about Flushed: they could not hold the right stick, jump and poop at once on a PlayStation-style pad, and "i can hit the controller start button to pull up the menu buttons but i can't navigate the menu with the controllers".

So, for every game: a person holding only a controller can get from the title screen into play, play it properly, pause, change settings, and get back out, without touching the keyboard or mouse. Think about which fingers are free, not only which buttons are mapped: thumbs are on the sticks and the face buttons, index fingers on the bumpers and triggers.

## One helper, three ways

`/menu/pad.js` is a plain script (like `/menu/clay-ui.js`). A page includes it once, `<script src="/menu/pad.js?v=1"></script>`, and says what a controller does there with one call, `pfPad.setup({...})`. Every frame the helper is in one of these modes:

| Mode | When | What the controller does |
|---|---|---|
| `menu` | `menu` says a menu is up | Stick or d-pad moves a dashed yellow mark over the menu's buttons (held: repeats). A presses the marked one. B goes back. Left and right change a slider or a picker. Any connected controller may steer. |
| `pointer` | no menu, and `pointer` is on | Left stick moves a round clay pointer; A is the left mouse button (hold to drag), X the right button, right stick the wheel, LB or a stick click slows the pointer, the d-pad nudges it. With `aim`, pressing A grabs the game's launcher and the stick is the pull. |
| `keys` | no menu, no pointer, and `keys` is given | Each button presses one of the game's own keyboard keys (a made-up `keydown` / `keyup` with the right `code` and `key`). Controller 1 uses `keys[0]`, controller 2 `keys[1]`. |

`keys` also works while the pointer is on (for the buttons the pointer does not use).

```js
pfPad.setup({
  // a menu is up when this says so: a selector for the menus' own root elements (the visible, un-hidden matches are searched
  // for buttons), or a function returning true / an element / a list of elements / nothing.
  menu: '#title:not([hidden]), #pause:not([hidden])',
  back: 'Escape',                 // what B does in a menu: a key code to send, or a function. Default 'Escape'. null: nothing.
  home: '#play',                  // where the mark starts (selector or function). Default: the menu's `.pf-btn.pink`, else its first button.
  items: '.tile',                 // extra things the mark can land on, besides button, a[href], input, select, [role=button], [tabindex]
  skip: '.pf-home',               // things it must not land on
  menuKeys: { start: 'KeyP' },    // buttons that still press keys while a menu is up
  onPress: (el) => {},            // called before A clicks `el`; return false to stop the click

  keys: [{ left: 'KeyA', right: 'KeyD', a: 'Space', x: 'KeyE', start: 'Escape' }, { ...player 2... }],
  //   a value may be a code, a list of codes, or a function (down, player) => {}
  assign: (k, n) => k,            // which player controller k of n drives (default: k)
  keyTarget: () => canvas,        // where the made-up keys are sent (default document.body; they bubble to document and window)
  stick: (player, p) => {},       // every frame while playing: p.lx p.ly p.rx p.ry (-1..1) and p.a, p.rt, ... for games that want the stick itself

  pointer: true,                  // or a function, or { speed: 1, right: false }
  aim: () => ({ x, y, pull }),    // client coordinates of the thing to grab and how far (px) a full stick pulls; null when there is nothing to aim
  playing: () => true,            // false: the helper does nothing at all (loading screens)
});
```

Button names: `a b x y lb rb lt rt select start ls rs`, `up down left right` (the d-pad, and also the left stick whenever it is not moving a pointer), `dup ddown dleft dright` (the d-pad alone), `lup ldown lleft lright` (the left stick alone), `rup rdown rleft rright` (the right stick).

`stick` gets the frame's length in seconds as a third argument. `pfPad.active` is true from a controller's last button or stick until a real key, mouse or finger is used (for pages that show button names only to whoever is holding a controller). `onPads: (n) => {}` is called whenever the number of connected controllers changes (and once after `setup`). A `keys` value that is a function is told `false` if it is down when the mode changes or the controller goes away.

What counts as reachable in a menu is decided by what is really on top (`elementFromPoint`), so a dialog over a menu over a paused game needs no special care: only the dialog's buttons are reachable. Buttons scrolled out of sight inside a scrolling list are reachable, and the list scrolls to them.

The helper's frame loop only runs while a controller is connected (or `pfPad.fake` is on): it looks once after `setup`, then waits for the browser's `gamepadconnected`, and stops after the last controller has gone. A page with no controller is not woken at all (the heat report of 2026-12-29: that loop alone cost a still page 17 to 20 ms of every second).

The mark is a class (`pf-padmark`), not the browser's focus, so the keyboard behaves exactly as before. Made-up events carry `event.pfPad === true`. Real mouse movement hides the pointer and the mark until the controller is used again.

## Testing without a controller

The preview tab is hidden, so frames do not run: drive the helper by hand.

```js
pfPad.fake([pfPad.pad({ b: ['down'] })]); pfPad.poll(t += 500);   // one frame with d-pad down held
pfPad.fake([pfPad.pad()]); pfPad.poll(t += 20);                   // let go
pfPad.mode        // '' | 'menu' | 'pointer' | 'keys' | 'idle'
pfPad.marked      // the element the mark is on
pfPad.pointer     // { x, y, on, down }
pfPad.fake(null)  // real controllers again
```

`pfPad.pad({ b: ['a', 'lt', 'up'], lx: 1, ly: 0, rx: 0, ry: 0 })` makes a controller. Leave at least 350 ms of made-up time between two presses of the same direction, or it is a held stick and repeats on the helper's own clock.

## Rules for whoever fits a game

- Behaviour with keyboard, mouse and touch does not change. A page with no controller plugged in must behave exactly as before; the helper does nothing until a controller exists.
- Prefer configuring over rewriting. Most games need: the script tag, one `pfPad.setup` call (in the page or in the game's own code where it needs the game's state), and words in the game's own help that say what the controller does. If the game already reads a controller itself for play (Flushed, Poofighter, Skid Marks, Poop Quest), keep that and use the helper only where there is a gap.
- A menu that the keyboard already steers may be steered by sending those keys instead of by the mark, if that is simpler and reads well on screen. Otherwise use the mark.
- Start pauses and un-pauses everywhere. B backs out of whatever is open. Nothing a controller presses may be a dead end.
- A button still held when a menu closes must not act in the game until it is let go (the helper does this for `keys` and `pointer`; a game that reads the controller itself has to do it itself).
- Say in the game's own controls text what the buttons are, in the same place the keys are shown. Use the names A B X Y, LB RB, LT RT, Start, Select.
- Scraggle Band (`/music`) is never touched.
