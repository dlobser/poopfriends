// The climb's simulation: the engine test's live layer (sleeping clay grid, loose chunks, the hero) grown into a tall
// level, with a camera, pools, swinging lamps, enemies, flags, hearts and an end. See CONTRACT.md.
//
// Footing rule: the hero only ever stands on grid cells that are at least half full. Loose chunks push against him softly
// but never carry him. He is moved by exact sweeps (no penetration, no correction afterwards), so resting contact is
// exactly still.
//
// One grid holds all terrain: everything can be eaten, blasted or dissolved, the tougher the slower. Fixed cells (platforms,
// walls, gum) hang where they are; the rest falls when it is cut loose. Poop comes out of two cannons (see "the two
// cannons"), keeps the colour of what he ate, and is pressed into the grid as cells 128 | material when it lands.
//
// Cost: nothing scans the whole level in a step. Chunks are sorted only over the rows they occupy; enemies, taps and
// lamps far outside the view sleep.
import { monkey } from './boss-monkey.js';
import { mushroom } from './boss-mushroom.js';
import { stoker } from './boss-stoker.js';
import { washer } from './boss-washer.js';
import { shark } from './boss-shark.js';
import { hand } from './boss-hand.js';
import { stageOf } from './stages.js';
import { VW, VIEW, CELL, GW, HERO, GUT, HEARTS, MAT, POO, POOLS, STREAM, START, TUNE, POWERUPS, MOVE, BOSS_FOODS, FEASTS } from './consts.js';

const W = VW, HW = HERO.w / 2, HH = HERO.h, EPS = 0.02;
const FULL = 128;                 // a cell is solid from here
const SLOT = 250;                 // one gut slot, in cells of clay
const VOL = Math.PI / (CELL * CELL);              // chunk volume in cells = VOL * r * r
const RMAX = 12, MAXP = 3000;

// hero tuning (px, s)
const RUN = MOVE.run, ACC = 2300, DEC = 3000, TURN = 4000, AIR = 1800;
const JUMP_V = 568, G_UP = 1560, G_CUT = 4200, G_FALL = 2150, VMAX = 720, VMAX_FAST = 900;
const COYOTE = 0.1, BUFFER = 0.12, STEP = 8;
const BITE_R = 22, BITE_DT = 0.2, RIM = 16, EAT_RUN = 130, EAT_UP_RUN = 95;       // slower while eating uphill: a steeper tunnel
const SWIM = 85, WADE = 110;
const PLOUGH_WAIT = 0.3;            // pushing against his own poo with no way over it: he shoves it behind him
// the stream (see world.stream)
const FLOW = SLOT / 0.9;            // cells a second, whatever the settings
const V0 = 560, R0 = 5.1;           // speed and radius of the default chunk: what recoil and hits are measured against
const JET = [0, 140, .45, 135, 1.35, 122, 2.25, 104, 3.15, 50, 3.6, 34, 3.75, 0];     // spraying down in the air: seconds of it in this flight, climb in px/s
const FEED = .37;                   // spraying down on his feet: the share that goes straight under them
const KICK_GROUND = 40, KICK_AIR = 150;
const V1 = VOL * R0 * R0;           // the default chunk, in cells
const KICK_COFFEE = 320, AIR_T = .16, FAN = 22 / 57.3, BOOM_COST = 4, ROCKET = 2.5, PREY_R = 420, NUDGE = 60;      // a chili chunk uses up four chunks of gut
const ACID = 1, STICKY = 4, LIGHT = 8, HEAVY = 16, HOMING = 32, FUSE = 64, LUMP = 128, ROCK = 256, PUFF = 512, POOP = 1024, NUDGED = 2048, DRILL = 4096, BIT = 8192, GOO = 16384, MELT = 32768;       // what a chunk is by now; the low bits (up to 32) are parts.fx
const PAD_V = 875, PAD_HELD = 842;  // off a bouncy pad: 1.8 times a jump, 2.3 with jump held (that rise is pulled down less, so it needs less speed)
const CLOUD_R = 72;                 // the lemon's mist
const NOT_POOP = 64;                // parts.fx: a crumb of terrain, not something he pooped
const IDS = [null, ...Object.keys(POWERUPS)], IDN = Object.fromEntries(IDS.map((s, k) => [s, k]));
const { coffee: COFFEE, nugget: NUGGET, chili: CHILI, lemon: LEMON, gum: GUM, marshmallow: MARSH, nut: NUT, sprinkles: SPRINK, prune: PRUNE, magnet: MAGNET } = IDN;
// chunks
const G_PART = 1250, SETTLE_T = 0.2, HC = 16, HX = W / HC;
// the game
const SAFE = 1.5, STUN = 0.22, DEAD_T = 1.2, SOAP_V = 70, DUCK_V = 60, BUB_V = 75, BUB_SEE = 400, BUB_R = 18, NEAR = 360;   // NEAR: px above and below the view within which things are awake
const TAP = .22, IDLE = .5;          // the eat button: a tap shorter than TAP latches it; IDLE seconds with nothing to eat let it go
const LOB_SEE = 440, LOB_TELL = .6; // throwers
const DUNG = 7;                     // grid.kind of the monkey's dung: cannot be eaten, crumbles
const HIT = .1;                     // what a default chunk takes off a boss (of 100)
// the dirty duck: how far it poops, seconds of warning, then of straining (the poop leaves DROP_AT before the end of that), before when in a climb it holds back.
// What each kind does: sp = speed over the ground px/s (it sets how long it flies), g = gravity, r = size, n = how many, gap = seconds between them (0: a fan),
// shove = how hard it knocks him (px/s; less than 0: back toward the duck), wide = half the width of the smear, slip = seconds the smear stays slippery
const DUMP_NEAR = 120, DUMP_SEE = 520, DUMP_TELL = .62, DUMP_PUSH = .44, DROP_AT = .34, DUMP_CALM = 20, SLICK = 8, TACKY = 9, SLIMED = 10, GLUED = 2;
const DUMP = {
  nugget: { sp: 380, r: 18, shove: 440, wide: 64, slip: 5 }, nut: { sp: 470, r: 15, shove: 540, wide: 44, slip: 4 }, coffee: { sp: 660, g: 420, r: 12, shove: 380, wide: 36, slip: 4 },
  chili: { sp: 400, r: 15 }, lemon: { sp: 420, r: 14 }, gum: { sp: 420, r: 15 }, marshmallow: { sp: 270, g: 300, r: 19 },
  sprinkles: { sp: 430, r: 10, n: 3, gap: 0, shove: 390, wide: 26, slip: 4 }, prune: { sp: 400, r: 11, n: 3, gap: .12, shove: 350, wide: 62, slip: 8 }, magnet: { sp: 340, g: 240, r: 14, shove: -380, wide: 40, slip: 4 },
};
const DUMP_INK = { nugget: [1, .75, .12], nut: [.45, .45, .5], coffee: [.4, .22, .1], chili: [.85, .2, .15], lemon: [1, .9, .2], gum: [1, .4, .68], marshmallow: [1, .95, .85], sprinkles: [.42, .8, .3], prune: [.4, .15, .45], magnet: [.8, .2, .25] };      // the food it is nearest to is what its poop is made of
// round 7: things that throw him up (material `bounce`), things he slides on (`slick`), thick pools, bubbles to ride
const CAP_V = 1.45 * JUMP_V, CAP_HELD = 1.6 * JUMP_V, SQUASH = .07;        // off a mushroom: 2.2 times a jump's height, 2.7 with jump held; SQUASH: seconds he is pressed into it first
const SLIME = .2, GLIDE = .12, THICK_SWIM = 72, THICK_JUMP = 520;        // the share of his grip that slime leaves him: SLIME as he turns and gets going, GLIDE when he only wants to stop; in oil: afloat px/s, out of it (level.js plans every pool with 520)
const LIFT_R = 42, LIFT_V = 60, LIFT_UP = 260, LIFT_STEER = 95;       // a bubble: radius, px/s up, how high it goes, how fast he can steer it
// round 8: steam that lifts him, hot pipes, valve wheels
const STEAM_V = 300, STEAM_TOP = 280, STEAM_W = 40, STEAM_A = 3400;       // a vent's column: px/s up in it, how high it carries, half its width, how fast it takes hold
const COOL_T = 6, BLINK = 1, WHEEL = 14, WHEEL_R = 30, COAL_MEAL = 250;       // poop keeps a pipe cool for COOL_T s and it blinks for the last BLINK; default chunks that turn a wheel (a quarter to a third of a second of a plain cannon); what a lump of clinker fills, in cells of gut
// round 9, the Laundry: washing lines, conveyor belts, washer doors that throw him up a floor
const DIP = 26, DIP_AT = 13, DIP_K = 220, DIP_C = 5, TWANG = .095;       // a line under him: how far it gives at most, how far it hangs when he stands still, its spring and its drag, how much faster he leaves it on its way up (a fifth higher)
const TUB = { hop: .22, spin: .7, w: 38, h: 66 };       // a chute: seconds he takes to hop in, seconds it spins, how near the middle of the door he has to be
// round 9, the Kitchen Drain: noodles to climb, blades, surges, slopes he slides down, the sea in the boss's room
const NOODLE = { climb: 150, hold: 34, near: 9, off: 480, bite: 40, meal: 160, pump: 1, max: .35 };       // px/s up and down; how high over his feet he holds it; how near he has to be; the hop he lets go with; what one bite takes off its end (px) and is worth (cells of gut); how hard he swings it, how far (radians)
const SURGE = { warn: 1, press: 1.7, tail: 1700, wash: .08 };       // seconds of gurgle before it; how much heavier he is under it (a stream: .7); px/s at which its last water comes down; seconds in which it takes a layer of poop off what it falls on
const SLIDE = { v: 190, creep: 40, run: 280, rate: 700 };       // on ground too steep to stand on: px/s down it with his hands off, while he runs against it, while he runs with it; how fast that takes hold
const SEA_HOP = 665;       // out of a boss's sea: onto a ledge 90 px over it
// round 9, the Bathroom: THE FLUSH
const FLUSH = { cover: 150, first: 20, lead: 2600, fall: 300, side: 270, drift: 110, grab: 72 };       // cover: px over his head in which a roof counts; no flush in the first seconds of a level; px/s its front comes down at; px/s he is carried at: down, along the ground to an edge, and by his own steering; grab: how near a roof has to be for him to get under it on foot
const HOP_SEE = 300, HOP_G = 1500, SLIP_T = 2, DROP_G = 900, DROP_V = 480;

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const toward = (v, t, d) => v < t ? Math.min(t, v + d) : Math.max(t, v - d);
const rOf = (vol) => Math.sqrt(vol / VOL);

const BOSSES = { monkey, mushroom, stoker, washer, shark, hand };
/** Who can live in a level. move: walk (to and fro on its ledge, `v` px/s), hop, fly (drifts, and comes for him) or drip (a tap in the wall: not a creature).
 *  throws: may carry something to throw (stage.foes.toss); lively: hops higher, over gaps, and now and then for the fun of it; stays: does not go home when he is flushed;
 *  art: whose pictures stand in while its own are not baked, and whose helmet and shield places it has. All of them are done for after one stomp. A kind that is not here walks */
const KINDS = {
  soap: { move: 'walk', v: SOAP_V, throws: true, stays: true }, duck: { move: 'walk', v: DUCK_V, lively: true }, sponge: { move: 'hop', throws: true }, bubble: { move: 'fly' }, drip: { move: 'drip' },
  shroomling: { move: 'walk', v: 58, throws: true, stays: true, art: 'soap' }, slimer: { move: 'hop', throws: true, art: 'sponge' }, puff: { move: 'fly', art: 'bubble' },
  cinder: { move: 'walk', v: SOAP_V, throws: true, stays: true, art: 'soap' }, ember: { move: 'hop', throws: true, art: 'sponge' }, wisp: { move: 'fly', art: 'bubble' },
  sock: { move: 'walk', v: SOAP_V, throws: true, stays: true, art: 'soap' }, iron: { move: 'hop', throws: true, art: 'sponge' }, moth: { move: 'fly', art: 'bubble' },
  roll: { move: 'walk', v: SOAP_V, throws: true, stays: true, art: 'soap' }, plunger: { move: 'hop', throws: true, art: 'sponge' }, spray: { move: 'fly', art: 'bubble' },
  roach: { move: 'walk', v: 105, throws: true, stays: true, art: 'soap' }, meatball: { move: 'hop', throws: true, art: 'sponge' }, fly: { move: 'fly', art: 'bubble' },
};
for (const k in KINDS) { const K = KINDS[k]; K.fly = K.move === 'fly'; K.hops = K.move === 'hop'; K.art ||= k; }
const kindOf = (k) => KINDS[k] || KINDS.soap;
/** pictures that may not be baked yet, and the old one that is drawn until they are */
const STAND_IN = { spore: 'suds', 'pod.0': 'brush.0', 'pod.stuck': 'brush.stuck', 'lift.0': 'bubble.0', 'lift.1': 'bubble.1', 'lift.pop': 'bubble.pop', 'cloud.0': 'bubble.0', 'cloud.1': 'bubble.1', grate: 'spout', 'lamp.cage': 'lamp', jar: 'shield', 'jar.broken': 'pop.1', button: 'suds', 'peg.0': 'brush.0', 'peg.stuck': 'brush.stuck', 'powder.0': 'dung', 'powder.splat': 'dung', 'spout.tap': 'spout', 'lamp.tube': 'lamp', bag: 'shield', 'bag.open': 'pop.1', pip: 'suds', tab: 'suds', 'paste.0': 'drip.0', 'paste.splat': 'drip.splat', 'comb.0': 'brush.0', 'comb.stuck': 'brush.stuck', 'lamp.globe': 'lamp', 'spout.chrome': 'spout', 'fork.0': 'brush.0', 'fork.stuck': 'brush.stuck', 'grease.0': 'drip.0', 'grease.splat': 'drip.splat', 'peel.0': 'dung', 'peel.splat': 'dung', 'lamp.strainer': 'lamp', 'spout.elbow': 'spout' };
for (const k in KINDS) if (KINDS[k].art !== k) for (const f of ['0', '1', 'flat', 'pop']) STAND_IN[k + '.' + f] = KINDS[k].art + '.' + f;
/** what falls from the top and is not a drop, a duck or food: point first, `hurt` hearts, vmax px/s, then it sticks in the ground for four seconds */
const SPIKES = { brush: { hurt: 1, vmax: 560, air: 'brush.0', stuck: 'brush.stuck' }, pod: { hurt: .5, vmax: 460, air: 'pod.0', stuck: 'pod.stuck' }, clinker: { hurt: 1, vmax: 540, air: 'clinker.0', stuck: 'clinker.stuck', lies: 9, meal: true },
  peg: { hurt: 1, vmax: 560, air: 'peg.0', stuck: 'peg.stuck' }, powder: { hurt: 0, vmax: 420, tip: 18, air: 'powder.0', stuck: 'powder.splat', lies: 8, meal: true, of: [/powder/i, /^Suds/i] },
  comb: { hurt: 1, vmax: 570, air: 'comb.0', stuck: 'comb.stuck' },
  fork: { hurt: 1, vmax: 580, air: 'fork.0', stuck: 'fork.stuck' }, peel: { hurt: 0, vmax: 380, tip: 22, air: 'peel.0', stuck: 'peel.splat', lies: 9, meal: true, slips: true, of: [/^Food banana/i, /mustard/i, /^Scraps/i] } };       // lies: seconds it stays in the ground (4); meal: it can be eaten there; tip: from its middle down to what lands first (44); of: what that meal is made of, by name (coal); slips: he slips on it

export function createWorld(level) {
  const H = level.H, GH = Math.round(H / CELL), N = GW * GH, HY = Math.ceil(H / HC);
  let seed = 0;
  const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  const stage = level.stage || stageOf('wall') || {}, TOSS = stage.foes && stage.foes.toss || 'suds';       // the stage is data (stages.js): nobody asks which one it is

  // ------------------------------------------------------------------ state
  const poolsOf = [...level.pools || []], SEA = level.sea || null;       // the sea of a boss's room is a pool like any other, and may already be among them
  if (SEA && !poolsOf.some(q => Math.abs(q.y0 - SEA.y) < 12 && q.x0 <= SEA.x0 + 40 && q.x1 >= SEA.x1 - 40)) poolsOf.push({ kind: 'water', x0: SEA.x0, x1: SEA.x1, y0: SEA.y, y1: SEA.y + (SEA.depth || 170) });
  const pools = poolsOf.map(q => ({ ...q, ...SEA && Math.abs(q.y0 - SEA.y) < 12 && q.x1 > SEA.x0 && q.x0 < SEA.x1 ? { sea: true } : null }));
  const grid = { w: GW, h: GH, cell: CELL, mat: new Uint8Array(N), amt: new Uint8Array(N), cut: new Uint8Array(N), version: 0, dirty: null };
  const { mat, amt, cut } = grid;
  const occ = new Uint8Array(N);                  // full enough to stand on
  const fix = new Uint8Array(N);                  // hangs where it is, whatever is cut away around it
  const dmg = new Uint8Array(N);                  // tough clay: how far a cell has been chewed, 255 = gives way
  const wetCell = new Uint8Array(N);              // pool index + 1
  const mats = level.materials, tough = mats.map(m => m && m.tough || 1), fixedM = mats.map(m => !!(m && m.fixed)), inedM = mats.map(m => !!(m && m.inedible)), richM = mats.map(m => m && m.rich || 1), slickM = mats.map(m => !!(m && m.slick)), bounceM = mats.map(m => !!(m && m.bounce)), slimy = slickM.includes(true), steepM = mats.map(m => !m ? 0 : /^Porcelain/.test(m.name || '') ? Math.tan(14 * Math.PI / 180) : /^(Slime )?[Gg]rease/.test(m.name || '') ? Math.tan(18 * Math.PI / 180) : 0), steeps = steepM.some(Boolean), sharpM = mats.map(m => !!m && (!!m.sharp || /^Blade/.test(m.name || ''))), hotM = mats.map((m, k) => !!(m && m.hot) || sharpM[k]), ironM = mats.map(m => !!m && (!!m.hot || !!m.hard || !!m.sharp || /^(Iron|Hot pipe|Cold pipe|Blade)/.test(m.name || ''))), iron = ironM.includes(true), searing = hotM.includes(true), springs = bounceM.includes(true), matId = (name) => mats.findIndex(m => m && m.name === name);
  const softId = 2;

  const loose = new Uint8Array(N);                // came from settled chunks: 1 firm, 2 slurry (lies flatter), 3 gum, 4 springy gum (a bouncy pad: this value is what tells it apart), 5 puffed up, 6 lumps (stand steeper), 7 the monkey's dung, 8 slippery and 9 sticky for the moment (a dirty duck's smear; 2 once that is over). 0 = original terrain
  grid.kind = loose;                             // for the renderer (contract R3.4): 4 = a springy gum pad
  const coarse = new Uint8Array(HX * HY);     // solid cells per 16 px block

  const F = (n) => new Float32Array(n);
  const parts = { n: 0, max: MAXP, x: F(MAXP), y: F(MAXP), vx: F(MAXP), vy: F(MAXP), r: F(MAXP), mat: new Uint8Array(MAXP), seed: F(MAXP), wet: F(MAXP), fx: new Uint8Array(MAXP) };
  const { x: X, y: Y, vx: VX, vy: VY, r: R, wet: WET } = parts;
  const PX = F(MAXP), PY = F(MAXP), still = F(MAXP), ghost = F(MAXP), sup = new Uint8Array(MAXP), shot = F(MAXP), wasWet = new Uint8Array(MAXP), dens = F(MAXP), dry = F(MAXP), run = F(MAXP);
  // fired chunks. ST: 2 until slot 1 has acted, 1 until it has landed, 0 = plain matter; TS: seconds to slot 1; S1, S2: what waits in the slots;
  // FL: what it is (flags); GO: 1 = gone, 2 = to be set, both at the end of the step; TN: touched terrain, with the normal NX, NY and the speed IX, IY it came with
  const ST = new Uint8Array(MAXP), S1 = new Uint8Array(MAXP), S2 = new Uint8Array(MAXP), GO = new Uint8Array(MAXP), TN = new Uint8Array(MAXP), FL = new Uint16Array(MAXP), TS = F(MAXP), NX = F(MAXP), NY = F(MAXP), IX = F(MAXP), IY = F(MAXP);
  const EVERY = [X, Y, VX, VY, R, WET, parts.mat, parts.seed, parts.fx, still, ghost, sup, shot, wasWet, dens, dry, run, ST, S1, S2, GO, TN, FL, TS, NX, NY, IX, IY];
  // shot: seconds a sprayed chunk stays a weapon; dens: weight (1 = clay); dry: wetness lost a second once it lies; run: how runny it was when it came out

  const hero = { x: level.spawn.x, y: level.spawn.y, vx: 0, vy: 0, face: 1, pose: 'stand', onGround: false, swim: false, auto: false, gut: new Uint8Array(GUT), hearts: HEARTS, t: 0, glue: 0, slick: false };       // glue: seconds he is still stuck up with gum; slick: he stands on something slippery
  // py is the true feet height; hero.y is py plus a short-lived offset that smooths steps and lifts for the eye
  let py = hero.y, lift = 0, shownY = hero.y, gutN = 0, acc = 0, goodX = hero.x, goodY = hero.y;
  const accMat = new Float64Array(128), taken = new Float64Array(256);
  let coyote = 0, buffer = 0, jumping = false, swim = false, under = 0, biteT = 0, biteShow = 0, sprayLeft = 0, spraying = false, flow = 0, side = 1, ploughT = 0, sprayMat = MAT.SET | softId, underMat = sprayMat, underKind = 1, fullT = 0;
  let aimX = 0, kick = 0, buttFlip = 1, poopPose = 'poop';        // the stream now: its sideways part, its recoil (1 = default), how the sprite is turned
  let pJump = false, pEat = false, t = 0, wasIn = false, wakeT = 0, jetT = 0, airTop = 0;
  let safeT = 0, stunT = 0, hurtT = 0, flashT = 0, burn = 0, deadT = 0, wonT = 0;
  const bite = { mode: 0, x0: 0, y0: 0, x1: 0, y1: 0, rx0: 0, rx1: 0, ry0: 0, ry1: 0 };

  // lamp: the live copy the renderer sees; pend: its cord length, speed and home
  const lamps = level.lamps.map(l => ({ ...l, color: [...l.color], anchor: l.anchor && { ...l.anchor } }));
  const pend = lamps.map((l, k) => ({ x: l.x, y: l.y, L: l.anchor ? Math.hypot(l.x - l.anchor.x, l.y - l.anchor.y) : 0, r: Math.max(l.radius || 0, 20), vx: 0, vy: 0, ring: 0, ph: k * 1.7 }));
  const foes = [], taps = [];                     // filled by muster()
  const DN = 48, drops = { n: 0, x: F(DN), y: F(DN), vy: F(DN), splat: F(DN), scald: new Uint8Array(DN) }, DRIP = ['drip', 'scald', 'grease', 'paste'];       // splat: seconds since it landed, -1 falling; scald: which of DRIP it is; 1 and 2 are hot
  const tapCell = new Uint8Array(N);              // around the mouth of a tap: poo clings here, whatever is above it
  const noDig = new Uint8Array(N);                // level.keep: the steps of a crack and the room over them. What lives in the goo eats none of it: the way he can jump stays
  for (const b of level.keep || []) for (let r = Math.max(0, b.y0 / CELL | 0); r < Math.min(GH, b.y1 / CELL); r++) for (let c = Math.max(0, b.x0 / CELL | 0); c < Math.min(GW, b.x1 / CELL); c++) noDig[r * GW + c] = 1;
  const water = { n: 0, max: 160, x0: F(160), y0: F(160), x1: F(160), y1: F(160), dir: new Int8Array(160), cut: F(160), grow: F(160) }, spray = { n: 0, max: 200, x: F(200), y: F(200), vx: F(200), vy: F(200), age: F(200), life: F(200), r: F(200) }, blasts = { n: 0, max: 16, x: F(16), y: F(16), r: F(16), age: F(16) }, puffs = { n: 0, max: 24, x: F(24), y: F(24), r: F(24), age: F(24), kind: new Uint8Array(24), vx: F(24) };       // puffs.kind: 0 = acid (half a second), 1 = the monkey's gas (1.2 s)
  const flags = (level.checkpoints || []).map(c => ({ x: c.x, y: c.y, on: false, reach: c.reach || 0 }));
  const picks = (level.pickups || []).map(p => ({ kind: p.kind, id: p.id, rank: p.rank, x: p.x, y: p.y, gone: false }));
  const cam = { x: 0, y: 0, shake: 0 };
  let camRef = 0, camLook = 0, climbT = 0, peekT = 0;
  const stats = { live: 0, awake: 0, simMs: 0, eaten: 0, sprayed: 0, kills: 0, deaths: 0, booms: 0, boss: 0 };
  const events = [], ev = (type, x, y, v) => { events.push({ type, x, y, v }); };
  const SM = level.lines || level.ropes ? 420 : 256, sprites = { n: 0, max: SM, frame: new Array(SM).fill(''), x: F(SM), y: F(SM), rot: F(SM), flip: F(SM), alpha: F(SM), flash: F(SM), scale: F(SM) };       // scale: on top of the frame's own s; 1 for nearly everything
  const cords = { n: 0, max: 32, x0: F(32), y0: F(32), x1: F(32), y1: F(32) };
  const ripples = { n: 0, max: 32, x: F(32), y: F(32), age: F(32), power: F(32) };
  let debtV = 0, debtX = 0, debtY = 0, debtMat = MAT.SET | softId, dripT = 0;       // small left-over volume, given back as a chunk

  // ------------------------------------------------------------------ liquids
  const liquid = (q) => POOLS[q.kind] || POOLS.water;
  /** the pool that holds the point, or null. slack: how far under its floor still counts */
  function poolAt(x, y, slack = 24) { for (const q of pools) if (q.y1 - q.y0 > 2 && x > q.x0 - 4 && x < q.x1 + 4 && y > q.y0 && y < q.y1 + slack) return q; return null; }
  function ripple(x, y, power) {
    if (ripples.n === ripples.max) dropRipple();
    const i = ripples.n++; ripples.x[i] = x; ripples.y[i] = y; ripples.age[i] = 0; ripples.power[i] = clamp(power, 0, 1);
  }
  function dropRipple() { for (const a of [ripples.x, ripples.y, ripples.age, ripples.power]) a.copyWithin(0, 1, ripples.n); ripples.n--; }
  function splash(x, q, v) { ripple(x, q.y0, .25 + v * .75); ev('splash', x, q.y0, v); if (v > .25 && (liquid(q).look === 'water' || liquid(q).look === 'boil')) wetBurst(x, q.y0 - 2, 4 + v * 8 | 0, 110, 150 + v * 170); }

  // ------------------------------------------------------------------ grid writes
  const dungId = Math.max(MAT.POO, matId('Monkey dung'));        // never becomes a loose chunk: a crumb of it is gone
  const rect = { x0: 0, y0: 0, x1: 0, y1: 0 };
  let changed = false;
  function touch(gx, gy) {
    changed = true;
    const d = grid.dirty;
    if (!d) { rect.x0 = gx; rect.y0 = gy; rect.x1 = gx + 1; rect.y1 = gy + 1; grid.dirty = rect; return; }
    if (gx < d.x0) d.x0 = gx; if (gy < d.y0) d.y0 = gy; if (gx >= d.x1) d.x1 = gx + 1; if (gy >= d.y1) d.y1 = gy + 1;
  }
  function setAmt(i, a) {
    amt[i] = a; if (!a) { mat[i] = 0; cut[i] = 0; loose[i] = 0; dmg[i] = 0; fix[i] = 0; }
    const gx = i % GW, gy = i / GW | 0;
    const o = a >= FULL ? 1 : 0; if (o !== occ[i]) { occ[i] = o; coarse[(gy >> 2) * HX + (gx >> 2)] += o ? 1 : -1; }
    touch(gx, gy);
  }
  /** cell i becomes material m (128 | id for poop), laid down as kind k */
  let pads = false;                               // is there any springy gum at all?
  /** is the cell at (x, y) part of something that throws up what lands on it: a mushroom's cap */
  const lines = [], belts = [], chutes = [], suds = [], ropes = [], surges = [], torrents = [];       // round 9: filled further down, looked at by everything
  const capAt = (x, y) => { const c = x / CELL | 0, q = y / CELL | 0; if (!springs || x < 0 || c >= GW || y < 0 || q >= GH) return false; const i = q * GW + c; return occ[i] === 1 && mat[i] < MAT.SET && bounceM[mat[i]]; };
  const padAt = (x, y) => gumAt(x, y) || capAt(x, y);
  const gumAt = (x, y) => { const c = x / CELL | 0, q = y / CELL | 0; return pads && x >= 0 && c < GW && y >= 0 && q < GH && loose[q * GW + c] === 4 && occ[q * GW + c] === 1; };
  function lay(i, m, k) { if (k === 4) pads = true; if (loose[i] !== k) touch(i % GW, i / GW | 0); mat[i] = m; cut[i] = 0; dmg[i] = 0; loose[i] = k; fix[i] = k === 3 || k === 4 || (m < MAT.SET && fixedM[m]) ? 1 : 0; }
  function owe(v, x, y, m) { if (m === dungId) burnt += v; else if (v > 0) { debtV += v; debtX = x; debtY = y; debtMat = m || debtMat; } }

  // ------------------------------------------------------------------ boxes against the world
  // Sweeps return how far the box may travel along one axis. Things already overlapping do not block, so a box can always leave.
  function sweepX(x0, y0, x1, y1, d) {
    if (!d) return 0;
    const ra = Math.max(0, Math.floor((y0 + EPS) / CELL)), rb = Math.min(GH, Math.ceil((y1 - EPS) / CELL));
    let a = d;
    if (d > 0) {
      if (x1 + a > W) a = Math.max(0, W - x1);
      const ca = Math.max(0, Math.ceil((x1 - EPS) / CELL)), cb = Math.min(GW, Math.ceil((x1 + a - 1e-6) / CELL));
      scan: for (let c = ca; c < cb; c++) for (let r = ra; r < rb; r++) if (occ[r * GW + c]) { a = Math.max(0, Math.min(a, c * CELL - x1)); break scan; }
    } else {
      if (x0 + a < 0) a = Math.min(0, -x0);
      const ca = Math.min(GW - 1, Math.floor((x0 + EPS) / CELL) - 1), cb = Math.max(0, Math.floor((x0 + a + 1e-6) / CELL));
      scan: for (let c = ca; c >= cb; c--) for (let r = ra; r < rb; r++) if (occ[r * GW + c]) { a = Math.min(0, Math.max(a, (c + 1) * CELL - x0)); break scan; }
    }
    return a;
  }
  function sweepY(x0, y0, x1, y1, d) {
    if (!d) return 0;
    const ca = Math.max(0, Math.floor((x0 + EPS) / CELL)), cb = Math.min(GW, Math.ceil((x1 - EPS) / CELL));
    let a = d;
    if (d > 0) {
      if (y1 + a > H) a = Math.max(0, H - y1);
      const ra = Math.max(0, Math.ceil((y1 - EPS) / CELL)), rb = Math.min(GH, Math.ceil((y1 + a - 1e-6) / CELL));
      scan: for (let r = ra; r < rb; r++) for (let c = ca; c < cb; c++) if (occ[r * GW + c]) { a = Math.max(0, Math.min(a, r * CELL - y1)); break scan; }
    } else {
      if (y0 + a < 0) a = Math.min(0, -y0);
      const ra = Math.min(GH - 1, Math.floor((y0 + EPS) / CELL) - 1), rb = Math.max(0, Math.floor((y0 + a + 1e-6) / CELL));
      scan: for (let r = ra; r >= rb; r--) for (let c = ca; c < cb; c++) if (occ[r * GW + c]) { a = Math.min(0, Math.max(a, (r + 1) * CELL - y0)); break scan; }
    }
    return a;
  }
  function boxFree(x0, y0, x1, y1) {
    if (x0 < -EPS || x1 > W + EPS || y0 < -EPS || y1 > H + EPS) return false;
    const ca = Math.max(0, Math.floor((x0 + EPS) / CELL)), cb = Math.min(GW, Math.ceil((x1 - EPS) / CELL)), ra = Math.max(0, Math.floor((y0 + EPS) / CELL)), rb = Math.min(GH, Math.ceil((y1 - EPS) / CELL));
    for (let r = ra; r < rb; r++) for (let c = ca; c < cb; c++) if (occ[r * GW + c]) return false;
    return true;
  }
  const heroFree = (x, y) => boxFree(x - HW, y - HH, x + HW, y);

  // ------------------------------------------------------------------ gut
  function swallow(v, m) {                        // returns what did not fit
    const room = (GUT - gutN) * SLOT - acc, take = clamp(v, 0, Math.max(0, room));
    if (take <= 0) return v;
    acc += take; accMat[m] += take;
    while (acc >= SLOT - 1e-6 && gutN < GUT) {    // a slot is full: it becomes whatever most of it was
      let b = 1; for (let k = 1; k < accMat.length; k++) if (accMat[k] > accMat[b]) b = k;
      hero.gut[gutN++] = b; ev('gulp', hero.x, py - 30, gutN / GUT);
      const k = Math.max(0, acc - SLOT) / acc; acc = Math.max(0, acc - SLOT); for (let q = 0; q < accMat.length; q++) accMat[q] *= k;
    }
    return v - take;
  }
  const popGut = () => { if (!gutN) return 0; const m = hero.gut[--gutN]; hero.gut[gutN] = 0; return m; };

  // ------------------------------------------------------------------ loose chunks: life and death
  /** m is a cell value: poop (128 | id) or plain matter (id) */
  function spawn(x, y, vx, vy, vol, m, gh, sh, rho, w) {
    if (parts.n >= MAXP) { owe(vol, x, y, m); return -1; }
    const i = parts.n++;
    X[i] = x; Y[i] = y; VX[i] = vx; VY[i] = vy; R[i] = rOf(vol); parts.mat[i] = m & 127; FL[i] = m & MAT.SET ? POOP : 0; parts.fx[i] = m & MAT.SET ? 0 : NOT_POOP; ST[i] = GO[i] = TN[i] = S1[i] = S2[i] = 0; parts.seed[i] = rnd(); still[i] = 0; ghost[i] = gh || 0; sup[i] = 0; shot[i] = sh || 0; dens[i] = rho || 1; WET[i] = run[i] = w || 0; dry[i] = w ? w / (.05 + 3.95 * w * w) : 9; wasWet[i] = wetAt(x, y); IX[i] = vx; IY[i] = vy;
    return i;
  }
  function kill(i) {
    const j = --parts.n; if (i === j) return;
    for (const a of EVERY) a[i] = a[j];
  }
  const cellVal = (i) => parts.mat[i] | (FL[i] & POOP ? MAT.SET : 0);
  const wetAt = (x, y) => { const gx = x / CELL | 0, gy = y / CELL | 0; return gx >= 0 && gx < GW && gy >= 0 && gy < GH ? wetCell[gy * GW + gx] : 0; };
  // cells no chunk may be pressed into: falling, or where the hero stands
  let hc0 = 0, hc1 = 0, hr0 = 0, hr1 = 0, bc0 = 0, bc1 = 0, br0 = 0, br1 = 0;       // bc, br: the monkey's body
  const zone = () => { hc0 = Math.floor((hero.x - HW - 1) / CELL); hc1 = Math.ceil((hero.x + HW + 1) / CELL); hr0 = Math.floor((py - HH - 2) / CELL); hr1 = Math.ceil((py - EPS) / CELL); };
  const open = (gx, gy) => { const i = gy * GW + gx; return !(inFall[i] || (gx >= bc0 && gx < bc1 && gy >= br0 && gy < br1) || (gx >= hc0 && gx < hc1 && gy >= hr0 && gy < hr1) || (kept.length && inFoe(gx, gy))); };
  // what falls (and of what he fires only what lands on a floating one in a shield) never fills the cells an enemy stands in: kept = the boxes near the chunk that settles
  const kept = [], inFoe = (gx, gy) => { for (const e of kept) if (gx * CELL + CELL > e.x - 22 && gx * CELL < e.x + 22 && gy * CELL + CELL > e.y - 40 && gy * CELL < e.y + (e.K.fly ? 22 : 0)) return true; return false; };
  const stale = (k) => k > DUNG ? 2 : k;          // a smear that moves, or goes under him, is plain slurry
  let kind = 1;                                   // what pour() marks new cells as (see loose)
  function pour(i, want, m) {                     // units of 1/255 cell; returns what was taken
    const a = Math.min(255 - amt[i], want); if (a <= 0) return 0;
    if (!amt[i] || a > amt[i]) lay(i, m, kind);
    setAmt(i, amt[i] + a); return a;
  }
  /** press one chunk into the grid as a flattened blob; the volume is conserved */
  function settle(k) {
    for (const e of foes) if (e.dead < 0 && (!(FL[k] & POOP) || (e.proof && e.K.fly)) && Math.abs(e.x - X[k]) < 80 && Math.abs(e.y - Y[k]) < 100) kept.push(e);
    const r = R[k], fl = FL[k], m = cellVal(k), ball = fl & (STICKY | LUMP), total = Math.round(VOL * r * r * 255); let left = total; kind = fl & ROCK ? 4 : fl & STICKY ? 3 : fl & PUFF ? 5 : fl & LUMP ? 6 : run[k] > .5 ? 2 : 1;
    const q0 = run[k], ry = ball ? r * .95 : r * (.66 - .3 * q0), rx = ball ? r : r * (1.4 + 1.2 * q0), x = X[k], y = Y[k] + (r - ry) * .8;
    const ca = Math.max(0, Math.floor((x - rx - 2) / CELL)), cb = Math.min(GW, Math.ceil((x + rx + 2) / CELL)), ra = Math.max(0, Math.floor((y - ry - 2) / CELL)), rb = Math.min(GH, Math.ceil((y + ry + 2) / CELL));
    for (let gy = rb - 1; gy >= ra && left > 0; gy--) for (let gx = ca; gx < cb && left > 0; gx++) {
      if (!open(gx, gy)) continue;
      const d = (1 - Math.hypot((gx * CELL + 2 - x) / rx, (gy * CELL + 2 - y) / ry)) * ry, c = clamp(d / CELL + .5, 0, 1);
      if (c > 0) left -= pour(gy * GW + gx, Math.min(left, Math.round(c * 255)), m);
    }
    for (let gy = rb - 1; gy >= ra && left > 0; gy--) for (let gx = ca; gx < cb && left > 0; gx++) if (open(gx, gy)) left -= pour(gy * GW + gx, left, m);
    const gx0 = clamp(x / CELL | 0, 0, GW - 1), gy0 = clamp(Y[k] / CELL | 0, 0, GH - 1);
    for (let q = 2; q < 12 && left > 0; q++) for (let gy = Math.min(GH - 1, gy0 + q); gy >= Math.max(0, gy0 - q) && left > 0; gy--) for (let gx = Math.max(0, gx0 - q); gx <= Math.min(GW - 1, gx0 + q) && left > 0; gx++) {
      if (Math.max(Math.abs(gx - gx0), Math.abs(gy - gy0)) !== q || !open(gx, gy)) continue;
      const i = gy * GW + gx; if (amt[i] || (gy < GH - 1 && occ[i + GW]) || (gx && occ[i - 1]) || (gx < GW - 1 && occ[i + 1])) left -= pour(i, left, m);
    }
    if (left > 0) { if (fl & GOO) burnt += left / 255; else owe(left / 255, X[k], Y[k] - 8, m); }
    if (fl & FUSE && fuses.length < 300) fuses.push({ x, y: Y[k], v: total / 255, t: 1 });
    kind = 1; kill(k); slump(ca - 2, cb + 2, gy0); kept.length = 0;
  }
  const softCell = (i) => loose[i] ? loose[i] !== 3 && loose[i] !== 4 && loose[i] !== DUNG : !fix[i] && !inedM[mat[i]] && !(mats[mat[i]] && mats[mat[i]].art) && (mat[i] >= MAT.SET || tough[mat[i]] <= 1.5);
  /** what a chunk of goo lies on: 1 soft ground, -1 a platform or anything hard, 0 nothing but other chunks */
  function bed(x, y, reach) { let n = 0; for (let d = -4; d <= 4; d += 4) { const gx = clamp((x + d) / CELL | 0, 0, GW - 1); for (let gy = Math.max(0, y / CELL | 0), k = 0; gy < GH && k * CELL <= reach; gy++, k++) if (occ[gy * GW + gx]) { n += softCell(gy * GW + gx) ? 1 : -1; break; } } return Math.sign(n); }
  /** settled matter keeps no ledge higher than the hero can walk up: tall loose columns shed onto lower neighbours */
  function slump(ca, cb, gy0, up = 6) {
    ca = Math.max(1, ca); cb = Math.min(GW - 1, cb); const from = Math.max(1, gy0 - up), to = Math.min(GH - 1, gy0 + 6);
    for (let q = 0; q < 8; q++) {
      let moved = false;
      for (let gx = ca; gx < cb; gx++) {
        let top = from; if (occ[top * GW + gx]) continue; while (top < to && !occ[top * GW + gx]) top++;
        const i = top * GW + gx; if (!occ[i] || !loose[i] || fix[i] || inFall[i] || tapCell[i] || (gx >= hc0 && gx < hc1 && top >= hr1 - 1)) continue;
        for (let s = -1; s <= 1; s += 2) {
          const c = gx + s; let b = top; if (occ[(top - 1) * GW + c]) continue; while (b < GH && !occ[b * GW + c] && b - top < 11) b++;
          if (b - top <= (stale(loose[i]) === 2 ? 1 : loose[i] === 6 ? 7 : 2)) continue;
          const m = mat[i], a = amt[i];
          if (b - top > 10) { if (parts.n < MAXP - 100 && crowd(c >> 2, top >> 2) < 2) { setAmt(i, 0); spawn(c * CELL + 2, top * CELL, s * 20, 0, a / 255, m, 0); moved = true; } }
          else if (open(c, b - 1)) { kind = stale(loose[i]); const got = pour((b - 1) * GW + c, a, m); kind = 1; if (got) { setAmt(i, a - got); moved = true; } }
          break;
        }
      }
      if (!moved) return;
    }
  }

  // ------------------------------------------------------------------ unsupported clay
  const inFall = new Uint8Array(N), fall = new Int32Array(N), stack = new Int32Array(N), mark = new Int32Array(N);
  let fallN = 0, floodId = 1, chkN = 0;
  const MAXCHK = 48, chk = new Int32Array(MAXCHK * 4);
  function addCheck(x0, y0, x1, y1) {             // px rectangle whose surroundings must be looked at again
    const a = Math.max(0, Math.floor(x0 / CELL) - 1), b = Math.max(0, Math.floor(y0 / CELL) - 1), c = Math.min(GW, Math.ceil(x1 / CELL) + 1), d = Math.min(GH, Math.ceil(y1 / CELL) + 1);
    if (a >= c || b >= d) return;
    if (chkN < MAXCHK) { const o = chkN++ * 4; chk[o] = a; chk[o + 1] = b; chk[o + 2] = c; chk[o + 3] = d; }
    else { const o = (MAXCHK - 1) * 4; chk[o] = Math.min(chk[o], a); chk[o + 1] = Math.min(chk[o + 1], b); chk[o + 2] = Math.max(chk[o + 2], c); chk[o + 3] = Math.max(chk[o + 3], d); }
  }
  const clayAt = (i) => occ[i] && !fix[i] && !inFall[i], firm = (i) => occ[i] && fix[i];
  /** true if the clay holding cell s reaches something fixed; otherwise its cells are left in stack[0..floodN) */
  let floodN = 0;
  function anchored(s, base, id) {
    // stack doubles as the visited list: [0, floodN) visited, walked depth first through a second index
    let top = 0; floodN = 0; work[top++] = s; mark[s] = id;
    while (top) {
      const i = work[--top]; stack[floodN++] = i;
      const gx = i % GW, gy = i / GW | 0;
      if (gx === 0 || gx === GW - 1 || gy === GH - 1) return true;
      const dn = i + GW, lf = i - 1, rt = i + 1, up = i - GW;
      if (firm(dn) || firm(lf) || firm(rt) || tapCell[i] || (gy > 0 && firm(up))) return true;
      // down goes on last, so it is tried first: the usual answer is a few cells below
      if (gy > 0 && clayAt(up)) { if (mark[up] < base) { mark[up] = id; work[top++] = up; } else if (mark[up] !== id) return true; }
      if (clayAt(lf)) { if (mark[lf] < base) { mark[lf] = id; work[top++] = lf; } else if (mark[lf] !== id) return true; }
      if (clayAt(rt)) { if (mark[rt] < base) { mark[rt] = id; work[top++] = rt; } else if (mark[rt] !== id) return true; }
      if (clayAt(dn)) { if (mark[dn] < base) { mark[dn] = id; work[top++] = dn; } else if (mark[dn] !== id) return true; }
    }
    return false;
  }
  const work = new Int32Array(N);
  /** is fixed cell s part of a piece of fewer than 20 cells that touches nothing else? Its cells are left in stack */
  function crumb(s) {
    const id = floodId++; let top = 0; floodN = 0; work[top++] = s; mark[s] = id;
    while (top) { const i = work[--top], gx = i % GW; stack[floodN++] = i; if (floodN > 20 || gx === 0 || gx === GW - 1 || i < GW || i >= N - GW) return false; for (const j of [i + 1, i - 1, i + GW, i - GW]) if (occ[j] && mark[j] !== id) { if (!fix[j] || inFall[j]) return false; mark[j] = id; work[top++] = j; } }
    return true;
  }
  function checkSupport() {
    const base = floodId; let added = false;
    for (let q = 0; q < chkN; q++) {
      const x0 = chk[q * 4], y0 = chk[q * 4 + 1], x1 = chk[q * 4 + 2], y1 = chk[q * 4 + 3];
      for (let gy = y0; gy < y1; gy++) for (let gx = x0; gx < x1; gx++) {
        const i = gy * GW + gx;
        if (clayAt(i)) {
          if (mark[i] >= base) continue;
          if (!anchored(i, base, floodId++)) { for (let k = 0; k < floodN; k++) { inFall[stack[k]] = 1; fall[fallN++] = stack[k]; } added = true; }
        } else if (occ[i] && !inFall[i] && mat[i] < MAT.SET && !(iron && ironM[mat[i]])) {      // what is left of a platform: no slivers one cell thin, no crumbs hanging in the air
          if (gx && gy && gx < GW - 1 && gy < GH - 1 && ((!occ[i - 1] && !occ[i + 1]) || (!occ[i - GW] && !occ[i + GW]))) { owe(amt[i] / 255, gx * CELL + 2, gy * CELL + 2, mat[i]); setAmt(i, 0); }
          else if (mark[i] < base && crumb(i)) { for (let k = 0; k < floodN; k++) { inFall[stack[k]] = 1; fall[fallN++] = stack[k]; } added = true; }
        } else if (amt[i] && !occ[i] && !inFall[i]) {      // thin leftovers with nothing to cling to
          if (!(tapCell[i] || (gy < GH - 1 && occ[i + GW]) || (gx && occ[i - 1]) || (gx < GW - 1 && occ[i + 1]) || (gy && occ[i - GW]))) { owe(amt[i] / 255, gx * CELL + 2, gy * CELL + 2, mat[i]); setAmt(i, 0); }
        }
      }
    }
    chkN = 0;
    if (added) fall.subarray(0, fallN).sort();    // row by row; released from the end = from the bottom
    // let go of falling clay, a limited number of chunks per step
    let budget = Math.min(160, MAXP - parts.n);
    while (fallN && budget > 0) {
      const i = fall[--fallN]; if (!inFall[i]) continue;
      const gx = i % GW, gy = i / GW | 0; let v = 0, sx = 0, sy = 0, m = mat[i]; const wide = rnd() < .5 ? 2 : 3;
      for (let b = gy; b > gy - 2 && b >= 0; b--) for (let a = gx; a > gx - wide && a >= 0; a--) {
        const j = b * GW + a; if (!inFall[j] && (occ[j] || !amt[j])) continue;
        const u = amt[j] / 255; v += u; sx += u * (a * CELL + 2); sy += u * (b * CELL + 2); inFall[j] = 0; setAmt(j, 0);
      }
      if (v < .4) owe(v, gx * CELL + 2, gy * CELL + 2, m); else { spawn(sx / v, sy / v, (rnd() - .5) * 24, rnd() * 20, v, m, 0); budget--; }
    }
    while (debtV > 3 && parts.n < MAXP - 20) { const v = Math.min(debtV, 6); debtV -= v; if (!freeAt(debtX, debtY)) { debtX = hero.x; debtY = py - 30; } spawn(debtX, debtY, (rnd() - .5) * 60, -60 * rnd(), v, debtMat, .1); }
  }
  const freeAt = (x, y) => { const gx = x / CELL | 0, gy = y / CELL | 0; return x > 0 && gx < GW && gy < GH && (y < 0 || !occ[gy * GW + gx]); };

  // ------------------------------------------------------------------ loose chunks: motion
  const cellStart = new Int32Array(HX * HY + 2), cellOf = new Int32Array(MAXP), sorted = new Int32Array(MAXP), MAXPAIR = MAXP * 10, pa = new Int32Array(MAXPAIR), pb = new Int32Array(MAXPAIR);
  let pairN = 0, lo = 0, rows = 0;                // cellStart covers the rows lo .. lo + rows of 16 px blocks
  const crowd = (hx, hy) => { hy -= lo; if (!parts.n || hy < 0 || hy >= rows) return 0; const h = hy * HX + hx; return cellStart[h + 2] - cellStart[h + 1]; };
  function buildPairs() {
    const n = parts.n; let y0 = 1e9, y1 = -1e9; pairN = 0;
    for (let i = 0; i < n; i++) { if (Y[i] < y0) y0 = Y[i]; if (Y[i] > y1) y1 = Y[i]; }
    lo = clamp(y0 / HC | 0, 0, HY - 1); rows = clamp(y1 / HC | 0, 0, HY - 1) - lo + 1; cellStart.fill(0, 0, rows * HX + 2);
    for (let i = 0; i < n; i++) { const c = (clamp(Y[i] / HC | 0, 0, HY - 1) - lo) * HX + clamp(X[i] / HC | 0, 0, HX - 1); cellOf[i] = c; cellStart[c + 1]++; }
    for (let c = 0; c < HX * rows; c++) cellStart[c + 1] += cellStart[c];
    for (let i = n - 1; i >= 0; i--) sorted[--cellStart[cellOf[i] + 1]] = i;
    // cellStart[c + 1] is now the start of cell c, cellStart[c + 2] its end
    cellStart[HX * rows + 1] = n;
    for (let hy = 0; hy < rows; hy++) for (let hx = 0; hx < HX; hx++) {
      const c = hy * HX + hx, s0 = cellStart[c + 1], s1 = cellStart[c + 2]; if (s0 === s1) continue;
      for (let s = s0; s < s1; s++) {
        const i = sorted[s], x = X[i], y = Y[i], r = R[i] + 2;
        for (let q = s + 1; q < s1; q++) near(i, sorted[q], x, y, r);
        if (hx < HX - 1) scanCell(c + 1, i, x, y, r);
        if (hy < rows - 1) { if (hx) scanCell(c + HX - 1, i, x, y, r); scanCell(c + HX, i, x, y, r); if (hx < HX - 1) scanCell(c + HX + 1, i, x, y, r); }
      }
    }
  }
  function near(i, j, x, y, r) { const dx = X[j] - x, dy = Y[j] - y, s = r + R[j]; if (dx * dx + dy * dy < s * s && pairN < MAXPAIR) { pa[pairN] = i; pb[pairN++] = j; } }
  function scanCell(c, i, x, y, r) { for (let q = cellStart[c + 1], e = cellStart[c + 2]; q < e; q++) near(i, sorted[q], x, y, r); }

  // shift chunk i by (nx, ny) * pen and hold back its sliding by friction
  function contact(i, nx, ny, pen, mu) {
    X[i] += nx * pen; Y[i] += ny * pen;
    const dx = X[i] - PX[i], dy = Y[i] - PY[i], dn = dx * nx + dy * ny, tx = dx - nx * dn, ty = dy - ny * dn, tl = Math.sqrt(tx * tx + ty * ty), q = 1 - WET[i], f = (mu * pen + .012) * q * q;
    if (tl > 1e-6) { const k = tl <= f ? 1 : f / tl; X[i] -= tx * k; Y[i] -= ty * k; }
  }
  function againstWorld(i) {
    const r = R[i] * .88;
    for (let pass = 0; pass < 2; pass++) {
      const x = X[i], y = Y[i];
      if (x < r) { contact(i, 1, 0, r - x, .5); if (ST[i] && !TN[i]) { TN[i] = 1; NX[i] = 1; NY[i] = 0; } } else if (x > W - r) { contact(i, -1, 0, x - W + r, .5); if (ST[i] && !TN[i]) { TN[i] = 1; NX[i] = -1; NY[i] = 0; } }
      if (y > H - r) { contact(i, 0, -1, y - H + r, .8); sup[i] = 1; if (ST[i] && !TN[i]) { TN[i] = 1; NX[i] = 0; NY[i] = -1; } }
      const ca = Math.max(0, (X[i] - r) / CELL | 0), cb = Math.min(GW - 1, (X[i] + r) / CELL | 0), ra = Math.max(0, (Y[i] - r) / CELL | 0), rb = Math.min(GH - 1, (Y[i] + r) / CELL | 0);
      const h0 = (ra >> 2) * HX, h1 = (rb >> 2) * HX, w0 = ca >> 2, w1 = cb >> 2;
      if (!(coarse[h0 + w0] | coarse[h0 + w1] | coarse[h1 + w0] | coarse[h1 + w1])) return;
      let best = r * r, bx = 0, by = 0, found = false; const cx = X[i], cy = Y[i];
      for (let gy = ra; gy <= rb; gy++) for (let gx = ca, k = gy * GW + ca; gx <= cb; gx++, k++) {
        if (!occ[k]) continue;
        const x0 = gx * CELL, y0 = gy * CELL, qx = cx < x0 ? x0 : cx > x0 + CELL ? x0 + CELL : cx, qy = cy < y0 ? y0 : cy > y0 + CELL ? y0 + CELL : cy, d2 = (cx - qx) * (cx - qx) + (cy - qy) * (cy - qy);
        if (d2 < best) { best = d2; bx = qx; by = qy; found = true; }
      }
      if (found) {
        if (ST[i] && !TN[i]) { const d = Math.sqrt(best); TN[i] = 1; NX[i] = d > .01 ? (cx - bx) / d : 0; NY[i] = d > .01 ? (cy - by) / d : -1; }
        if (best > 1e-6) { const d = Math.sqrt(best), nx = (cx - bx) / d, ny = (cy - by) / d; contact(i, nx, ny, r - d, .9); if (ny < -.3) sup[i] = 1; }
        else if (!escape(i)) { sup[i] = 2; return; }
      }
      if (!found) break;
    }
  }
  // centre is inside solid matter: slip to the nearest open side without gaining speed
  function escape(i) {
    const gx = X[i] / CELL | 0, gy = clamp(Y[i] / CELL | 0, 0, GH - 1); let best = 99, dx = 0, dy = 0;
    for (let q = 1; q < 7; q++) {
      if (gy - q < 0 || !occ[(gy - q) * GW + gx]) { const d = Y[i] - (gy - q + 1) * CELL; if (d < best) { best = d; dx = 0; dy = -d - .5; } }
      if (gx - q >= 0 && !occ[gy * GW + gx - q]) { const d = X[i] - (gx - q + 1) * CELL; if (d < best) { best = d; dx = -d - .5; dy = 0; } }
      if (gx + q < GW && !occ[gy * GW + gx + q]) { const d = (gx + q) * CELL - X[i]; if (d < best) { best = d; dx = d + .5; dy = 0; } }
      if (gy + q < GH && !occ[(gy + q) * GW + gx]) { const d = (gy + q) * CELL - Y[i]; if (d < best) { best = d; dx = 0; dy = d + .5; } }
      if (best < 99) break;
    }
    if (best === 99) return false;
    X[i] += dx; Y[i] += dy; PX[i] += dx; PY[i] += dy; return true;
  }

  function stepParts(dt) {
    let n = parts.n; if (!n) return;
    const SUB = 2, h = dt / SUB, iters = n > 2000 ? 1 : 2, near0 = parts.n > MAXP - 300, hvx = hero.vx, top = py - HH + HW, bot = py - HW, wash = world.tune.streams;
    buildPairs(); sup.fill(0, 0, n);
    for (let s = 0; s < SUB; s++) {
      for (let i = 0; i < n; i++) {
        const x = X[i], y = Y[i], wet = wetAt(x, y);
        let vx = VX[i], vy = VY[i];
        if (wet) { vy += 760 * (dens[i] - .5) * h; const k = 1 - 5 * h; vx *= k; vy *= k; } else {
          let g = G_PART * (.55 + .45 * dens[i]) * (shot[i] > 0 ? .65 : 1);       // a stream in flight carries
          if (ST[i] && FL[i] & LIGHT) { g *= .25; const k = 1 - .9 * h; vx *= k; vy *= k; }
          if (ST[i] === 1 && S1[i] === PRUNE) vx *= 1 - 8 * h;        // rain keeps to its own line, whatever flies through it
          if (ST[i] && S2[i] === MAGNET && !(FL[i] & NUDGED)) { const e = nearFoe(x, y, NUDGE); if (e) { FL[i] |= NUDGED; const v = Math.hypot(vx, vy) || 1, a0 = Math.atan2(vy, vx); let a = Math.atan2(midY(e) - y, e.x - x) - a0; a -= Math.round(a / 6.28319) * 6.28319; const b = a0 + clamp(a, -1.05, 1.05); vx = Math.cos(b) * v; vy = Math.sin(b) * v; } }       // one last nudge, 60 degrees at most
          if (blowing.length && shot[i] <= 0 && !ST[i]) { const q = gust(x, y); if (q >= 0) vy = toward(vy, -q * .9, (STEAM_A + g) * h); }
          vy += g * h; const f = flowAt(x, y); if (f === 1) { vy += 2200 * wash * h; vx *= 1 - 3 * h; } else if (f) vx += (f === 2 ? 500 : -500) * wash * h;        // washed down
        }
        const sp = vx * vx + vy * vy; if (sp > 1690000) { const k = 1300 / Math.sqrt(sp); vx *= k; vy *= k; }
        VX[i] = vx; VY[i] = vy; PX[i] = x; PY[i] = y; if (!TN[i]) { IX[i] = vx; IY[i] = vy; }
        let nx = x + vx * h, ny = y + vy * h;
        if (sp > 230000) for (let k = 1; k < 4; k++) { const mx = x + (nx - x) * k / 4, my = y + (ny - y) * k / 4, gx = mx / CELL | 0, gy = my / CELL | 0; if (mx > 0 && gx < GW && my > 0 && gy < GH && occ[gy * GW + gx]) { nx = mx; ny = my; break; } }       // fast ones look where they go
        X[i] = nx; Y[i] = ny;
      }
      for (let it = 0; it < iters; it++) {
        for (let p = 0; p < pairN; p++) {
          const i = pa[p], j = pb[p], dx = X[j] - X[i], dy = Y[j] - Y[i], rr = (R[i] + R[j]) * .92, d2 = dx * dx + dy * dy;
          if (d2 >= rr * rr || d2 < 1e-9 || (shot[i] > 0 && shot[j] > 0 && !sup[i] && !sup[j])) continue;       // a stream in flight does not jostle itself apart
          const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, pen = rr - d, c = Math.min(pen * .4, 1.2);
          X[i] -= nx * c; Y[i] -= ny * c; X[j] += nx * c; Y[j] += ny * c;
          // friction between the two: cancel part of the sideways slip of this substep
          const ex = (X[j] - PX[j]) - (X[i] - PX[i]), ey = (Y[j] - PY[j]) - (Y[i] - PY[i]), en = ex * nx + ey * ny, tx = ex - nx * en, ty = ey - ny * en, tl = Math.sqrt(tx * tx + ty * ty), q = 1 - Math.max(WET[i], WET[j]), f = (.75 * pen + .01) * q * q;
          if (tl > 1e-6) { const k = (tl <= f ? 1 : f / tl) * .5; X[i] += tx * k; Y[i] += ty * k; X[j] -= tx * k; Y[j] -= ty * k; }
        }
        for (let i = 0; i < n; i++) {
          if (ghost[i] <= 0 && Math.abs(X[i] - hero.x) < HW + RMAX) {                    // the hero is a soft capsule to them
            const qy = Y[i] < top ? top : Y[i] > bot ? bot : Y[i], dx = X[i] - hero.x, dy = Y[i] - qy, rr = HW + R[i] * .8, d2 = dx * dx + dy * dy;
            if (d2 < rr * rr) { const d = Math.sqrt(d2) || 1, c = Math.min(rr - d, 2.5); X[i] += (d2 ? dx / d : 1) * c + hvx * h * .25; Y[i] += dy / d * c; }
          }
          if (boss) boss.shed(i);
          againstWorld(i);
        }
      }
      for (let i = 0; i < n; i++) {
        let vx = (X[i] - PX[i]) / h, vy = (Y[i] - PY[i]) / h;
        // contacts may turn or stop a chunk but hardly speed it up: no popping when crowded matter comes loose
        const a = Math.sqrt(VX[i] * VX[i] + VY[i] * VY[i]) + 30, b = Math.sqrt(vx * vx + vy * vy); if (b > a) { vx *= a / b; vy *= a / b; }
        if ((pads || springs) && sup[i] && !ST[i] && VY[i] > 160 && vy < VY[i] * .9 && !(FL[i] & STICKY) && padAt(X[i], Y[i] + R[i] + 3)) { vy = -VY[i] * .65; vx = VX[i] * .9; still[i] = 0; }
        VX[i] = vx; VY[i] = vy;
      }
    }
    // stickiness: touching chunks share their motion, so clay flies and lands in clumps
    for (let p = 0; p < pairN; p++) {
      const i = pa[p], j = pb[p], dx = X[j] - X[i], dy = Y[j] - Y[i], rr = R[i] + R[j] + .5; if (dx * dx + dy * dy > rr * rr) continue;
      const q = .07 * (1 - .8 * Math.max(WET[i], WET[j])), ax = (VX[j] - VX[i]) * q, ay = (VY[j] - VY[i]) * q; VX[i] += ax; VY[i] += ay; VX[j] -= ax; VY[j] -= ay;
    }
    for (let k = 0; k < lamps.length; k++) {
      const b = lamps[k], c = pend[k]; if (!b.anchor || !close(b.y)) continue;
      for (let i = 0; i < n; i++) {
        const dx = X[i] - b.x, dy = Y[i] - b.y, rr = c.r + R[i]; if (dx > rr || dx < -rr || dy > rr || dy < -rr) continue;
        const d2 = dx * dx + dy * dy; if (d2 >= rr * rr || d2 <= 0) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, vn = (VX[i] - c.vx) * nx + (VY[i] - c.vy) * ny; X[i] = b.x + nx * rr; Y[i] = b.y + ny * rr;
        if (vn < 0) { VX[i] -= vn * nx * 1.2; VY[i] -= vn * ny * 1.2; const q = .05 * dens[i] * Math.min(3, R[i] * R[i] / 26); c.vx += vn * nx * q; c.vy += vn * ny * q; ring(k, -vn / 700); }
      }
    }
    for (let i = 0; i < n; i++) {
      const w = wetAt(X[i], Y[i]); if (w && !wasWet[i] && dripT <= 0 && VY[i] > 60) { dripT = .12; splash(X[i], pools[w - 1], .15); } wasWet[i] = w;
      if (WET[i] > 0) WET[i] = Math.max(0, WET[i] - dry[i] * dt * (sup[i] || w ? 1 : .15));       // it dries where it lies
      if (w && dens[i] < 1) dens[i] += .12 * dt;  // light poo floats, for a while
      if (!ST[i] && shot[i] > 0) { shot[i] -= dt; if (Math.abs(VX[i]) + Math.abs(VY[i]) < 60) shot[i] = 0; }
      if (GO[i] || (!ST[i] && shot[i] <= 0 && WET[i] <= .3)) continue;
      if (shot[i] > 0) for (const e of foes) if (e.proof && e.dead < 0 && e.K.fly && Math.abs(X[i] - e.x) < 72 && Math.abs(Y[i] - e.y) < 72 && Math.abs(VX[i]) + Math.abs(VY[i]) > 120) waft(e, 260 * dt);       // passing close by moves it too
      if (gadgets && gadget(i)) { GO[i] = 1; continue; }
      const foe = FL[i] & BIT && ST[i] && TS[i] > 0 ? null : touching(i);       // a bit leaves what it burst on before it can hurt it again
      if (ST[i]) {                                // the slots: see "the two cannons"
        TS[i] -= dt; if (Y[i] > H + 40 || Y[i] < -400) ST[i] = 0;
        if (ST[i] === 2 && (TS[i] <= 0 || TN[i] || foe) && !inAir(i, foe)) continue;
        if (!GO[i] && ST[i] === 1 && (foe || TN[i]) && !finish(i, foe)) continue;
      } else if (foe) struck(foe, i);
      if (!GO[i] && shot[i] > 0 && WET[i] < .5) for (const q of taps) if (!q.gone && Math.abs(X[i] - q.x) < 9 + R[i] && Math.abs(Y[i] - q.y) < 7 + R[i]) { X[i] += (q.x - X[i]) * .7; Y[i] += (q.y + 3 - Y[i]) * .7; GO[i] = 2; break; }     // sticks to the mouth of a tap
    }
    zone(); for (let i = parts.n - 1; i >= 0; i--) if (GO[i] === 1) kill(i); else if (GO[i]) settle(i);
    n = parts.n;
    // still and resting on something: press it into the ground
    const slow = near0 ? 30 : 14; let quota = 60;
    for (let i = n - 1; i >= 0; i--) {
      if (ghost[i] > 0) ghost[i] -= dt;
      const sp = Math.abs(VX[i]) + Math.abs(VY[i]);
      if (FL[i] & GOO) {                          // goo from above: on anything hard it lies loose for a while, to be eaten, and melts away
        if (TS[i]) TS[i] += dt;
        if (!(FL[i] & MELT) && (sup[i] || TS[i] || sp < 30)) { const q = bed(X[i], Y[i], R[i] + 8), on = hero.onGround && Math.abs(X[i] - hero.x) < HW + R[i] && Y[i] > py - HH - R[i] * 1.5 && Y[i] < py + 2; if (q <= 0 && !TS[i]) TS[i] = .001; if (q < 0) VX[i] *= .8; if (q < 0 || on) { still[i] = 0; if (TS[i] < (gutN < 3 ? 7 : 3)) continue; FL[i] |= MELT; if (dripT <= 0) { dripT = .12; ev('land', X[i], Y[i], .4); } } else if (!q) { still[i] = 0; if (TS[i] > 7 && sp < 30) FL[i] |= MELT; else if (sup[i] !== 2) continue; } }
        if (FL[i] & MELT) { const a = R[i]; R[i] *= 1 - 5 * dt; burnt += VOL * (a * a - R[i] * R[i]); if (R[i] < 1.6) { burnt += VOL * R[i] * R[i]; kill(i); } continue; }
      }
      const poo = FL[i] & POOP; if (sup[i] && !WET[i] && poo) VX[i] *= .86;        // dry poo does not roll about
      const need = near0 || poo ? .1 : SETTLE_T;
      still[i] = sp < slow ? still[i] + dt : sp < 45 ? still[i] + dt * .3 : Math.max(0, still[i] - dt * 2);
      if (quota > 0 && ((still[i] > need && (WET[i] < .05 || near0)) || sup[i] === 2)) { const dx = Math.abs(X[i] - hero.x), inside = dx < HW + R[i] * .4 && Y[i] > py - HH - R[i] * 1.3 && Y[i] < py + 1; if (!inside || sup[i] === 2) { if (sup[i]) { settle(i); quota--; } } else if (hero.onGround && under < 40) { underMat = cellVal(i); underKind = 1; under += VOL * R[i] * R[i]; kill(i); } }
    }
  }

  // ------------------------------------------------------------------ the hero
  /** buried in loose matter with no room on either side: the row over his head changes places with him */
  function surface(ca, cb) {
    if (pEat || boxFree(hero.x - HW - 4, py - HH, hero.x + HW - 4, py) || boxFree(hero.x - HW + 4, py - HH, hero.x + HW + 4, py)) return false;
    const r = Math.floor((py - HH - CELL + EPS) / CELL); if (r < 0) return false;
    for (let c = ca; c < cb; c++) { const i = r * GW + c; if (occ[i] && (!loose[i] || !clayAt(i))) return false; }
    for (let c = ca; c < cb; c++) { const i = r * GW + c; if (occ[i]) { under += amt[i] / 255; underMat = mat[i]; underKind = stale(loose[i]); setAmt(i, 0); } }
    return heroFree(hero.x, py - CELL);
  }
  /** matter that piles up against his legs goes under his feet, a cell at a time, so he rises with a heap instead of
      ending up in a pit with walls he cannot walk out of */
  function raise() {
    if (under < 1 || !hero.onGround || hero.line) return;
    const row = Math.round(py / CELL) - 1, ca = Math.max(0, Math.floor((hero.x - HW + EPS) / CELL)), cb = Math.min(GW, Math.ceil((hero.x + HW - EPS) / CELL));
    if (Math.abs(row * CELL + CELL - py) > .1 || under < cb - ca || !(heroFree(hero.x, py - CELL) || surface(ca, cb))) { if (under > 60) { owe(under, hero.x, py - 40, underMat); under = 0; } return; }
    for (let c = ca; c < cb; c++) { const i = row * GW + c; under -= (255 - amt[i]) / 255; if (amt[i] < FULL) lay(i, underMat, underKind); setAmt(i, 255); }
    liftTo(py - CELL);
  }
  function liftTo(y) { lift += py - y; py = y; }  // move the feet at once, let the picture follow
  function unstick() {
    if (heroFree(hero.x, py)) return;
    for (let d = 1; d < 120; d++) {
      if (heroFree(hero.x, py - d)) { liftTo(py - d); return; }
      if (d < 70 && heroFree(hero.x - d, py)) { hero.x -= d; return; }
      if (d < 70 && heroFree(hero.x + d, py)) { hero.x += d; return; }
      if (d > 8 && heroFree(hero.x, py + d)) { py += d; return; }
    }
    if (heroFree(goodX, goodY)) { hero.x = goodX; py = goodY; hero.vx = hero.vy = 0; } else place(flagX(), flagY());
  }
  const flagX = () => world.checkpoint < 0 ? level.spawn.x : flags[world.checkpoint].x, flagY = () => world.checkpoint < 0 ? level.spawn.y : flags[world.checkpoint].y;
  /** the clay and poo in his box at (hero.x, y) makes way, unless something fixed is in it: a flag he has buried still works */
  function dig(y) {
    const ca = Math.max(0, Math.floor((hero.x - HW + EPS) / CELL)), cb = Math.min(GW, Math.ceil((hero.x + HW - EPS) / CELL)), ra = Math.max(0, Math.floor((y - HH + EPS) / CELL)), rb = Math.min(GH, Math.ceil((y - EPS) / CELL));
    for (let r = ra; r < rb; r++) for (let c = ca; c < cb; c++) { const i = r * GW + c; if (fix[i] && occ[i] && mat[i] < MAT.SET) return false; }
    for (let r = ra; r < rb; r++) for (let c = ca; c < cb; c++) { const i = r * GW + c; if (occ[i]) { owe(amt[i] / 255, hero.x, y - HH / 2, mat[i]); inFall[i] = 0; setAmt(i, 0); } }
    addCheck(ca * CELL, (ra - 1) * CELL, cb * CELL, rb * CELL); py = y; return true;
  }
  /** put him down at (x, y), or a little above it, or in a hole he makes there */
  function place(x, y) { unride(false); hero.line = hero.chute = hero.rope = null; squashT = 0; flung = false; hero.x = x; py = y; lift = 0; hero.vx = hero.vy = 0; hero.onGround = swim = jumping = false; for (let d = 0; d < 60 && !heroFree(hero.x, py); d += 4) py -= 4; if (!heroFree(hero.x, py) && !dig(y)) { py = y; for (let d = 0; d < 400 && !heroFree(hero.x, py); d += 4) py -= 4; } hero.y = shownY = py; }

  /** walking into a heap of settled poo: its top runs under his feet, so he climbs any heap he made without jumping */
  function wade(dir) {
    if (under > 20 || !scrape(hero.x, py - CELL, false)) return;
    const c = dir > 0 ? Math.floor((hero.x + HW + EPS) / CELL) : Math.ceil((hero.x - HW - EPS) / CELL) - 1; if (c < 0 || c >= GW) return;
    const low = Math.round(py / CELL) - 1; let r = Math.max(0, low - 60); if (occ[r * GW + c]) return;
    while (r < low && !occ[r * GW + c]) r++;      // the top of the heap in the column just ahead (it may have hollows)
    for (let k = 0; k < 3 && r < low; r++) { const i = r * GW + c; if (!occ[i]) continue; if (!loose[i] || !clayAt(i)) break; under += amt[i] / 255; underMat = mat[i]; underKind = stale(loose[i]); setAmt(i, 0); k++; }
    if (under >= HERO.w / CELL + 1) scrape(hero.x, py - CELL, true);
    slump(c - 5, c + 6, low - 3, 57); raise();
  }
  /** could he stand at (x, y) if clay within 12 px of the top of his head gave way? carve = make it so */
  function scrape(x, y, carve) {
    const x0 = x - HW, x1 = x + HW, y0 = y - HH; if (x0 < 0 || x1 > W) return false;
    const ca = Math.floor((x0 + EPS) / CELL), cb = Math.min(GW, Math.ceil((x1 - EPS) / CELL)), ra = Math.max(0, Math.floor((y0 + EPS) / CELL)), rb = Math.min(GH, Math.ceil((y - EPS) / CELL));
    for (let r = ra; r < rb; r++) for (let c = ca; c < cb; c++) {
      const i = r * GW + c; if (!occ[i]) continue;
      if ((fix[i] && mat[i] < MAT.SET) || (r + 1) * CELL > y0 + 12 + EPS) return false;
      if (carve) { owe(amt[i] / 255, x - hero.face * 8, y - 40, mat[i]); inFall[i] = 0; setAmt(i, 0); addCheck(c * CELL, r * CELL, c * CELL + CELL, r * CELL + CELL); }
    }
    return true;
  }
  function moveHeroX(d, mayStep) {
    let left = d;
    for (let k = 0; k < 4 && Math.abs(left) > 1e-6; k++) {
      const a = sweepX(hero.x - HW, py - HH, hero.x + HW, py, left);
      hero.x += a; left -= a; if (Math.abs(left) < 1e-6) return true;
      if (mayStep) {
        // step over a low bump: try the heights at which something could end
        let ok = false, s = 0;
        const reach = Math.sign(left) * Math.max(Math.abs(left), .05);
        s = py - CELL * Math.floor((py - EPS) / CELL);
        for (; s <= STEP + EPS; s += CELL) if (s > 0 && heroFree(hero.x, py - s) && heroFree(hero.x + reach, py - s)) { ok = true; break; }
        if (ok) { liftTo(py - s); hero.vx *= 1 - .012 * s; continue; }
        // only the crown of his head is in the way, and it is soft clay: he scrapes through, so any tunnel he dug
        // stays open to him even when crumbs have raised its floor a little
        if (hero.onGround) {
          for (s = 0; s <= STEP + EPS; s = s ? s + CELL : py - CELL * Math.floor((py - EPS) / CELL)) if (scrape(hero.x, py - s, false) && scrape(hero.x + reach, py - s, false)) { ok = true; break; }
          if (ok) { scrape(hero.x, py - s, true); scrape(hero.x + reach, py - s, true); if (s) liftTo(py - s); hero.vx *= .9; continue; }
        }
      }
      return false;
    }
    return true;
  }

  /** no way over his own poo (under a ledge, in a tunnel): he shoves the next column of it behind him */
  function plough(dir) {
    const c = dir > 0 ? Math.floor((hero.x + HW + EPS) / CELL) : Math.ceil((hero.x - HW - EPS) / CELL) - 1, ra = Math.max(0, Math.floor((py - HH + EPS) / CELL)), rb = Math.min(GH, Math.ceil((py - EPS) / CELL)); if (c < 0 || c >= GW) return;
    const shut = Math.abs(sweepX(hero.x - HW, py - HH, hero.x + HW, py, -dir * 16)) < 15;         // gum gives way only to somebody walled in by it
    for (let r = ra; r < rb; r++) { const i = r * GW + c; if (occ[i] && (!loose[i] || (fix[i] && !shut))) return; }
    for (let r = ra; r < rb; r++) { const i = r * GW + c; if (occ[i]) { owe(amt[i] / 255, hero.x - dir * (HW + 9), py - 24, mat[i]); inFall[i] = 0; setAmt(i, 0); } }
    addCheck(c * CELL, (ra - 1) * CELL, c * CELL + CELL, rb * CELL);
  }
  /** a lid of his own poo over his head gives way when he jumps against it */
  function lid() {
    const r = Math.ceil((py - HH - EPS) / CELL) - 1, ca = Math.max(0, Math.floor((hero.x - HW + EPS) / CELL)), cb = Math.min(GW, Math.ceil((hero.x + HW - EPS) / CELL)); if (r < 0) return false;
    let any = false; for (let c = ca; c < cb; c++) { const i = r * GW + c; if (occ[i]) { if (!loose[i]) return false; any = true; } } if (!any) return false;
    for (let c = ca; c < cb; c++) { const i = r * GW + c; if (occ[i]) { owe(amt[i] / 255, hero.x - hero.face * (HW + 9), py - 30, mat[i]); inFall[i] = 0; setAmt(i, 0); } }
    addCheck(ca * CELL, (r - 1) * CELL, cb * CELL, r * CELL); return true;
  }
  const jetAt = (s) => { for (let k = 2; k < JET.length; k += 2) if (s < JET[k]) return JET[k - 1] + (JET[k + 1] - JET[k - 1]) * (s - JET[k - 2]) / (JET[k] - JET[k - 2]); return 0; };

  /** springy gum under his feet, two cells of it at least */
  const onPad = () => { let n = 0; if (pads) for (let x = hero.x - HW + 2; x < hero.x + HW; x += CELL) if (gumAt(x, py + 2)) n++; return n >= 2; };
  /** a mushroom's cap under his feet: a toe on it is enough */
  const onCap = () => { if (springs) for (let x = hero.x - HW + 2; x < hero.x + HW; x += CELL) if (capAt(x, py + 2)) return true; return false; };
  // off a cap: he is pressed into it for SQUASH seconds (long enough to see, and to press jump in time), then goes up in one clean arc that nothing cuts short
  let squashT = 0, flung = false, springy = false; const CATCH = { on: 0 };       // CATCH.on: seconds before the next bubble takes him
  /** he has come down on something that throws him up, with his feet at y */
  function sink(y) { squashT = SQUASH; springy = pJump || buffer > 0; py = y; hero.vy = 0; hero.onGround = true; jumping = flung = swim = false; coyote = jetT = 0; airTop = py; lift = 0; }
  /** and up */
  function spring() { const v = springy || pJump ? CAP_HELD : CAP_V; squashT = 0; flung = true; jumping = false; hero.vy = -v; hero.onGround = false; coyote = buffer = 0; events.push({ type: 'bounce', x: hero.x, y: py, v: v / CAP_HELD, speed: v }); }

  /** what a duck has left under his feet, two cells of it at least: SLICK, TACKY or 0 */
  function tread() {
    if (suds.length && hero.onGround) for (const q of suds) if (Math.abs(hero.x - q.x) < q.w / 2 && Math.abs(py - q.y) < 6) return SLICK;
    if (falls.length && hero.onGround) for (const f of falls) if (f.stuck > 0 && SPIKES[f.kind] && SPIKES[f.kind].slips && Math.abs(hero.x - f.x) < HW + 14 && Math.abs(py - f.y) < 8) return SLICK;
    if (!(patches.length || slimy) || !hero.onGround) return 0; const r = (py + 2) / CELL | 0; if (r >= GH) return 0; let a = 0, b = 0, s = 0, n = 0;
    for (let c = Math.max(0, (hero.x - HW + 2) / CELL | 0); c < Math.min(GW, (hero.x + HW) / CELL); c++) { const i = r * GW + c, k = loose[i]; if (k === SLICK) a++; else if (k === TACKY) b++; if (occ[i]) { n++; if (mat[i] < MAT.SET && slickM[mat[i]]) s++; } } return b > 1 ? TACKY : a > 1 ? SLICK : s * 2 > n ? SLIMED : 0;       // slime only counts where most of him stands on it
  }
  function stepHero(dt, inp, ex, ey) {          // ex, ey: which way he eats
    if (hero.chute) { tumble(hero, dt); return; }
    if (squashT > 0) {
      if (stunT > 0) squashT = 0; else { if (inp.jump) springy = true; const ix = Math.sign(inp.x || 0); if (ix && !spraying) hero.face = ix; hero.vx = toward(hero.vx, ix * RUN * Math.max(.1, world.tune.heroSpeed), AIR * dt); if ((squashT -= dt) > 1e-6) return; spring(); }       // which way he will go is his to say all along
    }
    if (rideOn(dt, inp)) return;
    if (ropes.length && climb(hero, dt, inp)) return;
    const wash = hero.washed, wasX = hero.x, wasY = py, stunned = stunT > 0, ix = wash && hero.onGround && wash.dir ? wash.dir : stunned ? 0 : Math.sign(inp.x || 0), iy = Math.sign(inp.y || 0);
    if (inp.jump && !pJump) buffer = BUFFER; else buffer -= dt; if (wash) buffer = 0;
    if (ix && !spraying) hero.face = ix;          // while he sprays his aim is locked
    unstick(); zone();
    if (chutes.length && enter(hero, iy, inp)) return;
    const pool = poolAt(hero.x, py), depth = pool ? py - pool.y0 : 0, wet = depth > 6;
    if (wet !== wasIn) { if (wet && hero.vy > 60) splash(hero.x, pool, clamp(hero.vy / 600, .3, 1)); wasIn = wet; }
    if (wet && Math.abs(hero.vx) > 30 && (wakeT -= dt) <= 0) { wakeT = .3; ripple(hero.x + hero.face * 14, pool.y0, .22); }

    // water from above presses him down and makes jumps lower; a run of it along the ground carries him
    const S = Math.max(0, world.tune.streams), HS = Math.max(.1, world.tune.heroSpeed), below = shower, surge = below && surges.length > 0 && surged(hero), gw = below && !wet ? 1 + (surge ? SURGE.press : .7) * S : 1, rv = hero.onGround && !shower ? flowAt(hero.x, py - 5) : 0, belt = belts.length && hero.onGround && !wet ? beltAt(hero.x, py) : 0, carried = (rv > 1 ? (rv === 2 ? 70 : -70) * S : 0) + belt; hero.belt = belt;

    // a dirty duck's doing: glued up he is slow and jumps low, on a slippery smear he has next to no grip
    hero.glue = Math.max(0, hero.glue - dt); const foot = tread(), stuck = !wet && (hero.glue > 0 || foot === TACKY), slime = foot === SLIMED, slick = foot === SLICK || slime; if (slick && !hero.slick && Math.abs(hero.vx) > 90) ev('slip', hero.x, py, .6); hero.slick = slick;
    const steep = steeps && !wash && hero.onGround && !wet && !stuck ? tilt(hero) : 0; if (steep && !hero.slide) ev('slip', hero.x, py, .6); hero.slide = steep;

    // run
    const thick = wet && liquid(pool).slow < 1 ? liquid(pool).slow : 0; let top = thick ? (hero.onGround && depth < 40 ? RUN * thick * HS : THICK_SWIM) : wet ? (hero.onGround && depth < 30 ? WADE : SWIM) : RUN * HS; if (inp.eat) top = Math.min(top, (ey < 0 && hero.onGround ? EAT_UP_RUN : EAT_RUN) * Math.min(HS, 1.25)); if (spraying) top = Math.min(top, 150 * HS); if (stuck) top *= .4;
    // recoil: on the ground never off an edge; in the air it gives way to the stick
    let push = 0; if (spraying) { push = -aimX * kick * (hero.onGround ? KICK_GROUND : KICK_AIR); if (ix && ix * push < 0) push *= .4; const e = hero.x + Math.sign(push) * 10; if (hero.onGround && !ix && push && sweepY(e - 3, py - 4, e + 3, py, 12) >= 12) push = 0; }
    const goal = wash ? ix * (hero.onGround && wash.dir ? FLUSH.side : FLUSH.drift) : steep ? steep * (ix === steep ? SLIDE.run : ix ? SLIDE.creep : SLIDE.v) + push + carried : ix * top + push + carried;
    const rate = stunned ? 300 : !hero.onGround && !swim ? (ix ? AIR : AIR * .55) * HS : (!ix ? DEC : hero.vx * ix < 0 ? TURN : ACC) * Math.max(1, HS);
    // on slime he slides on; but slow and hands off the keys, he does not slide over an edge
    const edge = slime && !ix && Math.abs(hero.vx) < 170 && sweepY(hero.x + Math.sign(hero.vx) * 16 - 3, py - 4, hero.x + Math.sign(hero.vx) * 16 + 3, py, 24) >= 24;
    if (!hero.thrown || ix || hero.onGround || wet) { hero.thrown = false; hero.vx = toward(hero.vx, goal, (wash ? 1800 : steep ? SLIDE.rate : edge ? rate : slime ? rate * (ix ? SLIME : GLIDE) : slick ? rate * .11 : thick ? rate * .5 : rate) * dt); }       // thrown: shot out of a chute, he keeps the speed it gave him until he lands or steers

    // jump
    if (hero.onGround || swim) coyote = COYOTE; else coyote -= dt;
    let jumped = false;
    if (buffer > 0 && coyote > 0) { if (!wet && onCap() && !(iy > 0)) { springy = true; spring(); } else hero.vy = -(thick ? THICK_JUMP : wet && pool.sea ? SEA_HOP : wet ? 530 : onPad() ? PAD_HELD : JUMP_V); buffer = coyote = 0; if (shower && !wet) hero.vy *= 1 - (surge ? .2 : .05) * Math.min(2, S); if (stuck) hero.vy *= .66; if (hero.line) letGo(hero, true); jumped = true; jumping = !flung; hero.onGround = false; swim = false; if (!flung) ev('jump', hero.x, py, 1); if (wet) ripple(hero.x, pool.y0, .5); }
    if (jumping && (hero.vy >= 0)) jumping = false; if (flung && (hero.vy >= 0 || wet)) flung = false;

    // along x, with small bumps climbed on foot
    const before = hero.vx;
    if (hero.vx) {
      // while he eats his way forward he does not climb what the next bite will remove: tunnels stay level
      const ok = moveHeroX(hero.vx * dt, (hero.onGround || swim || hero.vy >= 0) && !(inp.eat && ey >= 0 && ex === ix));
      if (!ok) {
        const dir = Math.sign(before);
        if (ix === dir && hero.onGround && !inp.eat) { wade(dir); if ((ploughT += dt) > PLOUGH_WAIT) { plough(dir); ploughT -= .05; } }
        hero.vx = 0;
      } else ploughT = Math.max(0, ploughT - dt * .5);
    } else ploughT = 0;

    // a rocket under him lifts him off the ground
    if (spraying && rocket && dirY > .5 && hero.onGround && !jumped && heroFree(hero.x, py - 2)) { hero.onGround = false; jumped = true; hero.vy = -jetAt(0) * ROCKET * .8; coyote = 0; }

    // along y
    const x0 = hero.x - HW, x1 = hero.x + HW;
    const blow = blowing.length && !wet && !(iy > 0) && !(hero.onGround && !heroFree(hero.x, py - CELL)) ? gust(hero.x, py) : -1;       // in a vent's column: px/s it carries him at, -1 beside it
    const floats = wet && !(iy > 0) && depth > 30 && !jumping, stand = hero.onGround && !jumped && !floats && !(blow > 40);
    let ground = false; swim = false;
    if (hero.line) { const q = hang(hero, wet || iy > 0 || jumped || blow > 40); ground = q > 0; if (iy > 0 && !q) hero.vy = Math.max(hero.vy, 60); }
    if (stand && !ground) {                                  // stay glued to ground that drops away by a step or less
      const a = sweepY(x0, py - HH, x1, py, STEP + .5);
      if (a < STEP + .5) { if (a > 0) { py += a; lift -= a; } hero.vy = 0; ground = true; }
    }
    if (!ground) {
      if (wet && !jumping) {
        const target = iy > 0 ? 400 : 27;
        hero.vy = clamp(hero.vy + ((target - depth) * 26 - hero.vy * 8) * dt, -170, 220); swim = depth < 60;
      } else {
        // spraying down lifts him: it eases a rise and then holds a climb, less and less in one long flight
        const jet = spraying && dirY > .3, k = clamp(kick, 0, rocket ? ROCKET : 1.9) * clamp((dirY - .3) / .5, 0, 1), jv = jet ? jetAt(jetT) * k / (below ? 1 + .3 * S : 1) : 0;
        if (jet) jetT += dt;
        if (blow >= 0) { hero.vy = toward(hero.vy, -blow, STEAM_A * dt); jumping = flung = false; jetT = 0; }
        else if ((jumping || flung) && hero.vy < -jv) hero.vy += (inp.jump || flung ? jv ? G_UP * (1 - .25 * Math.min(1.4, k)) : G_UP : G_CUT) * gw * dt;
        else if (jv > 0) hero.vy = toward(hero.vy, -jv, 2400 * dt);
        else hero.vy += (G_FALL * gw + (iy > 0 && !spraying ? 1200 : spraying && dirY < -.6 ? 500 * Math.min(2, kick) : 0)) * dt;
        hero.vy = Math.min(hero.vy, iy > 0 ? VMAX_FAST : VMAX);
      }
      if (wash && !wet) { jumping = flung = false; hero.vy = toward(Math.min(hero.vy, FLUSH.fall + 60), FLUSH.fall, 3000 * dt); }
      const want = hero.vy * dt; let a = sweepY(x0, py - HH, x1, py, want);
      if (want < 0 && a > want + 1e-6) {
        // head clips a corner: slide round it instead of stopping
        let slid = false;
        for (let d = 2; d <= 8 && !slid; d += 2) for (let s = -1; s <= 1; s += 2) if (heroFree(hero.x + s * d, py) && heroFree(hero.x + s * d, py + want)) { hero.x += s * d; a = want; slid = true; break; }
        if (!slid) { if (lid()) hero.vy *= .6; else { hero.vy = 0; jumping = flung = false; } }
      }
      py += a;
      if (want > 0 && a < want - 1e-6) { if (hero.vy > 220) ev('land', hero.x, py, clamp(hero.vy / VMAX, .2, 1)); ground = true; swim = false;
        // a mushroom's cap: any fall will do, unless he holds down
        if (world.state === 'play' && hero.vy > 30 && !wet && !(iy > 0) && !(spraying && dirY > .8) && onCap() && heroFree(hero.x, py - 24)) { sink(py); return; }
        // springy gum throws him up again, unless he holds down, is building on it, or there is no room over his head
        if (world.state === 'play' && hero.vy > 90 && !wet && !(iy > 0) && !(spraying && dirY > .8) && onPad() && heroFree(hero.x, py - 24)) { jumping = pJump; hero.vy = -(jumping ? PAD_HELD : PAD_V); ground = false; coyote = buffer = jetT = 0; airTop = py; ev('jump', hero.x, py, 1.6); }
        else hero.vy = 0;
      }
    }
    if (lines.length && !ground && !wet && hero.vy >= 0 && !(iy > 0) && world.state === 'play' && catchLine(hero, wasX, wasY)) ground = true;
    hero.onGround = ground; if (ground || wet) jetT = 0; airTop = ground || wet ? py : Math.min(airTop, py);
    if (!(py > -100 && py < H + 60 && hero.x > -100 && hero.x < W + 100)) place(flagX(), flagY());
    if (ground && heroFree(hero.x, py)) { goodX = hero.x; goodY = py; }
    lift *= Math.exp(-dt * 22); if (Math.abs(lift) < .05) lift = 0;
  }

  // ------------------------------------------------------------------ bubbles he can ride
  // A pool with `lifts` blows one now and then: it wobbles up at LIFT_V, no further than LIFT_UP over the liquid, and pops. He is in it as soon as he touches it: it carries
  // him, he steers it a little, and jump (or down) lets him out. At the top it throws him the last bit. His poop pops an empty one. They have dice of their own.
  // `lifts` may also be a height in px (the Bathroom's own layout): the bubble then goes that high, the next one comes when it is well on its way, and none comes that THE FLUSH would catch before he is up and in shelter
  const lifts = [], vents = [], liftUp = q => q.lifts > 1 ? q.lifts : LIFT_UP, dryFor = s => !flush || flush.state === 'off' && (flush.period - flush.t > s || !!dry0()); let liftSeed = 1, ride = null; const lr = () => (liftSeed = liftSeed * 16807 % 2147483647) / 2147483647;
  function findVents() { vents.length = lifts.length = 0; ride = null; liftSeed = (Math.imul(level.seed | 0, 69621) >>> 1) % 2147483646 + 1; const named = pools.some(q => q.lifts != null); for (const q of pools) if (named ? q.lifts : liquid(q).lifts) vents.push({ q, wait: .5 + lr() * 1.5 }); }
  function popLift(b) { if (b.pop > 0) return; b.pop = .001; if (ride === b) ride = null; ev('liftpop', b.x, b.y, 1); }
  /** out of the bubble; vy = what he leaves it with, false = as he is */
  function unride(vy) { if (!ride) return; const b = ride; ride = null; popLift(b); if (vy !== false) { hero.vy = vy; hero.vx = b.vx; } }
  function stepLifts(dt) {
    for (const v of vents) {
      const q = v.q; if (q.y1 - q.y0 < 8 || !close(q.y0) || lifts.some(b => b.q === q && !b.pop && b.y > q.y0 - (q.lifts > 1 ? 230 : LIFT_UP * .6))) continue; if (q.lifts > 1 && !dryFor(q.lifts / (LIFT_V * 1.25) + 3.5)) { v.wait = Math.max(v.wait, .3); continue; } if ((v.wait -= dt) > 0) continue; v.wait = 1.4 + lr() * 1.4;
      for (let k = 0; k < 6; k++) { const r = lr(), x = q.liftX != null && k < 3 ? q.liftX + (r - .5) * 12 : q.x0 + 44 + r * Math.max(0, q.x1 - q.x0 - 88);       // liftX: where level.js has kept the air over it free
        if (!boxClear(x - 30, q.y0 - 110, x + 30, q.y0 - 6, false)) continue; lifts.push({ q, x, y: q.y0 + 14, x0: x, vx: 0, y0: q.y0, t: 0, ph: lr() * 6, pop: 0, jam: 0, r: 8 }); ripple(x, q.y0, .5); break; }
      if (q.lifts > 1 && !lifts.some(b => b.q === q && b.t === 0)) { v.wait = .35; for (let y = q.y0 - 6; y > q.y0 - 116; y -= 16) if (!boxClear(q.liftX - 30, y - 16, q.liftX + 30, y, false)) { dissolve(q.liftX, y - 8, 70); ripple(q.liftX, q.y0, .5); break; } }      // something lies on the mouth: it fizzes away, so that nobody can stop up his own way
    }
    for (let k = lifts.length - 1; k >= 0; k--) {
      const b = lifts[k]; if (b.pop > 0) { if ((b.pop += dt) > .3) lifts.splice(k, 1); continue; } if (!close(b.y)) { if (ride !== b) lifts.splice(k, 1); continue; }
      b.t += dt; b.r = Math.min(LIFT_R, b.r + 55 * dt); if (ride === b) continue;
      const ny = b.y - LIFT_V * dt, nx = b.x0 + Math.sin(b.t * 1.5 + b.ph) * 9 * Math.min(1, b.t), top = b.y0 - liftUp(b.q); if (!boxClear(nx - 20, ny - 34, nx + 20, ny - 6, false)) { if (b.q.lifts > 1) dissolve(b.x, b.y - 38, 500 * dt); if ((b.jam += dt) > (b.q.lifts > 1 ? 1.6 : .5)) popLift(b); } else { b.y = ny; b.x = nx; } if (b.y < top) { popLift(b); continue; }
      for (let i = 0; i < parts.n; i++) if (shot[i] > 0 && Math.abs(X[i] - b.x) < b.r && Math.hypot(X[i] - b.x, Y[i] - b.y) < b.r - 4) { popLift(b); break; }
      if (b.pop || world.state !== 'play' || ride || stunT > 0 || squashT > 0 || b.r < 34 || (CATCH.on > 0)) continue;
      const qx = b.x - clamp(b.x, hero.x - HW, hero.x + HW), qy = b.y - clamp(b.y, py - HH, py); if (qx * qx + qy * qy < (b.r - 8) ** 2 && hero.vy > -260) { ride = b; b.vx = 0; b.vy = clamp(hero.vy * .35, -60, 160); b.sx = hero.x - b.x; b.sy = py - 27 - b.y; jumping = flung = swim = false; ev('lift', b.x, b.y, 1); }
    }
    if (CATCH.on > 0) CATCH.on -= dt;
  }
  /** he is in a bubble: it does the moving. False = he is not (any more) */
  function rideOn(dt, inp) {
    const b = ride; if (!b) return false; const ix = Math.sign(inp.x || 0); if (ix && !spraying) hero.face = ix;
    if ((inp.jump && !pJump) || inp.y > 0) { const up = !(inp.y > 0); CATCH.on = .5; unride(up ? -JUMP_V : 40); hero.vx = ix * RUN * .8; jumping = up; airTop = py; if (up) ev('jump', hero.x, py, 1); return true; }
    b.vx = toward(b.vx, ix * LIFT_STEER, 420 * dt); b.vy = toward(b.vy, -LIFT_V * 1.25, 380 * dt); b.sx *= Math.exp(-dt * 9); b.sy *= Math.exp(-dt * 9);        // it gives a little when he drops in; then he sits in the middle of it
    const x0 = hero.x, y0 = py, wantX = b.x + b.vx * dt, wantY = b.y + b.vy * dt; hero.vx = b.vx; hero.vy = 0; hero.onGround = swim = false;
    const tx = clamp(wantX + b.sx, HW + 41, W - HW - 41), ty = wantY + 27 + b.sy; hero.x += sweepX(x0 - HW, py - HH, x0 + HW, py, tx - x0); const dy = ty - y0, a = sweepY(hero.x - HW, y0 - HH, hero.x + HW, y0, dy); py += a; b.x = hero.x - b.sx; b.y = py - 27 - b.sy; b.x0 = b.x; airTop = py; goodX = hero.x; goodY = py;
    b.jam = dy < 0 && a > dy + .01 ? b.jam + dt : Math.max(0, b.jam - dt); lift = 0; if (b.q.lifts > 1 && dy < 0 && a > dy + .01) { dissolve(hero.x, py - HH - 6, 700 * dt); b.jam -= dt * .6; }      // a big one fizzes its way through what is soft
    if (b.y < b.y0 - liftUp(b.q) || b.jam > .7) { CATCH.on = .5; if (b.q.lifts > 1 && b.jam <= .7) for (const s of [-1, 1]) for (const v of [16, 44]) dissolve(hero.x + s * 40, py - v - 14, 260); unride(b.jam > .7 ? 0 : -400); hero.vx = ix * RUN * .7; flung = b.jam <= .7; }       // the top: a last little toss, so that he gets onto what is beside it
    return true;
  }

  // ------------------------------------------------------------------ eating
  // signed distance to the bite: a fat capsule at the mouth, plus the gap between it and his body, so that a tunnel
  // eaten while walking is always tall enough and level enough to walk through
  function biteDist(x, y) {
    const b = bite, vx = b.x1 - b.x0, vy = b.y1 - b.y0, l = vx * vx + vy * vy, k = l ? clamp(((x - b.x0) * vx + (y - b.y0) * vy) / l, 0, 1) : 0;
    const c = Math.hypot(x - b.x0 - vx * k, y - b.y0 - vy * k) - BITE_R; if (!b.mode) return c;
    const qx = Math.max(b.rx0 - x, x - b.rx1), qy = Math.max(b.ry0 - y, y - b.ry1), q = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0);
    return Math.min(c, q);
  }
  const edible = (i) => loose[i] !== DUNG && !(mat[i] < MAT.SET && inedM[mat[i]]) && !sealed(i);
  /** swallow, but rich food counts for more than there is of it */
  function gulp(v, m, raw) { const k = raw ? richM[m] : 1, back = swallow(v * k, m) / k; burnt -= (v - back) * (k - 1); return back; }
  /** is there anything to eat in that direction, a little further than he can bite? */
  function tasty(ix, iy, slope) {
    const f = hero.face, x = hero.x; let x0 = x - 28, x1 = x + 28, y0, y1;
    if (iy && !ix) { y0 = iy > 0 ? py - 20 : py - HH - 64; y1 = iy > 0 ? py + 40 : py - 20; } else { x0 = f > 0 ? x : x - HW - 62; x1 = f > 0 ? x + HW + 62 : x; y0 = py - 70 + slope; y1 = py + slope; }
    const ca = Math.max(0, x0 / CELL | 0), cb = Math.min(GW, Math.ceil(x1 / CELL)), ra = Math.max(0, y0 / CELL | 0), rb = Math.min(GH, Math.floor((y1 + .5) / CELL));
    for (let gy = ra; gy < rb; gy++) for (let gx = ca; gx < cb; gx++) { const i = gy * GW + gx; if (occ[i] && edible(i)) return true; }
    for (let k = 0; k < parts.n; k++) if (X[k] > x0 && X[k] < x1 && Y[k] > y0 && Y[k] < y1) return true;
    if (falls.length && lumpIn(x0, y0, x1, y1)) return true; if (ropes.length && noodleIn(x0, y0, x1, y1)) return true;
    return !!(boss && boss.tasty && boss.tasty(x0, y0, x1, y1));
  }
  function setAuto(on) { if (hero.auto === on) return; hero.auto = on; idleT = 0; ev(on ? 'eaton' : 'eatoff', hero.x, py - 40, 1); }
  /** the eat button: down = he eats; a tap = he goes on by himself until there is a reason to stop. Returns whether he eats now */
  function chew(dt, down, stop) {
    if (down && !pDown) { heldT = 0; tapOff = hero.auto; setAuto(false); }
    if (!down && pDown && heldT <= TAP + 1e-6 && !tapOff && !stop) setAuto(true);
    if (down) heldT += dt; pDown = down;
    if (stop || gutN >= GUT) setAuto(false);
    return hero.auto || (down && (!tapOff || heldT > TAP));
  }
  let idleT = 0, heldT = 0, tapOff = false, pDown = false;
  function takeBite(ix, iy, slope) {        // slope: how far the tunnel climbs or sinks with each bite
    if (gutN >= GUT && world.tune.gutBlocks) { if (fullT <= 0) { fullT = 1; ev('full', hero.x, py - 40, 1); } biteT = .1; return; }
    const f = hero.face, x = hero.x, b = bite; biteShow = .12;
    if (iy && !ix) {                              // straight up or down: a shaft with straight sides, wide and high enough to rise in on his own poo
      b.mode = 2; b.x0 = b.x1 = x; b.y0 = b.y1 = iy > 0 ? py + 10 : py - HH - 26;
      b.rx0 = x - 28; b.rx1 = x + 28; b.ry0 = iy > 0 ? py - 20 : py - HH - 28; b.ry1 = iy > 0 ? py + 14 : py - 20;
    }
    else {
      // walking + up / down: the tunnel climbs or sinks one step per bite. In the air, up + ahead cuts at the height of the
      // top of his jump, so that a jump into clay hanging over him leaves a shelf he lands on instead of being eaten too.
      const inAir = iy < 0 && !hero.onGround && !swim, s = inAir ? 0 : slope, q = inAir ? Math.max(airTop, py - 30) : py;
      b.mode = 1; b.x0 = b.x1 = x + f * (HW + 8); b.y0 = q - 46 + s; b.y1 = q - 22 + s;
      const back = s < 0 ? x - f * (HW + 2) : x; b.rx0 = Math.min(back, b.x0); b.rx1 = Math.max(back, b.x0); b.ry0 = q - 66 + s; b.ry1 = q + s;       // climbing needs room over all of him, or he cannot step up
    }
    const x0 = Math.min(b.x0 - BITE_R, b.rx0) - RIM, x1 = Math.max(b.x0 + BITE_R, b.rx1) + RIM, y0 = Math.min(b.y0 - BITE_R, b.ry0) - RIM, y1 = Math.max(b.y1 + BITE_R, b.ry1) + RIM;
    const ca = Math.max(0, x0 / CELL | 0), cb = Math.min(GW, Math.ceil(x1 / CELL)), ra = Math.max(0, y0 / CELL | 0), rb = Math.min(GH, Math.ceil(y1 / CELL));
    const meat = (boss && boss.bitten ? boss.bitten(x0 + RIM, y0 + RIM, x1 - RIM, y1 - RIM) : null) || (falls.length ? clinkerIn(x0 + RIM, y0 + RIM, x1 - RIM, y1 - RIM) : null) || (ropes.length ? slurp(x0 + RIM, y0 + RIM, x1 - RIM, y1 - RIM) : null); if (meat) { const back = gulp(meat.v, meat.m, true); burnt -= meat.v; crumble(Math.min(back, 10), meat.m, b.x0, (b.y0 + b.y1) / 2, 10, 4); burnt += Math.max(0, back - 10); ev('bite', b.x0, (b.y0 + b.y1) / 2, 1); }
    let sum = 0, quick = 0, chewed = 0; taken.fill(0);
    for (let gy = ra; gy < rb; gy++) for (let gx = ca; gx < cb; gx++) {
      const i = gy * GW + gx; if (!amt[i] || !edible(i)) continue;
      const d = biteDist(gx * CELL + 2, gy * CELL + 2); if (d > RIM) continue;
      const keep = Math.min(amt[i], Math.round(clamp(d / CELL + .5, 0, 1) * 255)), gone = amt[i] - keep, tg = toughAt(i);
      if (gone && tg > 1) {                       // tough clay only shows the tooth marks until it has been bitten often enough
        const k = Math.min(255, dmg[i] + Math.ceil(204 / tg)); chewed++;      // 204, not 255: mouthfuls overlap, and this makes a tunnel take `tough` times longer
        if (k < 255) { dmg[i] = k; const c = Math.round(k * .8); if (c > cut[i]) { cut[i] = c; touch(gx, gy); } continue; }
        dmg[i] = 0;
      }
      if (gone) { taken[mat[i]] += gone; sum += gone; quick += gone * Math.min(1, tg); if (!keep) inFall[i] = 0; setAmt(i, keep); }
      if (keep) { const c = Math.round(255 * clamp(1 - d / RIM, 0, 1)); if (c > cut[i]) { cut[i] = c; touch(gx, gy); } }
    }
    if (sum || chewed) ev('bite', b.x0, (b.y0 + b.y1) / 2, clamp(sum / 255 / 60, .3, 1));
    biteT = BITE_DT * (sum ? clamp(quick / sum, .5, 1) : 1);      // wet clay (tough < 1) goes down faster
    // loose chunks near the mouth go straight down
    for (let k = parts.n - 1; k >= 0; k--) if (ghost[k] <= 0 && biteDist(X[k], Y[k]) < 6) { const v = VOL * R[k] * R[k], back = gulp(v, parts.mat[k], !(FL[k] & POOP)); if (back <= 1e-6) kill(k); else if (back < v) R[k] = rOf(back); }
    if (sum) {
      addCheck(x0 + RIM, y0 + RIM, x1 - RIM, y1 - RIM);
      const my = (b.y0 + b.y1) / 2;
      for (let m = 1; m < taken.length; m++) if (taken[m]) {
        const v = taken[m] / 255; if (m < MAT.SET) stats.eaten += v / SLOT;       // counted in gut slots
        const back = gulp(v * .88, m & 127, m < MAT.SET); crumble(v * .12 + back, m, b.x0, my, 13, back ? 6 : 3);
      }
    }
  }
  function crumble(v, m, x, y, spread, size) {
    while (v > 0) {
      let q = Math.min(v, size * (.6 + rnd() * .7)); if (v - q < .8) q = v;
      v -= q; if (q < .3) { owe(q, x, y, m); continue; }
      const a = rnd() * 6.283, d = spread * Math.sqrt(rnd()); let cx = x + Math.cos(a) * d, cy = y + Math.sin(a) * d;
      if (!freeAt(cx, cy)) { cx = hero.x + (rnd() - .5) * 16; cy = py - 26 - rnd() * 16; }
      spawn(cx, cy, -hero.face * (30 + rnd() * 190), -60 - rnd() * 230, q, m, .25);
    }
  }

  // ------------------------------------------------------------------ digging without a mouth: acid and blasts
  const toughAt = (i) => { const k = loose[i], m = mat[i]; return k === DUNG ? 1 : k === 4 ? 3 : k === 5 ? .5 : m >= MAT.SET ? 1 : tough[m] || 1; };
  const RINGS = []; for (let y = -12; y <= 12; y++) for (let x = -12; x <= 12; x++) if (x * x + y * y <= 148) RINGS.push([x, y, Math.hypot(x, y)]); RINGS.sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]);
  let burnt = 0;                                  // matter that is gone for good, in cells (for the books)
  /** eat up to `bud` cells of tough 1 around (x, y), nearest first; what is tougher melts slower */
  function dissolve(x, y, bud) {
    const cx = clamp(x / CELL | 0, 0, GW - 1), cy = clamp(y / CELL | 0, 0, GH - 1); let out = 0, far = 0;
    for (const [a, b, d] of RINGS) {
      if (bud <= 0) break; const gx = cx + a, gy = cy + b; if (gx < 0 || gx >= GW || gy < 0 || gy >= GH) continue;
      const i = gy * GW + gx; if (!amt[i] || sealed(i)) continue;
      if (loose[i] === DUNG) rot(i); const tg = toughAt(i), k = Math.min(amt[i], Math.max(1, Math.round(255 * bud / tg))); bud -= k / 255 * tg; out += k / 255; far = d; inFall[i] = 0; setAmt(i, amt[i] - k);
    }
    if (out) rimAround(cx, cy, far + 2.5);
    burnt += out; return out;
  }
  /** an acid drill: a hole about 12 px wide from (x, y) on along (dx, dy), as long as `bud` cells of tough 1 last */
  function bore(x, y, dx, dy, bud) {
    let out = 0, k = 0, ex = x, ey = y; const all = bud;
    for (; k < 60 && bud > .01; k++) {
      const px = x + dx * k * 3, qy = y + dy * k * 3, ca = Math.max(0, (px - 7) / CELL | 0), cb = Math.min(GW - 1, (px + 7) / CELL | 0), ra = Math.max(0, (qy - 7) / CELL | 0), rb = Math.min(GH - 1, (qy + 7) / CELL | 0);
      for (let gy = ra; gy <= rb && bud > .01; gy++) for (let gx = ca; gx <= cb && bud > .01; gx++) {
        const i = gy * GW + gx; if (!amt[i] || sealed(i) || Math.hypot(gx * CELL + 2 - px, gy * CELL + 2 - qy) > 6.5) continue;
        if (loose[i] === DUNG) rot(i); const tg = toughAt(i), q = Math.min(amt[i], Math.max(1, Math.round(255 * bud / tg))); bud -= q / 255 * tg; out += q / 255; inFall[i] = 0; setAmt(i, amt[i] - q); ex = px; ey = qy;
      }
      if (bud < all && k % 3 === 0) rimAround(clamp(px / CELL | 0, 0, GW - 1), clamp(qy / CELL | 0, 0, GH - 1), 3.5);
    }
    if (out && bud > .5) dissolve(ex, ey, bud);       // it came out at the far side: the rest goes where it was last
    burnt += out; if (out) rimAround(clamp((x + dx * k * 3) / CELL | 0, 0, GW - 1), clamp((y + dy * k * 3) / CELL | 0, 0, GH - 1), 3.5);
  }
  /** an acid cloud: every bare surface within CLOUD_R loses an equal share; each enemy in it is hurt once */
  const skin = new Int32Array(1600);
  function mist(i, x, y, v) {
    const q = Math.ceil(CLOUD_R / CELL), cx = x / CELL | 0, cy = y / CELL | 0; let n = 0, out = 0;
    for (let gy = Math.max(1, cy - q); gy <= Math.min(GH - 2, cy + q); gy++) for (let gx = Math.max(1, cx - q); gx <= Math.min(GW - 2, cx + q); gx++) { const c = gy * GW + gx; if (amt[c] && n < skin.length && !sealed(c) && Math.hypot(gx - cx, gy - cy) <= q && (!occ[c] || !occ[c - 1] || !occ[c + 1] || !occ[c - GW] || !occ[c + GW])) skin[n++] = c; }
    const share = 255 * v * 3 / Math.max(12, n);
    for (let k = 0; k < n; k++) { const c = skin[k], a = Math.min(amt[c], Math.floor(share / toughAt(c) + rnd())); if (!a) continue; if (loose[c] === DUNG) rot(c); out += a / 255; inFall[c] = 0; setAmt(c, amt[c] - a); if (amt[c] && cut[c] < 230) { cut[c] = 230; touch(c % GW, c / GW | 0); } }
    burnt += out + v; if (out) addCheck(x - CLOUD_R, y - CLOUD_R, x + CLOUD_R, y + CLOUD_R);
    for (const e of foes) if (e.dead < 0 && e.inv <= 0 && Math.hypot(e.x - x, midY(e) - y) < CLOUD_R) blow(e);
    if (boss && boss.gap(x, y) < CLOUD_R) boss.harm(2 * HIT * v / V1, x, y);
    if (puffs.n === puffs.max) dropPuff(0); const pf = puffs.n++; puffs.x[pf] = x; puffs.y[pf] = y; puffs.r[pf] = CLOUD_R; puffs.age[pf] = puffs.kind[pf] = puffs.vx[pf] = 0;
    // the mist itself, as far as one can see it: a few specks. What waits in the landing slot goes on in three crumbs, as with chili
    const m = S2[i] ? 3 : v > 3 ? 4 : 1; FL[i] |= ACID; for (let k = 0; k < m; k++) { const a = rnd() * 6.283, f = 120 + rnd() * 120, u = S2[i] ? v / 6 : Math.min(.3, v * .2); piece(i, x, y, VX[i] * .3 + Math.cos(a) * f, VY[i] * .3 + Math.sin(a) * f, u, S2[i]); burnt -= u; }
    hiss(x, y);
  }
  function rimAround(cx, cy, r) {
    const q = Math.ceil(r);
    for (let gy = Math.max(0, cy - q); gy <= Math.min(GH - 1, cy + q); gy++) for (let gx = Math.max(0, cx - q); gx <= Math.min(GW - 1, cx + q); gx++) { const i = gy * GW + gx; if (amt[i] && cut[i] < 230 && Math.hypot(gx - cx, gy - cy) <= r) { cut[i] = 230; touch(gx, gy); } }
    addCheck((cx - q) * CELL, (cy - q) * CELL, (cx + q + 1) * CELL, (cy + q + 1) * CELL);
  }
  let boomN = 0, hissT = 0, shoveT = 0;
  /** a blast; size = volume in default chunks; own = he rides it. False when this step has had enough of them */
  function blast(x, y, size, own) {
    if (boomN >= 4) return false; boomN++; stats.booms++;
    const r = Math.min(64, 14 + 9 * Math.sqrt(size)), cx = x / CELL | 0, cy = y / CELL | 0, q = Math.ceil((r + 10) / CELL); let out = 0, m = 0;
    for (let gy = Math.max(0, cy - q); gy <= Math.min(GH - 1, cy + q); gy++) for (let gx = Math.max(0, cx - q); gx <= Math.min(GW - 1, cx + q); gx++) {
      const i = gy * GW + gx; if (!amt[i] || sealed(i)) continue;
      const e = Math.hypot(gx * CELL + 2 - x, gy * CELL + 2 - y) - r / Math.sqrt(toughAt(i)); if (e > 10) continue;
      const keep = Math.min(amt[i], Math.round(clamp(e / CELL + .5, 0, 1) * 255));
      if (keep < amt[i]) { out += (amt[i] - keep) / 255; if (loose[i] === DUNG) rot(i); else m = mat[i]; inFall[i] = 0; setAmt(i, keep); }
      if (keep && cut[i] < 255) { cut[i] = 255; touch(gx, gy); }
    }
    if (out) {                                    // most of it is dust; a few bits fly
      burnt += out; addCheck(x - r - 8, y - r - 8, x + r + 8, y + r + 8); const n = !m ? 0 : Math.min(3, out * .1 | 0), v = clamp(out * .15 / (n || 1), 1, 5);
      for (let k = 0; k < n && parts.n < MAXP - 200; k++) { const a = -rnd() * Math.PI, c = Math.cos(a), s = Math.sin(a), f = 120 + rnd() * 200; if (freeAt(x + c * 8, y + s * 8)) { spawn(x + c * 8, y + s * 8, c * f, s * f, v, m, .2); burnt -= v; } }
    }
    for (const e of foes) if (e.dead < 0 && Math.hypot(e.x - x, midY(e) - y) < r * 1.5 + 14) blow(e);
    if (boss && boss.gap(x, y) < r) boss.singe(Math.min(1.5, Math.sqrt(size)));
    if (boss && boss.boomed) boss.boomed(x, y, size); if (pipes.length || valves.length) boomed(x, y, r, size);
    for (let i = 0; i < parts.n; i++) { const dx = X[i] - x, dy = Y[i] - y, d = Math.hypot(dx, dy) || 1; if (d < r * 2) { const k = 340 * (1 - d / r / 2) / d; VX[i] += dx * k; VY[i] += dy * k; still[i] = 0; } }
    for (let k = 0; k < lamps.length; k++) { const c = pend[k], dx = lamps[k].x - x, dy = lamps[k].y - y, d = Math.hypot(dx, dy) || 1; if (lamps[k].anchor && d < r * 3) { const f = 420 * (1 - d / r / 3) / d; c.vx += dx * f; c.vy += dy * f; ring(k, 1); } }
    if (!own && world.state === 'play' && shoveT <= 0) {         // it throws him about but never hurts him
      const dx = hero.x - x, dy = py - 26 - y, d = Math.hypot(dx, dy) || 1, u = 1 - d / (r * 2 + 24);
      if (u > 0) { shoveT = .1; hero.vx = clamp(hero.vx + dx / d * 330 * u, -420, 420); if (dy < 0) { hero.vy = Math.max(-520, Math.min(hero.vy, 0) + dy / d * 520 * u); if (hero.vy < -60) { hero.onGround = jumping = false; coyote = 0; } } else if (!hero.onGround) hero.vy += dy / d * 260 * u; }
    }
    if (blasts.n === blasts.max) dropBlast(0); const b = blasts.n++; blasts.x[b] = x; blasts.y[b] = y; blasts.r[b] = r; blasts.age[b] = 0;
    cam.shake = Math.max(cam.shake, Math.min(14, r / 5)); ev('boom', x, y, r); return true;
  }
  function dropBlast(k) { for (const a of [blasts.x, blasts.y, blasts.r, blasts.age]) a.copyWithin(k, k + 1, blasts.n); blasts.n--; }
  function dropPuff(k) { for (const a of [puffs.x, puffs.y, puffs.r, puffs.age, puffs.kind, puffs.vx]) a.copyWithin(k, k + 1, puffs.n); puffs.n--; }
  const hiss = (x, y) => { if (hissT <= 0) { hissT = .09; ev('sizzle', x, y, .6); } };
  /** poop laid down with a lemon in the landing slot: a second later it eats itself and what it sits on */
  const fuses = [];
  function stepFuses(dt) {
    hissT -= dt; shoveT -= dt; boomN = 0;
    for (let k = fuses.length - 1; k >= 0; k--) { const f = fuses[k]; if (f.t === 1) hiss(f.x, f.y); if (f.mild && (f.fog -= dt) <= 0) { f.fog = .25; fog(f.x + (dr() - .5) * 40, f.y - 8, 24); } if ((f.t -= dt) > 0) continue; dissolve(f.x, f.y + 5, f.v * 3.5); hiss(f.x, f.y); if (f.mild) { fuses[k] = fuses[fuses.length - 1]; fuses.pop(); continue; }       // a duck's: it eats the ground and nobody
      for (const e of foes) if (e.dead < 0 && e.inv <= 0 && Math.hypot(e.x - f.x, midY(e) - f.y) < 28 + 7 * Math.sqrt(f.v)) blow(e); if (boss && boss.gap(f.x, f.y) < 40) boss.harm(HIT * f.v / V1, f.x, f.y); fuses[k] = fuses[fuses.length - 1]; fuses.pop(); }
    for (let k = blasts.n - 1; k >= 0; k--) if ((blasts.age[k] += dt) > .6) dropBlast(k);
    for (let k = puffs.n - 1; k >= 0; k--) { if ((puffs.age[k] += dt) > (puffs.kind[k] ? 1.2 : .5)) { dropPuff(k); continue; } if (puffs.kind[k]) { puffs.x[k] += puffs.vx[k] * dt; puffs.vx[k] *= Math.exp(-dt * 1.2); puffs.r[k] += 28 * dt; } }
    cam.shake *= Math.exp(-dt * 9); if (cam.shake < .1) cam.shake = 0;
  }

  // ------------------------------------------------------------------ the two cannons
  // A chunk's life has three moments, and the power-up in each slot acts once, at its own: slot 0 as it leaves him (fire),
  // slot 1 after AIR_T or when it hits something sooner (inAir), slot 2 at its first contact (finish). Each changes the
  // chunk itself, so what comes later works on what came before: that is all there is to "the order matters".
  const slotId = (c, s) => IDN[world.cannons[c][s]] | 0;
  const has = (c, id) => slotId(c, 0) === id || slotId(c, 1) === id || slotId(c, 2) === id;
  const massOf = (i) => dens[i] * R[i] * R[i] / (R0 * R0);     // in default chunks
  const knob = (k) => { const v = +world.stream[k]; return v >= 0 ? Math.min(1, v) : v < 0 ? 0 : STREAM[k]; };
  const POSES = [['poopup', -90, 1, -46], ['poopdiagup', -45, 9, -38], ['poop', 0, 11, -24], ['poopdiagdown', 45, 13, -8], ['poopdown', 90, 1, -1]];     // for sprites that do not say
  const frameOf = (n) => level.sprites && level.sprites.frames && level.sprites.frames[n];
  let pose3 = POSES[2], poseRot = 0, dirX = 1, dirY = 0, buttX = 0, buttY = 0, turn = 0, rocket = false;
  /** where the butt points: at the cursor, or by the stick. Picks the nearest frame and turns it by the rest */
  function takeAim(ix, iy, aim) {
    let ax, ay; const f0 = hero.face;
    if (aim) { ax = aim.x - hero.x; ay = aim.y - (py - 26); if (Math.hypot(ax, ay) < 2) { ax = f0; ay = 0; } }
    else { ax = f0; ay = -.2; if (iy < 0) { ax = ix ? f0 * .72 : f0 * .1; ay = ix ? -.7 : -1; } else if (iy > 0) { ax = ix ? f0 * .5 : 0; ay = ix ? .87 : 1; } }
    const l = Math.hypot(ax, ay); ax /= l; ay /= l; if (aim && Math.abs(ax) > .12) hero.face = ax < 0 ? -1 : 1;
    const f = hero.face, a = Math.atan2(ay, Math.max(0, ax * f)) * 57.29578; let off = 999, best = pose3, ba = 0;
    for (const p of POSES) { const fr = frameOf('kengo.' + p[0]), b = fr && fr.ba != null ? fr.ba : p[1], o = Math.abs(a - b) - (p === pose3 ? 3 : 0); if (o < off) { off = o; best = p; ba = b; } }      // 3 degrees of stickiness: no flicker between two frames
    pose3 = best; const fr = frameOf('kengo.' + best[0]), ok = fr && fr.bx != null && fr.by != null, bx = ok ? fr.bx : best[2], by = ok ? fr.by : best[3];
    buttFlip = f * (bx < 0 ? -1 : 1); poseRot = clamp(a - ba, -26, 26) / 57.29578 * f;
    const c = Math.cos(poseRot), s = Math.sin(poseRot), lx = buttFlip * bx; buttX = hero.x + lx * c - by * s; buttY = py + lx * s + by * c;
    if (aim) { const qx = aim.x - buttX, qy = aim.y - buttY, d = Math.hypot(qx, qy); if (d > 60) { ax = qx / d; ay = qy / d; } }
    dirX = ax; dirY = ay; aimX = ax; poopPose = best[0];
  }
  /** what a cannon's mound is worth: 0 = it does not build, 1 = as the plain stream */
  function builds(c) {
    let k = 1; for (let s = 0; s < 3; s++) { const q = slotId(c, s); if (q === CHILI || q === LEMON) return 0; if (q === PRUNE) k *= s === 2 ? .35 : .1; if (s === 2) { if (q === NUGGET) k *= 1.4; if (q === MARSH) k *= 2; } }
    return k;
  }
  let hunted = null; const HUNT = { x: 0, y: 0 };
  /** one step of firing. Returns whether anything comes out */
  function fire(dt, ix, iy, one, two, aim) {
    const r0 = 2.5 + 6.5 * knob('size'), base = VOL * r0 * r0, runny = knob('runny'), lumps = Math.min(3, RMAX * RMAX / r0 / r0);
    if (one || two) {
      // a magnet in the first slot aims for him, and he turns his butt that way
      const A = world.aim; A.on = !!aim; if (aim) { A.x = aim.x; A.y = aim.y; } hunted = (one && slotId(0, 0) === MAGNET) || (two && slotId(1, 0) === MAGNET) ? prey() : null; const buoy = hunted ? null : afloat(aim); let to = aim;
      if (hunted && one !== two) { lead(hunted.x - hero.x, midY(hunted) - py + 26, 220 + 680 * knob('power'), pull(.4 + 1.2 * knob('weight')), hero.vx * .3); to = HUNT; to.x = hero.x + leadX * 300; to.y = py - 26 + leadY * 300; }
      if (buoy && one !== two) { lead(buoy.x - hero.x, buoy.y - py + 26, 220 + 680 * knob('power'), pull(.4 + 1.2 * knob('weight')), hero.vx * .3); to = HUNT; to.x = hero.x + leadX * 300; to.y = py - 26 + leadY * 300; }
      takeAim(ix, iy, to);
    }
    const buoy = one || two ? afloat(aim) : null, cost = (c) => base * (slotId(c, 0) === NUGGET ? lumps : 1) * (has(c, CHILI) ? BOOM_COST : 1);
    flow = Math.min(flow + FLOW * dt, Math.max(cost(0), cost(1)) + FLOW * dt); rocket = false;          // also fills up between presses, so tapping gives nothing away
    if (!(one || two) || parts.n > MAXP - 80 || (sprayLeft <= 0 && !gutN)) return false;
    if (buoy && Math.hypot(buoy.x - hero.x, buoy.y - py) < 420 && (bare(py - 62, buoy) || bare(py - 30, buoy))) waft(buoy, 420 * dt);       // with nothing but his own poop between them it is pushed, even when the pile catches most of it
    const half = (2 + 36 * knob('spread') ** 2) * Math.PI / 180, speed0 = 220 + 680 * knob('power'), rho0 = .4 + 1.2 * knob('weight');
    // recoil: what leaves him, mass x speed, against the default stream
    const kickOf = (c) => { const s = slotId(c, 0), v = base * (s === NUGGET ? lumps : 1), rho = rho0 * (s === NUT ? 3 : 1), sp = speed0 + (s === COFFEE ? KICK_COFFEE / Math.sqrt(rho * v / V1) : 0); return s === CHILI ? ROCKET : s === MARSH ? .12 : rho * sp / V0; };
    kick = one && two ? (kickOf(0) + kickOf(1)) / 2 : kickOf(one ? 0 : 1); rocket = (one && slotId(0, 0) === CHILI) || (two && slotId(1, 0) === CHILI);
    for (let guard = 0; guard < 40; guard++) {
      const c = one && two ? turn : one ? 0 : 1, need = cost(c); if (flow < need) break;
      if (sprayLeft <= 0) { const m = popGut(); if (!m) break; sprayLeft = SLOT; sprayMat = MAT.SET | m; }
      const id = slotId(c, 0), hungry = has(c, CHILI) ? BOOM_COST : 1;
      let v = Math.min(sprayLeft, need * (.85 + rnd() * .3)); if (sprayLeft - v < 1.2) v = sprayLeft;
      sprayLeft -= v; flow -= v; turn ^= 1; stats.sprayed += v / SLOT; burnt += v * (1 - 1 / hungry); v /= hungry;
      const rho = rho0 * (id === NUT ? 3 : 1), w = id === PRUNE ? 1 : runny, fl = id === LEMON ? ACID | DRILL : id === GUM ? STICKY : id === MARSH ? LIGHT : id === NUT ? HEAVY : id === MAGNET ? HOMING : 0;
      let sp = speed0 * (.96 + rnd() * .08) + (id === COFFEE ? KICK_COFFEE / Math.sqrt(rho * v / V1) : 0), a = (rnd() + rnd() - 1) * half;
      let ox = buttX, oy = buttY; if (hero.onGround) oy = Math.min(oy, py - rOf(v) * .9); if (!freeAt(ox, oy)) { ox = hero.x; oy = Math.min(oy, py - 6); }       // never inside the floor or a wall
      ev('spray', ox, oy, clamp(.5 + v / 20, .4, 1));
      if (id === CHILI) { burnt += v; blast(ox + dirX * 12, oy + dirY * 12, v / V1, true); continue; }
      // straight down on his feet: part of it goes under them and lifts him, the rest squirts out on both sides and becomes the mound
      const k = hero.onGround && !hero.line && dirY > .9 ? builds(c) : 0;
      if (k) {
        const puff = slotId(c, 2) === MARSH ? 2 : 1, share = under < 40 && heroFree(hero.x, py - CELL) ? Math.min(.8, FEED * k / puff * (1 - .9 * (id === PRUNE ? 0 : runny))) : 0;
        side = -side; under += v * share * puff; burnt -= v * share * (puff - 1); underMat = sprayMat; underKind = { [GUM]: 4, [NUGGET]: 6, [MARSH]: 5 }[slotId(c, 2)] || 1;
        const q = sp * (.1 + .22 * rnd()) * (1 + half * .6), x = hero.x + side * (HW + 2);
        shoot(freeAt(x, oy - 4) ? x : hero.x, oy - 4, side * q, -40 - 110 * rnd(), v * (1 - share), rho, w, fl & ~HOMING, c); continue;
      }
      const n = id === SPRINK ? 3 : 1; let ux = dirX, uy = dirY; if (id === MAGNET && hunted) { lead(hunted.x - ox, midY(hunted) - oy, sp, pull(rho), hero.vx * .3); ux = leadX; uy = leadY; }
      else if (buoy) { const x = buoy.x - ox, y = buoy.y - oy; sp = Math.max(sp, Math.min(sp * 1.7, 1.2 * Math.sqrt(pull(rho) * Math.max(0, Math.hypot(x, y) + y * -1)))); lead(x, y, sp, pull(rho), hero.vx * .3); ux = leadX; uy = leadY; }
      for (let j = 0; j < n; j++) { const b = a * (ux === dirX ? 1 : .5) + (n > 1 ? (j - 1) * FAN : 0), cs = Math.cos(b), sn = Math.sin(b); shoot(ox, oy, (ux * cs - uy * sn) * sp + hero.vx * .3, (uy * cs + ux * sn) * sp, v / n, rho, w, fl, c); }
    }
    return true;
  }
  function shoot(x, y, vx, vy, v, rho, w, fl, c) {
    const i = spawn(x, y, vx, vy, v, sprayMat, .12, 2.5, rho, w); if (i < 0) return;
    ST[i] = 2; TS[i] = AIR_T; S1[i] = slotId(c, 1); S2[i] = slotId(c, 2); FL[i] |= fl; look(i);
  }
  const look = (i) => { parts.fx[i] = FL[i] & 61 | (ST[i] && (S1[i] === CHILI || S2[i] === CHILI) ? 2 : 0) | (FL[i] & FUSE ? 1 : 0); };
  /** a piece of chunk i: the same stuff, with volume v and its own way to go */
  function piece(i, x, y, vx, vy, v, s2) {
    const j = spawn(x, y, vx, vy, v, MAT.SET | parts.mat[i], .05, 2.5, dens[i], run[i]); if (j < 0) return -1;
    ST[j] = 1; S2[j] = s2; FL[j] = FL[i]; look(j); return j;
  }
  const midY = (e) => e.y - (e.K.fly ? 0 : 18);
  /** the floating one in a shield that the reticle is on */
  function afloat(aim) { let b = null, m = 64; if (aim) for (const e of foes) if (e.proof && e.dead < 0 && e.K.fly && Math.abs(e.x - hero.x) + Math.abs(e.y - py) < 640) { const d = Math.hypot(e.x - aim.x, e.y - aim.y); if (d < m) { m = d; b = e; } } return b; }
  /** whom a magnet is after: the enemy nearest the target, or nearest him when there is no target */
  function prey() {
    const A = world.aim, x = A.on ? A.x : hero.x, y = A.on ? A.y : py - 26; let b = null, bd = PREY_R;
    for (const e of foes) if (e.dead < 0 && close(e.y)) { const d = Math.hypot(e.x - x, midY(e) - y); if (d < bd) { bd = d; b = e; } }
    if (B && B.awake && B.state !== 'out' && boss.gap(x, y) < bd) b = BE; return b;
  }
  /** the enemy whose body is within r px of (x, y) */
  function nearFoe(x, y, r) { let b = null, bd = r; for (const e of foes) if (e.dead < 0) { const d = Math.hypot(e.x - x, midY(e) - y) - 20; if (d < bd) { bd = d; b = e; } } if (!b && B && B.awake && B.state !== 'out' && boss.gap(x, y) < r) b = BE; return b; }
  /** the direction to throw in, at speed sp under gravity g, to come down (dx, dy) from here: the flat arc; out of range = as near as it goes. Leaves it in leadX, leadY */
  let leadX = 1, leadY = 0;
  function lead(dx, dy, sp, g, drift = 0) { for (let k = 0, T = 0; k < 3; k++) { const x = dx - drift * T, D = x * x + dy * dy, p = dy * g + sp * sp, q = p * p - g * g * D; T = Math.sqrt(Math.max(1e-6, q < 0 ? 2 * Math.max(p, sp * sp * .3) / (g * g) : 2 * D / (p + Math.sqrt(q)))); leadX = x / T; leadY = dy / T - g * T / 2; const l = Math.hypot(leadX, leadY) || 1; leadX /= l; leadY /= l; } }
  const pull = (rho) => G_PART * (.55 + .45 * rho) * .65;       // gravity on a chunk in flight
  /** chunk i now flies at e, exactly, whatever it was doing */
  function headFor(i, e, sp) { lead(e.x - X[i], midY(e) - Y[i], sp, pull(dens[i]) * (FL[i] & LIGHT ? .25 : 1)); IX[i] = VX[i] = leadX * sp; IY[i] = VY[i] = leadY * sp; }
  function toSlurry(i, w, secs) { WET[i] = w; run[i] = 1; dry[i] = w / secs; }

  /** slot 1: in the air. False = not yet (too many blasts this step) */
  function inAir(i, foe) {
    const id = S1[i], x = X[i], y = Y[i], v = VOL * R[i] * R[i]; if (TN[i]) { VX[i] = IX[i]; VY[i] = IY[i]; }
    if (id === CHILI) {                           // three crumbs of it live on, if something waits for them in the landing slot
      if (!blast(x, y, v / V1)) return false; burnt += v; GO[i] = 1;
      if (S2[i]) for (let k = 0; k < 3; k++) { const a = rnd() * 6.283; piece(i, x, y, VX[i] * .5 + Math.cos(a) * 160, VY[i] * .5 + Math.sin(a) * 160, v / 6, S2[i]); burnt -= v / 6; }
      return true;
    }
    ST[i] = 1;
    if (id === COFFEE) { const s = Math.hypot(VX[i], VY[i]) || 1, k = 1 + KICK_COFFEE / Math.sqrt(massOf(i)) / s; IX[i] = VX[i] *= k; IY[i] = VY[i] *= k; shot[i] = 2.5; }
    else if (id === NUGGET) {                     // the two nearest on the same way come in
      let m = R[i] * R[i], sx = x * m, sy = y * m, px = VX[i] * m, q = VY[i] * m;
      for (let k = 0; k < 2; k++) {
        let b = -1, bd = 60 * 60; for (let j = 0; j < parts.n; j++) if (j !== i && ST[j] === 2 && S1[j] === NUGGET && !GO[j]) { const dx = X[j] - x, dy = Y[j] - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; b = j; } }
        if (b < 0) break; const u = R[b] * R[b]; if (m + u > RMAX * RMAX) break; m += u; sx += X[b] * u; sy += Y[b] * u; px += VX[b] * u; q += VY[b] * u; GO[b] = 1;
      }
      R[i] = Math.sqrt(m); if (!TN[i] && freeAt(sx / m, sy / m)) { X[i] = sx / m; Y[i] = sy / m; } IX[i] = VX[i] = px / m; IY[i] = VY[i] = q / m; shot[i] = 2.5;
    }
    else if (id === LEMON) { mist(i, x, y, v); GO[i] = 1; }
    else if (id === GUM) { FL[i] |= STICKY; if (!foe) { if (S2[i] && !finish(i, null)) { ST[i] = 2; return false; } if (!GO[i]) GO[i] = 2; } }          // it sets where it is; what waits in the landing slot happens there
    else if (id === MARSH) FL[i] |= LIGHT;
    else if (id === NUT) { dens[i] *= 3; FL[i] |= HEAVY; IY[i] = VY[i] += 280; }
    else if (id === SPRINK) { for (let k = -1; k <= 1; k++) { const c = Math.cos(k * FAN), s = Math.sin(k * FAN); piece(i, x, y, VX[i] * c - VY[i] * s, VY[i] * c + VX[i] * s, v / 3, S2[i]); } GO[i] = 1; }
    else if (id === PRUNE) {                      // rain: all way ahead is gone, two drips go straight down
      FL[i] &= ~LIGHT; for (const q of [-1, 1]) { const j = piece(i, freeAt(x + q * 3, y) ? x + q * 3 : x, y, q * rnd() * 30, 60 + rnd() * 120, v / 2, S2[i]); if (j >= 0) { S1[j] = PRUNE; toSlurry(j, 1, 4); } }
      GO[i] = 1;
    }
    else if (id === MAGNET) { FL[i] |= HOMING; const e = prey(); if (e) headFor(i, e, Math.max(420, Math.hypot(VX[i], VY[i]))); }       // one turn, exactly, and then it flies free
    if (!GO[i]) look(i); return true;
  }

  /** slot 2 and what follows from it. The chunk is at terrain, at the enemy foe, or was set in the air by gum */
  function finish(i, foe) {
    if (FL[i] & BIT && !foe && S1[i] > 20) {      // one of the bouncing bits: three hops, then it lies down flat
      S1[i]--; const d = IX[i] * NX[i] + IY[i] * NY[i]; X[i] += NX[i] * 2; Y[i] += NY[i] * 2; IX[i] = VX[i] = (IX[i] - 2 * d * NX[i]) * .75; IY[i] = VY[i] = (IY[i] - 2 * d * NY[i]) * .62; if (NY[i] < -.5) IY[i] = VY[i] = Math.min(VY[i], -90 - rnd() * 50); TN[i] = 0; return true;
    }
    const id = S2[i], x = X[i], y = Y[i], v = VOL * R[i] * R[i], nx = TN[i] ? NX[i] : 0, ny = TN[i] ? NY[i] : -1, sp = Math.hypot(IX[i], IY[i]);
    if (id === CHILI) { if (!blast(x, y, v / V1)) return false; burnt += v; GO[i] = 1; return true; }
    S2[i] = 0;
    if (id === COFFEE || id === MAGNET) {         // coffee skips off, once; a magnet that came down just short hops at the enemy
      const e = id === MAGNET && !foe ? nearFoe(x, y, NUDGE) : null; if (foe) struck(foe, i);
      if (id === COFFEE || e) {
        X[i] += nx * 2; Y[i] += ny * 2; shot[i] = 2.5; ghost[i] = .05;
        if (e) headFor(i, e, Math.max(360, sp * .7));
        else { const d = IX[i] * nx + IY[i] * ny; let vx = foe ? -IX[i] : IX[i] - 2 * d * nx, vy = foe ? -Math.abs(IY[i]) - 80 : IY[i] - 2 * d * ny; if (!foe && ny < -.5) vy = Math.min(vy, -Math.min(200, 100 + sp * .15)); IX[i] = VX[i] = vx * .85; IY[i] = VY[i] = vy * .85; }
        TN[i] = 0; look(i); return true;
      }
    }
    else if (id === SPRINK) {                     // six to eight bits that hop about; acid and glue act where each first lands instead
      if (foe) struck(foe, i); const n = 6 + (rnd() * 3 | 0), a0 = Math.atan2(ny, nx);
      for (let k = 0; k < n; k++) { const a = a0 + (k - (n - 1) / 2) * .4 + (rnd() - .5) * .25, q = 190 + rnd() * 170, j = piece(i, x + nx * 3, y + ny * 3, Math.cos(a) * q, Math.sin(a) * q - 50, v / n, 0); if (j < 0) continue; TS[j] = .12; if (!(FL[j] & (ACID | STICKY))) { FL[j] |= BIT; S1[j] = 23; run[j] = .9; } }
      GO[i] = 1; return true;
    }
    else if (id === LEMON) FL[i] |= FUSE;
    else if (id === GUM) { FL[i] |= STICKY | ROCK; if (foe && !foe.proof) { foe.glue = 3; foe.vx = 0; } }
    else if (id === MARSH) { R[i] = Math.min(RMAX * 1.3, R[i] * Math.SQRT2); burnt += v - VOL * R[i] * R[i]; FL[i] |= PUFF; }
    else if (id === NUT) {
      if (foe) { ev('land', x, y, 1); if (foe === BE) { boss.harm(HIT * 3 * massOf(i) * sp / V0, x, y); burnt += v; GO[i] = 1; return true; } stomp(foe); shot[i] = 0; VX[i] *= -.2; VY[i] = -60; }
      else { dissolve(x - nx * (R[i] * .9 + 4), y - ny * (R[i] * .9 + 4), v * 1.5); ev('land', x, y, .8); cam.shake = Math.max(cam.shake, 2); }
    }
    else if (id === PRUNE) { toSlurry(i, .9, 1); if (!foe) VX[i] = IX[i] * .4 + (rnd() - .5) * 260; }
    else if (id === NUGGET) FL[i] |= LUMP;
    // and what the chunk is by now
    if (foe) { if (FL[i] & STICKY && foe !== BE && !foe.proof && foe.glue < 1.2) { foe.glue = 1.2; foe.vx = 0; } if (shot[i] > 0) struck(foe, i); if (FL[i] & ACID) { GO[i] = 1; burnt += v; hiss(x, y); } else TN[i] = 0; look(i); return true; }
    ST[i] = 0;
    if (FL[i] & ACID) { burnt += VOL * R[i] * R[i]; if (FL[i] & DRILL) bore(x, y, IX[i] / (sp || 1), IY[i] / (sp || 1), v * 2.5 * (id === NUGGET ? 1.4 : 1)); else dissolve(x - nx * (R[i] + 2), y - ny * (R[i] + 2), VOL * R[i] * R[i] * 2.5 * (id === NUGGET ? 1.4 : 1)); hiss(x, y); GO[i] = 1; }
    else if (FL[i] & (STICKY | LUMP)) GO[i] = 2;
    else if (ny < -.5 && IY[i] > 160 && padAt(x, y + R[i] + 3)) { VX[i] = IX[i] * .9; VY[i] = -IY[i] * .65; TN[i] = 0; }
    look(i); return true;
  }

  // ------------------------------------------------------------------ lamps: weights on cords
  const close = (y) => Math.abs(y - cam.y - VIEW.h / 2) < VIEW.h / 2 + NEAR;
  function ring(k, v) { if (v > .1 && pend[k].ring <= 0) { pend[k].ring = .35; ev('lamp', lamps[k].x, lamps[k].y, clamp(v, .15, 1)); } }
  /** a box moving at (vx, vy) knocks the lamps it touches */
  function boxLamps(x0, y0, x1, y1, vx, vy, k0) {
    for (let k = 0; k < lamps.length; k++) {
      const b = lamps[k], c = pend[k]; if (!b.anchor || b.x < x0 - c.r || b.x > x1 + c.r || b.y < y0 - c.r || b.y > y1 + c.r) continue;
      let dx = b.x - clamp(b.x, x0, x1), dy = b.y - clamp(b.y, y0, y1), d = Math.hypot(dx, dy); if (d >= c.r) continue;
      const pen = c.r - d; if (d < .01) { dx = b.x - (x0 + x1) / 2 || .01; dy = b.y - (y0 + y1) / 2; d = Math.hypot(dx, dy); }
      const nx = dx / d, ny = dy / d, vn = (vx - c.vx) * nx + (vy - c.vy) * ny;
      if (vn > 0) { c.vx += nx * vn * k0; c.vy += ny * vn * k0; ring(k, vn / 400); }
      c.vx += nx * pen * 1.5; c.vy += ny * pen * 1.5;
    }
  }
  function stepLamps(dt) {
    for (let k = 0; k < lamps.length; k++) {
      const b = lamps[k], c = pend[k], a = b.anchor;
      if (c.fall) {                               // its ceiling is gone
        c.vy = Math.min(700, c.vy + 1400 * dt); b.x = clamp(b.x + c.vx * dt, c.r, W - c.r); b.y += c.vy * dt;
        if (blkAt(b.x, b.y + 14) || b.y > H - 14 || wetAt(b.x, b.y)) { c.fall = false; b.dead = true; ev('smash', b.x, b.y, 1); cam.shake = Math.max(cam.shake, 5); for (const e of foes) if (e.dead < 0 && Math.hypot(e.x - b.x, midY(e) - b.y) < 60) blow(e); }
        continue;
      }
      if (!a || b.dead) continue;
      c.ring -= dt;
      if (!close(b.y) && Math.abs(c.vx) + Math.abs(c.vy) < 12) continue;
      const ox = b.x, oy = b.y;
      c.vy += 900 * dt; c.vx += Math.sin(t * 1.3 + c.ph) * 6 * dt; const f = 1 - .75 * dt; c.vx *= f; c.vy *= f; b.x += c.vx * dt; b.y += c.vy * dt;       // gravity, a breath of air, a little drag
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d > c.L || d > c.L - 1) { const q = c.L / d; b.x = a.x + dx * q; b.y = a.y + dy * q; }
      b.x = clamp(b.x, c.r, W - c.r);
      // the glass does not swing into the set
      if (blkAt(b.x, b.y) && !blkAt(ox, oy)) { b.x = ox; b.y = oy; c.vx *= -.4; c.vy *= -.4; ring(k, Math.abs(c.vx) / 200); continue; }
      c.vx = clamp((b.x - ox) / dt, -900, 900); c.vy = clamp((b.y - oy) / dt, -900, 900);
    }
  }

  // ------------------------------------------------------------------ enemies
  const blkAt = (x, y) => { const gx = x / CELL | 0, gy = y / CELL | 0; return x < 0 || gx >= GW || y < 0 || gy >= GH || occ[gy * GW + gx] !== 0; };
  /** the top of the ground within 10 px of height y in the column at x, or -1 */
  function floorAt(x, y) {
    if (x < 0 || x >= W) return -1; const gx = x / CELL | 0, r0 = Math.max(1, Math.floor((y - 10) / CELL)), r1 = Math.min(GH - 1, Math.floor((y + 10) / CELL));
    if (occ[(r0 - 1) * GW + gx]) return -1; for (let r = r0; r <= r1; r++) if (occ[r * GW + gx]) return r * CELL; return -1;
  }
  function boxClear(x0, y0, x1, y1, dry) {
    if (x0 < 0 || x1 > W || y0 < 0 || y1 > H) return false;
    for (let gy = y0 / CELL | 0; gy <= Math.min(GH - 1, y1 / CELL | 0); gy++) for (let gx = x0 / CELL | 0; gx <= Math.min(GW - 1, x1 / CELL | 0); gx++) { const i = gy * GW + gx; if (occ[i] || (dry && wetCell[i])) return false; }
    return true;
  }
  const hash = (q, k) => { let h = Math.imul((q * 1e6 | 0) ^ (level.seed | 0) * 7919 ^ k * 104729, 0x9E3779B1); h ^= h >>> 15; h = Math.imul(h, 0x85EBCA6B); return ((h ^ h >>> 13) >>> 0) / 4294967296; };
  const newFoe = (kind, x, y, k) => ({ kind, K: kindOf(kind), hx: x, hy: y, x, y, vx: 0, vy: 0, dir: 1, turn: 0, back: 0, dead: -1, ph: k * 2.1, hp: 1, slip: 0, grip: 0, glue: 0, inv: 0, air: false, hop: 0, flash: 0, helm: false, proof: false, chase: false, thrower: false, load: 0, lobT: 0, mem: 0, daze: 0, look: k * .037 % .12, round: false, push: 0, px: x, sgn: 0, revs: 0, revT: 0, revX: x, jams: 0, jamX: -999, roamX: x, roamT: 0, held: 0, hopT: 0, stuck: 0, turnX: -999, mx: -999, idle: 0, give: 0, tries: 0, tx: -999, skip: 1 + (k * .618 % 1), hv: 0, dirty: '', bold: false, sent: 0, digs: false, digD: 0, digW: 0, digN: 0, digT: 0, dug: 0 });       // dirty: the power-up a dirty duck carries; bold: it does not wait for the first twenty seconds; sent: poops of this go
  /** a share of the enemies: the stage's own number, scaled by the developer's, or his alone where the stage has none */
  const share = (k) => stage.foes && stage.foes[k] != null ? stage.foes[k] * (TUNE[k] ? world.tune[k] / TUNE[k] : 1) : world.tune[k];
  /** who is there today: rank against tune.enemyCount, gear from rank and seed, so that a second try meets the same crowd */
  function muster() {
    foes.length = taps.length = 0; tapCell.fill(0); const cut3 = world.tune.enemyCount / 3;
    (level.enemies || []).forEach((e, k) => {
      const rank = e.rank == null ? 0 : e.rank; if (rank >= cut3) return;
      if (kindOf(e.kind).move === 'drip') { taps.push({ x: e.x, y: e.y, every: 1.6 + (k * .618034 + .35) % 1, wait: 0, shut: false, held: true, gone: false }); return; }
      const f = newFoe(e.kind, e.x, e.y, k), u = hash(rank, k + 1); f.proof = u < share('proof'); f.helm = !f.proof && u < share('proof') + share('armoured');
      f.digs = !!e.digs && !f.K.hops; f.thrower = !f.digs && !!f.K.throws && hash(rank, k + 77) < share('throwers'); f.lobT = .8 + hash(rank, k + 78); foes.push(f);       // one that lives in the goo eats its way to him: it has no time to throw
    });
    for (const q of taps) for (let gy = Math.max(0, (q.y - 8) / CELL | 0); gy < Math.min(GH, (q.y + 12) / CELL); gy++) for (let gx = Math.max(0, (q.x - 10) / CELL | 0); gx < Math.min(GW, (q.x + 10) / CELL); gx++) tapCell[gy * GW + gx] = 1;
  }
  /** a boss lets one of its young out at (x, y): what walks in this stage. Squashed, it is a meal */
  function brood(x, y, dir) { const l = GUESTS.filter(k => kindOf(k).move === 'walk'), e = newFoe(l[0] || 'soap', x, y, t * 10 | 0); e.guest = e.meal = true; e.dir = dir; e.vy = 60; e.back = 1; foes.push(e); return e; }
  let mealM = 0; const mealId = () => mealM ||= Math.max(0, matId('Food mushroom')) || Math.max(0, matId('Mushroom stalk')) || goos[0];
  function serve(x, y, n) { const m = mealId(); for (let j = 0; j < n && parts.n < MAXP - 200; j++) { const a = j * 2.4, d = 4.6 * Math.sqrt(j), px = x + Math.cos(a) * d, q = y - 12 + Math.sin(a) * d * .6; if (!freeAt(px, q)) continue; spawn(px, q, Math.cos(a) * 70, -60 - rnd() * 90, 7, m, .15); burnt -= 7; } }
  function slay(e) { if (e.dead >= 0) return; e.dead = 0; if (e.meal) serve(e.x, e.y, 18); stats.kills++; ev(e.K.fly ? 'pop' : 'squash', e.x, e.y, 1); if (e.dirty) spill(e); }
  /** the first knock takes the helmet of an armoured one */
  function strip(e) { e.helm = false; e.hp = 1; e.inv = .25; e.flash = .2; e.back = .8; junk.push({ f: 'helmet', x: e.x, y: e.y - 34, vx: (rnd() - .5) * 260, vy: -330, rot: 0, vr: (rnd() - .5) * 20, t: 0, life: 1.5 }); ev('helmet', e.x, e.y - 34, 1); }
  function stomp(e) { if (e.inv > 0 || e.dead >= 0) return; quell(e); if (e.helm) strip(e); else slay(e); }
  function blow(e) { if (e.proof) { e.flash = .2; shove(e, e.x < hero.x ? -1 : 1, -.4, 260); } else stomp(e); }
  /** poop does not hurt one in a shield, but it knocks it about: px/s in the direction (ux, uy) */
  function shove(e, ux, uy, v) { if (e.K.fly) { e.daze = 1.3; e.mem = 0; e.look = 1.3; e.vx = clamp(e.vx + ux * v, -460, 460); e.vy = clamp(e.vy + uy * v, -460, 460); } else { e.daze = .7; e.push = clamp(e.push + ux * v * 1.8, -520, 520); } e.load = 0; }
  /** a pushed walker slides, over steps of 16 px; at a higher one it is tossed up and over */
  function slide(e, dt) {
    let d = e.push * dt; e.push *= Math.exp(-6 * dt); const s = Math.sign(d);
    for (; Math.abs(d) > .01; d -= s * Math.min(4, Math.abs(d))) { const q = s * Math.min(4, Math.abs(d)); if (boxClear(e.x + q - 20, e.y - 32, e.x + q + 20, e.y - 17, false)) { e.x += q; continue; } if (Math.abs(e.push) > 140 && boxClear(e.x - 9, e.y - 60, e.x + 9, e.y - 17, false) && !e.air && e.hopT <= 0) { e.y -= 2; e.vy = -330; if (e.K.hops) { e.air = true; e.vx = s * 120; } else { e.dir = s; e.hopT = .6; e.hv = 120; } } else e.push *= .5; break; }
  }
  /** slurry underfoot: it goes over and lies there, harmless */
  function trip(e) { if (e.slip > 0 || e.grip > 0 || e.proof) return; e.slip = SLIP_T; e.vx = 0; ev('slip', e.x, e.y, 1); }
  /** a sprayed chunk hits: mass x speed. The default chunk is worth half of what a soap can take, a light one a third, slurry nothing */
  function slipOut(e, dt) {
    const a0 = Math.atan2(e.y - py + 28, e.x - hero.x); for (let d = 4; d <= 48; d += 4) for (let k = 0; k < 12; k++) { const a = a0 + (k + 1 >> 1) * (k & 1 ? 1 : -1) * Math.PI / 6, c = Math.cos(a), q = Math.sin(a), x = e.x + c * d, y = e.y + q * d; if (!boxClear(x - BUB_R, y - BUB_R, x + BUB_R, y + BUB_R, false)) continue; const m = Math.min(d, 200 * dt); e.x += c * m; e.y += q * m; return; }
  }
  function bare(y, e) { const n = Math.ceil(Math.hypot(e.x - hero.x, e.y - y) / 8); for (let k = 1; k < n; k++) { const i = ((y + (e.y - y) * k / n) / CELL | 0) * GW + ((hero.x + (e.x - hero.x) * k / n) / CELL | 0); if (occ[i] && mat[i] < MAT.SET) return false; } return true; }
  function waft(e, v) { const x = e.x - hero.x, y = e.y - py + 28, d = Math.hypot(x, y) || 1; shove(e, x / d, y / d, v); }
  function struck(e, i) {
    if (e === BE) { boss.hit(i); return; }
    shot[i] = 0; e.flash = .2; quell(e);
    if (e.proof) { const v = Math.hypot(VX[i], VY[i]) || 1, w = 30 + 110 * clamp(.5 * massOf(i) * v / V0, .15, 1.5), bub = e.K.fly; if (bub) waft(e, w * 1.5); else shove(e, Math.abs(VX[i]) > 50 ? VX[i] / v : e.x < hero.x ? -1 : 1, VY[i] / v, w); }
    if (e.proof || e.inv > 0) { VX[i] *= -.4; VY[i] = -Math.abs(VY[i]) * .4; return; }
    if (WET[i] > .3 && !e.air && !e.K.fly) trip(e);
    const hurt = FL[i] & ACID || (e.K.fly) ? 1 : WET[i] > .7 ? 0 : clamp(.5 * massOf(i) * Math.hypot(VX[i], VY[i]) / V0, .34, 2);
    const d = clamp(Math.sign(VX[i]) * (2 + hurt * 8), -12, 12); if (!e.K.fly && boxClear(e.x + d - 20, e.y - 32, e.x + d + 20, e.y - 13, false)) e.x += d;
    VX[i] *= -.2; VY[i] *= .3; if ((e.hp -= hurt) <= .001) stomp(e);
  }
  /** the enemy chunk i is touching */
  function touching(i) {
    for (const e of foes) {
      if (e.dead >= 0) continue; const bub = e.K.fly, dx = Math.abs(X[i] - e.x), dy = Y[i] - e.y; if (dx > 44 || dy > 44 || dy < -64) continue;
      if (!bub && WET[i] > .3 && !e.air && dx < 24 + R[i] && dy > -12 && dy < 8) trip(e);
      const g = e.proof ? 14 : 0;                 // the shield is wider than what is in it
      if (shot[i] > 0 && dx < (bub ? 22 : 26) + g + R[i] && Math.abs(bub ? dy : dy + 18) < (bub ? 22 : 19) + g + R[i]) return e;
    }
    return boss && shot[i] > 0 && (boss.meets ? boss.meets(i) : boss.gap(X[i], Y[i]) < R[i] + 2) ? BE : null;       // meets: a boss that lets a chunk fly on, in front of it, to what it was aimed at
  }
  /** he comes down on it: it is squashed (or loses its helmet) and he bounces off, higher with jump held */
  function bounce(e) { stomp(e); jumping = pJump; hero.vy = pJump ? -JUMP_V : -340; coyote = 0; lift = 0; jetT = 0; }
  function stepFoes(dt) {
    const play = world.state === 'play', ES = Math.max(0, world.tune.enemySpeed); wayT -= dt; dumpT -= dt;
    for (let k = foes.length - 1; k >= 0; k--) {
      const e = foes[k];
      if (e.dead >= 0) { e.dead += dt; if (!e.K.fly && e.dead < 1.2) { const g = floorAt(e.x, e.y); if (g < 0) e.y += 240 * dt; } if (e.guest && e.dead > 1.2) foes.splice(k, 1); continue; }
      if (!close(e.y)) { if (e.guest && !PG) foes.splice(k, 1); continue; }
      if (blowing.length) waftUp(e, dt); if (belts.length && !e.K.fly && !e.air) convey(e, dt);
      const dx = hero.x - e.x; e.flash = Math.max(0, e.flash - dt); e.grip -= dt; e.inv -= dt; if (e.back > 0) e.back -= dt;
      if (!e.K.fly) {
        jam(e, dt, dx); if (e.daze > 0) e.daze -= dt; if (Math.abs(e.push) > 8) slide(e, dt); const seen = aware(e, e.y - 24, e.K.hops ? HOP_SEE : 290, dt);
        if (e.slip > 0) { e.slip -= dt; if (e.slip <= 0) e.grip = 1; }        // a second of sure feet after getting up
        if (e.glue > 0) e.glue -= dt;
        if (e.dirty ? dump(e, dt, dx, play, ES) : e.thrower && lob(e, dt, dx, play, ES)) { /* it stands and aims */ }
        else if (e.digs && play && gnaw(e, dt, ES)) { /* it eats its way to him */ }
        else if (!e.K.hops) {
          const g = under3(e.x, e.y);
          if (g >= 0 && e.vy >= 0 && e.slip <= 0 && e.glue <= 0 && padAt(e.x, g + 2)) { e.y = g - 12; e.vy = -520; e.bounced = true; ev('land', e.x, g, .4); }
          else if (g < 0 || e.vy < 0) { e.vy = Math.min(e.vy + 1400 * dt, 560); { const q = e.give > 0 ? 7 : e.hopT > 0 ? 9 : 16; if (e.vy < 0 && !boxClear(e.x - q, e.y - 38, e.x + q, e.y - 12, false)) e.vy = 0; }        // bounced under a ledge
            if (e.hopT > 0) { e.hopT -= dt; const nx = e.x + e.dir * (e.hv || Math.max(50, SOAP_V * ES)) * dt, q = e.give > 0 ? 8 : 18; if (boxClear(nx - q, e.y - (e.give > 0 ? 20 : 34), nx + q, e.y - 8, false)) e.x = nx; }
            else if (e.bounced) { const nx = e.x + e.dir * SOAP_V * ES * dt; if (boxClear(nx - 20, e.y - 34, nx + 20, e.y - 8, false)) e.x = nx; else e.dir = -e.dir; }
            if (e.vy < 0 || !blkAt(e.x, e.y + 1)) e.y = Math.min(H, e.y + e.vy * dt); else if (blkAt(e.x, e.y - 2)) e.y -= 2; }       // buried in poo, it works its way out
          else if (e.guest && e.vy > 200) { e.vy *= -.45; e.y = g - 11; ev('land', e.x, g, .6); }        // a rubber duck bounces
          else {
            e.y += clamp(g - e.y, -3, 3); e.vy = 0; e.bounced = false; e.hopT = e.hv = 0; if (e.slip <= 0 && e.glue <= 0 && ES > 0 && watch(e, dt)) continue; e.chase = play && seen && e.back <= 0 && py > e.y - 60 && py < e.y + 220;
            if (e.slip > 0 || e.glue > 0) { /* stuck where it is */ } else if (e.daze > 0 || Math.abs(e.push) > 70) { /* it cannot help it */ } else if (e.turn > 0) e.turn -= dt * ES; else walk(e, dt, dx, ES);
          }
        } else hop(e, dt * (e.air ? 1 : ES), dx, play, ES);
        if (!play) continue;
        if (!hero.onGround && hero.vy - (e.air ? e.vy : 0) > 40 && Math.abs(dx) < HW + 26 && py > e.y - 42 && py < e.y - 10 && e.inv <= 0) { bounce(e); continue; }        // landing on it, whatever he touches first
        if (e.slip <= 0 && Math.abs(dx) < HW + 16 && py > e.y - 24 && py - HH < e.y - 6) strike(1, dx >= 0 ? 1 : -1, e);
      } else {
        const dy = py - 28 - e.y, d = Math.hypot(dx, dy) || 1; let ux, uy, round = false, hit = false;
        if (e.glue > 0) { e.glue -= dt; ux = uy = 0; }
        else if (e.back > 0) { ux = -dx / d * BUB_V * ES; uy = -dy / d * BUB_V * ES - 10; }
        else if (aware(e, e.y, BUB_SEE, dt) && play && safeT <= 0) {
          let tx = dx, ty = dy; const m = Math.min(1, 60 / d);
          if (!(sees(e.x - 16, e.y - 12, hero.x, py - 34) && sees(e.x + 16, e.y - 12, hero.x, py - 34) && sees(e.x, e.y + 16, hero.x, py - 22) && boxClear(e.x + dx * m - BUB_R, e.y + dy * m - BUB_R, e.x + dx * m + BUB_R, e.y + dy * m + BUB_R, true))) { if (wayT <= 0) { wayT = .25; findWays(); } const n = nextStep(e.x, e.y); if (n) { tx = n[0] - e.x; ty = n[1] - e.y; round = e.round = true; } }
          const q = Math.hypot(tx, ty) || 1; const v = BUB_V * ES * (round ? .85 : 1); ux = tx / q * v; uy = ty / q * v;
        }
        else { ux = clamp((e.hx + Math.sin(t * .5 + e.ph) * 46 - e.x) * .8, -34, 34); uy = clamp((e.hy + Math.cos(t * .37 + e.ph) * 26 - e.y) * .8, -34, 34); }
        uy += Math.sin(t * 2.3 + e.ph) * (round ? 3 : 9); let grip = round ? 4 : 1.6; if (e.daze > 0) { e.daze -= dt; ux = uy = 0; grip = .5; e.hx = e.x; e.hy = e.y; }       // shoved: it drifts where it was sent, and lives there afterwards; on its way round something it steers more tightly
        e.vx += (ux - e.vx) * grip * dt; e.vy += (uy - e.vy) * grip * dt;
        if (!boxClear(e.x - BUB_R, e.y - BUB_R, e.x + BUB_R, e.y + BUB_R, false)) slipOut(e, dt);
        const nx = e.x + e.vx * dt, ny = e.y + e.vy * dt, soft = e.daze > 0 ? -.15 : round ? 0 : -.5;
        if (boxClear(nx - BUB_R, e.y - BUB_R, nx + BUB_R, e.y + BUB_R, true)) e.x = nx; else { e.vx *= soft; hit = true; if (e.daze > 0) e.vy -= 45; }
        if (boxClear(e.x - BUB_R, ny - BUB_R, e.x + BUB_R, ny + BUB_R, true)) e.y = ny; else { e.vy *= soft; hit = true; }
        if (e.mem <= 0) { e.held = hit ? e.held + .25 : Math.max(0, e.held - dt); if (e.held > 2.5) { e.held = 0; e.hx = e.x; e.hy = e.y; } }       // cannot get back to where it lived: it lives here now
        if (!play) continue;
        if (!hero.onGround && hero.vy - e.vy > 60 && Math.abs(dx) < HW + 14 && py > e.y - 26 && py < e.y + 2 && e.inv <= 0) { bounce(e); continue; }        // they can be popped from above
        const qx = e.x - clamp(e.x, hero.x - HW + 4, hero.x + HW - 4), qy = e.y - clamp(e.y, py - HH + 6, py - 4);
        if (qx * qx + qy * qy < 17 * 17) strike(1, dx >= 0 ? 1 : -1, e);
      }
    }
  }

  /** does e know where he is: it has to be within range and see him, and it remembers for three seconds (six while it is on its way round something) */
  function aware(e, ey, range, dt) {
    const d = Math.hypot(hero.x - e.x, py - 28 - ey); if (world.state !== 'play' || d > range * 1.3) return (e.mem = 0) > 0;
    e.mem -= e.round ? dt / 2 : dt; e.round = false; if ((e.look -= dt) <= 0) { e.look = .12; if (d < range && sees(e.x, ey, hero.x, py - 30)) e.mem = 3; } return e.mem > 0;
  }
  // The way round for bubbles: how many 16 px steps it is from each place about him to him, through places where a bubble fits. One search for all of them, four times a second.
  const FH = 64, way = new Int16Array(HX * FH), queue = new Int16Array(HX * FH); let wayT = 0, wayR = 0;
  const fits = (c, q) => { const x = c * HC + HC / 2, y = (q + wayR) * HC + HC / 2; return boxClear(x - BUB_R, y - BUB_R, x + BUB_R, y + BUB_R, true); };
  function findWays() {
    way.fill(-1); wayR = Math.round((py - 28) / HC) - FH / 2; let a = 0, b = 0; const c0 = hero.x / HC | 0, q0 = ((py - 28) / HC | 0) - wayR;
    for (let q = q0 - 2; q <= q0 + 1; q++) for (let c = Math.max(0, c0 - 1); c <= Math.min(HX - 1, c0 + 1); c++) if (fits(c, q)) { way[q * HX + c] = 0; queue[b++] = q * HX + c; }
    while (a < b) { const i = queue[a++], c = i % HX, q = i / HX | 0, d = way[i] + 1; if (d > 60) break; for (const [e, f] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = c + e, y = q + f, j = y * HX + x; if (x < 0 || x >= HX || y < 0 || y >= FH || way[j] !== -1) continue; if (fits(x, y)) { way[j] = d; queue[b++] = j; } else way[j] = -2; } }
  }
  /** where a bubble at (x, y) should head for: three steps on along the way, or null */
  const step3 = [0, 0];
  function nextStep(x, y) {
    let c = clamp(x / HC | 0, 0, HX - 1), q = (y / HC | 0) - wayR; if (q < 1 || q >= FH - 1) return null; let best = -1, bv = 1e9;
    for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const x1 = c + k, i = (q + j) * HX + x1; if (x1 < 0 || x1 >= HX || way[i] < 0) continue; const v = Math.hypot(x1 * HC + 8 - x, (q + j + wayR) * HC + 8 - y) + (way[i] * 2); if (v < bv) { bv = v; best = i; } } if (best < 0) return null;
    for (let n = 0; n < 2 && way[best] > 0; n++) { let to = best, d = way[best]; for (const o of [1, -1, HX, -HX]) { const i = best + o; if (i >= 0 && i < way.length && way[i] >= 0 && way[i] < d && Math.abs(i % HX - best % HX) < 2) { to = i; d = way[i]; } } const x1 = to % HX * HC + 8, y1 = ((to / HX | 0) + wayR) * HC + 8; if (n && !boxClear(Math.min(x, x1) - BUB_R, Math.min(y, y1) - BUB_R, Math.max(x, x1) + BUB_R, Math.max(y, y1) + BUB_R, true)) break; best = to; }
    step3[0] = best % HX * HC + 8; step3[1] = ((best / HX | 0) + wayR) * HC + 8; return step3;
  }
  /** a walker that goes to and fro more than three times a second on one spot, or gets nowhere for three seconds, is stuck */
  function jam(e, dt, dx) {
    const d = e.x - e.px; e.px = e.x; if ((e.revT += dt) > 1 || Math.abs(e.x - e.revX) > 30) { e.revT = e.revs = 0; e.revX = e.x; } if (Math.abs(d) > .4) { const q = Math.sign(d); if (e.sgn && q !== e.sgn) e.revs++; e.sgn = q; }
    if (Math.abs(e.x - e.roamX) > 30 || e.slip > 0 || e.glue > 0 || e.load > 0 || (Math.abs(dx) < 44 && Math.abs(py - e.y) < 70)) { e.roamX = e.x; e.roamT = 0; if (Math.abs(e.x - e.jamX) > 60) e.jams = 0; if (e.revs < 4) return; } else e.roamT += dt;
    if (e.revs < 4 && e.roamT < 3) return; e.revs = 0; e.roamT = 2; e.sgn = 0; if (!e.jams) e.jamX = e.x; e.give = 2; const n = e.jams++;
    const ate = (n % 3 || !boxClear(e.x - 12, e.y - 32, e.x + 12, e.y - 8, false)) && eatOut(e), firm = (d) => topAt(e.x + d * 40, e.y, 56, 44) >= 0; if (n > 2 && !ate) e.roamT = -6;       // nothing to be done about it: it lives in a small place
    if (!boxClear(e.x - 9, e.y - 24, e.x + 9, e.y - 8, false)) popUp(e); else if (e.K.hops) e.hop = Math.min(e.hop, .1); else if (e.vy >= 0 && under3(e.x, e.y) >= 0 && (firm(e.dir) || (firm(-e.dir) && (e.dir = -e.dir)))) { e.vy = -420; e.y -= 2; e.hopT = .8; e.turn = 0; }
  }
  /** it eats the loose stuff out of its way: where it stands and to both sides, further each time */
  function eatOut(e) {
    const w = 22 + Math.min(120, 40 * e.jams), a = Math.floor((e.x - w) / CELL), b = Math.ceil((e.x + w) / CELL), top = Math.floor((e.y - 44 - Math.min(90, 30 * e.jams)) / CELL), low = Math.round(e.y / CELL); let n = 0;
    for (let gy = Math.max(1, top); gy < Math.min(GH, low); gy++) for (let gx = Math.max(0, a); gx < Math.min(GW, b); gx++) { const i = gy * GW + gx; if (!occ[i] || !loose[i] || fix[i] || loose[i] === DUNG || inFall[i]) continue; burnt += amt[i] / 255; setAmt(i, 0); n++; }
    if (n) { addCheck(a * CELL - 8, top * CELL - 8, b * CELL + 8, low * CELL + 8); ev('bite', e.x, e.y - 16, .4); } return n > 0;
  }
  /** One that lives in the goo (level.enemies[].digs) smells him through it. Within reach it heads for him and eats what is in its way: a tunnel 76 px high, level or one in two up or down, which stays open and which he can
      walk. Straight over or under him it goes on past and turns. It eats only what he could eat; at anything else, and at a pool, it tries level, then the other slope, then the other way, and after three of those it rests.
      Where its tunnel comes out into the open it stops eating and is a walker like any other. True while it eats: it has moved itself */
  const DIG_V = 62, DIG_H = 19, OUT = 1e9;
  function gnaw(e, dt, ES) {
    if (e.slip > 0 || e.glue > 0 || e.daze > 0 || Math.abs(e.push) > 70 || e.load > 0 || e.hopT > 0 || (e.digW -= dt) > 0) return false;
    const dx = hero.x - e.x, dy = py - e.y; if (Math.abs(dx) > 440 || dy < -230 || dy > 330 || (Math.abs(dx) < 56 && Math.abs(dy) < 44)) return false;
    if (e.vy < 0 || under3(e.x, e.y) < 0) return false;
    if (!e.digD || dx * e.digD < -60) e.digD = dx >= 0 ? 1 : -1;
    const d = e.digD, v = DIG_V * ES * dt; if (!v) return false; const want = Math.abs(dy) < 24 ? 0 : clamp(dy / Math.max(60, Math.abs(dx)), -.5, .5);
    for (const q of want ? [want, 0, -Math.sign(want) * .5] : [0, .5, -.5]) {
      const r = nibble(e, d, q, v); if (r < 0) continue;
      if (r === OUT) { e.digW = 4; e.digD = 0; if (e.turn <= 0) e.dir = d; return false; }       // it has come to the steps of a crack: none of that is eaten, it is out
      if (!r) { if (topAt(e.x + d * 18, e.y, 40, 44) === -1) { e.digW = 3; e.digD = 0; return false; } if (e.turn <= 0) e.dir = d; return false; }       // open that way: it walks. At a drop its tunnel has come out
      e.x += d * v; e.y += q * v; e.vy = 0; e.dir = d; e.chase = false; e.turn = 0; e.idle = 0; if ((e.dug += v) > 50) { e.dug = 0; e.digN = 0; }
      if ((e.digT -= dt) <= 0) { e.digT = .16 + rnd() * .1; ev('bite', e.x + d * 18, e.y - 30, .3); if (parts.n < MAXP - 400) { spawn(e.x - d * 10, e.y - 26 - rnd() * 20, -d * (50 + rnd() * 110), -60 - rnd() * 120, 2.2, r - 1, .4); burnt -= 2.2; } }       // crumbs fly out behind it: he hears and sees it coming
      return true;
    }
    e.digD = -d; e.digW = .7; if (++e.digN >= 3) { e.digN = 0; e.digD = 0; e.digW = 7; } return false;
  }
  /** it eats on by v px in direction d with slope q: everything between the floor of its tunnel and 76 px above, from behind its back to ahead of its nose. -> the material it ate + 1, 0: nothing there to eat,
      -1: something there that it cannot eat, or (going up) no ground ahead to go up on, OUT: the steps of a crack are there (level.keep): it has eaten up to them and is out */
  function nibble(e, d, q, v) {
    const nx = e.x + d * v, ny = e.y + q * v, c0 = Math.floor((nx - (d > 0 ? 22 : 28)) / CELL), c1 = Math.floor((nx + (d > 0 ? 28 : 22)) / CELL); if (c0 < 1 || c1 >= GW - 1) return -1; let n = 0, m = 0, out = false;
    for (let pass = 0; pass < 2; pass++) {
      for (let c = c0; c <= c1; c++) { const r1 = Math.round((ny + q * d * (c * CELL + 2 - nx)) / CELL), r0 = r1 - DIG_H; if (r0 < 1 || r1 >= GH - 1) return -1;
        for (let r = r0; r < r1; r++) { const i = r * GW + c; if (noDig[i]) { out = true; continue; } if (wetCell[i]) return -1; if (!occ[i] || inFall[i]) continue;
          if (!pass) { if (fix[i] || tapCell[i] || loose[i] === DUNG || (mat[i] < MAT.SET && (inedM[mat[i]] || (mats[mat[i]] && mats[mat[i]].art))) || sealed(i)) return -1; n++; }
          else { m = mat[i]; burnt += amt[i] / 255; setAmt(i, 0); } } }
      if (!pass) { if (!n) return out ? OUT : 0; if (q < 0 && !out) { const c = Math.floor((nx + d * 14) / CELL), r = Math.round((ny + q * 14) / CELL); if (!occ[r * GW + c]) return -1; } }
    }
    addCheck(c0 * CELL - 8, ny - DIG_H * CELL - 24, c1 * CELL + 12, ny + 24); return out ? OUT : m + 1;
  }
  /** buried in what cannot be eaten: up onto the nearest free ground */
  function popUp(e) {
    let bx = 0, by = 0, bv = 1e9; for (let y = -200; y <= 80; y += CELL) for (let x = -120; x <= 120; x += 8) { const X1 = e.x + x, g = Math.round((e.y + y) / CELL) * CELL, v = Math.hypot(x, y * 1.2); if (v < bv && blkAt(X1, g + 1) && boxClear(X1 - 16, g - 36, X1 + 16, g - 1, true)) { bv = v; bx = X1; by = g; } }
    if (bv < 1e9) { e.x = e.px = bx; e.y = by; e.vy = 0; e.air = false; ev('land', bx, by, .4); }
  }
  /** is there ground, and no pool, within 220 px under x? */
  function landing2(x, y) { for (let d = 8; d < 220; d += 8) { if (wetAt(x, y + d)) return false; if (blkAt(x, y + d)) return true; } return false; }

  /** the highest ground under a walker's feet (three columns), or -1 */
  function under3(x, y) { let b = -1; for (let d = -10; d <= 10; d += 10) { const g = topAt(x + d, y, 16, 10); if (g >= 0 && (b < 0 || g < b)) b = g; } return b; }
  /** the top of the ground in the column at x, no more than up above y and down below it: -1 = a drop, -2 = a wall */
  function topAt(x, y, up, down) {
    if (x < 0 || x >= W) return -2; const gx = x / CELL | 0, r0 = Math.max(1, Math.floor((y - up) / CELL)), r1 = Math.min(GH - 1, Math.floor((y + down) / CELL));
    if (occ[(r0 - 1) * GW + gx] && occ[r0 * GW + gx]) return -2; for (let r = r0; r <= r1; r++) if (occ[r * GW + gx] && !occ[(r - 1) * GW + gx]) return r * CELL; return -1;
  }
  /** a walker or hopper that has hardly moved for half a second gets some give: a smaller box, then a hop, then a turn, round and round until it is
      40 px away from where it stuck. True when it has just hopped */
  function watch(e, dt) {
    e.give -= dt; if (Math.abs(e.x - e.mx) > 5) { e.mx = e.x; e.idle = 0; if (Math.abs(e.x - e.tx) > 40) e.tries = 0; return false; }
    if (e.load > 0 || (e.chase && Math.abs(hero.x - e.x) < 24)) { e.idle = 0; return false; }
    if ((e.idle += dt) < .5 + Math.min(1.5, .25 * Math.max(0, e.tries - 3))) return false; e.idle = 0; if (!e.tries) e.tx = e.x; e.give = 1.6; const k = e.tries++ % 3;
    if (k === 1) { e.vy = -420; e.y -= 2; e.hopT = .8; e.turn = 0; return true; } if (k === 2) { e.dir = -e.dir; e.turn = .2; e.stuck = 0; e.back = Math.max(e.back, 1.2); e.chase = false; } return false;
  }
  /** soap and ducks on foot: up to 16 px they walk over, up to 40 they hop (ducks 56, and over small gaps, and now and then for the fun of it), at a
      wall or a drop they turn (or wait, if they are after him) */
  function walk(e, dt, dx, ES) {
    if (e.chase && dx * e.dir < 0 && Math.abs(dx) > 18) { e.dir = -e.dir; e.turn = .12; }
    const duck = !!e.K.lively, slim = e.give > 0, v = e.K.v * (e.chase ? 1.4 : 1) * ES * dt, nx = e.x + e.dir * v; if (!v) return;
    let top = e.y, wall = false, drop = 0; const up = duck ? 56 : 40, w = slim ? 12 : 24;
    for (let d = 8; d <= w; d += 4) { const g = topAt(e.x + e.dir * d, e.y, up, 44); if (g === -2) wall = true; else if (g < 0) drop++; else if (g < top) top = g; }
    const rise = e.y - top, q = slim ? 8 : 20, a = Math.min(e.x, nx + e.dir * q), b = Math.max(e.x, nx + e.dir * q), head = boxClear(a, top - (slim ? 19 : 32), b, top - (slim ? 12 : 17), false);
    if (!wall && drop < 3 && rise <= 16 && head) {
      e.x = nx; e.stuck = Math.max(0, e.stuck - dt * .5);
      if (duck && (e.skip -= dt * (e.chase ? 1.6 : 1)) <= 0) { e.skip = .9 + rnd() * 1.6; const g = topAt(e.x + e.dir * 56, e.y, up, 44); if (g >= 0 && boxClear(e.x - 9, e.y - 66, e.x + 9, e.y - 17, false)) { e.vy = -(270 + rnd() * 130); e.y -= 2; e.hopT = .7; } } return;
    }
    if (!wall && drop < 3 && rise > 16 && e.stuck < 1.2 && boxClear(e.x - (slim ? 7 : 9), top - (slim ? 30 : 46), e.x + (slim ? 7 : 9), e.y - 17, false)) { e.vy = -Math.sqrt(2800 * (rise + 16)); e.y -= 2; e.hopT = .7; e.stuck += .4; return; }       // three hops that lead nowhere, and it counts as a wall
    if (duck && !wall && drop >= 3) for (let d = 36; d <= 84; d += 8) if (topAt(e.x + e.dir * d, e.y, 32, 40) >= 0 && topAt(e.x + e.dir * (d + 12), e.y, 32, 40) >= 0) { e.vy = -430; e.y -= 2; e.hopT = .8; e.hv = (d + 16) / .6; return; }       // a gap it can clear
    if (drop < 3 && topAt(e.x + e.dir * 8, e.y, 12, 12) >= 0 && topAt(e.x + e.dir * 12, e.y, 12, 12) >= 0 && boxClear(Math.min(e.x, nx) - 8, e.y - 19, Math.max(e.x, nx) + 8, e.y - 14, false)) { e.x = nx; e.give = .6; return; }       // too low for him, but he can squeeze through
    if (e.chase && drop && !wall && py > e.y + 24 && landing2(e.x + e.dir * 28, e.y) && landing2(nx, e.y) && boxClear(nx - 18, e.y - 32, nx + 18, e.y - 13, false)) { e.x = nx; return; }       // he is below: down after him, if it is not far
    if (e.chase) { if (drop && !wall) e.idle = e.roamT = 0; return; }       // it waits at the edge: that is not being stuck
   
    const again = Math.abs(e.x - e.turnX) < 50; e.turnX = e.x; e.dir = -e.dir; e.turn = again ? 1.6 : .35; e.stuck = 0;       // shut in on both sides: it stands and looks about instead of spinning
  }
  /** a thrower: sees him, holds a ball of suds over its head for LOB_TELL, lobs it. True while it aims */
  function lob(e, dt, dx, play, ES) {
    if (e.slip > 0 || e.glue > 0 || e.air || !play) { e.load = 0; return false; }
    if (e.load > 0) {
      e.dir = dx >= 0 ? 1 : -1; if ((e.load -= dt) > 0) return true;
      const y = e.y - 58, T = clamp(Math.hypot(dx, py - 26 - y) / 430, .6, 1.1), g = 800; e.lobT = 3 + rnd();
      hurl('suds', TOSS, e.x, y, (dx + clamp(hero.vx * T * .4, -60, 60)) / T, (py - 26 - y) / T - g * T / 2, { g }); ev('throw', e.x, y, .6); return false;
    }
    e.lobT -= dt * Math.min(1.5, ES); if (e.lobT > 0 || safeT > 0 || Math.hypot(dx, py - e.y) > LOB_SEE || (!e.K.hops && under3(e.x, e.y) < 0) || !sees(e.x, e.y - 50, hero.x, py - 30)) return false;
    e.load = LOB_TELL; return true;
  }
  // ---- the dirty duck (contract R6.5): a rubber duck that carries a power-up and poops it at him. It has dice of its own, so that a climb without one goes as it always did
  let dirtySeed = 1, dumpT = 0; const dr = () => (dirtySeed = dirtySeed * 16807 % 2147483647) / 2147483647, patches = [];
  const dumpM = {};
  /** what its poop is made of: the food in this level that is nearest in colour */
  function dumpMat(id) { if (dumpM[id]) return dumpM[id]; let b = softId, bd = 9; for (const m of foods) { const c = mats[m].skin, q = DUMP_INK[id], d = Math.hypot(c[0] - q[0], c[1] - q[1], c[2] - q[2]); if (d < bd) { bd = d; b = m; } } return dumpM[id] = MAT.SET | b; }
  /** with this chance a duck is a dirty one. More often than not it carries something he does not have yet. It wears no helmet and no shield: what it carries is enough */
  function soil(e, chance) { if (dr() >= chance) return; e.helm = e.proof = false; const all = Object.keys(DUMP), left = all.filter(id => !world.library.includes(id)), l = left.length && dr() < .6 ? left : all; e.dirty = l[dr() * l.length | 0]; e.lobT = 1.2 + dr() * 1.5; }
  /** hit in the middle of it: it thinks better of it */
  function quell(e) { if (e.dirty && e.load > 0) { e.load = 0; e.lobT = Math.max(e.lobT, 2.5); } }
  /** beaten: what it carried is his. No more than six of them lie about */
  function spill(e) {
    const loot = picks.filter((p, k) => k >= homePicks && p.kind === 'powerup' && !p.gone); if (loot.length > 5) picks.splice(picks.indexOf(loot[0]), 1);
    picks.push({ kind: 'powerup', id: e.dirty, x: e.x, y: e.y - 26, vx: (dr() - .5) * 60, vy: -300, gone: false });
  }
  const inView = (x, y, m) => x > cam.x + m && x < cam.x + VIEW.w - m && y > cam.y + m && y < cam.y + VIEW.h - m;
  /** where it leaves the duck: its tail, which is toward him */
  const tail = [0, 0];
  function tailOf(e, away) { const f = frameOf('dduck.push'), x = e.x + away * (f && f.bx != null ? f.bx : -16), y = e.y + (f && f.by != null ? f.by : -25); tail[0] = blkAt(x, y) ? e.x : x; tail[1] = y; }
  /** the flight time of a lob from (x, y) to him that has a free way, or 0 */
  function arc(P, x, y) {
    const tx = hero.x - x, ty = py - 26 - y, g = P.g || 900, T0 = clamp(Math.hypot(tx, ty) / P.sp, .55, 1.7);
    for (const q of [1, 1.35, .8]) { const T = Math.max(.5, T0 * q), vx = tx / T, vy = ty / T - g * T / 2; let ok = true; for (let a = .05; a < T - .05 && ok; a += .03) { const u = x + vx * a, v = y + vy * a + g * a * a / 2; if (blkAt(u - 6, v) || blkAt(u + 6, v)) ok = false; } if (ok) return T; } return 0;
  }
  /** it turns its back, lifts its tail (DUMP_TELL), strains (DUMP_PUSH) and lobs at where he is. True while it is busy with that */
  function dump(e, dt, dx, play, ES) {
    if (e.slip > 0 || e.glue > 0 || !play || (e.load > 0 && under3(e.x, e.y) < 0)) { e.load = 0; return false; } const P = DUMP[e.dirty], n = P.n || 1;
    if (e.load > 0) {
      e.load -= dt; if (e.load > DUMP_PUSH) e.dir = dx >= 0 ? -1 : 1;
      while (e.sent < n && e.load <= DROP_AT - e.sent * (P.gap || 0)) {
        const k = e.sent++; tailOf(e, e.dir); const [x, y] = tail; if (!inView(x, y, 8)) { e.load = 0; return false; }       // he cannot see it: it holds it in
        const T = arc(P, x, y) || clamp(Math.hypot(hero.x - x, py - 26 - y) / P.sp, .55, 1.7), g = P.g || 900, vx = (hero.x - x) / T, vy = (py - 26 - y) / T - g * T / 2, a = n > 1 ? (k - 1) * (P.gap ? .07 : .2) : 0, c = Math.cos(a), s = Math.sin(a);
        hurl('dpoop', 'dpoop.0', x, y, vx * c - vy * s, vy * c + vx * s, { g, r: P.r, m: dumpMat(e.dirty), pu: e.dirty, hp: 2, life: 6 }); if (!k || P.gap) ev('poop', x, y, .9);
      }
      if (e.load > 0) return true; e.load = 0; e.lobT = 3 + 2 * dr(); return false;
    }
    e.lobT -= dt * Math.min(1.5, ES); const d = Math.hypot(dx, py - 6 - e.y); if (d < 165 && e.back <= 0 && e.turn <= 0 && e.mem > 0) { e.back = .8; e.dir = dx >= 0 ? -1 : 1; }       // it keeps its distance: it wants room to poop
    if (e.lobT > 0 || dumpT > 0 || safeT > 0 || d < DUMP_NEAR || d > DUMP_SEE || e.vy || e.hopT > 0 || (!e.bold && world.time < (PG ? 3 : DUMP_CALM)) || !inView(e.x, e.y - 30, 26) || !inView(hero.x, py - 27, 0) || under3(e.x, e.y) < 0 || !sees(e.x, e.y - 30, hero.x, py - 30)) return false;
    tailOf(e, dx >= 0 ? -1 : 1); if (!arc(P, tail[0], tail[1])) { e.lobT = .3; return false; }
    e.load = DUMP_TELL + DUMP_PUSH; e.sent = 0; e.dir = dx >= 0 ? -1 : 1; e.turn = 0; dumpT = 1.1; ev('strain', e.x, e.y - 30, 1); return true;
  }
  /** it has hit him: a hard knock and no heart lost */
  function knock(v, dir) {
    if (safeT > 0 || debug.god || world.state !== 'play') return; setAuto(false);
    if (ride && ride.q.lifts > 1 && !ride.hit) { ride.hit = true; safeT = SAFE; ride.vx = dir * 160; ev('thwack', hero.x, py - 30, .5); return; }
    unride(false); hero.line = hero.rope = null; hero.thrown = flung = false; safeT = SAFE; stunT = .3; hurtT = .35; hero.vx = dir * v; hero.vy = -300; hero.onGround = jumping = swim = false; coyote = 0; ev('thwack', hero.x, py - 30, clamp(Math.abs(v) / 540, .3, 1));
  }
  /** a chili one goes off: half a heart within reach of it, and a bite out of the ground. False = too many blasts in this step already */
  function goOff(s) {
    if (!blast(s.x, s.y, 12)) return false; const x = s.x - clamp(s.x, hero.x - HW, hero.x + HW), y = s.y - clamp(s.y, py - HH, py);
    if (!s.spent && Math.hypot(x, y) < 50) strike(.5, hero.x >= s.x ? 1 : -1, null);
    for (let k = 0; k < 8 && parts.n < MAXP - 200; k++) { const a = -Math.PI * (.1 + .8 * dr()); if (!freeAt(s.x, s.y)) break; spawn(s.x, s.y, Math.cos(a) * 180, Math.sin(a) * 260, 5, s.m, .15); burnt -= 5; } return true;
  }
  /** it touches him. True = that was all of it; otherwise what is left of it drops at his feet */
  function hitBy(s) {
    const P = DUMP[s.pu], dir = Math.sign(s.vx) || (hero.x < s.x ? -1 : 1);
    if (s.pu === 'chili') return goOff(s);
    if (s.pu === 'lemon') { hiss(s.x, s.y); fog(s.x, s.y, 34); strike(.5, dir, null); burst(s, .5); return true; }
    if (s.pu === 'gum' || s.pu === 'marshmallow') { if (!debug.god) { hero.glue = GLUED; hero.vx *= .3; } ev('squash', s.x, s.y, .8); burst(s, .4); return true; }
    knock(P.shove, dir); if (s.pu === 'nut') cam.shake = Math.max(cam.shake, 5); s.spent = true; s.vx *= -.15; s.vy = -80; return false;
  }
  function fog(x, y, r) { if (puffs.n === puffs.max) dropPuff(0); const i = puffs.n++; puffs.x[i] = x; puffs.y[i] = y; puffs.r[i] = r; puffs.age[i] = puffs.kind[i] = puffs.vx[i] = 0; }
  /** a layer of it on the ground from x outward to both sides, thickest in the middle, down and up small steps but not over an edge. Edible. k: SLICK or TACKY for `secs`, or a kind that stays */
  function smear(x, y, wide, thick, m, k, secs) {
    const cells = [], c0 = clamp(x / CELL | 0, 0, GW - 1); zone();
    for (const q of [1, -1]) {
      let g = y; for (let c = q > 0 ? c0 : c0 - 1, d = 0; d * CELL <= wide && c >= 0 && c < GW; c += q, d++) {
        const n = topAt(c * CELL + 2, g, 20, d ? 20 : 44); if (n < 0) break; g = n; const h = Math.max(1, Math.round(thick * (1 - d * CELL / wide)));
        for (let a = 1; a <= h; a++) { const gy = g / CELL - a, i = gy * GW + c; if (gy < 1 || occ[i] || wetCell[i] || !open(c, gy)) break; burnt -= (255 - amt[i]) / 255; lay(i, m, k); setAmt(i, 255); cells.push(i); }
      }
    }
    if (cells.length) { addCheck(x - wide, y - 40, x + wide, y + 20); if (secs) patches.push({ cells, k, t: secs, wink: 0 }); }
  }
  function stepPatches(dt) {
    for (let k = patches.length - 1; k >= 0; k--) {
      const p = patches[k]; if ((p.t -= dt) <= 0) { for (const i of p.cells) if (loose[i] === p.k) { loose[i] = 2; touch(i % GW, i / GW | 0); } patches.splice(k, 1); continue; }
      if (p.k === SLICK && (p.wink -= dt) <= 0) { p.wink = .09; const i = p.cells[wr() * p.cells.length | 0]; if (loose[i] === SLICK && !occ[i - GW]) wetDrop(i % GW * CELL + 2, (i / GW | 0) * CELL - 1, (wr() - .5) * 50, -50 - wr() * 60); }       // it glistens
    }
  }
  /** one step of it in the air, h = what rollBall said. True when it is done for */
  function flyDump(s, h, dt) {
    const id = s.pu, P = DUMP[id], r = s.r; if (wetAt(s.x, s.y)) { ev('splash', s.x, s.y, .6); burst(s, .3); return true; } if (s.t > s.life) { burst(s, .4); return true; }
    if (id === 'magnet' && !s.spent && !h && s.t < 1.3 && s.t > .15) {       // it comes round after him, two radians a second at most
      const v = Math.hypot(s.vx, s.vy) || 1, a0 = Math.atan2(s.vy, s.vx), u = Math.min(v, 520); let a = Math.atan2(py - 27 - s.y, hero.x - s.x) - a0; a -= Math.round(a / 6.28319) * 6.28319; a = a0 + clamp(a, -2 * dt, 2 * dt); s.vx = Math.cos(a) * u; s.vy = Math.sin(a) * u;
    }
    if (!h) return false; if (id === 'chili') return goOff(s);
    let g = -1; for (const d of [0, -r * .7, r * .7]) { const q = topAt(s.x + d, s.y + r, r + 4, 10); if (q >= 0) { g = q; break; } } if (g < 0) { if (h !== 2) return false; burst(s, .4); return true; }       // a wall: it drops off it
    if (id === 'coffee' && !s.skipped && !s.spent) { s.skipped = true; s.vy = -230; s.y -= 2; return false; }       // skips on, once
    const x = s.x, m = s.m; ev('splash', x, g, .5);
    if (id === 'lemon') { smear(x, g, 40, 3, m, 1); fuses.push({ x, y: g, v: 130, t: 1, mild: true, fog: 0 }); }
    else if (id === 'gum') smear(x, g, 52, 2, m, TACKY, 7);
    else if (id === 'marshmallow') { zone(); plop(x, g - 15, 36, 20, m, 5); }
    else { if (id === 'nut') { dissolve(x, g + 5, 50); cam.shake = Math.max(cam.shake, 4); ev('land', x, g, 1); } smear(x, g, P.wide, id === 'prune' ? 2 : 3, m, SLICK, P.slip); if (id === 'nugget') plop(x, g - 10, 30, 20, m, 6); }
    return true;
  }
  function sees(x0, y0, x1, y1) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 8); for (let k = 1; k < n; k++) if (blkAt(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n)) return false; return true; }

  /** a sponge: crouches, then hops. On its own it keeps to its ledge; near the hero it hops at him, ledge or no ledge */
  function hop(e, dt, dx, play, ES) {
    if (!e.air) {
      const g = floorAt(e.x, e.y); if (g >= 0) e.y += clamp(g - e.y, -4, 4); else if (blkAt(e.x, e.y - 2)) { e.y -= 2; return; } else { e.air = true; e.vx = e.vy = 0; return; }
      if (e.slip > 0 || e.glue > 0 || (e.hop -= dt) > 0) return; const slow = Math.abs(e.x - e.mx) < 10; e.mx = e.x; e.tries = slow ? e.tries + 1 : 0; if (slow && e.tries > 1) { e.give = 1.5; if (e.tries % 3 === 0) { e.dir = -e.dir; e.back = 1.5; } }       // three hops on one spot: it gives
      const dy = py - e.y, hunt = play && e.mem > 0 && e.back <= 0 && Math.abs(dx) < HOP_SEE && Math.abs(dy) < 220 && landing2(e.x + Math.sign(dx) * clamp(Math.abs(dx), 34, 90), e.y - 48), up = e.give > 0 ? 600 : hunt && dy < -40 ? 560 : 430;
      if (hunt) e.dir = dx >= 0 ? 1 : -1;
      else {                                      // on its own: over anything it can clear, never off its ledge
        const p = topAt(e.x + e.dir * 32, e.y, 40, 44), q = topAt(e.x + e.dir * 74, e.y, 40, 44), top = Math.min(e.y, p, q);
        if (p < 0 || q < 0 || !boxClear(Math.min(e.x, e.x + e.dir * 74), top - 32, Math.max(e.x, e.x + e.dir * 74), top - 13, false)) { const again = Math.abs(e.x - e.turnX) < 14; e.turnX = e.x; e.dir = -e.dir; e.hop = again ? 1.6 : .4; return; }
      }
      e.vx = e.dir * (hunt ? clamp(Math.abs(dx) * 1.7, 60, 150) : 95) * Math.min(1.6, ES); e.vy = -up; e.hv = 0; e.air = true; return;
    }
    e.vy = Math.min(e.vy + HOP_G * dt, 620); e.give -= dt; const nx = e.x + e.vx * dt, hw = e.give > 0 ? 9 : 20;
    if (boxClear(nx - hw, e.y - (e.give > 0 ? 24 : 34), nx + hw, e.y - 8, false)) e.x = nx;       // against a wall it keeps pushing, and goes over once it is high enough
    const ny = e.y + e.vy * dt;
    if (e.vy < 0) { for (const d of [0, 6, -6, 12, -12]) if (boxClear(e.x + d - 16, ny - 36, e.x + d + 16, e.y - 10, false)) { if (d) { e.x += d; if (e.vx) e.hv = e.vx; e.vx = 0; } e.y = ny; return; } e.vy = 0; return; }        // past a corner beside it: straight up from there, and on at the top
    if (e.hv) { e.vx = e.hv; e.hv = 0; }
    const w = wetAt(e.x, ny); if (w) { e.vy = -430; splash(e.x, pools[w - 1], .4); return; }       // it floats: it hops on over a pool
    for (let gy = Math.floor(e.y / CELL); gy <= Math.floor(ny / CELL); gy++) for (const q of [0, -14, 14]) if (blkAt(e.x + q, gy * CELL + 1) && !blkAt(e.x + q, gy * CELL - 3)) { e.x += q; e.y = gy * CELL; if (e.slip <= 0 && e.glue <= 0 && padAt(e.x, e.y + 2)) { e.vy = -640; return; } e.air = false; e.vx = e.vy = 0; e.hop = Math.abs(dx) < HOP_SEE ? .55 : .9; return; }
    e.y = Math.min(H, ny);
  }

  // ------------------------------------------------------------------ taps
  function stepTaps(dt) {
    for (const q of taps) {
      if (q.gone || !close(q.y)) continue;
      const gx = q.x / CELL | 0, gy = Math.min(GH - 3, Math.round(q.y / CELL)); let n = 0;
      for (let r = gy - 1; r <= gy + 2; r++) for (let c = gx - 1; c <= gx + 1; c++) { const i = r * GW + c; if (occ[i]) n++; }
      q.shut = n >= 2; if (q.shut) { q.wait = q.every; continue; }
      if ((q.wait -= dt) > 0) continue;
      q.wait += q.every; if (drops.n < DN) { const i = drops.n++; drops.x[i] = q.x; drops.y[i] = q.y + 6; drops.vy[i] = 30; drops.splat[i] = -1; drops.scald[i] = 0; }
    }
    for (let i = drops.n - 1; i >= 0; i--) {
      if (drops.splat[i] >= 0) { if ((drops.splat[i] += dt) > .35) { const j = --drops.n; for (const a of [drops.x, drops.y, drops.vy, drops.splat, drops.scald]) a[i] = a[j]; } continue; }
      drops.vy[i] = Math.min(DROP_V, drops.vy[i] + DROP_G * dt); const x = drops.x[i], y = drops.y[i] += drops.vy[i] * dt, w = wetAt(x, y);
      if (w) { ripple(x, pools[w - 1].y0, .3); drops.splat[i] = 0; drops.y[i] = pools[w - 1].y0; }
      else if (Math.abs(x - hero.x) < HW + 2 && y > py - HH && y < py) { drops.splat[i] = 0; if (safeT <= 0 && world.state === 'play' && !debug.god) { safeT = .8; lose(.5); } }
      else if (blkAt(x, y + 5)) { drops.splat[i] = 0; drops.y[i] = Math.floor((y + 5) / CELL) * CELL - 3; }
      if (drops.scald[i] && drops.scald[i] < 3 && drops.splat[i] === 0) ev('scald', x, drops.y[i], 1);
    }
  }

  // ------------------------------------------------------------------ things that fall from the top
  const falls = [], junk = []; let dropT = 0, gooT = 4;
  const foods = []; for (let m = 2; m < mats.length; m++) if (mats[m] && !mats[m].fixed && !mats[m].art && !inedM[m] && richM[m] === 1 && tough[m] <= 1.5) foods.push(m);
  const goos = foods.filter(m => /^Food/.test(mats[m].name || '')); if (!goos.length) goos.push(...foods.length ? foods : [softId]);
  if (stage.falls && stage.falls.mix && stage.falls.mix.goo) { const l = []; for (let m = 1; m < mats.length; m++) if (mats[m] && !mats[m].fixed && !inedM[m] && /^Slime/i.test(mats[m].name || '')) l.push(m); if (l.length) goos.splice(0, goos.length, ...l); }       // what falls as goo: food colours, if the level has them
  const FALL_RATE = stage.falls && stage.falls.rate != null ? stage.falls.rate : 1, FALL_MIX = []; { let u = 0; for (const [k, v] of Object.entries(stage.falls && stage.falls.mix || { bleach: .42, duck: .28, brush: .3 })) FALL_MIX.push([k === 'goo' ? 'food' : k, u += v]); }       // [what, share of it and of all before it]
  /** a guess at where: near him half of the time, and only where something could come in at the top of the picture */
  function dropX() {
    const r = Math.max(1, Math.ceil(cam.y / CELL)), xa = Math.max(60, cam.x - 40), xb = Math.min(W - 60, cam.x + VIEW.w + 40);
    for (let k = 0; k < 10; k++) { const x = clamp(rnd() < .5 ? hero.x + (rnd() - .5) * 360 : xa + rnd() * (xb - xa), 60, W - 60), c = x / CELL | 0; let ok = true; for (let a = c - 5; a <= c + 5 && ok; a++) for (let q = r; q < r + 25 && ok; q++) if (occ[q * GW + a]) ok = false; if (ok) return x; }
    return -1;
  }
  /** level.drips: the gaps and rides of a layout with floors close over each other, where what falls from the top of the view would never get to him. Of the same things at the same times some come from the ceiling right there */
  const drips = level.drips || null; function dripDrop() {
    let q = null, d = 300; for (const m of drips) if (Math.abs(m.y - py) < 130 && Math.abs(m.x - hero.x) < d) { d = Math.abs(m.x - hero.x); q = m; } if (!q) return null; const x = q.x + (rnd() - .5) * 44; let y = q.y - 40; if (blkAt(x, y)) return null;
    while (y > cam.y + 2 && !blkAt(x, y) && !blkAt(x - 16, y) && !blkAt(x + 16, y)) y -= CELL; return q.y - y > 84 ? [x, y + 10] : null;
  }
  /** he has next to nothing left: a place close to him, soft if there is one, and the ceiling over it */
  function nearDrop() {
    let hard = null; for (let k = 0; k < 24; k++) { const x = clamp(hero.x + (rnd() - .5) * 480, 60, W - 60); let y = py - 70; if (blkAt(x, y)) continue; while (y < py + 90 && !blkAt(x, y)) y += CELL; if (!blkAt(x, y)) continue;
      let top = py - 70; while (top > cam.y + 2 && !blkAt(x, top) && !blkAt(x - 16, top) && !blkAt(x + 16, top)) top -= CELL; if (py - top < 110 && top > cam.y + 2) continue; const q = [x, top]; if (bed(x, y - CELL, 12) > 0) return q; hard = hard || q; } return hard;
  }
  function stepAbove(dt) {
    const rate = Math.max(0, world.tune.drops) * FALL_RATE;
    if (world.state === 'play' && rate > 0 && !(B && py < AR.flag.y + 60)) {
      const add = (kind, x) => { falls.push({ kind, x, y: 0, vy: 0, warn: .6, stuck: 0, m: goos[rnd() * goos.length | 0] }); ev('warn', x, cam.y + 20, 1); };
      if (!PG && (dropT -= dt * rate) <= 0) { const at = drips && rnd() < .75 ? dripDrop() : null, x = at ? at[0] : dropX(); dropT = x < 0 ? .5 : 3.5 + rnd() * 3; if (x >= 0) { let u = rnd(), k = 0; while (k < FALL_MIX.length - 1 && u >= FALL_MIX[k][1]) k++; add(FALL_MIX[k][0], x); if (at) { const f = falls[falls.length - 1]; f.from = f.drip = at[1]; } } }
      if ((gooT -= dt * rate * Math.max(0, world.tune.goo) * (gutN ? 1 : 2)) <= 0) { const near = gutN < 3 && nearDrop(); if (near) { gooT = 4.5 + rnd() * 3; add('food', near[0]); falls[falls.length - 1].from = near[1]; } else { let x = dropX(); for (let k = 0; k < 14 && x >= 0 && bed(x, cam.y + 8, VIEW.h) <= 0; k++) x = dropX();       // over soft ground, if there is any about
        gooT = x < 0 ? .5 : 4.5 + rnd() * 3; if (x >= 0) add('food', x); } }       // edible, and it becomes part of the soft ground it lands on
    }
    for (let k = falls.length - 1; k >= 0; k--) {
      const f = falls[k]; let gone = false;
      if (f.warn > 0) {
        if ((f.warn -= dt) > 0) continue; f.y = Math.max(cam.y + 2, f.from || 0);
        if (f.kind === 'rich' || f.kind === 'rain') { release(f); falls.splice(k, 1); continue; }
        if (f.kind === 'bleach' || f.kind === 'scald' || f.kind === 'grease' || f.kind === 'paste') { if (drops.n < DN) { const i = drops.n++; drops.x[i] = f.x; drops.y[i] = f.y; drops.vy[i] = 120; drops.splat[i] = -1; drops.scald[i] = f.kind === 'scald' ? 1 : f.kind === 'grease' ? 2 : f.kind === 'paste' ? 3 : 0; } gone = true; }
        else if (f.kind === 'duck') { const e = newFoe('duck', f.x, f.y + 40, t * 10 | 0); e.guest = true; e.vy = 200; e.dir = rnd() < .5 ? -1 : 1; soil(e, world.tune.poopers * (1 + .4 * clamp(1 - f.y / H, 0, 1))); if (foes.reduce((n, q) => n + (q.guest ? 1 : 0), 0) < 6) foes.push(e); gone = true; }
        else if (f.kind === 'food') { for (let j = 0; j < 26 && parts.n < MAXP - 100; j++) { const a = j * 2.4, d = 5.6 * Math.sqrt(j); const i = spawn(f.x + Math.cos(a) * d, f.y + 28 + Math.sin(a) * d, (rnd() - .5) * 20, 150, 8, f.m, 0, 0, 1, .5); if (i >= 0) { FL[i] |= GOO; TS[i] = 0; } burnt -= 8; } gone = true; }       // 208 cells: most of a slot
        else f.vy = 160;
      } else if (f.stuck > 0) { if ((f.stuck -= dt) <= 0 || !blkAt(f.x, f.y + 3)) gone = true; }
      else {                                      // the brush, bristles first
        const S = SPIKES[f.kind] || SPIKES.brush; f.vy = Math.min(S.vmax, f.vy + 1000 * dt); f.y += f.vy * dt; const low = S.tip || 44, tip = f.y + low;
        if (Math.abs(f.x - hero.x) < HW + 14 && tip > py - HH && f.y - 40 < py && S.hurt) strike(S.hurt, hero.x >= f.x ? 1 : -1, null);
        if (blkAt(f.x, tip) || tip >= H) { f.stuck = S.lies || 4; f.y = Math.floor(tip / CELL) * CELL; f.vy = 0; ev(f.kind === 'clinker' ? 'clinker' : 'land', f.x, f.y, 1); } else if (!close(f.y)) gone = true;
      }
      if (gone) falls.splice(k, 1);
    }
    for (let k = junk.length - 1; k >= 0; k--) { const j = junk[k]; j.t += dt; j.vy += 1300 * dt; j.x += j.vx * dt; j.y += j.vy * dt; j.rot += j.vr * dt; if (j.t > j.life) junk.splice(k, 1); }
  }

  // ------------------------------------------------------------------ water: falls, runs along what it lands on, falls again
  // No fluid: the course is traced from the source a few times a second, and cells on it are marked (1 falling, 2 running right, 3 left).
  // flowCell is what is wet now. Water never appears whole: where a new course crosses cells that were dry at the last trace, it runs in
  // from there, and what it feeds waits for it. A piece is [c0, r0, c1, r1, dir, how far it has run in (px; null: all the way), what feeds it, where it is broken].
  const flowCell = new Uint8Array(N), wasFlow = new Uint8Array(N), course = [], drawn = []; let courseT = 0, wasTop = NaN, filling = 0;       // course: every piece of it; drawn, world.water: the ones nearest to the view
  const steps = q => q[4] ? q[2] - q[0] : q[3] - q[1], wetTip = (q, k) => (!q[4] ? q[1] + k : q[4] > 0 ? q[0] + k : q[2] - k) * CELL, fed = q => !q[6] || q[6][5] === null;       // counted from where the water comes from
  function wrect(c0, r0, c1, r1, dir, up) {
    if (c1 <= c0 || r1 <= r0 || r1 * CELL < cam.y - 240 || r0 * CELL > cam.y + VIEW.h + 240) return up; const q = [c0, r0, c1, r1, dir, null, up, 0], n = steps(q); course.push(q);
    let first = n, dry = 0; if (wasTop === wasTop) for (let k = n - 1; k >= 0; k--) if (!wasWet1(q, k)) { dry++; first = k; }       // the first look at a level: it has always been there
    if (dry > 2 || dry && !fed(q)) { q[5] = wetTip(q, first); filling++; } else first = n;
    soak(q, 0, first); return q;
  }
  /** was step k of this piece wet at the last trace? For a run a few cells up or down will do; so does having been out of sight */
  function wasWet1(q, k) {
    const d = q[4], a = d ? d > 0 ? q[0] + k : q[2] - 1 - k : q[0], b = d ? a : q[2] - 1, r0 = d ? q[1] : q[1] + k, r1 = d ? q[3] - 1 : r0; if (r1 * CELL < wasTop - 240 || r0 * CELL > wasTop + VIEW.h + 240) return true;
    for (let y = Math.max(0, d ? r0 - 3 : r0); y <= Math.min(GH - 1, d ? r1 + 3 : r1); y++) for (let x = a; x <= b; x++) if (wasFlow[y * GW + x]) return true;
    for (let y = r0; y <= r1; y++) for (let x = a; x <= b; x++) if (!occ[y * GW + x]) return false; return true;
  }
  function soak(q, k0, k1) {
    const d = q[4], v = d ? d > 0 ? 2 : 3 : 1, c0 = d > 0 ? q[0] + k0 : d ? q[2] - k1 : q[0], c1 = d > 0 ? q[0] + k1 : d ? q[2] - k0 : q[2], r0 = d ? q[1] : q[1] + k0, r1 = d ? q[3] : q[1] + k1;
    for (let y = r0; y < r1; y++) for (let x = c0; x < c1; x++) { const i = y * GW + x; if (!occ[i]) flowCell[i] = v; }
  }
  /** it has run on to here; true when that is all of it */
  function runTo(q, p) {
    const o = wetTip(q, 0), n = steps(q), k = v => clamp(Math.abs(v - o) / CELL | 0, 0, n), full = Math.abs(p - o) >= n * CELL; soak(q, k(q[5]), full ? n : k(p)); q[5] = full ? null : p; return full;
  }
  let falling = [];                              // the broken falls while the course is traced anew
  function traceWater() {
    falling.length = 0; for (let i = 0; i < water.n; i++) if (water.cut[i]) falling.push([water.x0[i], water.y0[i], water.x1[i], water.cut[i]]);
    const old = course.slice(); for (const [c0, r0, c1, r1] of old) for (let r = r0; r < r1; r++) for (let i = r * GW + c0; i < r * GW + c1; i++) { if (flowCell[i]) wasFlow[i] = 1; flowCell[i] = 0; }
    course.length = filling = 0; const src = (surges.length ? [...level.streams || [], ...pouring()] : level.streams || []).filter(s => s.y < cam.y + VIEW.h + 700 && world.tune.streams > 0).sort((a, b) => a.y - b.y || a.x - b.x), todo = [], been = new Set;
    for (const s of src) todo.push([s.x, s.y + 4, s.w, s.end ? 12 : 0, null, s.end || 0]);       // end: a surge goes no further than this, and what it lands on carries it only once
    while (todo.length) {
      const [x, y, w, depth, from0, end] = todo.shift(); if (y > cam.y + VIEW.h + 240) continue; const c0 = clamp(Math.round((x - w / 2) / CELL), 0, GW - 1), c1 = clamp(Math.round((x + w / 2) / CELL), c0 + 1, GW), cm = c0 + c1 >> 1; let r = Math.max(0, y / CELL | 0); const from = r; let pool = 0;
      for (; r < GH; r++) { if (end && r * CELL >= end) break; let n = 0; for (let c = c0; c < c1; c++) if (occ[r * GW + c]) n++; if (n * 2 >= c1 - c0) break; if (pool = wetCell[r * GW + cm]) break; }
      if (r <= from) continue; const fall = wrect(c0, from, c1, r, 0, from0);
      if (pool) { if (close(r * CELL) && (t * 4 | 0) % 2 === 0) ripple(x + (rnd() - .5) * w, pools[pool - 1].y0, .3); continue; }
      if (r >= GH || (end && r * CELL >= end) || depth > 12 || course.length > 220) continue; { const k = r * 64 + (cm >> 3); if (been.has(k)) continue; been.add(k); }       // each landing place once, however many falls come down on it
      for (const dir of [-1, 1]) {
        let c = cm - (dir < 0 ? 1 : 0), row = r; while (row < r + 4 && row < GH && !occ[row * GW + c]) row++;      // the surface under the middle
        let up = fall, s0 = c, top = row, bot = row, k = 0, edge = false; const end = (to) => { const a = Math.min(s0, to), b = Math.max(s0, to); up = wrect(a + (dir < 0 ? 1 : 0), top - 2, b + (dir < 0 ? 1 : 0), bot, dir, up); };
        for (; k < 35; k++) {
          const q = c; if (q < 0 || q >= GW) break; let nr = row;
          if (occ[(row - 1) * GW + q]) { nr = row - 1; if (occ[(nr - 1) * GW + q]) nr--; if (occ[(nr - 1) * GW + q]) break; } else while (nr < row + 3 && nr < GH && !occ[nr * GW + q]) nr++;
          if (nr === row + 3) { edge = true; break; } if (wetCell[nr * GW + q] || wetCell[(nr - 1) * GW + q]) break;
          if (Math.max(bot, nr) - Math.min(top, nr) > 1) { end(c); s0 = c; top = bot = nr; } else { top = Math.min(top, nr); bot = Math.max(bot, nr); }
          row = nr; c += dir;
        }
        end(c); if (edge) { const w2 = Math.max(12, w * .6), x2 = (c + (dir < 0 ? 1 : 0)) * CELL + dir * w2 / 2, a = Math.round((x2 - w2 / 2) / CELL), b = Math.round((x2 + w2 / 2) / CELL); let y2 = row; if (!k) for (; y2 > r; y2--) { let m = 0; for (let i = a; i < b; i++) if (i < 0 || i >= GW || occ[(y2 - 1) * GW + i]) m++; if (m * 2 >= b - a) break; }       // straight off the foot of a fall: from there
        todo.push([x2, y2 * CELL, w2, depth + 1, up]); }
      }
    }
    for (const [c0, r0, c1, r1] of old) for (let r = r0; r < r1; r++) wasFlow.fill(0, r * GW + c0, r * GW + c1); wasTop = cam.y;
    for (const q of course) if (!q[4]) { const b = falling.find(f => f[1] === q[1] * CELL && f[0] === q[0] * CELL && f[2] === q[2] * CELL); if (b && b[3] < q[3] * CELL) q[7] = b[3]; }
    show();
  }
  /** world.water: what there is to see of the course by now, no further than it has run */
  function show() {
    const off = (q) => Math.max(0, cam.y - q[3] * CELL, q[1] * CELL - cam.y - VIEW.h) + Math.max(0, cam.x - q[2] * CELL, q[0] * CELL - cam.x - VIEW.w), some = filling ? course.filter(q => q[5] === null || Math.abs(q[5] - wetTip(q, 0)) > 1 || !q[4] && fed(q)) : course;
    const list = some.length > water.max ? some.slice().sort((a, b) => off(a) - off(b) || (b[2] - b[0]) * (b[3] - b[1]) - (a[2] - a[0]) * (a[3] - a[1])) : some;
    for (let i = water.max; i < list.length; i++) if (list[i][5] !== null) runTo(list[i], 1e6 * (list[i][4] || 1));       // no room to show it: it is simply there
    const n = water.n = drawn.length = Math.min(list.length, water.max);
    for (let i = 0; i < n; i++) {
      const q = drawn[i] = list[i], d = q[4], f = q[5]; water.x0[i] = q[0] * CELL; water.y0[i] = q[1] * CELL; water.x1[i] = q[2] * CELL; water.y1[i] = q[3] * CELL; water.dir[i] = d;
      water.grow[i] = d && f !== null ? Math.max(.01, f) : 0; water.cut[i] = d ? 0 : f === null ? q[7] : Math.max(q[1] * CELL + .01, q[7] ? Math.min(q[7], f) : f);
    }
  }
  const flowAt = (x, y) => {
    const gx = x / CELL | 0, gy = y / CELL | 0, v = gx >= 0 && gx < GW && gy >= 0 && gy < GH ? flowCell[gy * GW + gx] : 0;
    if (v === 1 && cuts) for (let i = 0; i < water.n; i++) if (water.cut[i] && y > water.cut[i] && y < water.y1[i] && x >= water.x0[i] && x < water.x1[i]) return 0;       // dry under whatever breaks the fall
    return v;
  };
  // ---- falls break on heads. The drops have dice of their own: they are only for show
  let crown = -63, cuts = 0,       // crown: the top of his head from his feet, in the pose he is in
     shower = false, dryT = 0, sprayT = 0, wetSeed = 1;
  const wr = () => (wetSeed = wetSeed * 16807 % 2147483647) / 2147483647;
  function wetDrop(x, y, vx, vy) { if (spray.n >= spray.max || !close(y) || x < cam.x - 80 || x > cam.x + VIEW.w + 80) return; const i = spray.n++; spray.x[i] = x; spray.y[i] = y; spray.vx[i] = vx; spray.vy[i] = vy; spray.age[i] = 0; spray.life[i] = .35 + wr() * .4; spray.r[i] = 2 + wr() * 2; }
  function wetBurst(x, y, n, side, up) { for (let k = 0; k < n; k++) wetDrop(x + (wr() - .5) * 20, y, (wr() - .5) * 2 * side, -up * (.35 + .65 * wr())); }
  /** the highest thing that stands in fall i: [top, is it the hero, x, half its width]. Once broken it takes less to keep it broken */
  const brk = [0, false, 0, 0];
  function breaker(i) {
    const a = water.x0[i], b = water.x1[i], y0 = water.y0[i], y1 = water.y1[i], need = water.cut[i] ? 3 : Math.min(12, (b - a) * .4); brk[0] = y1;
    const see = (x, h, top, foot, he) => { if (Math.min(b, x + h) - Math.max(a, x - h) >= need && foot > y0 && top < y1 - 6 && top < brk[0]) { brk[0] = Math.max(top, y0 + 2); brk[1] = he; brk[2] = x; brk[3] = h; } };
    if (world.state === 'play') see(hero.x, HW, py + crown, py, true);
    for (const e of foes) if (e.dead < 0 && !e.K.fly) see(e.x, 16, e.y - 36, e.y, false);
    if (boss) boss.bodies(see);
    return brk[0] < y1;
  }
  function stepWater(dt) {
    let hit = 0, n = 0, again = false; sprayT += dt; const puff = sprayT > .03; if (puff) sprayT = 0;
    for (let i = 0; i < water.n; i++) if (!water.dir[i]) {
      const y1 = water.y1[i], was = water.cut[i], front = was || y1, on = breaker(i), top = brk[0]; let c = Math.min(top, front + 1200 * dt);       // up at once, down again as fast as water falls
      if (!was && c < y1) wetBurst(brk[2], c, 6, 200, 170);
      if (c >= y1) { if (was) wetBurst((water.x0[i] + water.x1[i]) / 2, y1 - 3, 14, 210, 260); c = 0; } water.cut[i] = drawn[i][7] = c; if (c) n++; if (drawn[i][5] !== null && (!c || c > drawn[i][5]) && runTo(drawn[i], c || y1)) again = true;
      if (on && c === top) {
        if (brk[1]) hit = Math.max(hit, clamp((top - water.y0[i]) / 500, .25, 1) * clamp((water.x1[i] - water.x0[i]) / 32, .5, 1.2));
        if (puff) for (const d of [-1, 1]) wetDrop(clamp(brk[2] + d * brk[3], water.x0[i] - 4, water.x1[i] + 4), c + 2, d * (60 + wr() * 170), -30 - wr() * 130);
      }
    }
    cuts = n;
    if (filling) { filling = 0; for (const q of course) if (q[5] !== null) { filling++; if (q[4] && fed(q)) { runTo(q, q[5] + q[4] * 600 * dt); again = true; } } if (again) show(); }
    if (hit) { dryT = .12; if (!shower) { shower = true; ev('shower', hero.x, py - HH, Math.min(1, hit)); if (!hero.onGround) hero.vy += 70 * Math.min(2, world.tune.streams); } } else if (shower && (dryT -= dt) <= 0) dryOff();
    for (let i = spray.n - 1; i >= 0; i--) { if ((spray.age[i] += dt) >= spray.life[i]) { const j = --spray.n; for (const k in spray) if (k !== 'n' && k !== 'max') spray[k][i] = spray[k][j]; continue; } spray.vy[i] += 1100 * dt; spray.x[i] += spray.vx[i] * dt; spray.y[i] += spray.vy[i] * dt; }
  }
  function dryOff() { shower = false; ev('unshower', hero.x, py - HH, 1); }

  // ------------------------------------------------------------------ pools that leak, lamps that lose their ceiling
  const basins = [], leakSeen = new Int32Array(N); let leakId = 0;
  function fillPools() {
    wetCell.fill(0); basins.length = 0;
    pools.forEach((q, k) => {
      Object.assign(q, poolsOf[k]); const b = { y0: q.y0, goal: q.y0, walls: [] }; basins.push(b);
      const c0 = Math.max(0, Math.round(q.x0 / CELL)), c1 = Math.min(GW, Math.round(q.x1 / CELL)), r0 = Math.max(0, Math.round(q.y0 / CELL)), r1 = Math.min(GH, Math.round(q.y1 / CELL));
      for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) wetCell[r * GW + c] = k + 1;
      for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) if (!occ[r * GW + c]) for (const i of [r * GW + c - 1, r * GW + c + 1, (r + 1) * GW + c]) if (i < N && occ[i]) b.walls.push(i);
      b.walls = [...new Set(b.walls)];
    });
  }
  /** can liquid that gets into cell s find its way out of the pool's box? */
  function leaks(s, q) {
    let n = 0; leakId++; work[n++] = s; leakSeen[s] = leakId; const x0 = q.x0 / CELL - 5, x1 = q.x1 / CELL + 5, y1 = q.y1 / CELL + 5, y0 = q.y0 / CELL;
    for (let guard = 0; n && guard < 3000; guard++) { const i = work[--n], c = i % GW, r = i / GW | 0; if (c < x0 || c > x1 || r > y1) return true; for (const j of [i - 1, i + 1, i + GW]) if (j < N && !occ[j] && leakSeen[j] !== leakId && (j / GW | 0) >= y0 && !(j !== i + GW && Math.abs(j % GW - c) > 1)) { leakSeen[j] = leakId; work[n++] = j; } }
    return false;
  }
  function stepSet(dt) {                          // looked at a few times a second
    pools.forEach((q, k) => {
      const b = basins[k]; if (q.sea || q.lifts > 1) return; if (q.y0 >= q.y1 - 1 || q.y0 >= b.goal) return; const old = Math.round(q.y0 / CELL); q.y0 = Math.min(b.goal, q.y0 + (poolsOf[k].y1 - poolsOf[k].y0) / 2 * dt); if (q.y0 > q.y1 - 2) q.y0 = q.y1;
      for (let r = old; r < Math.min(GH, Math.round(q.y0 / CELL)); r++) for (let c = Math.max(0, Math.round(q.x0 / CELL)); c < Math.min(GW, Math.round(q.x1 / CELL)); c++) wetCell[r * GW + c] = 0;
    });
    if ((courseT -= dt) > 0) return; courseT = .2; traceWater();
    pools.forEach((q, k) => { const b = basins[k]; if (q.sea || b.goal >= q.y1) return; let goal = b.goal; for (const i of b.walls) { const y = Math.min(q.y1, (i / GW | 0) * CELL + CELL); if (!occ[i] && y > goal && leaks(i, q)) goal = y; } if (goal > b.goal) { if (b.goal <= b.y0 || q.y0 >= b.goal) ev('drain', (q.x0 + q.x1) / 2, q.y0, 1); b.goal = goal; } });
    lamps.forEach((l, k) => { if (l.anchor && pend[k].hung && !hangs(l.anchor)) { l.anchor = null; pend[k].fall = true; } });
    for (const q of taps) if (q.held && !q.gone && !held(q)) { q.gone = true; junk.push({ f: 'tap', x: q.x, y: q.y, vx: 0, vy: 0, rot: 0, vr: 3, t: 0, life: 1.2 }); for (let i = 0; i < N; i++) tapCell[i] = 0; for (const p of taps) if (!p.gone) for (let gy = (p.y - 8) / CELL | 0; gy < (p.y + 12) / CELL; gy++) for (let gx = (p.x - 10) / CELL | 0; gx < (p.x + 10) / CELL; gx++) tapCell[gy * GW + gx] = 1; }
  }
  const hangs = (a) => { const c = a.x / CELL | 0, r = a.y / CELL | 0; for (let y = r - 1; y <= r; y++) for (let x = c - 1; x <= c + 1; x++) if (x < 0 || x >= GW || y < 0 || y >= GH || occ[y * GW + x]) return true; return false; };
  const held = (q) => { for (let y = q.y - 48; y < q.y; y += CELL) for (let x = q.x - 8; x <= q.x + 8; x += 8) if (blkAt(x, y)) return true; return false; };

  // ------------------------------------------------------------------ things that are thrown
  // kind: 'dpoop' (a dirty duck's, see flyDump), 'suds' (only ever bursts), 'dung' (comes to rest as a splat he cannot eat), 'toss' (comes to rest as a lump of rich food; big = a
  // feast). They are balls: they bounce, roll downhill and come to rest. A shot or a boot bursts them. spent = it has hit him, or it is
  // food from the sky: it does no more harm, but it still lands.
  const shots = [], splats = [], bursts = [], homePicks = picks.length, BOUNCY = { suds: .68, dung: .4, toss: .42, dpoop: .3 }; let shut = false;
  const foodId = (n) => { const m = matId('Food ' + n); return m > 0 ? m : foods.length ? foods[0] : softId; };
  function hurl(kind, f, x, y, vx, vy, o) { const s = { kind, f, m: 0, x, y, vx, vy, g: 900, r: kind === 'suds' ? 14 : 16, rot: 0, vr: 5 * Math.sign(vx), t: 0, life: 4 + rnd(), hits: 0, calm: 0, hp: kind === 'suds' ? 1 : 5, big: false, half: false, spent: false, ...o }; shots.push(s); return s; }
  function toss(x, y, vx, vy, spent, g = 900) { const n = BOSS_FOODS[rnd() * BOSS_FOODS.length | 0]; return hurl('toss', 'toss.' + n, x, y, vx, vy, { m: foodId(n), g, spent }); }
  /** one of the big ones, or an ordinary one while the level or the sprites have no big ones */
  function feast(x, y, vx, vy) { const n = FEASTS[rnd() * FEASTS.length | 0], m = matId('Food ' + n); return m > 0 && baked('feast.' + n) ? hurl('toss', 'feast.' + n, x, y, vx, vy, { m, r: 44, big: true, spent: true }) : toss(x, y, vx, vy, true); }
  /** a ball moves for dt among the cells. 0 = in the air, 1 = touching something, 2 = shut in on all sides */
  function rollBall(s, dt) {
    const r = s.r || 16, n = Math.max(1, Math.ceil(Math.hypot(s.vx, s.vy) * dt / (r * .5))), h = dt / n; let hit = 0;
    for (let k = 0; k < n; k++) {
      s.vy = Math.min(900, s.vy + s.g * h); s.x += s.vx * h; s.y += s.vy * h; let nx = 0, ny = 0, deep = 0;
      if (s.x < r) { nx = 1; deep = r - s.x; } else if (s.x > W - r) { nx = -1; deep = s.x - W + r; }
      const ca = Math.max(0, (s.x - r) / CELL | 0), cb = Math.min(GW - 1, (s.x + r) / CELL | 0), ra = Math.max(0, (s.y - r) / CELL | 0), rb = Math.min(GH - 1, (s.y + r) / CELL | 0);
      for (let gy = ra; gy <= rb; gy++) for (let gx = ca; gx <= cb; gx++) {
        if (!occ[gy * GW + gx]) continue; const dx = s.x - gx * CELL - 2, dy = s.y - gy * CELL - 2, d = Math.hypot(dx, dy), p = r + 1 - d; if (p <= 0) continue;
        if (d > .1) { nx += dx / d * p; ny += dy / d * p; } deep = Math.max(deep, p);
      }
      if (!deep) continue; const l = Math.hypot(nx, ny); if (l < 1e-3) return 2; nx /= l; ny /= l; hit = 1;
      const q = Math.min(deep, 5); s.x += nx * q; s.y += ny * q; const vn = s.vx * nx + s.vy * ny;
      if (vn < 0) { const e = vn < -70 ? springs && ny < -.5 && capAt(s.x, s.y + r + 3) ? .92 : BOUNCY[s.kind] : 0; if (vn < -240) ev('land', s.x, s.y + r * .8, clamp(-vn / 1400, .1, .5)); s.vx -= (1 + e) * vn * nx; s.vy -= (1 + e) * vn * ny; if (vn < -70 && (s.hits = (s.hits || 0) + 1) > 1 && s.kind === 'toss') s.spent = true; }       // food is harmless after its second bounce
      if (ny < -.3) { const a = drop(s.x - r, s.y, r), b = drop(s.x + r, s.y, r); if (Math.abs(b - a) > 3) s.vx += clamp((b - a) / 16, -1, 1) * 420 * h; }       // downhill
      const f = Math.exp(-h * (s.kind === 'suds' ? .35 : s.kind === 'dung' ? 3.2 : 1.2)); s.vx *= f; s.vy *= f; s.vr = s.vx / r;
    }
    s.rot += s.vr * dt; return hit;
  }
  /** how far under (x, y) the ground is, 3 r at most */
  function drop(x, y, r) { let d = 0; while (d < 3 * r && !blkAt(x, y + d)) d += CELL; return d; }
  /** it bursts. Food leaves crumbs, all of it */
  function burst(s, v = .7) {
    bursts.push({ x: s.x, y: s.y, t: 0 }); ev('pop', s.x, s.y, v);
    if (s.kind === 'dpoop') for (let k = 0; k < 8 && parts.n < MAXP - 200; k++) { const a = dr() * 6.283, x = s.x + Math.cos(a) * 6, y = s.y + Math.sin(a) * 6; if (!freeAt(x, y)) continue; spawn(x, y, Math.cos(a) * 110, Math.sin(a) * 110 - 80, 6, s.m, .15); burnt -= 6; }
    if (s.kind === 'toss') for (let k = 0; k < 20 && parts.n < MAXP - 200; k++) { const a = rnd() * 6.283, d = rnd() * 10, x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d; if (!freeAt(x, y)) continue; spawn(x, y, Math.cos(a) * 160 * rnd(), Math.sin(a) * 160 - 90, 7, s.m, .1); burnt -= 7; }
  }
  function stepShots(dt) {
    for (let k = shots.length - 1; k >= 0; k--) {
      const s = shots[k], r = s.r || 16; if (blowing.length) { const q = gust(s.x, s.y); if (q >= 0) s.vy = toward(s.vy, -q * .9 - s.g * dt, (STEAM_A + s.g) * dt); } const h = rollBall(s, dt); if (h && belts.length) { const v = beltAt(s.x, s.y + r + 2); if (v) s.vx = toward(s.vx, v, 700 * dt); } s.t += dt; let gone = false; const sp = Math.hypot(s.vx, s.vy), play = world.state === 'play', live = !s.spent && play;
      s.calm = h && sp < 45 ? (s.calm || 0) + dt : 0;
      // he comes down on it: it bursts and he bounces
      if (play && (live || s.kind !== 'toss') && !hero.onGround && hero.vy > 40 && Math.abs(s.x - hero.x) < HW + r && py > s.y - r - 12 && py < s.y + 4) { burst(s); shots.splice(k, 1); jumping = pJump; hero.vy = pJump ? -JUMP_V : -340; coyote = lift = jetT = 0; continue; }
      const qx = s.x - clamp(s.x, hero.x - HW + 4, hero.x + HW - 4), qy = s.y - clamp(s.y, py - HH + 4, py);
      if (s.kind === 'dpoop') { if (live && safeT <= 0 && qx * qx + qy * qy < r * r) gone = hitBy(s); if (!gone) gone = flyDump(s, h, dt); }
      else if (live && safeT <= 0 && sp > (s.kind === 'suds' ? 40 : 90) && qx * qx + qy * qy < r * r) {
        if (!debug.god) strike(s.kind === 'suds' || s.hits || s.half ? .5 : 1, Math.sign(s.vx) || 1, null);        // on the bounce it is half as bad
        if (s.kind !== 'toss') { burst(s, .5); gone = true; } else { s.spent = true; s.vx *= -.25; s.vy = -160; }      // food that has hit him still lands and can be eaten
      }
      if (live && !gone) for (let i = 0; i < parts.n && !gone; i++) if (shot[i] > 0 && Math.abs(X[i] - s.x) < r + 10 + R[i] && Math.hypot(X[i] - s.x, Y[i] - s.y) < r + 8 + R[i]) { s.hp = (s.hp == null ? 1 : s.hp) - Math.max(1, massOf(i)); s.vx += VX[i] * .04; VX[i] *= .3; shot[i] = 0; if (s.hp <= 0) { burst(s); gone = true; } }       // his poop bursts it
      if (!gone && s.kind !== 'suds' && s.kind !== 'dpoop' && (h === 2 || (s.half && s.hits) || s.calm > .25 || (h && s.t > (s.life || 4.5)))) { if (s.kind === 'dung') splat(s.x, s.y + r - 2, s.half ? 26 : 40, s.half ? 14 : 20); else lump(s.x, s.y + r, s.m, s.big); gone = true; }
      if (!gone && s.kind === 'suds' && (h === 2 || s.t > (s.life || 4.5) || wetAt(s.x, s.y))) { burst(s, .5); gone = true; }
      if (!gone && boss && s.t > .6 && boss.gap(s.x, s.y) < r) { const d = s.x < B.x ? -1 : 1, q = boss.kick; s.vx = d * Math.max(q, Math.abs(s.vx)); if (q > 200) s.vy = -260; s.x += d * 3; }       // it rolls off him, or he kicks it away
      if (gone || s.y > H || s.t > 9 || Math.abs(s.y - cam.y - VIEW.h / 2) > VIEW.h / 2 + 1140) shots.splice(k, 1);
    }
    for (let k = bursts.length - 1; k >= 0; k--) if ((bursts[k].t += dt) > .26) bursts.splice(k, 1);
    for (let k = splats.length - 1; k >= 0; k--) {        // dung lies for ten seconds and goes from the outside in during the last one and a half
      const q = splats[k]; q.t -= dt; let left = Math.ceil(q.n0 * clamp(q.t / 1.5, 0, 1)); if (left >= q.cells.length) continue;
      while (q.cells.length > left) { const i = q.cells.pop(); if (loose[i] === DUNG) { burnt += amt[i] / 255; setAmt(i, 0); const x = i % GW * CELL, y = (i / GW | 0) * CELL; addCheck(x - 4, y - 4, x + 8, y + 8); } }
      if (!q.cells.length) splats.splice(k, 1);
    }
  }
  /** acid, a blast or the nut has touched cell i of a splat: all of it goes now */
  function rot(i) { for (const q of splats) if (q.t > .12 && q.cells.includes(i)) q.t = .12; }
  /** free cells in an ellipse become matter: the list of them, nearest to the middle first */
  function plop(x, y, rx, ry, m, k) {
    const out = [];
    for (let gy = Math.max(0, (y - ry) / CELL | 0); gy <= Math.min(GH - 1, (y + ry) / CELL | 0); gy++) for (let gx = Math.max(0, (x - rx) / CELL | 0); gx <= Math.min(GW - 1, (x + rx) / CELL | 0); gx++) {
      const i = gy * GW + gx, d = Math.hypot((gx * CELL + 2 - x) / rx, (gy * CELL + 2 - y) / ry); if (d > 1 || occ[i] || !open(gx, gy)) continue;
      burnt -= (255 - amt[i]) / 255; lay(i, m, k); setAmt(i, 255); out.push([d, i]);
    }
    addCheck(x - rx, y - ry, x + rx, y + ry); return out.sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(q => q[1]);
  }
  function splat(x, y, rx, ry) { const cells = plop(x, y, rx, ry, dungId, DUNG); for (const i of cells) fix[i] = 1; if (cells.length) splats.push({ cells, n0: cells.length, t: 10, x, y }); ev('splash', x, y, .8); }
  /** a thrown food lands as 160 cells of it, a feast as 350 (of five times the worth: most of a gut) */
  function lump(x, y, m, big) { const n = plop(x, y - (big ? 27 : 22), big ? 62 : 38, big ? 30 : 25, m, 1).length, want = big ? 350 : 160; if (n < want) { owe(want - n, x, y - 48, m); burnt -= want - n; } ev('land', x, y, big ? 1 : .7); }

  // ------------------------------------------------------------------ the boss room (contract R4.1, R5.1): its door, its floor and its food. Who lives in it is a module of its own
  /** a sprite that is not baked yet is another one for a while */
  const baked = (n) => !(level.sprites && level.sprites.frames) || !!level.sprites.frames[n];
  /** the picture n, or the one that stands in for it */
  const art = (n) => baked(n) || !STAND_IN[n] ? n : STAND_IN[n], SPOUT = art(stage.props && stage.props.spout || 'spout');
  const AR = level.arena, LOW = AR ? Math.round(AR.floor / CELL) : 0, CAP = 2000;       // LOW: the first row of the floor; CAP: cells of rich food in the room when no more falls
  const cols = new Float32Array(GW);              // rich food near the floor, cells per column
  /** what a boss may use of the world. What changes goes both ways */
  const lend = {
    level, AR, LOW, CAP, cols, hero, parts, X, Y, VX, VY, IX, IY, R, ST, S2, GO, FL, shot, still, mat, amt, occ, fix, loose, inFall, richM, softId, cam, stats, falls, shots, splats, puffs, picks, foes,
    rnd, ev, setAmt, lay, addCheck, spawn, freeAt, blkAt, heroFree, sweepX, massOf, frameOf, baked, put, strike, hurl, toss, dropPuff, bar, restFlag, flatten, larder, fromSky, cater, prize, lockUp, brood, art, sink, foodId, wetBurst, rollBall, lather, pull: inhale, covered, setAuto, clearOf: boxClear, gust, scorch,
    N: { DUNG, HIT, V0, VOL, JUMP_V, MAXP, ACID },
    get world() { return world; }, get t() { return t; }, get pJump() { return pJump; }, get shut() { return shut; }, get squash() { return squashT; }, get dirY() { return spraying ? dirY : 0; }, get down() { return INP.y > 0; }, get safe() { return safeT; },
    get py() { return py; }, set py(v) { py = v; }, get burnt() { return burnt; }, set burnt(v) { burnt = v; }, get jumping() { return jumping; }, set jumping(v) { jumping = v; },
    get coyote() { return coyote; }, set coyote(v) { coyote = v; }, get lift() { return lift; }, set lift(v) { lift = v; }, get jetT() { return jetT; }, set jetT(v) { jetT = v; },
    /** the cells his body is in: no chunk may set there */
    keepOut(c0, c1, r0, r1) { bc0 = c0; bc1 = c1; br0 = r0; br1 = r1; },
  };
  const boss = level.boss && AR ? (BOSSES[level.boss.kind] || BOSSES.monkey)(lend) : null, B = boss && (boss.mark.K = {}, boss.rec), M = boss ? boss.M : {}, BE = boss ? boss.mark : null;       // B: world.boss; BE: how the chunks see it
  const lidCells = [], slabN = (() => { let n = 0; if (B) while (n < 24 && level.cells[(LOW + n) * GW + (B.x / CELL | 0)]) n++; return n; })(), lidM = !B ? 0 : AR.lid > 0 ? AR.lid : level.cells[LOW * GW + (B.x / CELL | 0)];       // a level without a lid of its own gets one of floor
  function lockUp() { shut = true; if (level.exit.locked === false) level.exit.locked = true; lidCells.length = 0; }
  /** it is beaten: two hearts and something new fly up from (x, y), and the way out is open */
  function prize(x, y, push) {
    const left = Object.keys(POWERUPS).filter(id => !world.library.includes(id)), loot = [{ kind: 'heart' }, { kind: 'heart' }]; if (left.length) loot.push({ kind: 'powerup', id: left[rnd() * left.length | 0] });
    loot.forEach((p, k) => picks.push({ ...p, x: x + (k - 1) * 30, y, vx: (k - 1) * 130 + push, vy: -420 - 60 * (k & 1), gone: false }));
    shut = false; if (level.exit.locked != null) level.exit.locked = false; ev('unlock', level.exit.x, level.exit.y, 1);
  }
  /** the floor of his room, and its door: nothing digs through while he is up */
  function sealed(i) { return (iron && mat[i] < MAT.SET && ironM[mat[i]]) || B !== null && i >= LOW * GW && i < (LOW + slabN) * GW && fix[i] === 1 && mat[i] < MAT.SET && B.state !== 'out'; }
  /** the door shuts or opens */
  function bar(on) {
    const D = AR.door; if (!D || M.shutIn === on) return; M.shutIn = on;
    if (!on) { for (const i of lidCells) if (fix[i] && mat[i] < MAT.SET) { burnt += amt[i] / 255; setAmt(i, 0); } lidCells.length = 0; }
    else { for (let r = LOW; r < LOW + Math.min(10, slabN || 10); r++) for (let c = D.x0 / CELL | 0; c < D.x1 / CELL; c++) { const i = r * GW + c; if (occ[i] && fix[i] && mat[i] < MAT.SET) continue; burnt += amt[i] / 255 - 1; inFall[i] = 0; lay(i, lidM, 0); fix[i] = 1; setAmt(i, 255); lidCells.push(i); } ev('lock', (D.x0 + D.x1) / 2, AR.floor, 1); }
    addCheck(D.x0, AR.floor - 8, D.x1, AR.floor + 48);
  }
  function restFlag() { let k = flags.findIndex(f => Math.hypot(f.x - AR.flag.x, f.y - AR.flag.y) < 40); if (k < 0) return; if (k > world.checkpoint) world.checkpoint = k; flags[k].on = true; }
  /** heaps of poop (and of food, if they are `food` px higher) between two x come down to `keep` px: no wall of it stays up between the two of them */
  function flatten(a, b, keep = 28, food = 48) {
    const ca = Math.max(1, Math.min(a, b) / CELL | 0), cb = Math.min(GW - 1, Math.ceil(Math.max(a, b) / CELL)), rb = (AR.floor - keep) / CELL | 0, ra = AR.floor - 300 > 0 ? (AR.floor - 300) / CELL | 0 : 0; let v = 0;
    for (let gy = ra; gy < rb; gy++) for (let gx = ca; gx < cb; gx++) { const i = gy * GW + gx; if (mat[i] && !fix[i] && (mat[i] >= MAT.SET || gy < rb - food / CELL)) { v += amt[i] / 255; inFall[i] = 0; setAmt(i, 0); if (rnd() < .04 && parts.n < MAXP - 400) { spawn(gx * CELL + 2, gy * CELL + 2, (rnd() - .5) * 200, -120 * rnd(), 2, softId | MAT.SET, .2); v -= 2; } } }
    if (v) { burnt += v; addCheck(ca * CELL, ra * CELL, cb * CELL, AR.floor); }
  }
  /** how much rich food lies in the arena, in cells. Fills cols */
  function larder() { let n = 0; cols.fill(0); for (let gy = AR.y0 / CELL | 0; gy < LOW; gy++) for (let gx = AR.x0 / CELL | 0; gx < AR.x1 / CELL; gx++) { const m = mat[gy * GW + gx]; if (m && m < MAT.SET && richM[m] > 1) { n += amt[gy * GW + gx] / 255; if (gy > LOW - 48) cols[gx]++; } } return n; }
  /** something falls from the ceiling, never on him and never on the hero. kind: rich (food; half of it on the hero's side), rain (part of a pound) */
  function fromSky(kind, big, warn = .6, at) {
    let x = at; if (x == null) for (let k = 0; k < 20; k++) { x = AR.x0 + 60 + rnd() * (AR.x1 - AR.x0 - 120); if (Math.abs(x - B.x) > boss.half + (big ? 100 : 60) && Math.abs(x - hero.x) > (big ? 110 : 70) && (k > 9 || k & 1 || (x - B.x) * (hero.x - B.x) > 0)) break; }
    falls.push({ kind, big, x: clamp(x, AR.x0 + 50, AR.x1 - 50), y: 0, vy: 0, warn, stuck: 0, m: 0 }); ev('warn', x, cam.y + 20, 1);
  }
  /** what it is comes into the room just over the picture */
  function release(f) {
    let y = Math.max(AR.y0 + 50, cam.y - 50); while (y > AR.y0 + 50 && blkAt(f.x, y)) y -= 16;
    if (f.kind === 'rich' && !baked('toss.' + BOSS_FOODS[0])) { const l = BOSS_FOODS.map(n => matId('Food ' + n)).filter(m => m > 0), m = l.length ? l[rnd() * l.length | 0] : goos[rnd() * goos.length | 0], n = f.big ? 40 : 20; for (let j = 0; j < n && parts.n < MAXP - 100; j++) { const a = j * 2.4, d = 5.6 * Math.sqrt(j); spawn(f.x + Math.cos(a) * d, y + 28 + Math.sin(a) * d, (rnd() - .5) * 20, 150, 8, m, 0); burnt -= 8; } }
    else if (f.kind === 'rich') { const vx = (rnd() - .5) * 60; if (f.big) feast(f.x, y, vx, 120); else toss(f.x, y, vx, 120, true); } else if (rnd() < .6) hurl('dung', 'dung', f.x, y, 0, 160, { half: true, hp: 2, life: 2.5 }); else toss(f.x, y, 0, 160, false);
  }
  /** food for the room: something at once, then about every two seconds, a feast every third time, the first three near the hero, until CAP cells of it lie about */
  function cater(dt) {
    const rate = Math.max(0, world.tune.bossFood); if ((M.foodT -= dt * rate) > 0 || !rate) return; M.foodT = 1.75 + rnd() * .5; const n = larder() + falls.reduce((s, f) => s + (f.kind === 'rich' ? f.big ? 350 : 160 : 0), 0) + shots.reduce((s, q) => s + (q.kind === 'toss' ? q.big ? 350 : 160 : 0), 0); if (n > (B.state === 'out' ? 300 : CAP)) return;
    const big = M.tick++ % 3 === 0; let at; if (M.tick <= 3) for (let k = 0; k < 12 && at == null; k++) { const x = hero.x + (k & 1 ? -1 : 1) * (big ? 120 : 85) * (1 + k * .08); if (x > AR.x0 + 60 && x < AR.x1 - 60 && Math.abs(x - B.x) > boss.half + (big ? 60 : 30)) at = x; }
    fromSky('rich', big, M.tick === 1 ? .4 : .6, at);
  }

  // ------------------------------------------------------------------ steam, hot pipes, valve wheels (round 8)
  // steam:  a vent is on for `duty` of its `period`; `phase` is a share of the period. In its column he, enemies and loose things are carried up; poop on its way flies through.
  // pipes:  a run of cells that are `mat` while it is hot and `cold` while it is not. Touching it hot hurts; poop that lands on it cools it for COOL_T.
  // valves: a wheel that poop turns. Then its pipe stays cold, or its vent blows without stopping.
  const steam = (level.steam || []).map(v => ({ x: v.x, y: v.y, h: Math.min(v.h || STEAM_TOP, STEAM_TOP), period: v.period || 4.5, duty: v.duty || .45, phase: v.phase || 0, on: false, always: false, since: 0 })), blowing = [];
  const pipes = (level.pipes || []).map(p => { const cells = []; for (let r = Math.max(0, p.y0 / CELL | 0); r < Math.min(GH, p.y1 / CELL); r++) for (let c = Math.max(0, p.x0 / CELL | 0); c < Math.min(GW, p.x1 / CELL); c++) if (level.cells[r * GW + c] === p.mat) cells.push(r * GW + c); return { ...p, cells, hot: true, cool: 0, done: false, shown: true, wait: 0 }; });       // hot: it hurts; cool: seconds till it is hot again; done: cold for good; shown: what it looks like now
  const valves = (level.valves || []).map(v => ({ ...v, turn: 0, done: false, squeak: 0 })), gadgets = pipes.length + valves.length > 0 || !!(boss && boss.catches);
  const pipeOf = new Uint8Array(pipes.length ? N : 0); pipes.forEach((p, k) => { for (const i of p.cells) pipeOf[i] = k + 1; });
  const blowsAt = (v, s) => v.always && s >= v.since || (((s / v.period + v.phase) % 1) + 1) % 1 < v.duty;
  /** px/s at which steam carries what is at (x, y): less and less toward the top of its column. -1: there is none */
  function gust(x, y) { for (const v of blowing) if (Math.abs(x - v.x) < STEAM_W && y <= v.y + 6 && y > v.y - v.h - 40) return STEAM_V * clamp((y - v.y + v.h) / 60, 0, 1); return -1; }
  function stepSteam() {
    blowing.length = 0; for (const v of steam) { const on = blowsAt(v, t); if (on !== v.on) { v.on = on; if (on && close(v.y)) ev('steam', v.x, v.y, 1); } if (on) blowing.push(v); }
  }
  /** an enemy in the column goes up with it */
  function waftUp(e, dt) { const q = gust(e.x, e.K.fly ? e.y + 18 : e.y); if (q < 0) return; if (e.K.fly) e.vy = toward(e.vy, -q * .8, 1500 * dt); else { if (e.K.hops) e.air = true; if (q > 60 || e.vy < 0) e.vy = toward(e.vy, -q * .85, STEAM_A * dt); } }
  function paint(p, hot) { if (p.shown === hot) return; p.shown = hot; const m = hot ? p.mat : p.cold; for (const i of p.cells) if (amt[i] && mat[i] < MAT.SET && (mat[i] === p.mat || mat[i] === p.cold)) { mat[i] = m; touch(i % GW, i / GW | 0); } }
  const pipeGap = (p, x, y) => Math.hypot(Math.max(p.x0 - x, 0, x - p.x1), Math.max(p.y0 - y, 0, y - p.y1));
  /** poop on run p */
  function douse(p, x, y) { if (p.done) return; if (p.hot) { p.hot = false; ev('sizzle', x, y, 1); fog(x, y - 10, 20); } p.cool = COOL_T; paint(p, false); }
  function stepPipes(dt) {
    for (const p of pipes) {
      if (p.done) continue; if (p.hot) { if ((p.wait -= dt) <= 0 && close(p.y0)) { p.wait = .25; bake(p, 1); } continue; } p.cool -= dt; if (p.cool > 0) { paint(p, p.cool < BLINK && (p.cool * 8 & 1) === 0); continue; }
      p.hot = true; p.wait = .25; paint(p, true); ev('reheat', (p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, 1); bake(p, 5);
    }
  }
  /** poop within `up` cells over a hot pipe (one beside and under it) bakes off: none of it stays on */
  function bake(p, up) {
    if (scorch(p.x0 - CELL, p.y0 - up * CELL, p.x1 + CELL, p.y1 + CELL)) fog((p.x0 + p.x1) / 2, p.y0 - 8, up > 1 ? 30 : 16);
  }
  /** all poop that lies in this box is gone: the heat takes it. Returns how many cells there were */
  function scorch(x0, y0, x1, y1, food = false) {                // food: what fell there to eat goes, too
    const a = Math.max(0, x0 / CELL | 0), b = Math.min(GW, x1 / CELL), c = Math.max(0, y0 / CELL | 0), d = Math.min(GH, y1 / CELL); let n = 0; for (let r = c; r < d; r++) for (let q = a; q < b; q++) { const i = r * GW + q; if (amt[i] && (mat[i] >= MAT.SET || (food && /^Food/i.test((level.materials[mat[i]] || {}).name || '')))) { burnt += amt[i] / 255; inFall[i] = 0; setAmt(i, 0); n++; } }
    if (n) addCheck(x0 - 8, y0 - 28, x1 + 8, y1 + 8); return n;
  }
  /** is he touching a hot cell, or a sharp one (they are the same thing to him; a blade never cools)? Half a heart, and it throws him off */
  function sear() {
    const x0 = Math.max(0, (hero.x - HW - 1.5) / CELL | 0), x1 = Math.min(GW - 1, (hero.x + HW + 1.5) / CELL | 0), y0 = Math.max(0, (py - HH - 1.5) / CELL | 0), y1 = Math.min(GH - 1, (py + 1.5) / CELL | 0); let n = 0, sx = 0, sy = 0, p = null, blade = false;
    for (let r = y0; r <= y1; r++) for (let c = x0; c <= x1; c++) { const i = r * GW + c; if (!occ[i] || mat[i] >= MAT.SET) continue; const q = pipeOf.length && pipeOf[i] ? pipes[pipeOf[i] - 1] : null; if (q ? !q.hot : !hotM[mat[i]]) continue; n++; if (sharpM[mat[i]]) blade = true; sx += c * CELL + 2; sy += r * CELL + 2; p = q || p; }
    if (!n || debug.god) return; sx /= n; sy /= n; const under = sy > py - 6, over = sy < py - HH + 6;
    const dir = under && p ? (hero.x - p.x0 < p.x1 - hero.x ? -1 : 1) : hero.x < sx ? -1 : 1;       // off it by the nearer end
    if (safeT > 0) { if (under && hero.onGround) { hero.vy = -300; hero.vx = (Math.abs(hero.vx) > 60 ? Math.sign(hero.vx) : dir) * Math.max(220, Math.abs(hero.vx)); hero.onGround = jumping = false; coyote = 0; } return; }       // his feet do not stay on it: it hops him to its end, and hurts only once
    ev(blade ? 'cut' : 'sizzle', hero.x, sy, .5); strike(.5, dir, null); if (world.state !== 'play') return; if (over) hero.vy = 120; else if (under) { hero.vy = -400; hero.vx = dir * 260; }
  }
  /** what a chunk of poop he has fired does to a pipe, a wheel, or something of the boss's. True: it is used up */
  function gadget(i) {
    if (!(FL[i] & POOP) || !(ST[i] > 0 || shot[i] > 0) || !close(Y[i])) return false; for (const p of pipes) if (!p.done && pipeGap(p, X[i], Y[i]) < R[i] + 3) douse(p, X[i], Y[i]);
    for (const v of valves) if (!v.done && shot[i] > 0 && Math.abs(X[i] - v.x) < WHEEL_R + R[i] && Math.hypot(X[i] - v.x, Y[i] - v.y) < WHEEL_R + R[i]) { turnWheel(v, clamp(massOf(i), .5, 4) / WHEEL); shot[i] = 0; VX[i] *= -.3; VY[i] *= .3; }
    return !!(boss && boss.catches && boss.catches(i));
  }
  function turnWheel(v, k) {
    if (v.done) return; v.turn = Math.min(1, v.turn + k); if (v.turn - v.squeak > .24) { v.squeak = v.turn; ev('squeak', v.x, v.y, v.turn); } if (v.turn < 1 - 1e-6) return;
    v.turn = 1; v.done = true; ev('valve', v.x, v.y, 1); const to = v.to || {}, p = pipes[to.pipe], s = steam[to.steam]; if (p) { p.done = true; p.hot = false; p.cool = 0; paint(p, false); } if (s) { s.always = true; s.since = t; }
  }
  function boomed(x, y, r, size) { for (const p of pipes) if (pipeGap(p, x, y) < r) douse(p, clamp(x, p.x0, p.x1), p.y0); for (const v of valves) if (Math.hypot(x - v.x, y - v.y) < r + WHEEL_R) turnWheel(v, 3 * size / WHEEL); }
  function resetWorks() { blowing.length = 0; for (const v of steam) { v.always = false; v.since = 0; v.on = blowsAt(v, 0); if (v.on) blowing.push(v); } for (const p of pipes) { p.hot = p.shown = true; p.cool = p.wait = 0; p.done = false; } for (const v of valves) { v.turn = v.squeak = 0; v.done = false; } }
  function drawWorks() {
    for (const v of steam) put('vent', v.x, v.y, 0, 1, 1, 0);
    for (const v of valves) { put(v.done ? 'valve.done' : 'valve.' + (v.turn * 6 & 1), v.x, v.y, v.done ? 0 : v.turn * 1.2, 1, 1, 0); }
  }
  /** the puffs: one leaves the grate every .075 s while it blows, and goes on up when it stops */
  function drawSteam() {
    const GAP = .075, LIFE = 1.25; for (const v of steam) {
      if (!close(v.y)) continue; const soon = !v.on && blowsAt(v, t + .45);       // it sputters before it comes on
      if (soon) { const u = t * 3.3 % 1; put(art('steam.0'), v.x + Math.sin(t * 40) * 3, v.y - 8 - 22 * u, u, 1, .6 * (1 - u), 0, .35 + .3 * u); }
      for (let k = Math.ceil((t - LIFE) / GAP); k * GAP <= t; k++) { if (k < 0 || !blowsAt(v, k * GAP)) continue; const u = (t - k * GAP) / LIFE, w = Math.sin(k * 2.4); put(art('steam.' + (u < .25 ? 0 : u < .62 ? 1 : 2)), v.x + w * (6 + 16 * u), v.y - 10 - (v.h + 20) * (1 - (1 - u) ** 1.7), k * 1.7 + u * w, k & 1 ? 1 : -1, .8 * Math.min(1, u * 8) * (1 - u ** 3), 0, .7 + .8 * u); }
    }
  }
  // ------------------------------------------------------------------ the Laundry (round 9): lines, belts, chutes, suds
  // lines:  a rope between two hooks. It is not in the grid: only he knows it, and only from above. `dip` is how far it gives (px) at the share `at` of its length, `v` how fast (px/s, + = down).
  // belts:  a run of ledge top that carries what stands on it.
  // chutes: a washer door: Up or Down in front of it, he hops in, it spins, and he is shot out of the door at `to`. One way.
  // suds:   slippery patches of foam that a boss (or anybody) has left: { x, y, w, t (seconds left), T }.
  for (const l of level.lines || []) {
    const q = { ...l, sag: l.sag == null ? 40 : l.sag, dip: 0, v: 0, at: .5, skip: 0, on: false, wash: [] }, len = q.x1 - q.x0; if (len < 60) continue; lines.push(q); const k = lines.length;
    if (l.wash) for (const w of l.wash) q.wash.push({ u: w.u != null ? w.u : (w.x - q.x0) / len, f: 'wash.' + w.kind, a: 0, av: 0 });
    else for (let x = 58, n = 0; x < len - 50; x += 74 + 40 * hash(k * .13, n), n++) { const h = hash(k * .37, n + 40); if (h > .72) continue; const u = x / len, y = lineY(q, u); if (cellAt(q.x0 + x - 18, y + 60) || cellAt(q.x0 + x + 18, y + 60) || cellAt(q.x0 + x, y + 20)) continue; q.wash.push({ u, f: 'wash.' + ['shirt', 'sock', 'towel', 'pants'][h / .72 * 4 | 0], a: 0, av: 0 }); }
  }
  for (const b of level.belts || []) belts.push({ ...b, run: 0 });
  for (const c of level.chutes || []) chutes.push({ ...c, to: { ...c.to }, state: 'idle', t: 0, near: false });
  function cellAt(x, y) { const c = x / CELL | 0, r = y / CELL | 0; return c < 0 || c >= GW || r < 0 || r >= GH || level.cells[r * GW + c] > 0; }
  /** the height of line l at the share u of its length */
  function lineY(l, u) { u = clamp(u, 0, 1); return l.y0 + (l.y1 - l.y0) * u + 4 * l.sag * u * (1 - u) + (l.dip ? l.dip * Math.min(u / Math.max(.02, l.at), (1 - u) / Math.max(.02, 1 - l.at), 1) : 0); }
  const along = (l, x) => (x - l.x0) / (l.x1 - l.x0);
  function stepLines(dt, who) {
    for (const l of lines) {
      if (!close((l.y0 + l.y1) / 2)) continue; l.skip -= dt; l.on = who.line === l;
      if (l.on || l.dip || l.v) { l.v += ((l.on ? DIP_AT : 0) - l.dip) * DIP_K * dt; l.v *= Math.exp(-(l.on ? DIP_C : DIP_C * .7) * dt); l.dip += l.v * dt; if (l.dip > DIP) { l.dip = DIP; l.v = Math.min(0, l.v); } if (l.dip < -DIP * .6) { l.dip = -DIP * .6; l.v = Math.max(0, l.v); } if (!l.on && Math.abs(l.dip) < .1 && Math.abs(l.v) < 2) l.dip = l.v = 0; }
      for (const w of l.wash) { const x = l.x0 + (l.x1 - l.x0) * w.u, y = lineY(l, w.u), d = Math.abs(who.x - x); let f = Math.sin(t * 1.1 + w.u * 9 + l.x0) * .25; if (d < 46 && who.y > y - 12 && who.y < y + 130) f += clamp(who.vx / 240, -1, 1) * 9; w.av += (-f - w.a * 34 + (l.on ? l.v * .02 * (w.u < l.at ? 1 : -1) : 0)) * dt; w.av *= Math.exp(-1.8 * dt); w.a = clamp(w.a + w.av * dt, -.8, .8); }
    }
  }
  /** he comes down on a line between where he was (x, y) and where he is: his feet are on it now */
  function catchLine(who, x, y) {
    let best = null, by = 1e9; for (const l of lines) { if (l.skip > 0 || who.x < l.x0 || who.x > l.x1) continue; const b = lineY(l, along(l, who.x)); if (y > lineY(l, along(l, x)) + 6 || py < b || b > by) continue; best = l; by = b; }
    if (!best || !heroFree(who.x, by)) return false; const l = best; l.at = along(l, who.x); l.v = clamp(l.v + who.vy * .5, 0, 420); who.line = l; l.on = true; ev('line', who.x, by, clamp(who.vy / VMAX, .15, 1)); py = by; who.vy = 0; airTop = py; swim = false; return true;
  }
  /** and stays on it, walking. 0: he is off it */
  function hang(who, off) {
    const l = who.line, u = along(l, who.x); if (off || u < 0 || u > 1) { letGo(who, false); return 0; }
    l.at = u; const want = lineY(l, u) - py, a = sweepY(who.x - HW, py - HH, who.x + HW, py, want); py += a; who.vy = 0; if (want > 0 && a < want - 1e-6) who.line = null; return 1;       // it has let him down onto firm ground
  }
  /** off it: with a jump (higher if it was on its way up), or through it */
  function letGo(who, jump) { const l = who.line; if (!l) return; who.line = null; l.on = false; if (jump) { const k = clamp(-l.v / 110, 0, 1); who.vy *= 1 + TWANG * k; if (k > .3) ev('twang', who.x, py, k); l.v += 150; } l.skip = .25; }
  /** px/s at which a belt carries what stands at (x, y), 0 beside one */
  function beltAt(x, y) { for (const b of belts) if (x > b.x0 && x < b.x1 && Math.abs(y - b.y) <= 6) return b.v; return 0; }
  /** an enemy on foot is carried too, but not over an edge */
  function convey(e, dt) { const v = beltAt(e.x, e.y); if (!v) return; const d = v * dt, s = Math.sign(v); if (boxClear(e.x + d - 20, e.y - 34, e.x + d + 20, e.y - 13, false) && topAt(e.x + s * 14, e.y, 16, 16) >= 0) { e.x += d; e.px += d; } }
  function stepBelts(dt) {
    for (const b of belts) { b.run += Math.abs(b.v) * dt; if (!close(b.y)) continue; for (let i = 0; i < parts.n; i++) if (X[i] > b.x0 && X[i] < b.x1 && Y[i] > b.y - R[i] - 5 && Y[i] < b.y + 2 && shot[i] <= 0) { VX[i] = b.v; still[i] = 0; } }
  }
  /** Up or Down, freshly pressed, in front of a washer door: in he goes */
  function enter(who, iy, inp) {
    const fresh = iy && iy !== who.pY; who.pY = iy; for (const c of chutes) c.near = Math.abs(who.x - c.x) < TUB.w && Math.abs(py - 27 - c.y) < TUB.h; if (!fresh || spraying || inp.eat || stunT > 0 || world.state !== 'play') return false; const c = chutes.find(q => q.near && q.state === 'idle'); if (!c) return false;
    letGo(who, false); who.chute = c; c.state = 'in'; c.t = 0; who.fromX = who.x; who.fromY = py; who.vx = who.vy = 0; who.onGround = jumping = flung = swim = false; buffer = coyote = 0; safeT = Math.max(safeT, TUB.hop + TUB.spin + .25); ev('chute', c.x, c.y, 1); return true;
  }
  function tumble(who, dt) {
    const c = who.chute, u0 = c.t / TUB.hop; c.t += dt; lift = 0; who.onGround = swim = false;
    if (c.state === 'in') { const u = Math.min(1, u0); who.x = who.fromX + (c.x - who.fromX) * u; py = who.fromY + (c.y + 27 - who.fromY) * u - 60 * u * (1 - u); if (c.t >= TUB.hop) { c.state = 'spin'; c.t = 0; } return; }
    const u = clamp((c.t - TUB.spin * .3) / (TUB.spin * .7), 0, 1), k = u * u * (3 - 2 * u); who.x = c.x + (c.to.x - c.x) * k; py = c.y + 27 + (c.to.y - c.y) * k; airTop = py;      // the picture goes ahead of him, so that he sees where he comes out
    if (c.t < TUB.spin) return; place(c.to.x, c.to.y + 27); c.state = 'out'; c.t = 0; who.vx = c.vx || 0; who.vy = c.vy == null ? -500 : c.vy; who.face = who.vx < 0 ? -1 : 1; flung = who.thrown = true; airTop = py; ev('chuteout', c.to.x, c.to.y, 1);
  }
  function lather(x, y, w = 120, secs = 6) { if (suds.length > 7) suds.shift(); suds.push({ x, y, w, t: secs, T: secs }); }
  function stepLaundry(dt) { if (belts.length) stepBelts(dt); for (const c of chutes) if (c.state === 'out' ? (c.t += dt) > .4 : c.state !== 'idle' && hero.chute !== c) c.state = 'idle'; for (let k = suds.length - 1; k >= 0; k--) if ((suds[k].t -= dt) <= 0) suds.splice(k, 1); }
  function resetLaundry() { suds.length = 0; hero.line = hero.chute = null; hero.belt = 0; hero.pY = 0; hero.thrown = false; for (const l of lines) { l.dip = l.v = l.skip = 0; l.at = .5; l.on = false; for (const w of l.wash) w.a = w.av = 0; } for (const b of belts) b.run = 0; for (const c of chutes) { c.state = 'idle'; c.t = 0; c.near = false; } }
  function drawLaundry() {
    for (const b of belts) if (close(b.y)) { const L = b.x1 - b.x0, n = Math.max(1, Math.round(L / 64)), w = L / n, f = 'belt.' + (b.run / 9 & 1), s = b.v < 0 ? -1 : 1; for (let k = 0; k < n; k++) { const x = b.x0 + k * w; if (blkAt(x + w / 2, b.y + 3)) put(f, s > 0 ? x : x + w, b.y + 6, 0, s, 1, 0, w / 64); } }       // eaten from under it, a piece of it is gone
    for (const c of chutes) { const a = c.state, go = a === 'spin' ? Math.sin(t * 60) * 1.5 : 0; put(a === 'spin' ? 'door.spin' : a === 'in' || (a === 'idle' && c.near) ? 'door.1' : 'door.0', c.x + go, c.y, 0, 1, 1, 0); put(a === 'spin' ? 'door.spin' : a === 'out' ? 'door.1' : 'door.0', c.to.x - go, c.to.y, 0, 1, 1, 0); }
    for (const l of lines) {
      if (!close((l.y0 + l.y1) / 2)) continue; for (const w of l.wash) put(w.f, l.x0 + (l.x1 - l.x0) * w.u, lineY(l, w.u) + 2, w.a, 1, 1, 0);
      const n = Math.max(2, Math.ceil(Math.hypot(l.x1 - l.x0, l.y1 - l.y0) / 40)); let x = l.x0, y = l.y0; for (let k = 1; k <= n; k++) { const u = k / n, X1 = l.x0 + (l.x1 - l.x0) * u, Y1 = lineY(l, u); put('rope', x, y, Math.atan2(Y1 - y, X1 - x), 1, 1, 0, (Math.hypot(X1 - x, Y1 - y) + 1) / 32); x = X1; y = Y1; }
      put('pegpost', l.x0, l.y0, 0, 1, 1, 0); put('pegpost', l.x1, l.y1, 0, -1, 1, 0);
    }
    for (const q of suds) put('sudspatch', q.x, q.y + 3, 0, 1, clamp(q.t * 2, 0, 1), 0, q.w / 120 * clamp((q.T - q.t) * 5 + .4, 0, 1));
  }

  // ------------------------------------------------------------------ the Kitchen Drain (round 9): noodles, surges, steep ground, what a boss can pull at
  // ropes:  a noodle hangs from (x, y), `cur` of its `len` px still there. `a`: how far it swings (radians, + = its end to the right), `av`; `s`: where on it he holds it. It is not in the grid; only he knows it.
  // surges: water that somebody lets down between y0 and y1, `w` wide, for `on` s in every `period`. It is a stream like the level's own while it runs. state: 'off', 'warn' (a second of trickle), 'on', 'tail' (its last water comes down)
  for (const q of level.ropes || []) ropes.push({ ...q, cur: q.len, a: 0, av: 0, s: 0, skip: 0 });
  for (const q of level.surges || []) surges.push({ ...q, w: q.w || 56, on: q.on || 2.5, period: q.period || 7, phase: q.phase || 0, state: 'off', t: 0, wait: 0, from: q.y0 });
  const ropeX = (q, s) => q.x + Math.sin(q.a) * s, ropeY = (q, s) => q.y + Math.cos(q.a) * s;
  function ropeNear(who) { const h = py - NOODLE.hold; for (const q of ropes) if (q.skip <= 0 && q.cur > 24 && h > q.y + 12 && py - HH < q.y + q.cur + 14 && Math.abs(who.x - ropeX(q, Math.min(q.cur, h - q.y))) < HW + NOODLE.near) return q; return null; }
  function stepRopes(dt, who) {
    for (const q of ropes) {
      if (q.skip > 0) q.skip -= dt; if (!close(q.y + q.len / 2)) continue; if (who.rope !== q && Math.abs(q.a) < .3) { const h = py - 27 - q.y; if (h > 0 && h < q.cur && Math.abs(who.x - ropeX(q, h)) < 16) q.av += who.vx * .0016 * dt * 60 / Math.max(1, h / 90); }       // he brushes past
      q.av -= Math.sin(q.a) * 900 / Math.max(80, q.cur) * dt; q.av *= Math.exp(-.7 * dt); q.a += q.av * dt; if (Math.abs(q.a) > NOODLE.max) { q.a = clamp(q.a, -NOODLE.max, NOODLE.max); q.av *= -.2; }
    }
  }
  function dropRope(who) { const q = who.rope; if (!q) return; who.rope = null; q.skip = .35; airTop = py; }
  /** on a noodle: it does the moving. False = he is not on one (any more) */
  function climb(who, dt, inp) {
    let q = who.rope; const ix = Math.sign(inp.x || 0), iy = Math.sign(inp.y || 0), fresh = inp.jump && !pJump; who.byRope = q || ropeNear(who);
    if (q && (stunT > 0 || world.state !== 'play' || q.cur <= 24)) { dropRope(who); return false; }
    if (!q) { if (!(iy < 0) || stunT > 0 || world.state !== 'play' || !(q = who.byRope)) return false; if (who.line) letGo(who, false); who.rope = q; q.s = clamp(py - NOODLE.hold - q.y, 30, q.cur); q.av += clamp(who.vx, -300, 300) / Math.max(90, q.s) * .5; q.told = q.s; coyote = buffer = 0; jumping = flung = false; ev('noodle', who.x, py - NOODLE.hold, 1); }
    else if (fresh) { dropRope(who); who.vy = -NOODLE.off; who.vx = ix * RUN * .9 + q.av * q.s * .4; jumping = true; buffer = coyote = jetT = 0; ev('letgo', who.x, py, 1); ev('jump', who.x, py, .8); return true; }
    if (ix && !spraying) who.face = ix; const s0 = q.s; q.s += iy * NOODLE.climb * dt; if (q.s < 30) q.s = Math.max(30, Math.min(s0, 30)); if (q.s > q.cur) { dropRope(who); who.vy = 40; who.vx = q.av * q.cur; ev('letgo', who.x, py, .5); return false; }       // off the end of it
    q.av += (ix * NOODLE.pump - (spraying ? aimX * kick * .4 : 0)) * dt; who.vx = who.vy = 0; who.onGround = swim = false; lift = 0; jetT = 0;
    const tx = clamp(ropeX(q, q.s), HW + 2, W - HW - 2), ty = ropeY(q, q.s) + NOODLE.hold, dx = sweepX(who.x - HW, py - HH, who.x + HW, py, tx - who.x); who.x += dx; const dy = sweepY(who.x - HW, py - HH, who.x + HW, py, ty - py); py += dy; airTop = py; goodX = who.x; goodY = py;
    if (Math.abs(who.x - tx) > 1) { q.av *= -.3; q.a = clamp(Math.asin(clamp((who.x - q.x) / Math.max(30, q.s), -1, 1)), -NOODLE.max, NOODLE.max); if (Math.abs(who.x - ropeX(q, q.s)) > 26) { dropRope(who); return false; } }       // something is in the way
    if (Math.abs(ty - (py)) > .5) { const down = ty > py; q.s = clamp(py - NOODLE.hold - q.y, 30, q.cur); if (down && (iy > 0 || ix)) { dropRope(who); who.onGround = true; return false; } }       // his feet are on the ground, or his head at the ceiling
    if (Math.abs(q.s - q.told) > 34) { q.told = q.s; ev('climb', who.x, py - NOODLE.hold, 1); } return true;
  }
  function noodleIn(x0, y0, x1, y1) { for (const q of ropes) if (q.cur > 24) for (let s = 6; s < q.cur; s += 10) { const x = ropeX(q, s), y = ropeY(q, s); if (x > x0 - 8 && x < x1 + 8 && y > y0 && y < y1) return q; } return null; }
  let noodleM = 0; /** a bite of a noodle: wherever he bites it, it gets shorter from the bottom up */
  function slurp(x0, y0, x1, y1) { const q = noodleIn(x0, y0, x1, y1); if (!q) return null; q.cur -= NOODLE.bite; if (q.cur < 30) q.cur = 0; if (!noodleM) { noodleM = matId('Food noodle'); if (noodleM < 1) noodleM = foodId('noodle'); } return { v: NOODLE.meal / richM[noodleM], m: noodleM }; }
  function drawRopes() {
    for (const q of ropes) {
      if (!(q.cur > 0) || !close(q.y + q.len / 2)) continue; const f = frameOf('noodle'), h = f ? f.h * (f.s || 1) : 48, e = frameOf('noodle.end'), eh = e ? e.h * (e.s || 1) : 44, end = Math.max(0, q.cur - eh + 6), wag = (s) => Math.sin(t * 1.7 + q.x + s * .02) * s * .012;
      const seg = (n, s0, s1, k) => { const X0 = ropeX(q, s0) + wag(s0), Y0 = ropeY(q, s0), X1 = ropeX(q, s1) + wag(s1), Y1 = ropeY(q, s1); put(n, X0, Y0, -Math.atan2(X1 - X0, Y1 - Y0), 1, 1, 0, k); };
      for (let s = 0; s < end; s += h - 3) { const k = Math.min(1, (end - s + 3) / h); if (k < .3 && s > 0) { seg('noodle', Math.max(0, end + 3 - h), end + 3, 1); break; } seg('noodle', s, s + h * k, k < 1 && s > 0 ? 1 : k); } seg('noodle.end', end, end + eh, Math.min(1, q.cur / eh));
    }
  }
  // ---- surges
  /** the ones whose water is coming down, as sources for the course of the water */
  function pouring() { const l = []; for (const q of surges) if (q.state === 'on' || q.state === 'tail') l.push({ x: q.x, y: q.from, w: q.w, end: q.y1 }); return l; }
  const surged = (who) => surges.some(q => (q.state === 'on' || q.state === 'tail') && Math.abs(who.x - q.x) < q.w / 2 + HW && py > q.from && py - HH < q.y1);
  function stepSurges(dt) {
    if (!(world.tune.streams > 0)) { for (const q of surges) q.state = 'off'; return; }
    for (const q of surges) {
      const near = close(clamp(cam.y + VIEW.h / 2, q.y0, q.y1)), u = q.now != null ? (q.now += dt) : (((t / q.period + q.phase) % 1) + 1) % 1 * q.period, st = u < SURGE.warn ? 'warn' : u < SURGE.warn + q.on ? 'on' : q.y0 + (u - SURGE.warn - q.on) * SURGE.tail < q.y1 ? 'tail' : 'off'; q.t = u; if (st === 'off' && q.now != null) q.now = null;
      if (st !== q.state) { if (st === 'warn' && near) ev('surgewarn', q.x, clamp(cam.y + 30, q.y0, q.y1), 1); if (st === 'on') { q.from = q.y0; if (near) ev('surge', q.x, clamp(cam.y + 30, q.y0, q.y1), 1); } q.state = st; courseT = 0; }
      if (st === 'tail') { const y = q.y0 + (u - SURGE.warn - q.on) * SURGE.tail; if (y - q.from > 60) { q.from = y; courseT = 0; } }
      if (st === 'warn' && near && (q.wait -= dt) <= 0) { q.wait = .09; wetDrop(q.x + (wr() - .5) * q.w * .6, q.y0 + 6, (wr() - .5) * 30, 40); }
      if (st === 'on' && near && (q.wait -= dt) <= 0) { q.wait = SURGE.wash; rinse(q); }
    }
  }
  /** it takes a layer of poop off whatever it falls on */
  function rinse(q) {
    const a = Math.max(0, (q.x - q.w / 2 - 4) / CELL | 0), b = Math.min(GW, Math.ceil((q.x + q.w / 2 + 4) / CELL)), r0 = Math.max(0, q.y0 / CELL | 0), r1 = Math.min(GH, q.y1 / CELL | 0); let lo = 1e9, hi = 0;
    for (let c = a; c < b; c++) { let r = r0; while (r < r1 && !occ[r * GW + c]) r++; if (r >= r1) continue; const i = r * GW + c; if (mat[i] < MAT.SET) continue; const m = mat[i]; burnt += amt[i] / 255; inFall[i] = 0; setAmt(i, 0); lo = Math.min(lo, r); hi = Math.max(hi, r); if (parts.n < MAXP - 400 && wr() < .2) { spawn(c * CELL + 2, r * CELL - 2, (c * CELL < q.x ? -1 : 1) * (80 + 120 * wr()), -90 * wr(), 2, m, .4); burnt -= 2; } }
    if (hi) addCheck(a * CELL - 8, lo * CELL - 28, b * CELL + 8, hi * CELL + 8);
  }
  // ---- steep ground
  /** which way he slides (-1, 1), 0 where he can stand: what he stands on says how steep is too steep. It has to go on in one direction under all of him: a step, a lip or the bottom of a bowl is no slope */
  function tilt(who) {
    const r = (py + 2) / CELL | 0; if (r >= GH) return 0; let lim = 0, n = 0, k = 0; for (let c = Math.max(0, (who.x - HW + 2) / CELL | 0); c < Math.min(GW, (who.x + HW) / CELL); c++) for (let q = r; q < Math.min(GH, r + 5); q++) { const i = q * GW + c; if (!occ[i]) continue; n++; if (mat[i] < MAT.SET && steepM[mat[i]]) { k++; lim = Math.max(lim, steepM[mat[i]]); } break; } if (k * 2 <= n || !lim) return 0;
    const top = (x) => { let q = Math.max(0, (py - 34) / CELL | 0); const end = Math.min(GH, (py + 38) / CELL | 0), c = clamp(x / CELL | 0, 0, GW - 1); if (occ[q * GW + c]) return -1; while (q < end && !occ[q * GW + c]) q++; return q < end ? q : -1; }, h = [-28, -10, 10, 28].map(d => top(who.x + d)); if (h.includes(-1)) return 0;
    const d = h[3] - h[0], s = Math.sign(d); if (Math.abs(d) * CELL <= 56 * lim) return 0; let steps = 0; for (let j = 1; j < 4; j++) { const e = (h[j] - h[j - 1]) * s; if (e < 0) return 0; if (e > 0) steps++; } return steps > 1 ? s : 0;
  }
  // ------------------------------------------------------------------ the Bathroom (round 9): THE FLUSH
  // level.flush = { period, warn, dur, drop }. `t` runs from flush to flush; state: 'off', 'warn', 'on'. It is off in the boss's room and for good once the boss is beaten.
  // torrents: what the renderer draws, { x0, x1, top, bottom, strength }. The list stays the same one; whoever pours puts his own sheet in and takes it out again
  const flush = level.flush ? { period: 38, warn: 3, dur: 3.2, drop: 420, ...level.flush, state: 'off', t: 0, left: 0, safe: true, n: 0 } : null, sheet = { x0: 0, x1: W, top: 0, bottom: 0, strength: 0 };
  /** is there clay over every bit of his width, within 150 px of the head of somebody whose feet are at y? His own poop is a roof once it has set (the renderer keeps it dry there, too): what still flies or drips is chunks and not in the grid, and a piece that has been cut loose is about to fall */
  function covered(x, y, hw = HW, tall = HH) {
    const r1 = Math.min(GH - 1, (y - tall - 1) / CELL | 0), r0 = Math.max(0, (y - tall - FLUSH.cover) / CELL | 0);
    for (let c = Math.max(0, (x - hw + 1) / CELL | 0), c1 = Math.min(GW - 1, (x + hw - 1) / CELL | 0); c <= c1; c++) { let ok = false; for (let r = r1; r >= r0 && !ok; r--) { const i = r * GW + c; ok = !!occ[i] && (mat[i] < MAT.SET || !inFall[i]); } if (!ok) return false; } return true;
  }
  /** which way the water goes from the ground at (x, y): to the nearer edge that something hw wide on each side can go over, 0 in a basin. no: a way that did not work */
  function brink(x, y, hw, no) {
    const top = (cx, yy) => { let b = -1; for (let q = -hw + 2; q <= hw - 2; q += 4) { const c = (cx + q) / CELL | 0; if (c < 0 || c >= GW) return -2; for (let r = Math.max(0, (yy - 10) / CELL | 0); r < Math.min(GH, (yy + 26) / CELL); r++) if (occ[r * GW + c]) { if (b < 0 || r * CELL < b) b = r * CELL; break; } } return b; };
    const go = [y, y]; for (let k = 4; k < 900; k += 4) for (let j = 0; j < 2; j++) { const s = j ? -1 : 1; if (go[j] < 0 || s === no) continue; const g = top(x + s * k, go[j]); if (g === -1) return s; go[j] = g === -2 || g < go[j] - 8 ? -1 : g; } return 0;
  }
  /** no flush now: a boss is fought, or he is in its room, or it is beaten */
  const dry0 = () => B && (B.awake || B.state === 'out' || py < AR.y1);
  function endFlush(say) { const k = torrents.indexOf(sheet); if (k >= 0) torrents.splice(k, 1); hero.washed = null; if (flush.state === 'on' && say) ev('flushend', hero.x, cam.y + 40, 1); flush.state = 'off'; flush.left = 0; flush.safe = true; }
  function stepFlush(dt, who) {
    const F = flush; if (world.state !== 'play' && F.state !== 'on') return; if (dry0()) { if (F.state !== 'off') endFlush(true); F.t = Math.min(F.t, F.period - F.warn - 8); return; } F.t += dt;
    const say = (type, dur) => { ev(type, who.x, cam.y + 40, 1); events[events.length - 1].dur = dur; };
    if (F.state === 'off' && F.t >= F.period - F.warn && F.t < F.period) { F.state = 'warn'; say('flushwarn', F.period - F.t); }
    if (F.state === 'warn') { F.left = F.period - F.t; F.safe = covered(who.x, py); cam.shake = Math.max(cam.shake, 1.6); if (F.t >= F.period) { F.state = 'on'; F.t = 0; F.n++; F.y0 = Math.max(AR && B ? AR.y1 : 0, cam.y - 40); F.from = null; F.done = false; sheet.top = AR && B ? (LOW + slabN) * CELL : 0; torrents.push(sheet); say('flush', F.dur); } }
    if (F.state !== 'on') { who.washed = null; return; }
    F.left = F.dur - F.t; if (F.left <= 0) { endFlush(true); return; }
    sheet.bottom = clamp(F.y0 + F.t * FLUSH.lead, sheet.top, H); sheet.strength = clamp(Math.min(F.t / .3, F.left / .4), 0, 1); const front = sheet.bottom; cam.shake = Math.max(cam.shake, .8);
    // him
    F.safe = covered(who.x, py); const hit = world.state === 'play' && !debug.god && !who.chute && !F.safe && !F.done && py - HH < front && !wasIn; let w = who.washed;
    if (!hit) who.washed = w = null;
    else {
      if (!w) { unride(false); dropRope(who); if (who.line) letGo(who, false); who.thrown = false; if (F.from == null) { F.from = py; ev('washed', who.x, py, 1); } w = who.washed = { dir: 0, look: 0, x: who.x, still: 0, no: 0 }; if (who.vy < 0) who.vy = 0; }
      if (py - F.from >= F.drop) { F.done = true; who.washed = null; }
      else if (who.onGround) { if (w.dir && Math.abs(who.x - w.x) < .5) { if ((w.still += dt) > .25) { w.still = 0; w.no = w.no && w.no !== w.dir ? 2 : w.dir; w.look = 0; } } else w.still = 0; if ((w.look -= dt) <= 0) { w.look = .15; w.dir = w.no === 2 ? 0 : brink(who.x, py, HW, w.no); } const ix = Math.sign(INP.x || 0); if (ix && stunT <= 0) for (let k = 8; k <= FLUSH.grab; k += 8) { if (!heroFree(who.x + ix * k, py - STEP)) break; if (covered(who.x + ix * k, py)) { w.dir = ix; w.look = 0; break; } } } else w.look = 0;       // a roof within reach the way he runs: he gets there
      w.x = who.x;
    }
    // everybody else, and what is loose
    for (const e of foes) {
      if (e.dead >= 0 || !close(e.y) || e.y - 30 > front || covered(e.x, e.y + (e.K.fly ? BUB_R : 0), 16, 36)) continue;
      if (e.K.fly) { e.daze = .3; e.vx *= Math.exp(-3 * dt); e.vy = toward(e.vy, FLUSH.fall, 1500 * dt); } else if (e.K.hops ? !e.air : floorAt(e.x, e.y) >= 0) { if (!((e.wash = (e.wash || 0) - dt) > 0)) { e.wash = .25; e.washDir = brink(e.x, e.y, 18, 0); } if (e.K.hops) { e.hop = Math.max(e.hop || 0, .3); if (e.washDir) { e.air = true; e.vx = e.washDir * 230; e.vy = -70; } } else if (e.washDir) e.push = clamp(e.push + e.washDir * 1600 * dt, -230, 230); }
    }
    for (let i = 0; i < parts.n; i++) if (ST[i] !== 2 && VY[i] < 420 && Y[i] < front && close(Y[i]) && !covered(X[i], Y[i] + 2, 3, 6)) { VY[i] = Math.min(420, VY[i] + 2600 * dt); if (TN[i]) IY[i] = Math.min(420, IY[i] + 2600 * dt); }
    for (const b of lifts) if (!b.pop && b.y < front && b !== ride && !covered(b.x, b.y, 16, 20)) popLift(b);
    for (const q of shots) if (q.y < front && !covered(q.x, q.y, 6, 12)) q.vy = Math.min(420, q.vy + 2600 * dt);
  }
  /** until the renderer draws world.torrents itself (it says so with world.drawsTorrents = true): tiles */
  function drawTorrents() {
    if (world.drawsTorrents) return; const f = 'torrent.' + (t * 10 & 1), o = t * 900 % 256;
    for (const q of torrents) for (let y = Math.max(q.top, Math.floor((cam.y - o) / 256) * 256 + o); y < Math.min(q.bottom, cam.y + VIEW.h); y += 256) for (let x = Math.max(q.x0, Math.floor(cam.x / 256) * 256); x < Math.min(q.x1, cam.x + VIEW.w); x += 256) put(f, x, y, 0, 1, .5 * q.strength, 0);
  }
  /** the last stage: the boss is down and the friend is free */
  function stepFinale() {
    if (world0.saved || !B || B.state !== 'out') return; if (pal && pal.state === 'jar') { if (world.state !== 'won') return; pal.state = 'crack'; pal.t = 0; ev('friendfree', pal.jx, pal.jy - 60, 1); } world0.saved = true; ev('finale', hero.x, py - 30, 1);
  }
  function resetFlush() { torrents.length = 0; hero.washed = null; world0.saved = false; if (flush) Object.assign(flush, { state: 'off', t: Math.min(0, flush.period - FLUSH.first), left: 0, safe: true, n: 0, from: null, done: false }); }
  const world0 = { saved: false };

  // ---- for a boss that draws breath
  /** everything loose within `reach` of m = { x, y } goes toward it, him too: v = { ground, air, water: px/s for him, loose: px/s2 for clay, food: px/s2 for thrown things }. What gets within `m.r` of it is gone. Returns how many chunks and things it has swallowed */
  function inhale(m, v, reach, dt, who = hero) {
    const far = (d) => clamp(1.5 - d / reach, 0, 1), R0 = m.r || 46; let n = 0;
    if (world.state === 'play' && !debug.god && !who.rope) { const dx = m.x - who.x, w = (wasIn ? v.water : who.onGround ? v.ground : v.air) || 0; if (Math.abs(dx) > 4 && w) who.x += sweepX(who.x - HW, py - HH, who.x + HW, py, Math.sign(dx) * Math.min(Math.abs(dx), w * far(Math.abs(dx)) * dt)); }
    if (v.loose) for (let i = 0; i < parts.n; i++) { const dx = m.x - X[i], dy = m.y - Y[i], d = Math.hypot(dx, dy) || 1; if (d > reach * .7) continue; if (d < R0 && !ST[i] && shot[i] <= 0) { GO[i] = 1; burnt += VOL * R[i] * R[i]; n++; continue; } const k = (shot[i] > 0 || ST[i] ? .1 : 1) * v.loose * far(d) * dt / d; VX[i] += dx * k; VY[i] += dy * k; }
    if (v.food) for (const s of shots) { const dx = m.x - s.x, dy = m.y - s.y, d = Math.hypot(dx, dy) || 1; if (d < R0 + 14 && s.t > .5) { s.t = 99; n++; } else if (d < reach * .6 && s.kind === 'toss') { s.vx += dx / d * v.food * far(d) * dt; s.vy += dy / d * v.food * .7 * far(d) * dt; } } return n;
  }
  function resetDrain() { hero.rope = hero.byRope = null; hero.slide = 0; for (const q of ropes) { q.cur = q.len; q.a = q.av = q.s = q.skip = 0; } for (const q of surges) { q.state = 'off'; q.t = q.wait = 0; q.now = null; q.from = q.y0; } }

  // ---- a lump of clinker in the ground is a meal
  let coalId = 0; const coalOf = () => coalId ||= Math.max(0, mats.findIndex(m => m && /^Food coal/i.test(m.name || ''))) || Math.max(0, mats.findIndex(m => m && /^Coal/i.test(m.name || ''))) || softId;
  const mealM2 = {}; /** the material of what a fallen thing is, for his gut */ function mealOf(k) { if (mealM2[k]) return mealM2[k]; for (const re of SPIKES[k].of) { const m = mats.findIndex(q => q && !q.inedible && re.test(q.name || '')); if (m > 0) return mealM2[k] = m; } return mealM2[k] = goos[0]; }
  const lumpIn = (x0, y0, x1, y1) => falls.find(f => f.stuck > 0 && SPIKES[f.kind] && SPIKES[f.kind].meal && f.x + 18 > x0 && f.x - 18 < x1 && f.y > y0 && f.y - 44 < y1);
  function clinkerIn(x0, y0, x1, y1) { const f = lumpIn(x0, y0, x1, y1); if (!f) return null; falls.splice(falls.indexOf(f), 1); const m = SPIKES[f.kind].of ? mealOf(f.kind) : coalOf(); return { v: COAL_MEAL / richM[m], m }; }

  // ------------------------------------------------------------------ the friend it was holding
  // In a jar on the top ledge. When the boss is down and he is there to see it (or half a minute later) the jar cracks, the friend hops out, cheers, and is gone up the pipe before him. Only for show
  const pal = level.friend && level.friend.kind ? { kind: level.friend.kind, x: level.friend.x, y: level.friend.y, jx: level.friend.x, jy: level.friend.y, state: 'jar', t: 0, dir: 1, rot: 0, alpha: 1 } : null; const CHEER = 2, CLIMB = .75;
  function stepPal(dt) {
    const p = pal, X0 = level.exit; p.t += dt; if (p.state === 'jar') { p.dir = hero.x < p.x ? -1 : 1; if (B && B.state !== 'out' || !B) { p.t = 0; return; } const sight = Math.abs(p.jy - 60 - cam.y - VIEW.h / 2) < VIEW.h / 2 - 70 && Math.abs(p.jx - cam.x - VIEW.w / 2) < VIEW.w / 2 - 40; if ((sight && p.t > 1) || p.t > 30) { p.state = 'crack'; p.t = 0; ev('friendfree', p.jx, p.jy - 60, 1); } return; }
    const side = X0.x < p.jx ? -1 : 1, x1 = p.jx - side * 48;       // he cheers on the near side of the jar, where the hearts and the gut at the top of the picture do not hide him
    if (p.state === 'crack') { const u = clamp((p.t - .25) / .45, 0, 1); p.dir = side; p.x = p.jx + (x1 - p.jx) * u; p.y = p.jy - 190 * u * (1 - u); if (u >= 1) { p.state = 'cheer'; p.t = 0; p.x = x1; p.y = p.jy; } }
    else if (p.state === 'cheer') { p.dir = hero.x < p.x ? -1 : 1; p.y = p.jy - Math.abs(Math.sin(p.t * 7.5)) * 26; if (p.t > CHEER) { p.state = 'hop'; p.t = 0; p.y = p.jy; } }
    else if (p.state === 'hop') { const u = clamp(p.t / CLIMB, 0, 1); p.dir = side; p.x = x1 + (X0.x - x1) * u; p.y = p.jy + (X0.y + 20 - p.jy) * u - 200 * u * (1 - u); p.alpha = clamp((1 - u) * 5, 0, 1); if (u >= 1) { p.state = 'gone'; p.alpha = 0; } }
  }
  const JAR = stage.props && stage.props.jar || 'jar', JAR1 = JAR === 'jar' ? 'jar.broken' : JAR + '.open';       // what it was held in, whole and open
  function drawPal() {
    const p = pal, n = 'friend.' + p.kind + '.', free = p.state !== 'jar'; if (free) put(art(JAR1), p.jx, p.jy, 0, 1, clamp(p.state === 'gone' ? 1 - (p.t - CLIMB) : 1, .0, 1), p.state === 'crack' ? clamp(.5 - p.t * 2, 0, 1) : 0);
    if (p.state !== 'gone') put(n + (p.state === 'jar' ? 'sad' : p.state === 'cheer' ? 'cheer' : 'hop'), p.x, p.y - (free ? 0 : 10), !free ? Math.sin(t * 1.3) * .03 : 0, p.dir, p.alpha, 0); if (!free) put(art(JAR), p.jx + (B && B.state === 'out' ? Math.sin(t * 50) * 1.5 : 0), p.jy, 0, 1, 1, 0);
  }

  // ------------------------------------------------------------------ hearts, flags, the end
  function strike(v, dir, e) {
    if (safeT > 0 || debug.god || world.state !== 'play') return;
    if (e) { e.back = 1.2; if (e.K.fly) { e.back = 1.8; e.mem = 0; e.look = 2.5; } } if (ride && ride.q.lifts > 1 && !ride.hit) { ride.hit = true; safeT = SAFE; lose(v); return; }      // a big bubble holds the first time: it costs him the heart, not the whole way up
    unride(false); hero.line = hero.rope = null; hero.thrown = flung = false; safeT = SAFE; stunT = STUN; hero.vx = dir * 210; hero.vy = -250; hero.onGround = jumping = swim = false; coyote = 0;
    lose(v);
  }
  function lose(v) {
    if (debug.god || world.state !== 'play') return; setAuto(false);
    hero.hearts = Math.max(PG ? .5 : 0, hero.hearts - v); healT = 2.5; hurtT = .4; flashT = .25; ev('hurt', hero.x, py - 30, v);
    if (hero.hearts <= 0) { world.state = 'dead'; deadT = 0; stats.deaths++; ev('die', hero.x, py - 30, 1); }
  }
  // ---- the playground: a gut that fills by itself, enemies that keep coming, nothing that can end it
  const GUESTS = (() => { const l = Object.keys(stage.foes && stage.foes.mix || {}).filter(k => kindOf(k).move !== 'drip'); return !l.length || l.includes('soap') ? ['soap', 'duck', 'bubble', 'sponge'] : l; })();
  const PG = !!level.playground, PLAY_FOOD = mats.map((m, k) => m && /^Food/.test(m.name || '') ? k : 0).filter(Boolean); let healT = 0, fillT = 0, guestT = 0, guestN = 0, tidyT = 0;
  function stepPlay(dt) {
    if (world.state !== 'play') return; if ((healT -= dt) <= 0 && hero.hearts < HEARTS) { hero.hearts = Math.min(HEARTS, hero.hearts + .5); healT = .35; }
    if (gutN >= GUT) fillT = 0; else if ((fillT += dt * 3) >= 1) { fillT -= 1; hero.gut[gutN++] = PLAY_FOOD.length ? PLAY_FOOD[(t / 1.5 | 0) % PLAY_FOOD.length] : softId; }
    const T = world.tune, cap = Math.round(8 * Math.max(0, T.enemyCount)); let n = 0; for (const e of foes) if (e.dead < 0) n++;
    if ((guestT -= dt) <= 0 && n < cap) {
      guestT = 2; const S = (level.spawns || []).filter(s => Math.hypot(s.x - hero.x, s.y - py) > 170 && !blkAt(s.x, s.y - 20)), s = S[rnd() * S.length | 0]; if (!s) { guestT = .3; return; }
      const kind = GUESTS[guestN++ % GUESTS.length], e = newFoe(kind, s.x, s.y - (kindOf(kind).fly ? 60 : 2), guestN), u = rnd(); e.guest = true; e.dir = s.x < hero.x ? 1 : -1; e.proof = u < T.proof; e.helm = !e.proof && u < T.proof + T.armoured; e.thrower = !!e.K.throws && rnd() < T.throwers; e.lobT = 1.5; if (kind === 'duck') soil(e, T.poopers * 1.5); foes.push(e);
    }
    if ((tidyT -= dt) <= 0) {                     // what he has fired would fill the room in ten minutes: over a tenth of it, the tops of the heaps away from him crumble
      tidyT = .5; let m = 0; for (let i = 0; i < N; i++) if (mat[i] >= MAT.SET || (loose[i] && amt[i])) m++;
      for (let k = 0; m > N * .1 && k < 60; k++) { const c = rnd() * GW | 0; if (Math.abs(c * CELL - hero.x) < 160) continue; let r = 4; while (r < GH && !(occ[r * GW + c] && loose[r * GW + c])) r++; for (let q = 0; q < 3 && r < GH; q++, r++) { const i = r * GW + c; if (loose[i] && amt[i]) { burnt += amt[i] / 255; inFall[i] = 0; setAmt(i, 0); addCheck(c * CELL, r * CELL - 4, c * CELL + 4, r * CELL + 4); } } }
    }
  }
  function stepGame(dt) {
    safeT -= dt; stunT -= dt; hurtT -= dt; flashT -= dt; dripT -= dt; fullT -= dt;
    for (let i = 0; i < ripples.n; i++) ripples.age[i] += dt; while (ripples.n && ripples.age[0] > 2.5) dropRipple();
    if (world.state === 'dead') {
      if ((deadT += dt) < DEAD_T) return;
      if (world.hard) { const d = stats.deaths; reset(); stats.deaths = d; ev('respawn', hero.x, hero.y, 1); return; }     // the count of deaths survives, nothing else does
      for (const e of foes) if (e.dead < 0 && !e.K.stays && Math.hypot(e.x - flagX(), e.y - flagY()) < BUB_SEE) { e.x = e.hx; e.y = e.hy; e.vx = e.vy = 0; e.air = false; e.hop = 1; }      // nobody waits for him at the flag
      place(flagX(), flagY()); hero.hearts = HEARTS; safeT = SAFE; burn = stunT = hurtT = hero.glue = 0; under = 0; goodX = hero.x; goodY = py; world.state = 'play'; falls.length = shots.length = bursts.length = 0; dropT = 3; if (boss) boss.mercy(); snapCam(); ev('respawn', hero.x, py, 1); return;
    }
    if (world.state !== 'play') return;
    const q = poolAt(hero.x, py), hurt = q && py - q.y0 > 6 ? liquid(q).hurt : 0;
    if (hurt && safeT <= 0) { burn += hurt * dt; if (burn >= .5 - 1e-9) { burn -= .5; lose(.5); } } else burn = Math.max(0, burn - dt * .5);
    if (world.state !== 'play') return;
    for (let k = 0; k < flags.length; k++) {
      const f = flags[k]; if (k > world.checkpoint && f.reach && hero.onGround && Math.abs(hero.x - f.x) < f.reach && Math.abs(py - f.y) < 72) { world.checkpoint = k; f.on = true; ev('flag', f.x, f.y - 50, 1); }      // from the ledge before its alcove: it is his, but his hearts he gets only at the flag
      if (Math.abs(hero.x - f.x) > HW + 24 || py < f.y - 80 || py - HH > f.y) continue;
      if (k > world.checkpoint || hero.hearts < HEARTS) { if (k > world.checkpoint) world.checkpoint = k; f.on = true; hero.hearts = HEARTS; ev('flag', f.x, f.y - 50, 1); }     // an older flag heals, but never moves him back down
    }
    for (const p of picks) if (p.vy != null) { p.vy += 900 * dt; p.x = clamp(p.x + p.vx * dt, 60, W - 60); if (blkAt(p.x, p.y + 24 + p.vy * dt)) { p.vx *= .6; p.vy = p.vy > 160 ? p.vy * -.4 : 0; } else p.y += p.vy * dt; }       // loot
    for (const p of picks) if (!p.gone && !(p.vy < 0) && (p.kind === 'powerup' || hero.hearts < HEARTS) && Math.abs(hero.x - p.x) < HW + 20 && p.y > py - HH - 22 && p.y < py + 14) {
      if (p.kind === 'powerup') { p.gone = true; gain(p.id); events.push({ type: 'powerup', id: p.id, x: p.x, y: p.y, v: 1 }); continue; }
      p.gone = true; hero.hearts = Math.min(HEARTS, hero.hearts + 1); ev('heart', p.x, p.y, 1); }
    const X0 = level.exit, ex = X0.x - clamp(X0.x, hero.x - HW, hero.x + HW), ey = X0.y - clamp(X0.y, py - HH, py);
    if (!shut && ex * ex + ey * ey < X0.r * X0.r) { world.state = 'won'; wonT = 0; hero.vx = hero.vy = 0; ev('win', X0.x, X0.y, 1); if (stage.last) events[events.length - 1].last = true; }
  }

  // ------------------------------------------------------------------ the library
  /** a new power-up: into the library and the first empty slot */
  function gain(id) {
    if (!POWERUPS[id] || world.library.includes(id)) return; world.library.push(id);
    // a new power-up loads itself into the RIGHT-button cannon only (first empty slot): the left one stays whatever he built with,
    // so picking up a chili or a lemon never quietly ruins the cannon he climbs on. With the right one full it waits in the library.
    const c = world.cannons[1]; for (let k = 0; k < 3; k++) if (!c[k]) { c[k] = id; return; }
  }
  /** put an owned power-up (or null) in a slot; it leaves the slot it was in. True if anything changed */
  function equip(c, slot, id) {
    const q = world.cannons[c]; id = id || null; if (!q || !(slot >= 0 && slot < 3) || (id && !world.library.includes(id)) || q[slot] === id) return false;
    if (id) for (const o of world.cannons) for (let k = 0; k < 3; k++) if (o[k] === id) o[k] = null;
    q[slot] = id; return true;
  }
  let loadout = START;                            // what restart() gives back: START, or what he brought from the last level
  function outfit(o) { world.library.length = 0; world.library.push(...level.playground ? Object.keys(POWERUPS) : o.library); o.cannons.forEach((q, c) => { for (let k = 0; k < 3; k++) world.cannons[c][k] = q[k] || null; }); }
  function carry(o) { loadout = { library: [...o.library], cannons: o.cannons.map(c => [...c]) }; outfit(loadout); }

  // ------------------------------------------------------------------ the camera
  // It holds still through a jump and eases to each new footing, with the hero low in the picture so that the way up shows.
  // While the monkey is awake it stands on the floor of his room, and rises only when the hero's head comes near the top, and then only as far as it must.
  // Upright (VIEW.upright) the hero is nearer the middle, because the bottom of the glass belongs to the thumbs, and the view pans sideways with him.
  /** how far the view may show below the level: upright a bit over a quarter of it, so that he is clear of the thumbs on the lowest floor too */
  const below0 = () => VIEW.upright ? Math.round(.28 * VIEW.h) : 0, low = () => H - VIEW.h + below0();
  function camGoal(y) {
    const h = VIEW.h, up = VIEW.upright, c0 = y - h * (up ? .55 : .62); if (!B || y > AR.floor + 1) return clamp(c0, 0, low());
    return clamp(B.awake ? Math.min(AR.floor + (up ? h * .3 : 50) - h, y - HH - 110) : Math.min(c0, AR.floor + (up ? h * .3 : 64) - h), 0, low());
  }
  const inRoom = () => B && B.state !== 'out' && py <= AR.floor + 1;
  /** sideways: he is in the middle, but for the lean: a little ahead of him, or in the monkey's room half way to the monkey (a third of the view at most) */
  const leanGoal = () => inRoom() ? clamp((B.x - hero.x) * .5, -VIEW.w / 3, VIEW.w / 3) : camSide * 60;
  const camGoalX = (x) => clamp(x - VIEW.w / 2 + camLean, 0, VW - VIEW.w);
  let camSide = 0, camLean = 0, camTurn = 0, camHold = 0;      // the side he looks to, and what it takes to change that: 48 px on foot, or .6 s of work on the other side
  const riseGoal = () => { const room = B && py <= AR.floor + 1; return camGoal(room && B.awake ? camRef : room ? Math.min(AR.floor, camRef + camLook) : camRef + camLook); };
  const holdHero = () => { const h = VIEW.h, fight = B && B.awake && py <= AR.floor + 1; cam.y = clamp(clamp(cam.y, py - (VIEW.upright ? h * .8 : h - 40), py - HH - (fight ? 40 : 60)), 0, low()); cam.x = clamp(clamp(cam.x, hero.x - VIEW.w + 60, hero.x - 60), 0, VW - VIEW.w); };
  function snapCam() { pan.x = pan.y = pan.ax = pan.ay = 0; camRef = py; camLook = climbT = peekT = camSide = camHold = 0; camTurn = hero.x; camLean = inRoom() ? leanGoal() : 0; cam.y = camGoal(py); cam.x = camGoalX(hero.x); }
  /** the view has changed shape: the camera goes to where it now belongs */
  function resize() {
    pan.x = pan.y = pan.ax = pan.ay = 0; camLean = leanGoal(); if (world.state === 'dead') { cam.y = clamp(riseGoal(), 0, low()); cam.x = camGoalX(hero.x); } else { cam.y = riseGoal(); cam.x = camGoalX(hero.x); holdHero(); }
    wasTop = NaN; courseT = 0; buildSprites();
  }
  // Looking about (2026-12-26, the owner on a phone: "if i drag on the top of the screen i can pan the camera"): inp.look = { x, y } level px, or null.
  // The camera's own life goes on underneath as if nobody looked; the look is laid on top and comes off again by itself when the finger lifts.
  const pan = { x: 0, y: 0, ax: 0, ay: 0 };       // where the look is now, and how much of it is in cam at this moment
  function stepCam(dt, ix, iy, busy, aim, look) {
    cam.x -= pan.ax; cam.y -= pan.ay; stepCam0(dt, ix, iy, busy, aim);
    const gx = look ? clamp(look.x, -VIEW.w * .9, VIEW.w * .9) : 0, gy = look ? clamp(look.y, -VIEW.h * .6, VIEW.h * .6) : 0, k = 1 - Math.exp(-dt * (look ? 30 : 7));
    pan.x += (gx - pan.x) * k; pan.y += (gy - pan.y) * k; if (!look && Math.abs(pan.x) + Math.abs(pan.y) < .3) pan.x = pan.y = 0;
    const x = clamp(cam.x + pan.x, 0, VW - VIEW.w), y = clamp(cam.y + pan.y, 0, low()); pan.ax = x - cam.x; pan.ay = y - cam.y; cam.x = x; cam.y = y;
  }
  function stepCam0(dt, ix, iy, busy, aim) {
    let k = 4.5;
    if (world.state === 'dead') { if (!world.hard && deadT > .55) { const q = 1 - Math.exp(-dt * 8); cam.y += (camGoal(flagY()) - cam.y) * q; camLean -= camLean * q; cam.x += (camGoalX(flagX()) - cam.x) * q; } return; }
    const old = camRef; camRef = hero.onGround || swim ? py : clamp(camRef, py, py + 110);
    climbT = camRef < old - .5 ? 1.5 : climbT - dt;
    peekT = iy && !ix && !busy && hero.onGround ? peekT + dt : 0;
    const fall = !hero.onGround && hero.vy > 350, look = peekT > .35 ? iy * 130 : fall ? 90 : climbT > 0 ? -45 : 0; if (fall) k = 9;
    camLook += (look - camLook) * (1 - Math.exp(-dt * 3));
    cam.y += (riseGoal() - cam.y) * (1 - Math.exp(-dt * k));
    const f = hero.face; if (f === camSide) { camTurn = hero.x; camHold = 0; }
    else { if ((hero.x - camTurn) * f < 0) camTurn = hero.x; camHold = busy && (!aim || Math.abs(aim.x - hero.x) > 130) ? camHold + dt : 0; if (Math.abs(hero.x - camTurn) > 48 || camHold > .6) camSide = f; }
    camLean += (leanGoal() - camLean) * (1 - Math.exp(-dt * 2.5));
    cam.x += (camGoalX(hero.x + hero.vx / 12) - cam.x) * (1 - Math.exp(-dt * 12));       // hero.vx / 12: what it would trail behind him at a run
    holdHero();
  }

  // ------------------------------------------------------------------ what the renderer draws
  function put(frame, x, y, rot, flip, alpha, flash, scale = 1) {
    if (sprites.n >= SM || Math.abs(y - cam.y - VIEW.h / 2) > VIEW.h / 2 + 430 || Math.abs(x - cam.x - VIEW.w / 2) > VIEW.w / 2 + 430) return;
    const i = sprites.n++; sprites.frame[i] = frame; sprites.x[i] = x; sprites.y[i] = y; sprites.rot[i] = rot; sprites.flip[i] = flip; sprites.alpha[i] = alpha; sprites.flash[i] = flash; sprites.scale[i] = scale;
  }
  const GEAR = { 'soap.0': [3, -30, -20], 'soap.1': [2, -33, -20], 'sponge.0': [2, -33, -20], 'sponge.1': [-1, -50, -28], 'duck.0': [9, -48, -29], 'duck.1': [4, -50, -29], 'bubble.0': [1, -13, 0] };       // where the helmet sits (x, y) and the middle of the shield (y)
  /** back to front. rot is clockwise on the screen (y down), as in the engine test */
  function buildSprites() {
    sprites.n = cords.n = 0; const two = t * 5 | 0;
    put(shut ? 'exit.shut' : 'exit', level.exit.x, level.exit.y, 0, 1, 1, 0);
    for (const f of flags) put(f.on ? 'flag.on' : 'flag.off', f.x, f.y, 0, 1, 1, 0);
    for (const q of taps) if (!q.gone) put('tap', q.x, q.y, 0, 1, 1, 0);
    for (const q of level.streams || []) put(SPOUT, q.x, q.y, 0, 1, 1, 0); for (const q of surges) put(SPOUT, q.x, q.y0, q.state === 'warn' ? Math.sin(t * 50) * .04 : 0, 1, 1, 0);
    if (steam.length || valves.length) drawWorks(); if (lines.length || belts.length || chutes.length || suds.length) drawLaundry(); if (ropes.length) drawRopes();
    if (pal) drawPal();
    if (boss) boss.draw();
    for (const b of lifts) { const own = baked('lift.0'), pp = b.pop > 0, u = Math.sin(b.t * 5 + b.ph) * .04; put(art(pp ? 'lift.pop' : 'lift.' + (b.t * 3 & 1)), b.x, b.y, u, 1, pp ? clamp((.3 - b.pop) * 5, 0, 1) : own ? 1 : .6, 0, b.r / LIFT_R * (own ? 1 : 1.9) * (ride === b ? 1.04 : 1)); }
    for (const p of picks) if (!p.gone) put(p.kind === 'powerup' ? 'pu.' + p.id : p.kind, p.x, p.y + Math.sin(t * 3 + p.x) * 3, 0, 1, 1, 0);
    const dp = frameOf('dpoop.0') ? 1 : 0;
    for (const e of foes) {
      if (e.load > 0 && !e.dirty) put(art(TOSS), e.x, e.y - 60 - Math.sin(Math.min(1, (LOB_TELL - e.load) * 6) * 1.57) * 6, Math.sin(t * 30) * .08, e.dir, clamp((LOB_TELL - e.load) * 8, .2, 1), 0);
      let f = e.K.art + '.0', gx = 0, gy = 0, gr = 0, g0 = f;
      if (!e.K.fly) {
        const leg = !e.K.hops ? e.turn > 0 || e.glue > 0 ? 0 : t * 7 & 1 : e.air ? 1 : 0; f = e.kind + '.' + leg; g0 = e.K.art + '.' + leg;
        const own = e.dirty && frameOf('dduck.0'); if (own) { f = 'd' + f; if (e.load > 0) f = e.load > DUMP_PUSH ? 'dduck.aim' : 'dduck.push'; if (!frameOf(f)) f = 'dduck.0'; }
        const u = e.dirty && e.load > 0 ? Math.sin(t * 75) * (e.load > DUMP_PUSH ? .5 : 1.6) : 0;      // it strains
        if (e.dead >= 0) { if (e.dead < 1.1) put(art((own && frameOf('dduck.flat') ? 'dduck' : e.kind) + '.flat'), e.x, e.y, 0, e.dir, clamp((1.1 - e.dead) * 3, 0, 1), clamp(1 - e.dead * 6, 0, 1)); }
        else if (e.slip > 0) { const a = Math.min(1, (SLIP_T - e.slip) * 6, e.slip * 6); gx = -e.dir * 14 * a; gy = -16 * a; gr = e.dir * -1.5 * a + Math.sin(t * 9) * .06 * a; put(art(f), e.x + gx, e.y + gy, gr, e.dir, 1, clamp(e.flash * 4, 0, 1)); }       // over on its back
        else put(art(f), e.x + u, e.y, !own && e.dirty && e.load > 0 ? e.dir * .3 : 0, e.dir, 1, clamp(e.flash * 4, 0, 1));
        if (e.dirty && e.dead < 0) put('pu.' + e.dirty, e.x + gx, e.y - 74 + Math.sin(t * 4 + e.ph) * 3, e.load > 0 ? Math.sin(t * 30) * .25 : 0, 1, 1, 0, e.load > 0 ? .72 : .5);       // what it carries; it grows when it is coming
      }
      else if (e.dead < 0) put(art(e.kind + '.' + (two + (e.ph | 0) >> 1 & 1)), e.x, e.y, Math.sin(t * 1.4 + e.ph) * .08, hero.x < e.x ? -1 : 1, 1, 0); else if (e.dead < .28) put(art(e.kind + '.pop'), e.x, e.y, 0, 1, clamp((.28 - e.dead) * 6, 0, 1), .5);
      if (e.dead < 0 && (e.helm || e.proof)) { const g = GEAR[g0] || GEAR['duck.' + (f.endsWith('1') ? 1 : 0)], c = Math.cos(gr), q = Math.sin(gr), d = e.K.fly ? hero.x < e.x ? -1 : 1 : e.dir, x = e.helm ? g[0] * d : 0, y = e.helm ? g[1] : g[2]; put(e.helm ? 'helmet' : 'shield', e.x + gx + x * c - y * q, e.y + gy + x * q + y * c, gr, d, 1, clamp(e.flash * 4, 0, 1)); }
    }
    for (const q of taps) if (!q.shut && !q.gone && q.wait < .4) put('drip.0', q.x, q.y + 6 - q.wait * 20, 0, 1, 1 - q.wait * 2.5, 0);       // it swells before it falls
    for (let i = 0; i < drops.n; i++) if (drops.splat[i] < 0) put(art(DRIP[drops.scald[i]] + '.0'), drops.x[i], drops.y[i], 0, 1, 1, 0); else put(art(DRIP[drops.scald[i]] + '.splat'), drops.x[i], drops.y[i], 0, 1, clamp((.35 - drops.splat[i]) * 6, 0, 1), 0);
    for (const l of lamps) {
      if (l.dead) continue; const a = l.anchor; if (l.sprite) put(art(l.sprite), l.x, l.y, a ? Math.atan2(a.x - l.x, l.y - a.y) : 0, 1, 1, 0);
      if (a && cords.n < cords.max && l.y > cam.y - 260 && a.y < cam.y + VIEW.h + 260) { const i = cords.n++; cords.x0[i] = a.x; cords.y0[i] = a.y; cords.x1[i] = l.x; cords.y1[i] = l.y; }
    }
    for (const f of falls) if (f.warn > 0) put('warn', f.x, (f.drip ? Math.max(cam.y, f.drip) : cam.y) + 22 + Math.sin(t * 22) * 2, 0, 1, 1, .6); else if (SPIKES[f.kind]) put(art(f.stuck > 0 ? SPIKES[f.kind].stuck : SPIKES[f.kind].air), f.x, f.y, 0, 1, f.stuck > 0 ? clamp(f.stuck * 3, 0, 1) : 1, 0);
    for (const q of shots) { if (q.kind === 'dpoop') { const v = Math.hypot(q.vx, q.vy) || 1; put('pu.' + q.pu, q.x - q.vx / v * (q.r + 4), q.y - q.vy / v * (q.r + 4), 0, 1, 1, 0, .4); put(dp ? 'dpoop.' + (q.t * 9 & 1) : 'dung', q.x, q.y, q.rot, 1, 1, 0, q.r / (dp ? 14 : 22)); /* what is in it flies along behind it */ continue; } const left = (q.life || 4.5) - q.t, u = q.kind === 'suds' && left < .5 ? Math.sin(t * 60) * 1.5 : 0; put(art(q.f), q.x + u, q.y, q.rot, 1, 1, u ? .3 : 0); }       // suds tremble before they burst
    for (const q of bursts) { const f = q.t < .09 ? 'pop.0' : 'pop.1'; put(baked(f) ? f : 'bubble.pop', q.x, q.y, 0, 1, clamp((.26 - q.t) * 12, 0, 1), 0); }
    for (const j of junk) put(j.f, j.x, j.y, j.rot, 1, clamp((j.life - j.t) * 3, 0, 1), 0);
    if (steam.length) drawSteam();
    if (torrents.length) drawTorrents(); if (boss && boss.over) boss.over();           // what it has in the air is in front of everybody
    const p = hero.pose, step2 = t * 10 & 1, f = p === 'run' || (p === 'eat' && biteT < .07 && Math.abs(hero.vx) > 20) ? 'kengo.run' + step2 : p === 'eat' && biteT < .07 ? 'kengo.stand' : 'kengo.' + p;
    const alpha = world.state === 'dead' ? clamp(1.6 - deadT * 2, 0, 1) : world.state === 'won' ? clamp((py - level.exit.y + 70) / 90, 0, 1) : hero.chute ? hero.chute.state === 'in' ? 1 - clamp(hero.chute.t / TUB.hop, 0, 1) ** 3 : 0 : safeT > 0 && (safeT * 9 & 1) ? .35 : 1;
    const s = spraying ? Math.sin(t * 95) : 0;    // he strains
    if (alpha > 0) put(f, hero.x + s * 1.1, hero.y, p === 'hurt' ? -hero.face * .22 : s * .018 + (spraying ? poseRot : 0), spraying ? buttFlip : hero.face, alpha, clamp(flashT * 4, 0, 1));
    if (hero.glue > 0 && alpha > 0) for (const q of [-1, 1]) put(dp ? 'dpoop.' + (q > 0 ? 1 : 0) : 'dung', hero.x + q * 11, hero.y - 6, q * .5, q, alpha * Math.min(1, hero.glue * 4), 0, dp ? .75 : .42);       // both feet in it
    { const q = frameOf(f), fl = spraying ? buttFlip : hero.face, a = p === 'hurt' ? -hero.face * .22 : spraying ? poseRot : 0; crown = clamp((q && q.tx != null ? q.tx : 3) * fl * Math.sin(a) + (q && q.ty != null ? q.ty : -63) * Math.cos(a), -72, -20); }       // where falling water breaks
  }

  // ------------------------------------------------------------------ one step
  const NONE = {}, INP = { x: 0, y: 0, jump: false, eat: false, fire1: false, fire2: false, aim: null };
  function step(dt, input) {
    const T0 = performance.now(), raw = world.state === 'play' && !hero.chute && input || NONE, inp = INP;
    inp.x = raw.x; inp.y = raw.y; inp.jump = raw.jump; inp.fire1 = raw.fire1; inp.fire2 = raw.fire2; inp.aim = raw.aim; inp.look = raw.look || null; inp.eat = chew(dt, !!raw.eat, world.state !== 'play' || !!raw.fire1 || !!raw.fire2);
    const ix = Math.sign(inp.x || 0), iy = Math.sign(inp.y || 0), aim = inp.aim || null;
    t += dt; hero.t = t; if (world.state !== 'won') world.time += dt;
    if (hero.y !== shownY) { py = hero.y; lift = 0; hero.onGround = false; }       // moved from outside
    stepFuses(dt); if (steam.length) stepSteam(dt); if (lines.length) stepLines(dt, hero); if (ropes.length) stepRopes(dt, hero); if (surges.length) stepSurges(dt); if (flush) stepFlush(dt, hero); if (pipes.length || searing) stepPipes(dt);
    // eating: toward the cursor, or by the stick. Near the vertical he cuts a shaft, otherwise a tunnel he can walk, level or on a slope
    let ex = ix, ey = iy, slope = iy * STEP;
    if (aim && inp.eat) {
      const dx = aim.x - hero.x, dy = aim.y - (py - 34);
      if (Math.abs(dx) < Math.abs(dy) * .4) { ex = 0; ey = dy < 0 ? -1 : 1; slope = ey * STEP; }
      else { ex = hero.face = dx < 0 ? -1 : 1; slope = clamp(Math.round(dy / Math.max(60, Math.abs(dx)) * STEP * 1.5 / CELL) * CELL, -STEP, STEP); if (Math.abs(dy) < 40 && Math.abs(dx) < 160) slope = 0; ey = Math.sign(slope); }
    }
    if (hero.auto) { if (tasty(ex, ey, slope)) idleT = 0; else if ((idleT += dt) > IDLE) { setAuto(false); inp.eat = false; } }
    if (world.state === 'won') {                  // up the pipe
      wonT += dt; hero.x += (level.exit.x - hero.x) * Math.min(1, dt * 6); py -= Math.min(170, wonT * 260) * dt; lift = 0; hero.onGround = swim = spraying = false; if (py < level.exit.y - 120) py = level.exit.y - 120;
    } else stepHero(dt, inp, ex, ey);
    if (boss && world.state === 'play') boss.touch(dt);
    if (searing && world.state === 'play') sear();
    zone();
    biteT -= dt; biteShow -= dt;
    if (inp.eat && biteT <= (pEat ? 0 : .08)) takeBite(ex, ey, slope);
    const ok = stunT <= 0 && world.state === 'play'; spraying = fire(dt, ix, iy, ok && !!inp.fire1, ok && !!inp.fire2, aim);
    const A = world.aim; A.on = !!aim; if (aim) { A.x = aim.x; A.y = aim.y; } else { const d = spraying ? [dirX, dirY] : ix || iy ? [ix ? hero.face : 0, iy] : [hero.face, 0]; A.x = hero.x + d[0] * 200; A.y = py - 26 + d[1] * 200; }
    pJump = !!inp.jump; pEat = !!inp.eat;
    if (chkN || fallN || debtV > 3) checkSupport();
    stepParts(dt); raise(); if (belts.length || chutes.length || suds.length) stepLaundry(dt);
    const col = hero.x / CELL | 0; if (col !== slumpCol && hero.onGround) { slumpCol = col; const g = (py / CELL | 0) - 3; slump(hc0 - 5, hc0 + 1, g, 24); slump(hc1 - 1, hc1 + 5, g, 24); }     // walls of loose matter he leaves behind fall in
    boxLamps(hero.x - HW, py - HH, hero.x + HW, py, hero.vx, hero.vy, .8);
    stepLamps(dt); stepFoes(dt); if (boss) boss.step(dt); if (vents.length || lifts.length) stepLifts(dt); if (pal) stepPal(dt); if (stage.last) stepFinale(); stepShots(dt); stepPatches(dt); stepTaps(dt); stepAbove(dt); stepSet(dt); stepWater(dt); if (PG) stepPlay(dt); stepGame(dt);
    hero.y = shownY = py + lift; hero.swim = swim;
    hero.pose = spraying ? poopPose : squashT > 0 ? 'squat' : ride && hurtT <= 0 && !inp.eat ? 'swim' : hurtT > 0 || world.state === 'dead' ? 'hurt' : inp.eat ? 'eat' : swim ? 'swim' : !hero.onGround ? wasIn ? 'swim' : 'jump' : Math.abs(hero.vx - (hero.belt || 0)) > 20 ? 'run' : 'stand';
    stepCam(dt, ix, iy, inp.eat || inp.fire1 || inp.fire2, aim, inp.look || null);
    buildSprites();
    if (changed) { grid.version++; changed = false; }
    stats.live = parts.n; stats.simMs = performance.now() - T0;
  }
  let slumpCol = -1;

  /** the very start, in the same arrays */
  function reset() {
    seed = 0x9e3779b9 ^ Math.imul(level.seed | 0, 2654435761) | 0; coarse.fill(0); loose.fill(0); cut.fill(0); dmg.fill(0); inFall.fill(0); mark.fill(0);
    for (let i = 0; i < N; i++) { const m = level.cells[i]; mat[i] = m; amt[i] = m ? 255 : 0; fix[i] = fixedM[m] ? 1 : 0; if (occ[i] = m ? 1 : 0) coarse[(i / GW >> 2) * HX + (i % GW >> 2)]++; }
    grid.version++; grid.dirty = { x0: 0, y0: 0, x1: GW, y1: GH }; changed = false;
    wasTop = NaN; parts.n = drops.n = fallN = chkN = pairN = ripples.n = 0; floodId = 1; fuses.length = falls.length = junk.length = shots.length = splats.length = bursts.length = patches.length = 0; dirtySeed = (Math.imul(level.seed | 0, 48271) >>> 1) % 2147483646 + 1; dumpT = 0; picks.length = homePicks; gooT = 4; healT = fillT = guestN = tidyT = 0; guestT = 1.5; hunted = null; puffs.n = idleT = heldT = 0; tapOff = pDown = hero.auto = false; course.length = 0; pads = false; water.n = spray.n = cuts = dryT = sprayT = wayT = blasts.n = cam.shake = burnt = boomN = hissT = shoveT = courseT = fullT = turn = poseRot = 0; flowCell.fill(0); water.cut.fill(0); wetSeed = 1; shower = false; dropT = 5; sprayMat = underMat = MAT.SET | softId; underKind = 1; pose3 = POSES[2]; rocket = false; dirX = 1; dirY = 0; slumpCol = -1; debtV = dripT = 0; debtMat = MAT.SET | softId;
    Object.assign(hero, { face: 1, pose: 'stand', hearts: HEARTS, t: 0, glue: 0, slick: false }); hero.gut.fill(0); accMat.fill(0); gutN = acc = 0;
    coyote = buffer = under = biteT = biteShow = sprayLeft = ploughT = kick = aimX = airTop = t = wakeT = jetT = safeT = stunT = hurtT = flashT = burn = deadT = wonT = 0;
    side = 1; flow = SLOT; spraying = pJump = pEat = wasIn = false;
    lamps.forEach((l, k) => { const c = pend[k]; l.x = c.x; l.y = c.y; l.dead = c.fall = false; l.anchor = level.lamps[k].anchor && { ...level.lamps[k].anchor }; c.hung = !!l.anchor && hangs(l.anchor); c.vx = c.vy = c.ring = 0; });
    outfit(loadout); fillPools(); muster(); findVents(); resetWorks(); resetLaundry(); resetDrain(); resetFlush(); squashT = 0; flung = springy = false; CATCH.on = 0; if (pal) Object.assign(pal, { x: pal.jx, y: pal.jy, state: 'jar', t: 0, alpha: 1 });
    for (const q of taps) { q.wait = q.every * .7; q.held = held(q); }
    for (const f of flags) f.on = false; for (const p of picks) p.gone = p.kind === 'powerup' && p.rank != null && p.rank >= world.tune.powerups;
    Object.assign(stats, { live: 0, awake: 0, eaten: 0, sprayed: 0, kills: 0, deaths: 0, booms: 0, boss: 0 }); if (boss) boss.reset(); else shut = PG;
    if (PG) { hero.gut.fill(PLAY_FOOD[0] || softId); gutN = GUT; }
    world.state = 'play'; world.time = 0; world.checkpoint = -1;
    place(level.spawn.x, level.spawn.y); goodX = hero.x; goodY = py; snapCam(); buildSprites();
  }

  // ------------------------------------------------------------------ flat picture of everything
  const css = (c, k = 1) => `rgb(${c[0] * 255 * k | 0},${c[1] * 255 * k | 0},${c[2] * 255 * k | 0})`;
  const inks = Array.from({ length: 256 }, (_, v) => { const m = mats[v & 127]; if (!m) return null; const q = v & 128 ? m.skin.map((c, j) => c * .45 + POO.skin[j] * .4) : m.skin; return [0, 1, 2, 3].map(k => css(q.map((c, j) => c + (m.flesh[j] - c) * k / 3))); });
  function debugDraw(ctx) {
    const top = Math.round(cam.y), left = Math.round(cam.x); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.fillStyle = '#e9e4da'; ctx.fillRect(0, 0, VIEW.w, VIEW.h); ctx.translate(-left, -top); if (top + VIEW.h > H) { ctx.fillStyle = '#8a7f70'; ctx.fillRect(left, H, VIEW.w, top + VIEW.h - H); }
    ctx.font = '12px sans-serif'; ctx.lineWidth = 2; ctx.textAlign = 'left';
    const r0 = Math.max(0, top / CELL | 0), r1 = Math.min(GH, Math.ceil((top + VIEW.h) / CELL)), cb = Math.min(GW, Math.ceil((left + VIEW.w) / CELL));
    for (let gy = r0; gy < r1; gy++) for (let gx = left / CELL | 0; gx < cb; gx++) {
      const i = gy * GW + gx; let e = gx + 1;
      if (!amt[i]) continue;
      const m = mat[i], k = cut[i] >> 6, o = occ[i]; while (e < GW && amt[gy * GW + e] && mat[gy * GW + e] === m && cut[gy * GW + e] >> 6 === k && occ[gy * GW + e] === o) e++;
      ctx.globalAlpha = o ? 1 : .35; ctx.fillStyle = inks[m][k]; ctx.fillRect(gx * CELL, gy * CELL, (e - gx) * CELL, CELL); if (patches.length) for (let c = gx; c < e; c++) { const q = loose[gy * GW + c]; if (q === SLICK || q === TACKY) { ctx.fillStyle = q === SLICK ? '#70d0ff' : '#ff80c0'; ctx.fillRect(c * CELL, gy * CELL, CELL, 2); } } gx = e - 1;
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < parts.n; i++) { ctx.fillStyle = parts.fx[i] & 1 ? '#b0e020' : parts.fx[i] & 2 ? '#ff5010' : parts.fx[i] & 4 ? '#ff70b0' : inks[cellVal(i)][1]; ctx.beginPath(); ctx.arc(X[i], Y[i], R[i], 0, 6.283); ctx.fill(); }
    ctx.fillStyle = '#40a0e0'; for (let i = 0; i < water.n; i++) { ctx.globalAlpha = water.dir[i] ? .7 : .45; ctx.fillRect(water.x0[i], water.y0[i], water.x1[i] - water.x0[i], (water.cut[i] || water.y1[i]) - water.y0[i]); }
    ctx.strokeStyle = '#f06010'; for (let i = 0; i < blasts.n; i++) { ctx.globalAlpha = 1 - blasts.age[i] / .6; ctx.beginPath(); ctx.arc(blasts.x[i], blasts.y[i], blasts.r[i], 0, 6.283); ctx.stroke(); }
    for (const q of pools) { ctx.globalAlpha = .5; ctx.fillStyle = css(liquid(q).tint); ctx.fillRect(q.x0, q.y0, q.x1 - q.x0, q.y1 - q.y0); ctx.globalAlpha = 1; ctx.fillStyle = '#124'; ctx.fillText(q.kind, q.x0 + 6, q.y0 + 14); }
    for (let i = 0; i < ripples.n; i++) { const a = ripples.age[i]; ctx.globalAlpha = Math.max(0, 1 - a / 2.5) * ripples.power[i]; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.ellipse(ripples.x[i], ripples.y[i], 6 + a * 60, 3 + a * 6, 0, 0, 6.283); ctx.stroke(); }
    ctx.globalAlpha = 1; ctx.strokeStyle = '#333';
    for (let i = 0; i < cords.n; i++) { ctx.beginPath(); ctx.moveTo(cords.x0[i], cords.y0[i]); ctx.lineTo(cords.x1[i], cords.y1[i]); ctx.stroke(); }
    for (const l of lamps) if (!l.dead) { ctx.fillStyle = css(l.color.map(c => Math.min(1, c))); ctx.strokeStyle = '#b08000'; ctx.beginPath(); ctx.arc(l.x, l.y, l.radius, 0, 6.283); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = hero.onGround ? '#10a0a0' : '#20c8e0'; ctx.fillRect(hero.x - HW, hero.y - HH, HERO.w, HH);
    ctx.fillStyle = '#ff3d90'; ctx.beginPath(); ctx.moveTo(hero.x + hero.face * 22, hero.y - 34); ctx.lineTo(hero.x + hero.face * 8, hero.y - 42); ctx.lineTo(hero.x + hero.face * 8, hero.y - 26); ctx.fill();
    if (biteShow > 0) { ctx.strokeStyle = '#e02020'; ctx.beginPath(); ctx.arc(bite.x0, bite.y0, BITE_R, 0, 6.283); ctx.moveTo(bite.x1 + BITE_R, bite.y1); ctx.arc(bite.x1, bite.y1, BITE_R, 0, 6.283); ctx.stroke(); ctx.strokeRect(bite.rx0, bite.ry0, bite.rx1 - bite.rx0, bite.ry1 - bite.ry0); }
    // every sprite as a labelled box, turned and faded as the renderer would
    const fr = level.sprites && level.sprites.frames;
    for (let i = 0; i < sprites.n; i++) {
      const n = sprites.frame[i], f = fr && fr[n] || { w: 40, h: 40, ax: 20, ay: 20 }, c = /soap|bubble|sponge|drip|duck|brush|warn/.test(n) ? '#d02020' : n.startsWith('kengo') ? '#c01070' : '#2060c0';
      ctx.save(); ctx.translate(sprites.x[i], sprites.y[i]); ctx.rotate(sprites.rot[i]); ctx.scale(sprites.flip[i] * sprites.scale[i], sprites.scale[i]); ctx.globalAlpha = sprites.alpha[i]; ctx.strokeStyle = c; ctx.lineWidth = 1.5;
      ctx.strokeRect(-f.ax, -f.ay, f.w, f.h); if (sprites.flash[i] > 0) { ctx.globalAlpha = sprites.flash[i]; ctx.fillStyle = '#fff'; ctx.fillRect(-f.ax, -f.ay, f.w, f.h); }
      ctx.restore(); ctx.globalAlpha = sprites.alpha[i]; ctx.fillStyle = c; ctx.fillRect(sprites.x[i] - 2, sprites.y[i] - 2, 4, 4); ctx.fillText(n, sprites.x[i] - f.ax + 2, sprites.y[i] - f.ay - 3);
    }
    ctx.globalAlpha = 1; ctx.strokeStyle = '#20a020'; ctx.beginPath(); ctx.arc(level.exit.x, level.exit.y, level.exit.r, 0, 6.283); ctx.stroke();
    ctx.translate(left, top); ctx.lineWidth = 1; ctx.font = 'bold 15px sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillRect(8, 8, 520, 54); ctx.fillStyle = '#111';
    ctx.fillText(`hearts ${hero.hearts} / ${HEARTS}   ${world.state}   ${hero.pose}   flag ${world.checkpoint}   ${world.time.toFixed(1)} s   chunks ${parts.n}`, 16, 26);
    ctx.fillText('gut ' + gutN, 16, 50); ctx.font = '12px sans-serif'; ctx.fillText(world.cannons.map(c => c.map(k => k || '-').join(' > ')).join('   |   '), 280, 50);
    for (let k = 0; k < GUT; k++) { ctx.fillStyle = hero.gut[k] ? inks[hero.gut[k]][0] : '#fff'; ctx.strokeStyle = '#333'; ctx.fillRect(74 + k * 24, 36, 20, 18); ctx.strokeRect(74 + k * 24, 36, 20, 18); }
    ctx.restore();
  }

  // for tests: total matter in cells, the true feet height, and whether the hero overlaps anything
  const debug = {
    matter() { let g = 0; for (let i = 0; i < N; i++) g += amt[i]; let p = 0; for (let i = 0; i < parts.n; i++) p += VOL * R[i] * R[i]; return g / 255 + p + gutN * SLOT + acc + sprayLeft + debtV + under + burnt; },
    get feet() { return py; }, free: () => heroFree(hero.x, py), get falling() { return fallN; }, get under() { return under; }, loose, get pairs() { return pairN; }, spawn, occ,
    foes, shots, splats, bursts, M, begin: (...a) => boss.begin(...a), larder, hurl, prey, watch, sealed, bed, taps, drops, sup, falls, junk, basins, course, get pads() { return pads; }, ST, FL, dens, fix, flowCell, get burnt() { return burnt; }, blast, dissolve, stomp, dir: () => [dirX, dirY], get rot() { return poseRot; },
    /** one chunk of stream q straight into enemy e */
    hit(e, q) { const z = { ...STREAM, ...q }, r = 2.5 + 6.5 * z.size; spawn(e.x, e.y - 60, 220 + 680 * z.power, 0, VOL * r * r, MAT.SET | softId, 1, 2, .4 + 1.2 * z.weight, z.runny); struck(e, parts.n - 1); }, flags, picks, pend, shot, get jet() { return jetT; }, get safe() { return safeT; }, set safe(v) { safeT = v; },
    god: false, patches, DUMP,
    /** a dirty duck with power-up id (left out: any) about 280 px from him, on the ground if there is some, ready in a second. o: { x, y, bold: false = it waits for the first 20 s like the others } */
    dirtyDuck(id, o = {}) {
      let at = o.x != null ? [o.x, o.y != null ? o.y : py] : null; for (const d of [280, -280, 230, -230, 330, -330, 180, -180, 400, -400, 140, -140]) { if (at) break; for (let y = -40; y <= 60 && !at; y += 20) { const x = hero.x + d, g = topAt(x, py + y, 40, 60); if (g >= 0 && inView(x, g - 30, 30) && boxClear(x - 18, g - 40, x + 18, g - 5, true) && sees(x, g - 30, hero.x, py - 30)) at = [x, g]; } }
      const all = Object.keys(DUMP), e = newFoe('duck', ...(at || [clamp(hero.x + 160, 60, W - 60), py - 90]), 7 + foes.length); e.guest = true; e.dirty = DUMP[id] ? id : all[dr() * all.length | 0]; e.bold = o.bold !== false; e.lobT = 1; e.dir = e.x < hero.x ? 1 : -1; foes.push(e); return e;
    },
    /** the boss does this now, awake if it was not: a move or a state by name (for pictures and tests). False = no boss here */
    boss(state) { if (!boss) return false; boss.force(state); return B.state; }, get ride() { return ride; }, get squash() { return squashT; }, lifts, vents, KINDS, boss0: boss, covered,
    /** the flush comes in `secs` s (its warning first) */
    flush(secs) { if (!flush) return false; endFlush(false); flush.t = flush.period - (secs == null ? flush.warn : secs); return true; },
    tilt: () => tilt(hero), sharp: sharpM, pull: inhale,
    /** he hangs on noodle k, s px down it */
    rope(k, s) { const q = ropes[k]; if (!q) return false; debug.teleport(q.x, q.y + (s || q.cur * .6) + NOODLE.hold); q.skip = 0; return climb(hero, 0, { x: 0, y: -1 }) && hero.rope === q; },
    /** surge k begins now (its second of warning first) */
    surge(k) { const q = surges[k]; if (!q) return false; q.now = 0; q.state = 'off'; return true; },
    gust, douse, turnWheel, newFoe, lineY, beltAt, lather, suds,
    /** he hops into chute k now, wherever he is */
    chute(k) { const c = chutes[k]; if (!c) return false; debug.teleport(c.x, c.y + 40); hero.pY = 0; enter(hero, -1, {}); return c.state; },
    /** something falls at x: a kind of stage.falls.mix */
    fall(kind, x) { falls.push({ kind, x, y: 0, vy: 0, warn: .05, stuck: 0, m: goos[0] }); return falls[falls.length - 1]; },
    /** at the rest's flag under the boss, gut full. No boss in this level: false */
    /** world.debug.pushCheck(): from where he stands, his left cannon at a floating one in a shield 150 and 300 px away, held for two seconds: how far it has got after one and two. Runs the game on by four seconds */
    pushCheck(cannon = 0, from = [300, 150]) {
      const was = debug.god, out = {}; debug.god = true;
      for (const d of from) {
        let at = null; for (let a = .2; a > -1.5; a -= .1) for (const s of [1, -1]) { const x = hero.x + Math.cos(a) * d * s, y = py - 28 + Math.sin(a) * d; let free = 0; while (free < 400 && boxClear(x + Math.cos(a) * free * s - BUB_R, y + Math.sin(a) * free - BUB_R, x + Math.cos(a) * free * s + BUB_R, y + Math.sin(a) * free + BUB_R, true)) free += 8; const view = sees(hero.x, py - 62, x, y - 10) || sees(hero.x, py - 30, x, y), good = free + (view ? 500 : 0); if (free && (!at || good > at[3] + 40)) at = [x, y, free, good, view]; }
        if (!at) { out[d] = 'no room here'; continue; } const e = newFoe('bubble', at[0], at[1], 99); e.proof = true; foes.push(e); const px = []; for (let i = 1; i <= 120; i++) { debug.fill(GUT); world.step(1 / 60, { ['fire' + (cannon + 1)]: true, aim: { x: e.x, y: e.y } }); if (i % 60 === 0) px.push(Math.round(Math.hypot(e.x - at[0], e.y - at[1]))); }
        out[d] = { after1s: px[0], after2s: px[1], room: at[2], inView: at[4] }; const k = foes.indexOf(e); if (k >= 0) foes.splice(k, 1);
      }
      debug.god = was; return out;
    },
    toBoss() { if (!B) return false; debug.teleport(AR.flag.x, AR.flag.y); restFlag(); hero.hearts = HEARTS; debug.fill(GUT); return true; },
    teleport(x, y) { place(x, y); goodX = hero.x; goodY = py; if (world.state === 'dead') { world.state = 'play'; hero.hearts = HEARTS; } snapCam(); buildSprites(); },
    fill(n, m = softId) { gutN = clamp(n | 0, 0, GUT); acc = 0; accMat.fill(0); hero.gut.fill(0); hero.gut.fill(m, 0, gutN); },
    giveAll() { for (const id in POWERUPS) if (!world.library.includes(id)) world.library.push(id); },
    load(c, ...ids) { debug.giveAll(); for (let k = 0; k < 3; k++) equip(c, k, null); ids.forEach((id, k) => equip(c, k, id)); },
  };
  const world = { flex: true, resize, get under() { return below0(); }, step, cam, grid, parts, hero, lamps, sprites, cords, ripples, events, stats, hard: false, stream: { ...STREAM }, tune: { ...TUNE }, water, spray, blasts, puffs, boss: B, lifts, steam, pipes, valves, lines, belts, chutes, suds, ropes, surges, torrents, flush, last: !!stage.last, get saved() { return world0.saved; }, sea: SEA, friend: pal, stage, pools, library: [], cannons: [[null, null, null], [null, null, null]], aim: { x: 0, y: 0, on: false }, equip, carry, state: 'play', time: 0, checkpoint: -1, level, restart() { const wet = shower; reset(); events.length = 0; if (wet) dryOff(); }, debugDraw, debug };
  reset(); events.length = 0;
  return world;
}
