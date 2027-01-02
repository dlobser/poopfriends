// Round the Bend (the Poop Friends drain race): what exists in the game. Numbers and names every module agrees on (see ../../CONTRACT.md).
// Owned by the main session. Agents: read it, do not edit it; ask in your report.
//
// Units: world units. At zoom 1 one unit is one px of the sheet (1600 x 900 lying down). x right, y DOWN. Angles in radians, 0 = +x,
// growing towards +y (so on screen, with y down, a growing angle turns CLOCKWISE). Time in seconds.

export const VIEW = { w: 1600, h: 900 };      // LIVE: main sets it to the window's shape (1600 x 900 lying down, 900 x 1035..2000 upright). Read VIEW.w / VIEW.h when you need them, never keep a copy

/* ------------------------------------------------------------------ the two ways to play (the owner's rule) */
// "There can be hard mode where you only get one hit on the wall, and easy mode where you get three lives."
// Against the computer, that is. Two people have no lives at all (TUNE.pair): `pair` is what the setup screen says then.
export const DIFFS = {
  easy: { name: 'Easy', lives: 3, say: 'Three lives. Scrapes cost half.', pair: 'Bumps and walls slow you down.' },
  hard: { name: 'Hard', lives: 1, say: 'One touch and you are stuck.', pair: 'Bumps and walls slow you down a lot.' },
};
export const DIFF_IDS = Object.keys(DIFFS);

/* ------------------------------------------------------------------ the poop and how it steers */
// "you're always veering to the left or right - ie, you can't just stop controlling it, you always have to be steering."
// ONE BUTTON (2027-01-01, the owner: "any key changes your direction (instead of left for left, right for right)"): a press swaps the lean, race.flip(p). Nobody chooses a
// side any more: which way the next press goes is race.poops[p].next, and the first press after GO goes the way the first bend goes.
// A poop has steer = -1 (left) or +1 (right). There is no straight ahead: to go straight you waggle. The one exception is the start (the owner, 2026-12-30: "The poops
// should start off going straight"): steer is 0, dead ahead, from GO until its player's first press. It never comes back to 0.
// (2026-12-29: the camera now stands still unless Settings says Turning; see stage/camera.js. The sign below is unchanged.)
// THE SIGN, once and for all: the camera keeps the pipe running DOWN the screen, and LEFT must move the poop towards the LEFT of the
// screen. Travelling down the screen (heading +pi/2), screen-left is heading pi: so steer -1 makes the heading GROW:
//     turn rate wanted = -steer * TUNE.turn * (speed / TUNE.speed)
// `side` (a place across the pipe, in units from the middle line) is positive towards the RIGHT of the screen when the pipe runs
// down it: the unit normal is n = (ty, -tx) for a tangent (tx, ty). Left (steer -1) moves a poop towards negative side.
export const TUNE = Object.freeze({
  hz: 120,              // the rules advance in fixed steps of 1 / hz, whatever the frame rate
  r: 15,                // a poop's radius
  speed: 215,           // units a second in the first zone (a zone multiplies it). It was 250: the rules builder's bots hit something 2.8 times a drain at that pace
  turn: 1.8,            // radians a second at that speed: the tightest circle a poop can swim has a radius of speed / turn = about 119 units. It was 2.2 (98 units) until
                        // 2026-12-30, the owner: "the turns could be a little slower - the player's turns that is, not the track"
  turnEase: 0.09,       // seconds for the turn rate to swing from one side to the other (so the path is a soft S, not a zigzag)
  accel: 320,           // units a second squared back up to speed after a stall
  countIn: 3,           // seconds in the bowl before GO (the poops circle the bowl on rails and drop into the drain at 0)
  // a hit (a wall, or anything `solid`): a life goes; with none left the poop is stuck for good ('out'). Otherwise it is put back on the
  // middle line a little further back, facing along the pipe, held for `stall`, and nothing can hurt it for `safe` after it moves again
  stall: 0.7, back: 40, safe: 1.6,
  // The owner after playing, 2026-12-29: "a bit hard ... maybe shallow bumps off the wall count for less damage than hard bumps". How hard a bump is: the part of the
  // poop's speed that goes INTO what it touched, 0 (sliding along it) .. 1 (head on). Below `graze` it is a scrape: `grazeCost` of a life, no stop and no step back,
  // only slowed to `grazeSlow` of its speed and safe for `grazeSafe`. Hard mode against the computer keeps the owner's first rule: one touch of any kind.
  graze: 0.6, grazeCost: 0.5, grazeSlow: 0.6, grazeSafe: 0.9,      // 0.6 is about 37 degrees: 43 in 100 of the weakest computer poop's bumps are scrapes at that
  // Two PEOPLE have no lives, easy or hard (2026-12-30: "When doing a two player race, no player should ever get fully knocked out, they just get slowed down by their
  // bad moves"). A bump only costs time: `stall` seconds held where it hit, a scrape down to `slow` of its speed and at least `rub` of the wall's drag to shake off.
  // Hard costs more of it, and its walls drag more (`drag`, for rubDrag below). Against the computer nothing changed: lives as above, and stuck is stuck.
  pair: { easy: { stall: 0.7, slow: 0.6, rub: 0.35, drag: 0.48 }, hard: { stall: 1.6, slow: 0.35, rub: 0.8, drag: 0.62 } },
  // Sliding along a wall (2026-12-30: "it's fine to slide along the wall, but it should be slower than being in the middle"). A poop touching a wall fills up with drag
  // (`rub`, 0..1): towards `rubLight` when it only lies along it and towards 1 the harder it leans or the bend presses it in (`rubPress`: the sine of its angle to the
  // wall that counts as pressing with all its might), in about `rubIn` seconds, and it takes `rubOut` seconds off the wall to lose all of it. It swims at 1 - rubDrag * rub.
  rubLight: 0.6, rubPress: 0.25, rubIn: 0.5, rubOut: 1.6, rubDrag: 0.48,
  // the pickups (THINGS below)
  boost: 1.45, boostTime: 2.6,        // chili: this many times the speed (the turn rate rises with it, so the circle stays the same size)
  smallR: 9, smallTime: 7,            // prune: a smaller poop
  flushSpeed: 1.6, flushTime: 2.4,    // flush: the water takes it down the middle line, nothing can hurt it, no steering needed
  slow: 0.6,                          // in slime: this many times the speed
  push: 150,                          // a side jet: units a second sideways at its strongest
  clogAhead: 420,                     // a thrown hairball lands this far down the other poop's pipe (never where it would leave no way past)
  maxLives: 4,                        // a toilet roll never takes the lives above this
  // how a drain is laid out
  ds: 10,               // units between the points of a pipe's middle line
  bend: 150,            // the tightest bend a pipe's middle line may make (radius). Always wider than a poop's own circle
  first: 520,           // units of dead straight pipe after the bowl: 2.4 s before the first bend begins, for a poop nobody has steered yet
  quiet: 1050,          // units of plain pipe after the bowl before the first thing
  maxGap: 2600,         // units: the one behind is never shown further back than this on the gauge (the race itself is not held up)
});

