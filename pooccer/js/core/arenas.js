// Pooccer: the places to play in. All data, no code that runs by itself. Pitch units (catalog.js): 0, 0 top left, 1440 x 780, a goal in the middle of each short end.
//   solids: what stands on the floor. Every one is a pill: from a to b (the same point: a disc), r round it. wall: it grows out of the wall, and the corner between them is filled in softly (FILL).
//           bouncy: the ball is thrown back off it. js/game/pitch.js runs into them, js/art/places.js sculpts them: both read this list, so what you see is what you hit.
//   balls:  where the ball may lie at a kick-off; they take turns. Each must be as far from one side as from the other.
//   cans:   where the beans stand.    patches: round places with another floor.    launch: a strip that sends the ball on, see pitch.js.
// Fair to both sides: a place looks the same turned half round the middle, or mirrored left to right.
const L = 1440, W = 780, X = L / 2, Y = W / 2;
export const FILL = 64;

/** Floors. Against the bathroom tiles, which are 1. grip: how hard the tyres hold in a slide. push: how well the engine and the brakes bite. roll: how soon the ball slows down.
    say: one word or two for the setup; slip: 0 none .. 4, for the little gauge there. */
export const FLOORS = {
  tiles:  { name: 'Wet tiles',   say: 'slides a little',      slip: 2, grip: 1,    push: 1,    roll: 1 },
  boards: { name: 'Waxed wood',  say: 'slides, rolls far',    slip: 3, grip: 0.68, push: 0.92, roll: 0.7 },
  ice:    { name: 'Ice',         say: 'very slippery',        slip: 4, grip: 0.3,  push: 0.62, roll: 0.45 },
  slime:  { name: 'Slimy stone', say: 'slides quite a bit',   slip: 3, grip: 0.58, push: 0.9,  roll: 1 },
  sand:   { name: 'Wet sand',    say: 'grips, the ball stops soon', slip: 1, grip: 1.75, push: 1, roll: 2.1 },
  carpet: { name: 'Deep carpet', say: 'sticks, no sliding',   slip: 0, grip: 3.2,  push: 1.12, roll: 1.5 },
  lawn:   { name: 'Lawn',        say: 'grips, puddles slip',  slip: 1, grip: 1.35, push: 1,    roll: 1.35 },
  puddle: { name: 'Puddle',      say: 'slippery',             slip: 4, grip: 0.22, push: 0.7,  roll: 1.1 },
  dust:   { name: 'Moon dust',   say: 'floaty',               slip: 4, grip: 0.42, push: 0.72, roll: 0.5 },
};
const CANS = [[0.27, 0.12], [0.73, 0.88], [0.27, 0.88], [0.73, 0.12]], pill = (ax, ay, bx, by, r, o = {}) => ({ a: [ax, ay], b: [bx, by], r, ...o }), disc = (x, y, r, o) => pill(x, y, x, y, r, o);
/** the same turned half round the middle */
const turned = (l) => [...l, ...l.map((s) => ({ ...s, a: [L - s.a[0], W - s.a[1]], b: [L - s.b[0], W - s.b[1]] }))], flipX = (l) => [...l, ...l.map((s) => ({ ...s, a: [L - s.a[0], s.a[1]], b: [L - s.b[0], s.b[1]] }))];

/* look: floor: which pattern (clay.js, WALL: 0 tiles), its colours. side: the wall, left and right half. line: what is painted on the floor. ground: what lies round it. dust: what wheels throw up.
   map: the floor and the solids on the little map. */
