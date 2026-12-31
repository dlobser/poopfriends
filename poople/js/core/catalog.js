// Poople: every number, name and word (CONTRACT.md).
export const FACES = [
  { id: 'poo', name: 'Poo', many: 'poos', one: 3 }, { id: 'corn', name: 'Corn', many: 'corns', one: 2 },
  { id: 'bean', name: 'Bean', many: 'beans', one: 0 }, { id: 'chili', name: 'Chili', many: 'chilis', one: 0 }, { id: 'prune', name: 'Prune', many: 'prunes', one: 0 }, { id: 'fly', name: 'Fly', many: 'flies', one: 0 },
];
/** three of a kind, in lumps, by face (flies never make a set). TIMES: what four and five of a kind in one roll are worth; PUSH: what they are worth when pushed for */
export const SETS = [12, 8, 5, 9, 7, 0], TIMES = { 3: 1, 4: 2, 5: 4 }, PUSH = { 4: 4, 5: 6 };
export const SQUEEZE = { from: 4, order: [3, 4, 2], win: [0, 0, 12, 20, 16, 0] }, FLY = { face: 5, from: 2, eats: 1, pays: 0 }, BUFFET = { sure: 6, win: 16 };
export const GAMBLES_ON = true;
/** what stays on the floor when a stack falls: half of it, rounded down */
export const LEFT = { part: 1 / 2 };
/** lumps to win, by length; with many players less, so that a game ends */
export const LENGTHS = { short: { name: 'Short', to: 60 }, regular: { name: 'Regular', to: 100 }, long: { name: 'Long', to: 130 } }, LENGTH_IDS = Object.keys(LENGTHS);
export const targetFor = (length, players) => Math.round(LENGTHS[length].to * (players <= 4 ? 1 : players <= 6 ? 0.75 : 0.65) / 5) * 5;
/** the computer's three temperaments */
export const TEMPERS = { careful: { name: 'Clencher', say: 'careful' }, steady: { name: 'Clockwork', say: 'steady' }, greedy: { name: 'Gusher', say: 'greedy' } }, TEMPER_IDS = Object.keys(TEMPERS);

/** Training: a short game against the careful one. COACHES: who stands at the side, the first of them who does not play */
export const TRAINING = { length: 'short', who: 'careful' }, COACHES = ['cow', 'hippo', 'goose', 'elephant', 'wombat', 'bird', 'penguin', 'rabbit', 'kengo'];

/* ---- how long things take, seconds */
export const TIME = { walk: 0.55, roll: 1.05, dare: 1.9, aside: 0.34, lump: 0.055, lumps: 1.1, hold: 0.55, fall: 2.7, floor: 0.7, offer: 0.45, clean: 0.7, win: 2.9, lock: 0.35, calm: 24, rest: 20 };      // calm: pictures a second while only the stack sways; rest: after so many seconds of nobody pressing anything, none; mark: the coach shows which dice score; said, idea: how long his cards stay outside Training

/* the gambles: their names, their pictures (a face), and what they say */
export const DARES = {
  squeeze: { name: 'Squeeze', yes: 'Squeeze!', no: 'Take' }, push: { name: 'The Big Push', yes: 'Push!', no: 'Take' }, swat: { name: 'Flies!', yes: 'Swat!', no: 'Let them eat' }, buffet: { name: 'The Buffet', yes: 'Seconds!', no: 'Take' },
};
export const SETNAME = { 3: 'Log', 4: 'Clog', 5: 'Flood' };

/* the friends: names as everywhere on the site; size against each other (the figures count it) */
export const ANIMALS = {
  rabbit:   { name: 'Bun-Bun',   animal: 'Rabbit',   size: 0.92, hood: [234, 48, 130] },
  wombat:   { name: 'Cubby',     animal: 'Wombat',   size: 0.96, hood: [190, 98, 60] },
  penguin:  { name: 'Squirt',    animal: 'Penguin',  size: 0.90, hood: [96, 76, 70] },
  goose:    { name: 'Honk',      animal: 'Goose',    size: 1.00, hood: [250, 226, 200] },
  cow:      { name: 'Patty',     animal: 'Cow',      size: 1.04, hood: [250, 226, 206] },
  hippo:    { name: 'Propeller', animal: 'Hippo',    size: 1.12, hood: [178, 80, 130] },
  bird:     { name: 'Splat',     animal: 'Pigeon',   size: 0.88, hood: [24, 132, 130] },
  elephant: { name: 'Dumpy',     animal: 'Elephant', size: 1.20, hood: [42, 176, 172] },
};
export const ANIMAL_IDS = Object.keys(ANIMALS), MOST = 8;
Object.defineProperty(ANIMALS, 'kengo', { value: { name: 'Kengo', animal: 'Kengo', size: 0.92, hood: [90, 60, 50] } });      // the figures know him; he is not on the list
export const STAGE = { figure: 0.19 };      // js/figure: how tall a friend is at scale 1, of 900
export const TUNE = { tall: 172 };          // how tall a friend stands at k 1, room units
/** every seat's own colour: its name plate and its flag */
export const COLORS = [[240, 34, 122], [30, 140, 178], [226, 112, 30], [110, 74, 168], [58, 148, 82], [196, 52, 44], [150, 98, 50], [60, 84, 160]];