/* ------------------------------------------------------------------ the zones a drain falls through, top to bottom */
// w: half the inside width of a plain pipe there. speed: times TUNE.speed. Each has its own pipe and its own ground the pipe is cut into.
// `share`: how much of a drain's length it takes. things: what can lie in it (ids of THINGS), most likely first.
export const ZONES = [
  { id: 'bowl',   name: 'The Bowl',          w: 84, speed: 1.00, share: 0.14, pipe: 'porcelain',  ground: 'tile',   things: ['hair', 'duck', 'roll', 'bubble'] },
  { id: 'wall',   name: 'Inside the Wall',   w: 72, speed: 1.10, share: 0.20, pipe: 'copper',     ground: 'lath',   things: ['hair', 'brush', 'toy', 'slime', 'chili', 'bubble', 'prune'] },
  { id: 'cellar', name: 'The Cellar',        w: 66, speed: 1.20, share: 0.22, pipe: 'iron',       ground: 'stone',  things: ['valve', 'toy', 'brush', 'jet', 'slime', 'flush', 'roll', 'clog'] },
  { id: 'street', name: 'Under the Street',  w: 70, speed: 1.30, share: 0.22, pipe: 'terracotta', ground: 'earth',  things: ['root', 'fish', 'valve', 'jet', 'hair', 'chili', 'prune', 'clog', 'bubble'] },
  { id: 'sewer',  name: 'The Sewer',         w: 96, speed: 1.42, share: 0.22, pipe: 'brick',      ground: 'dark',   things: ['berg', 'duck', 'fish', 'root', 'jet', 'slime', 'flush', 'chili', 'roll', 'clog'] },
];
export const ZONE_IDS = ZONES.map((z) => z.id);
// How long a drain is. length: what the generator aims for (real drains come out about a tenth longer: read drain.length). about: seconds of a clean run
export const SIZES = {
  short:  { name: 'Short',  length: 10000, about: 45 },
  normal: { name: 'Normal', length: 17000, about: 70 },
  long:   { name: 'Long',   length: 26000, about: 110 },
};
export const SIZE_IDS = Object.keys(SIZES);