export const ARENAS = {
  washroom: { name: 'The Washroom', say: 'Wide open', floor: 'tiles', solids: [],
    look: { pattern: 0, colors: [[216, 226, 220], [202, 217, 212], [226, 222, 206], [150, 164, 164]], side: [[206, 92, 146], [62, 146, 164]], line: [246, 240, 226], ground: [0.215, 0.150, 0.27], dust: [0.93, 0.92, 0.90], map: ['#cfe0d8', '#b06a92'] } },
  squeeze: { name: 'The Squeeze', say: 'Through the neck, and it shoots on', floor: 'boards',
    solids: [disc(X, -210, 420, { wall: true }), disc(X, W + 210, 420, { wall: true })], launch: { x: X, w: 84, v: 800, aim: 128 }, cans: [[0.165, 0.2], [0.835, 0.8], [0.165, 0.8], [0.835, 0.2]],
    look: { pattern: 1, colors: [[238, 205, 150], [222, 182, 122], [246, 220, 176], [150, 104, 62]], side: [[222, 84, 58], [222, 84, 58]], line: [255, 250, 238], ground: [0.13, 0.17, 0.33], dust: [0.96, 0.90, 0.78], map: ['#eccf9a', '#d4503a'] } },
  plunger: { name: 'Plunger Pond', say: 'A rubber plunger in the middle', floor: 'ice',
    solids: [disc(X, Y, 92, { bouncy: true })], balls: [[X, Y - 236], [X, Y + 236]],
    look: { pattern: 2, colors: [[206, 232, 246], [172, 212, 238], [246, 252, 255], [120, 176, 214]], side: [[238, 244, 250], [238, 244, 250]], line: [230, 92, 104], ground: [0.10, 0.20, 0.34], dust: [0.94, 0.98, 1], map: ['#c6e4f4', '#d83a34'] } },
  sbend: { name: 'The S-Bend', say: 'Round one pipe, then the other', floor: 'slime',
    solids: turned([pill(500, -60, 492, 170, 36, { wall: true }), pill(492, 170, 538, 414, 36, { wall: true })]),
    look: { pattern: 3, colors: [[150, 172, 150], [128, 152, 138], [170, 184, 150], [70, 88, 84]], side: [[92, 104, 128], [92, 104, 128]], line: [214, 226, 160], ground: [0.10, 0.17, 0.15], dust: [0.78, 0.86, 0.70], map: ['#93ab93', '#d98a3c'] } },
  island: { name: 'Poo Island', say: 'Two ways round', floor: 'sand',
    solids: [pill(X - 128, Y, X + 128, Y, 112)], balls: [[X, Y - 250], [X, Y + 250]],
    look: { pattern: 4, colors: [[246, 224, 176], [234, 204, 148], [255, 240, 206], [206, 168, 112]], side: [[52, 164, 196], [52, 164, 196]], line: [255, 252, 240], ground: [0.05, 0.25, 0.36], dust: [0.96, 0.86, 0.66], map: ['#f0d9a6', '#4c9c4e'] } },
  lounge: { name: 'The Lounge', say: 'Four bouncy pouffes', floor: 'carpet',
    solids: flipX([disc(500, 212, 50, { bouncy: true }), disc(500, W - 212, 50, { bouncy: true })]),
    look: { pattern: 5, colors: [[196, 164, 206], [224, 196, 214], [240, 218, 190], [160, 124, 178]], side: [[128, 72, 44], [128, 72, 44]], line: [255, 244, 222], ground: [0.27, 0.13, 0.10], dust: [0.90, 0.82, 0.92], map: ['#cbaed4', '#eab02e'] } },
  garden: { name: 'The Back Garden', say: 'A ring of hedges, two puddles', floor: 'lawn',
    solids: turned([pill(470, 246, 606, 148, 30), pill(470, W - 246, 606, W - 148, 30)]), patches: [{ x: 262, y: 236, r: 84, floor: 'puddle' }, { x: L - 262, y: W - 236, r: 84, floor: 'puddle' }],
    look: { pattern: 6, colors: [[150, 204, 104], [130, 188, 92], [255, 255, 250], [98, 164, 196]], side: [[186, 120, 72], [186, 120, 72]], line: [250, 252, 240], ground: [0.10, 0.22, 0.10], dust: [0.78, 0.88, 0.60], map: ['#9ccb72', '#3f8038'] } },
  moon: { name: 'Number Two Moon', say: 'Cut corners, two boulders', floor: 'dust',
    solids: [...turned([pill(-60, 176, 330, -60, 62, { wall: true }), pill(-60, W - 176, 330, W + 60, 62, { wall: true })]), disc(X, 172, 54), disc(X, W - 172, 54)],
    look: { pattern: 7, colors: [[178, 180, 200], [158, 160, 186], [206, 208, 222], [116, 116, 148]], side: [[104, 88, 160], [104, 88, 160]], line: [250, 214, 96], ground: [0.05, 0.05, 0.13], dust: [0.84, 0.85, 0.94], map: ['#b3b4cb', '#6f62a8'] } },
};
for (const id in ARENAS) { const a = ARENAS[id]; a.id = id; a.balls ||= [[X, Y]]; a.cans ||= CANS; a.patches ||= []; }
export const ARENA_IDS = Object.keys(ARENAS);
/** one of them by lot, but not `not` */
export const anyArena = (not, r = Math.random()) => { const l = ARENA_IDS.filter((a) => a !== not); return l[(r * l.length) | 0]; };