export const KEYS = { roll: ['Space', 'Enter', 'NumpadEnter'], keep: ['KeyK', 'Backspace'] };

/* ---- the room: units, 0, 0 its top left corner, y DOWN. lid: the top of the closed toilet, where the stack stands; me: the friend whose turn it is; tray: middle and half size, row: where the dice lie, rail: where they go when set aside */
export const VIEW = { w: 1600, h: 900 };      // LIVE, set by main: 1600 x 900 or more lying down, 900 x 1035..2000 upright
export const ROOMS = {
  wide: { W: 1600, H: 900, wall: 500, lid: [762, 474], base: 610, me: [596, 612, 1.3], pile: [930, 606], tray: [800, 712, 290, 82], row: [748, 104], rail: [660, 62], card: [1010, 330], buttons: [800, 846], high: 400 },
  tall: { W: 900, H: 1440, wall: 1010, lid: [385, 992], base: 1130, me: [178, 1134, 1.4], pile: [560, 1128], tray: [450, 1300, 400, 118], row: [1352, 144], rail: [1226, 92], card: [716, 790], buttons: [450, 0], high: 400 },
};
export const LAY = { upright: false, coach: false, x: 0, y: 0, z: 1, room: ROOMS.wide };      // LIVE: x, y the room's top left corner on the sheet; z: sheet units to a room unit; coach: his card needs a place (upright: between the room and the buttons)
export function place(upright = LAY.upright) {
  const R = upright ? ROOMS.tall : ROOMS.wide, up = VIEW.h > VIEW.w; LAY.upright = upright; LAY.room = R; const top = up ? 84 : 0, foot = up ? (LAY.coach ? 500 : 300) : 0; LAY.z = Math.min(VIEW.w / R.W, (VIEW.h - top - foot) / R.H); LAY.x = (VIEW.w - R.W * LAY.z) / 2; LAY.y = up ? top + Math.max(0, (VIEW.h - top - foot - R.H * LAY.z) / 2) : (VIEW.h - R.H * LAY.z) / 2; return LAY;
}
/** Where everybody waits: [{ x, y: the floor under them, k: how big, fx: the friend, hx: the heap, face }]. Round the room the way the clock goes, from the lower left. */
export function spots(n, upright) {
  const out = [], cell = (x, y, k, w) => out.push({ x, y, k, w, fx: x - w * 0.235, hx: x + w * 0.225, face: upright ? (x < 450 ? 1 : -1) : x < 800 ? 1 : -1 });
  if (upright) { const a = Math.ceil(n / 2), row = (m, y, back) => { const q = Math.min(340, 880 / m); for (let i = 0; i < m; i++) cell(450 + ((back ? m - 1 - i : i) - (m - 1) / 2) * q, y, Math.min(1.05, q / 232), Math.min(q, 270)); }; row(a, 214, false); row(n - a, 470, true); return out; }
  const a = Math.ceil(n / 2), side = (m, x, l) => { const B = 566, F = 826, two = (y, q) => [cell(x - q * 103, y, 0.86, 204), cell(x + q * 103, y, 0.86, 204)]; if (m === 1) cell(x, F, 1.3, 330); else if (m === 2) (l ? [F, B] : [B, F]).forEach((y) => cell(x, y, 1.05, 270)); else if (m === 3) { if (l) { cell(x, F, 0.95, 240); two(B, 1); } else { two(B, 1); cell(x, F, 0.95, 240); } } else if (l) { two(F, -1); two(B, 1); } else { two(B, 1); two(F, -1); } };
  side(a, 222, true); side(n - a, 1378, false); return out;
}