/* ------------------------------------------------------------------ what a drain is made of (built by js/game buildDrain; read by everybody) */
// drain = { seed, size, length (the course from the mouth of the bowl to the outfall, in units),
//   segs: [seg],            // the pipes. The course is a chain of segs that sometimes FORKS into two segs which JOIN again
//   bowl: { x, y, r },      // the toilet bowl seen from above: its middle and radius; segs[0] starts at its hole
//   end: { x, y, a },       // the outfall: where the last pipe ends and which way it points
//   zones: [{ id, from, to }],          // course distances
//   things: [thing],        // everything lying in the pipes at the start (the race keeps its own live copy)
//   bounds: { x0, y0, x1, y1 } }
// seg = { id (its index), n (points), x: Float32Array(n), y: Float32Array(n), w: Float32Array(n) (HALF the inside width at each point),
//   tx, ty: Float32Array(n) (unit tangent), ds (units between points along this seg),
//   s0, s1,                 // COURSE distance at its first and last point. Both arms of a fork cover the same s0..s1 whatever their own
//                           // lengths, so "who is ahead" is fair: course distance at point i = s0 + (s1 - s0) * i / (n - 1)
//   next: [ids], prev: [ids],           // one each, two at a fork / a join, none at the ends
//   zone (index into ZONES), bridge: bool, over: id | -1 }
// A BRIDGE is a short seg where the pipe crosses OVER an older part of the drain (a loop that comes back round across itself); `over`
// is the seg it crosses. Walls only ever belong to the pipe a poop is in: a poop under a bridge is not touched by it.
// thing = { id, kind (THINGS id), seg, i (the point of that seg it sits at), s (course distance), side (units across from the middle
//   line, see TUNE's note), x, y, a, r, look (index into LOOKS[kind]), state: 'there' | 'taken' | 'hit' | 'gone',
//   amp, period, phase (movers), len (jets, brushes, roots: how far they reach), by (who threw it, clogs) }

/* ------------------------------------------------------------------ what lies in a pipe */
// solid: touching it is a hit, exactly like a wall.   soft: it does something else.   pick: swim through it to take it; it works at once
// (there are only two buttons, and they steer). move: 'sway' from side to side across the pipe, 'spin' about its own middle (a bar, `len`
// long, that leaves a way past at any moment), 'swim' along the pipe TOWARDS the poops, weaving.
export const THINGS = {
  hair:   { solid: true, r: 22, name: 'a hairball' },
  toy:    { solid: true, r: 19, name: 'a lost toy' },
  duck:   { solid: true, r: 20, move: 'sway', name: 'a rubber duck bobbing from side to side' },
  brush:  { solid: true, r: 11, reach: 0.5, name: 'a toothbrush stuck in from one wall, half way across' },
  root:   { solid: true, r: 12, reach: 0.55, name: 'a tree root grown in through the wall' },
  valve:  { solid: true, r: 10, move: 'spin', name: 'a valve: a bar turning in the pipe' },
  fish:   { solid: true, r: 16, move: 'swim', name: 'a goldfish coming the other way' },
  berg:   { solid: true, r: 46, name: 'a fatberg, with a way round it' },
  slime:  { soft: 'slow', r: 46, name: 'slime: slow going' },
  jet:    { soft: 'push', r: 60, name: 'a side pipe pouring in: it shoves you across' },
  roll:   { pick: 'life',   r: 20, name: 'a toilet roll: one more life' },
  bubble: { pick: 'shield', r: 20, name: 'a soap bubble: the next hit only pops it' },
  chili:  { pick: 'boost',  r: 20, name: 'a chili: faster for a moment' },
  prune:  { pick: 'small',  r: 20, name: 'a prune: a smaller poop for a while' },
  flush:  { pick: 'flush',  r: 22, name: 'a flush handle: the water carries you down the middle' },
  clog:   { pick: 'clog',   r: 20, name: 'a hairball to throw: it lands in the other poop\'s way' },
};
export const THING_IDS = Object.keys(THINGS);
export const LOOKS = { toy: ['car', 'brick', 'dino', 'marble'], duck: ['yellow', 'pirate'], fish: ['gold', 'spotty'], hair: ['dark', 'ginger'] };      // the rules only deal them out; a kind not listed has one look
export const spriteOf = (kind, look = 0) => { const l = LOOKS[kind]; return l && look > 0 && l[look] ? `thing.${kind}.${l[look]}` : `thing.${kind}`; };

/* ------------------------------------------------------------------ whose poop it is (the friends, as in the other games: only the colour changes) */
export const ANIMALS = {
  rabbit:   { name: 'Bun-Bun',   animal: 'Rabbit',   poo: { color: [104, 62, 34] } },
  wombat:   { name: 'Cubby',     animal: 'Wombat',   poo: { color: [92, 56, 30] } },
  penguin:  { name: 'Squirt',    animal: 'Penguin',  poo: { color: [226, 120, 150] } },
  goose:    { name: 'Honk',      animal: 'Goose',    poo: { color: [104, 132, 52] } },
  cow:      { name: 'Patty',     animal: 'Cow',      poo: { color: [98, 66, 30] } },
  hippo:    { name: 'Propeller', animal: 'Hippo',    poo: { color: [86, 58, 34] } },
  bird:     { name: 'Splat',     animal: 'Pigeon',   poo: { color: [236, 232, 220] } },
  elephant: { name: 'Dumpy',     animal: 'Elephant', poo: { color: [100, 78, 40] } },
};
export const ANIMAL_IDS = Object.keys(ANIMALS);
export const PLAYER_COLORS = [[240, 34, 122], [40, 154, 156]];      // player 1 hot pink, player 2 teal: rings, arrows, HUD

/* ------------------------------------------------------------------ the keys (KeyboardEvent.code) */
// In a race ANY key swaps the way a poop is turning. One player: every key there is but the ones in NOT_KEYS. Two players share one keyboard: HALVES[0] is player 1's (the left
// hand's side), HALVES[1] player 2's (the right hand's, with the arrows and the number pad). They are places on the keyboard, so the letters on the caps do not matter.
// The space bar lies under both players' thumbs: with two it is nobody's.
const keys = (s) => s.trim().split(/\s+/);
export const HALVES = [
  keys(`Backquote Digit1 Digit2 Digit3 Digit4 Digit5   KeyQ KeyW KeyE KeyR KeyT   KeyA KeyS KeyD KeyF KeyG   IntlBackslash KeyZ KeyX KeyC KeyV KeyB`),
  keys(`Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal IntlYen Backspace   KeyY KeyU KeyI KeyO BracketLeft BracketRight Backslash   KeyH KeyJ KeyK KeyL Semicolon Quote Enter
    KeyN KeyM Comma Period Slash IntlRo   ArrowLeft ArrowRight ArrowUp ArrowDown   Insert Delete Home End PageUp PageDown
    Numpad0 Numpad1 Numpad2 Numpad3 Numpad4 Numpad5 Numpad6 Numpad7 Numpad8 Numpad9 NumpadAdd NumpadSubtract NumpadMultiply NumpadDivide NumpadDecimal NumpadEqual NumpadComma NumpadEnter`),
];
/** These pause. */
export const PAUSE_KEYS = ['Escape', 'KeyP'];
/** Never a swap, and never kept from the browser or the site: Tab, F1 to F12 (F2 is the site's "like this game"), keys that only change other keys, locks, media keys. */
export const NOT_KEYS = /^(Escape|Tab|F\d+|Shift.*|Control.*|Alt.*|Meta.*|OS.*|Fn.*|Hyper|Super|CapsLock|NumLock|ScrollLock|PrintScreen|Pause|ContextMenu|Audio.*|Media.*|Volume.*|Brightness.*|Browser.*|Launch.*|Power|Sleep|WakeUp|Eject|Unidentified|)$/;
/** In the menus left and right are still left and right: these turn a player's own poop on the setup screen. */
export const MENU_KEYS = [{ left: ['KeyA'], right: ['KeyD'] }, { left: ['ArrowLeft', 'KeyJ'], right: ['ArrowRight', 'KeyL'] }];

/* ------------------------------------------------------------------ the views: who is seen where, and the camera's sums */
// stage.views = [{ player, x, y, w, h (its rectangle on the sheet), ax, ay (the point of the sheet the camera's place is drawn at),
//                  cam: { x, y, rot, zoom }, dim: 0..1 (a stuck poop's view goes dark) }]
// A world point is drawn on the sheet at toView(). The stage turns `rot` so that the pipe ahead of the poop runs DOWN the screen.
export function toView(view, wx, wy, out = {}) {
  const c = view.cam, co = Math.cos(c.rot), si = Math.sin(c.rot), dx = wx - c.x, dy = wy - c.y;
  out.x = view.ax + c.zoom * (co * dx - si * dy); out.y = view.ay + c.zoom * (si * dx + co * dy);
  return out;
}
export function toWorld(view, sx, sy, out = {}) {
  const c = view.cam, co = Math.cos(c.rot), si = Math.sin(c.rot), dx = (sx - view.ax) / c.zoom, dy = (sy - view.ay) / c.zoom;
  out.x = c.x + co * dx + si * dy; out.y = c.y - si * dx + co * dy;
  return out;
}

/* ------------------------------------------------------------------ every picture the game asks the art for */
// Clay, lit from the top left, seen from straight above (the whole game is a cut-away seen flat). Anchored at their middle unless said.
// Things that point somewhere are drawn pointing along +x (angle 0); the stage turns them.
export const SPRITES = [
  'poop', 'poop.hit', 'poop.out',          // a poop seen from above, 64 x 44, pointing +x, PALE so its owner's colour tints it; no face on these. .hit: squashed flat against something; .out: stuck, sunk
  'face.swim', 'face.left', 'face.right', 'face.ouch', 'face.zoom', 'face.out', 'face.win',      // its face, laid over it, 64 x 44, not tinted: big black eyes and a mouth, no nose. left / right: looking where it is turning
  'thing.hair', 'thing.hair.ginger',       // 48 across
  'thing.toy', 'thing.toy.brick', 'thing.toy.dino', 'thing.toy.marble',      // 42 across (the first is a toy car)
  'thing.duck', 'thing.duck.pirate',       // 44 across, facing +x
  'thing.brush',                           // a toothbrush 120 long lying along +x, anchored at its handle END (the wall end); the stage scales its length
  'thing.root',                            // a root 120 long along +x, anchored at its wall end
  'thing.valve',                           // a bar 150 long along +x with a hub in the middle, anchored at the hub
  'thing.fish', 'thing.fish.spotty',       // 40 x 26, facing +x
  'thing.berg',                            // a fatberg, 100 across
  'thing.slime',                           // a patch of green slime, 100 across, see-through at the edges
  'thing.jet',                             // the mouth of a side pipe, 70 x 60, anchored where the water comes out, pouring along +x; the stage makes the water from drops
  'pick.roll', 'pick.bubble', 'pick.chili', 'pick.prune', 'pick.flush', 'pick.clog',      // 46 across each, plainly what they are, bright, a pale rim so they read as "take me"
  'shield',                                // the soap bubble round a poop, 80 across, see-through
  'ring',                                  // a flat ring, 64 across, white: tinted with a player's colour and laid under their poop
  'arrow',                                 // a small clay arrow, 30 across, pointing +x, white: which way the poop is veering
  'bowl',                                  // the toilet bowl from above, 760 x 900: seat, water, the hole near the bottom of the oval at (380, 640). Anchored at the hole
  'outfall',                               // the end: a pipe mouth in a sea wall with open water below, 900 x 700, the pipe's mouth at (450, 120) pointing down. Anchored at the mouth
  'splat.0', 'splat.1', 'splat.2', 'splat.3',      // what a hit leaves on the wall, white, 70 across
  'skid.0', 'skid.1',                      // a smear along +x, 120 x 30, white
  'drop.0', 'drop.1',                      // a flying droplet, white
  'bub.0', 'bub.1',                        // a small air bubble, white
  'puff.0', 'puff.1',                      // gas, white
  'spark.0', 'star',                       // a little clay ring; a toilet roll (the game's star)
];
