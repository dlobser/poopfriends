// The Washer of the Laundry (contract R9.1): a huge old front-loading washing machine with a face. See boss-monkey.js for what a boss is to the world.
// It cannot bear a dirty wash. Its enamel shrugs poop off; its door glass does not; and what goes IN at the door while it is open stays in.
//   sleep > wake > idle, and then its programme, always in the same order (it is a machine): fill, spit, hop, spin; it is only quicker, and spits more often, the worse it is doing
//   fill:   the hose rears up (the tell) and a jet of soapy water comes down in an arc, from over their heads to the floor. Anything solid stops it: get under a ledge, or behind it. It leaves patches of suds
//   spit:   the door swings open (the tell) and it spits three to five balls of laundry. THE DOOR IS OPEN: poop in it
//   hop:    two or three hops at him, and a shock along the floor both ways from each: jump it
//   spin:   it shuts the door, winds up, and slides the width of the floor, and sweeps it clean, laundry and all: get on a ledge. The wall knocks it back out into the open and its door ajar (stun): THE DOOR IS OPEN again
// A dirty wash (over a half) when it spins: wobble > dizzy (everything counts three times, and the washing can be bitten out of its door) > shake, and it is a little quicker.
// out: flat on its back, the door open.
// It never rests at a wall, and nobody is pinned (contract R9.5, "the Washer at the wall"): only a spin takes it there, and it comes straight back. While it stands, whoever it touches between it and a near wall is bundled past it to the open side.
import { CELL, HERO } from './consts.js';

const HW = HERO.w / 2, HH = HERO.h, RAD = Math.PI / 180;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// by phase (whole, below two thirds, below a third)
const REST = [2.1, 1.7, 1.4], PACE = [1, 1.07, 1.14], BALLS = [3, 4, 5], HOPS = [2, 3, 3], QUICKER = 1.12, FASTEST = 1.55;
const CYCLE = [['fill', 'spit', 'hop', 'spin'], ['spit', 'hop', 'fill', 'spit', 'spin'], ['spit', 'fill', 'hop', 'spit', 'spin']];
const TELL = { fill: 1.4, spit: .84, hop: .7, spin: 1.2 }, LEAST = { fill: .8, spit: .5, hop: .4, spin: .7 };       // seconds of warning
const JET_T = 1.4, JET_A = -22 * RAD, JET_B = 64 * RAD, JET_L = 520, JET_H = 12;       // the jet: seconds, from which angle (over their heads) to which (steep down), how far (not across the whole room: from far off he is out of it), half its thickness
const OPEN = 3.4, GAP = .3;                       // seconds the door stays open after the first ball; between two balls
const LEAP = .52, LEAP_H = 95, LEAP_X = 250, SHOCK_V = 340, SHOCK_X = 460, SHOCK_H = 30;       // a hop: seconds, height, how far at most; the shock: px/s, how far, how high
const SLIDE = 720, REEL = .5, STUN = 1.5;         // px/s across the floor; seconds it reels back from the wall, and then stands there with its door ajar
const EDGE = 340, WADDLE = 300, SHUT = 540, BUNDLE = 7;       // it stands no nearer a side wall than EDGE (the middle of it); px/s it waddles out; nearer than SHUT it has the way up on that side covered: who it touches there goes past it, so many px a step
const WOBBLE = 2, DIZZY = 6, SHAKE = 1;
const WORTH = .45, ENAMEL = .25, DENTED = .5, DIZZIED = 3, SHARE = .34, BOMB = 4, SINGE = 1, SMEAR = .92;       // what poop is worth on its door glass (against the monkey's 1); the share of that its enamel lets through, whole and with a panel off; dizzy; SHARE: the most it loses in one dizzy spell
const LOAD = 42, DIRTY = .5;                      // default chunks that fill the drum with dirt (a second and a half of a plain cannon that all goes in); how dirty is too dirty
const BITE = 4.5, BITE_T = .3, MOUTHFUL = 680;      // a bite of washing: off its health, seconds between two, cells of gut
const LOW = 138;                                  // it hurts to touch up to here: who stands on a ledge is out of its way
// Where things are in its pictures when a level comes without any (the tests in node). Face, middle of the door, its radius, body, mouth of the hose; from the floor point under it, y down, facing right
const KEYS = ['fx', 'fy', 'dx', 'dy', 'dr', 'bw', 'bh', 'hx', 'hy'], BASE = [20, -270, 18, -136, 75, 276, 336, 174, -387], GEO = { sleep: [31, -268, 24, -135, 75, 276, 336, 68, -23], hop: [-22, -284, -2, -151, 75, 276, 336, 162, -392], open: [24, -266, 21, -132, 75, 276, 336, 214, -131], spit: [56, -276, 36, -144, 75, 276, 336, 190, -361], dizzy: [1, -274, 9, -140, 75, 276, 336, 206, -41], hurt: [-26, -286, -4, -153, 75, 276, 336, 96, -391], out: [-90, -176, 43, -165, 75, 330, 286, 88, -319] };
for (const n in GEO) GEO[n] = Object.fromEntries(KEYS.map((k, i) => [k, GEO[n][i]])); const GEO0 = Object.fromEntries(KEYS.map((k, i) => [k, BASE[i]]));

export function washer(A) {
  const { level, AR, hero, parts, X, Y, VX, VY, IX, IY, R, ST, S2, GO, FL, shot, richM, cam, stats, shots, rnd, ev, massOf, frameOf, put, art, strike, blkAt, bar, restFlag, flatten, cater, prize, hurl, foodId } = A, { V0, VOL, ACID, HIT } = A.N;
  const B = { kind: 'washer', name: 'The Washer', hp: 100, max: 100, x: level.boss.x, y: AR.floor, state: 'sleep', phase: 0, awake: false, dirt: 0, open: false, panel: false, door: { x: 0, y: 0, r: 72 }, jet: null, shocks: [] };       // dirt: 0..1, how dirty the wash is; open: poop that goes in at the door stays in; jet: { x, y, a (which way, radians), len, on }
  const BE = { kind: 'boss', x: 0, y: 0, dead: -1, proof: true, inv: 0, slip: 0, grip: 0, glue: 0, air: true };
  const M = { t: 0, T: 1, dir: 1, flash: 0, hurt: 0, sum: 0, hitT: 0, hitV: 0, hx: 0, hy: 0, singeT: 0, time: 0, out: 0, foodT: 0, tick: 0, shutIn: false, moves: 0, last: '', x0: 0, x1: 0, up: 0, left: 0, done: 0, on: false, power: 0, spells: 0, lost: 0, bites: 0, biteT: 0, falls: 0, told: false, met: false, shrugs: 0, was: 0, soapT: 0, walkT: 0, jamT: 0, giveT: 0, wedgeT: 0, wedgeX: 0 };
  const stageB = level.stage && level.stage.boss || {}; if (stageB.name) B.name = stageB.name; const X0 = AR.x0 + 158, X1 = AR.x1 - 158, home = (x) => clamp(x, AR.x0 + EDGE, AR.x1 - EDGE);       // X0, X1: as far as a spin takes it; home: where it may stand

  // ---- how it is
  const down = () => B.state === 'dizzy' || B.state === 'out', grade = () => B.hp < B.max * .33 ? 2 : B.hp < B.max * .66 ? 1 : 0;
  const pace = () => Math.min(FASTEST, PACE[B.phase] * QUICKER ** M.spells), tell = (k) => Math.max(LEAST[k], TELL[k] / pace());
  function pose() {
    const s = B.state, t = A.t, f = t * 14 & 1; if (s === 'idle') return M.hurt > 0 ? 'hurt' : 'idle' + (t * 3 & 1); if (s === 'wake') return M.t < M.T * .5 ? 'idle' + (t * 8 & 1) : 'sleep'; if (s === 'fill') return 'fill';
    if (s === 'spit') return M.on && M.soapT > 0 ? 'spit' : 'open'; if (s === 'hop') return M.up > 0 ? 'hop' : 'idle' + (t * 8 & 1); if (s === 'spin' || s === 'shake') return 'spin' + f; if (s === 'stun') return M.on ? 'open' : 'hurt'; if (s === 'wobble') return 'wobble' + (t * 7 & 1); return s;
  }
  function at(k, n = pose()) { const f = frameOf('washer.' + n), g = GEO[n] || GEO0, v = f && f[k] != null ? f[k] : g[k]; return k === 'fx' || k === 'dx' || k === 'hx' ? v * M.dir : v; }
  /** where its door is now */
  function doorAt() { const n = pose(), D = B.door; D.x = B.x + at('dx', n); D.y = B.y - M.up + at('dy', n); D.r = at('dr', n); return D; }
  /** px from (x, y) to it, 0 inside */
  function gap(x, y) { if (B.state === 'out') return 1e9; const h = at('bh'), w = at('bw') / 2, y1 = B.y - M.up; return Math.hypot(Math.max(0, Math.abs(x - B.x) - w), Math.max(0, y - y1, y1 - h - y)); }
  const inDoor = (x, y, r = 0) => { const D = doorAt(); return Math.hypot(x - D.x, y - D.y) < D.r + r; };
  /** a chunk that comes at it flies on in front of it until it is at the door, if that is where it is heading: what was aimed at the door gets there */
  function meets(i) { if (gap(X[i], Y[i]) >= R[i] + 2) return false; const D = doorAt(), dx = X[i] - D.x, dy = Y[i] - D.y; return Math.hypot(dx, dy) < D.r + R[i] || VX[i] * dx + VY[i] * dy >= 0 || Math.abs(VX[i] * dy - VY[i] * dx) > D.r * Math.hypot(VX[i], VY[i]); }
  function act(state, secs) { B.state = state; M.t = M.T = secs; M.on = false; M.done = 0; B.open = state === 'spit' || state === 'dizzy'; if (state !== 'hop') M.up = 0; if (state !== 'fill') B.jet = null; }
  function harm(v, x, y, bite) {
    if (B.state === 'out' || !(v > 0)) return; const dizzy = B.state === 'dizzy'; if (B.state === 'sleep') M.power = 1;
    if (dizzy) { if (!bite) v *= DIZZIED; v = Math.min(v, Math.max(0, SHARE * B.max - M.lost)); if (!(v > 0)) return; }
    B.hp = Math.max(0, B.hp - v); if (M.flash < -.14) M.flash = .1; M.hitV += v; M.hx = x; M.hy = y; if ((M.sum += v) > 5) { M.sum = 0; M.hurt = .3; }
    if (dizzy && (M.lost += v) >= SHARE * B.max - .01 && B.hp > 0) M.t = Math.min(M.t, .25);
  }
  const plate = () => B.state === 'dizzy' ? 1 : B.panel ? DENTED : ENAMEL;
  function hit(i) {
    const glass = inDoor(X[i], Y[i], R[i]), v = HIT * WORTH * massOf(i) * Math.max(Math.hypot(VX[i], VY[i]), Math.hypot(IX[i], IY[i])) / V0 * (FL[i] & ACID ? 2 : 1); harm(v * (glass ? 1 : plate()), X[i], Y[i]);
    if (!glass && B.awake && !B.panel && B.state !== 'dizzy' && !M.told && ++M.shrugs > 10) { M.told = true; ev('bosshint', B.x, B.y - 200, 1); }
    shot[i] = 0; VX[i] *= -.35; VY[i] *= .3; if ((!ST[i] || !S2[i]) && rnd() < SMEAR) { A.burnt += VOL * R[i] * R[i]; GO[i] = 1; }
  }
  function singe(k) { if (M.singeT > 0) return; M.singeT = SINGE; if (ajar()) soil(6 * k); harm(BOMB * k * plate(), B.x, B.y - 120); }
  /** can poop go in at the door, and stay in? */
  const ajar = () => B.state === 'spit' || (B.state === 'stun' && M.on);
  function soil(n) { if (!ajar()) return; B.dirt = Math.min(1, B.dirt + n / LOAD); const q = Math.floor(B.dirt * 4 + 1e-6); if (q > M.was) { M.was = q; const D = doorAt(); ev('dirt', D.x, D.y, B.dirt); } }
  /** in at the open door: it is gone, and the wash is dirtier for it */
  function catches(i) { if (!ajar() || !inDoor(X[i], Y[i], R[i])) return false; soil(Math.max(.5, massOf(i))); harm(HIT * WORTH * massOf(i) * .5, X[i], Y[i]); A.burnt += VOL * R[i] * R[i]; return true; }
  function shed(i) { if (ST[i] || shot[i] > 0 || down()) return; const a = X[i] - B.x, w = 110; if (a > w || a < -w || Y[i] > B.y || Y[i] < B.y - 200) return; X[i] += (a < 0 ? -1 : 1) * Math.min(3, w - Math.abs(a) + .5); }
  function block() { BE.x = B.x; BE.y = B.y - 120; if (B.state === 'out') { A.keepOut(0, 0, 0, 0); return; } A.keepOut(Math.floor((B.x - 120) / CELL), Math.ceil((B.x + 120) / CELL), Math.floor((B.y - 200) / CELL), Math.floor(B.y / CELL)); }

  // ---- biting the washing out of it: at the door, or what has spilled out in front of it
  const bare = (x0, y0, x1, y1) => { if (B.state !== 'dizzy' || M.lost >= SHARE * B.max - .01) return false; const D = doorAt(), w = D.r + 26; return x1 > D.x - w && x0 < D.x + w && y1 > D.y - D.r && y0 < B.y; };
  function bitten(x0, y0, x1, y1) { if (M.biteT > 0 || !bare(x0, y0, x1, y1)) return null; M.biteT = BITE_T; M.flash = .12; M.bites++; harm(BITE, (x0 + x1) / 2, (y0 + y1) / 2, true); const m = foodId('sock'); return { v: MOUTHFUL / (richM[m] || 1), m }; }

  // ---- it against him
  /** which way somebody a px from its middle goes when it touches him: away from it, but never into a corner it has shut */
  const outward = (a) => a < 0 ? (B.x - AR.x0 < SHUT ? 1 : -1) : AR.x1 - B.x < SHUT ? -1 : 1;
  /** its side pushes him off; between it and a near wall it bundles him past, to the open side. Over a low rim he is lifted, a heap in the way is flattened, and if he still does not move it gives way for a second: nothing holds him there */
  function shove(a, w, dt) {
    if ((M.giveT -= dt) > 0) return; const s = outward(a), past = s * a < 0, d = s * Math.min(past ? BUNDLE : 6, w - s * a), x = hero.x, v = past ? 240 : 120; if (past && hero.onGround && hero.vx * s < 200) { hero.vy = -190; hero.onGround = false; ev('shove', hero.x, A.py, .5); }
    hero.x += A.sweepX(x - HW, A.py - HH, x + HW, A.py, d); if (hero.vx * s < v) hero.vx = s * v; if (Math.abs(hero.x - x) > .5 || Math.abs(d) < 1) { M.jamT = 0; return; }
    for (let up = CELL; up <= 12; up += CELL) if (A.heroFree(x + d, A.py - up)) { A.py -= up; hero.x = x + d; return; }
    if (M.jamT <= 0) flatten(B.x - 160, B.x + 160, 4, 0); if ((M.jamT += dt) > .15) { M.jamT = 0; M.giveT = 1.2; hero.vx = 0; }
  }
  /** crumbs on the floor under a low ledge raise him until his head is against it, and then he cannot take a step over the next crumb: where he has hardly moved for half a second they are trodden flat */
  function tread(dt) {
    const x = hero.x, y = A.py - HH; if (A.py > AR.floor - 60 && Math.abs(x - M.wedgeX) < 22 && hero.pose !== 'eat' && [-28, -12, 12, 28].some((d) => A.blkAt(x + d, y - 4) || A.blkAt(x + d, y - 12) || A.blkAt(x + d, y + 3))) { if ((M.wedgeT += dt) > .5) { M.wedgeT = 0; flatten(x - 70, x + 70, 4, 0); } } else { M.wedgeT = 0; M.wedgeX = x; }
  }
  /** it hurts when it moves: hopping and spinning. Standing still its side only pushes him away, and in a hop its shadow does not reach the lowest ledges */
  function touch(dt) {
    if (!B.awake || down() || B.state === 'wake' || B.state === 'stun' || B.state === 'shake' || B.state === 'wobble') return; const w = at('bw') / 2 - 22 + HW, a = hero.x - B.x, y1 = B.y - M.up;
    if (B.state === 'idle' || B.state === 'spit' || B.state === 'fill') { if (Math.abs(a) < w && A.py > B.y - LOW && A.py - HH < B.y) shove(a, w, dt); return; }
    if (Math.abs(a) < w && A.py > B.y - LOW && A.py - HH < y1) strike(B.state === 'spin' && M.on ? 1 : .5, outward(a), null);
  }
  /** the jet: a straight beam from the end of the hose, turning from over their heads down to the floor in front of it. The first solid thing stops it */
  function stepJet(since, T, play, dt) {
    const j = B.jet; j.x = B.x + at('hx', 'fill'); j.y = B.y + at('hy', 'fill'); if (!j.on) return; const u = clamp((since - (T - JET_T)) / JET_T, 0, 1); j.a = JET_A + (JET_B - JET_A) * u; const c = Math.cos(j.a) * M.dir, s = Math.sin(j.a); let d = 60; while (d < JET_L) { const x = j.x + c * d, y = j.y + s * d; if (x < AR.x0 || x > AR.x1 || y > AR.floor || (y > AR.y0 && blkAt(x, y))) break; d += 8; } j.len = d;
    const ex = j.x + c * d, ey = j.y + s * d; if ((j.wetT -= dt) <= 0) { j.wetT = .05; A.wetBurst(clamp(ex, AR.x0 + 6, AR.x1 - 6), Math.min(ey, AR.floor) - 6, 4, 150, 170); } if (ey > AR.floor - 14 && Math.abs(ex - j.soap) > 170) { j.soap = ex; A.lather(clamp(ex, AR.x0 + 60, AR.x1 - 60), AR.floor); }
    if (play) for (const h of [10, 27, 46]) { const x = hero.x - j.x, y = A.py - h - j.y, f = x * c + y * s; if (f > 40 && f < d + 4 && Math.abs(y * c - x * s) < JET_H + 6) { strike(.5, M.dir, null); break; } }
  }
  function stepShocks(dt, play) { for (let k = B.shocks.length - 1; k >= 0; k--) { const s = B.shocks[k]; s.x += s.dir * SHOCK_V * dt; s.d += SHOCK_V * dt; if (s.d > SHOCK_X || s.x < AR.x0 + 20 || s.x > AR.x1 - 20) { B.shocks.splice(k, 1); continue; } if (play && Math.abs(hero.x - s.x) < HW + 20 && A.py > AR.floor - SHOCK_H) strike(.5, s.dir, null); } }

  // ---- what it does
  function choose() { const l = CYCLE[B.phase]; let k = l[M.moves % l.length]; if (M.moves > 3 && k === 'fill' && M.last === 'fill') k = 'spit'; M.moves++; begin(k); }
  function begin(k) {
    M.last = k; M.dir = hero.x < B.x ? -1 : 1;
    if (k === 'fill') { act('fill', tell('fill') + JET_T); B.jet = { x: B.x, y: B.y - 360, a: JET_A, len: 0, on: false, soap: -999, wetT: 0 }; ev('hose', B.x, B.y - 340, 1); }
    else if (k === 'spit') { act('spit', tell('spit') + OPEN + (BALLS[B.phase] - 3) * GAP); M.left = BALLS[B.phase]; M.was = Math.floor(B.dirt * 4); const D = doorAt(); ev('dooropen', D.x, D.y, 1); }
    else if (k === 'hop') { act('hop', tell('hop')); M.left = HOPS[B.phase]; }
    else if (k === 'spin') { const d = M.dir > 0 ? X1 - B.x : B.x - X0; if (d < 260) M.dir = -M.dir; act('spin', 9); M.x1 = M.dir > 0 ? X1 : X0; ev('windup', B.x, B.y - 140, B.dirt); }
  }
  /** off the wall, back into the open, and there it stands with its door knocked ajar */
  function reel() { act('stun', REEL + STUN); M.x0 = B.x; M.x1 = home(B.x); M.was = Math.floor(B.dirt * 4); }
  const rest = (k = 1) => act('idle', k * REST[B.phase] / pace());
  function spit() {
    const n = BALLS[B.phase] - M.left--, D = doorAt(), T = clamp(Math.abs(hero.x - D.x) / 520, .75, 1.25), g = 900, off = [0, -1, 1, .5, -.5][n] * 120, tx = clamp(hero.x + (n ? off : clamp(hero.vx * T * .5, -100, 100)), AR.x0 + 40, AR.x1 - 40); M.soapT = .16;
    hurl('toss', 'ball.' + (n & 1), D.x + M.dir * 20, D.y, (tx - D.x) / T, (A.py - 24 - D.y) / T - g * T / 2, { m: foodId('sock'), g, r: 24, half: true, hp: 4, life: 5 }); ev('spit', D.x, D.y, n + 1);
  }
  function stagger() { act('wobble', WOBBLE); B.panel = true; M.x0 = B.x; M.lost = M.bites = 0; ev('wobble', B.x, B.y - 160, 1); }
  /** switched off again, the door of the room open */
  function calm() { B.awake = false; B.x = clamp(level.boss.x, X0, X1); B.y = AR.floor; B.shocks.length = 0; act('sleep', 1); M.power = M.moves = M.lost = M.bites = M.out = 0; M.last = ''; B.dirt = 0; M.was = 0; M.dir = B.x < (AR.x0 + AR.x1) / 2 ? 1 : -1; bar(false); block(); }
  function reset() { A.lockUp(); B.max = B.hp = 100 * Math.max(.05, A.world.tune.bossHealth * (stageB.health || 1)); B.phase = 0; B.panel = false; for (const k in M) M[k] = typeof M[k] === 'string' ? '' : typeof M[k] === 'boolean' ? false : 0; M.T = 1; calm(); }
  /** he was flushed, on easy: some health back, and it has washed the room. The panel stays off, the food stays */
  function mercy() { if (B.state === 'out') return; B.hp = Math.min(B.max, B.hp + .15 * B.max); B.phase = grade(); M.time = 0; M.falls++; A.scorch(AR.x0, AR.y0, AR.x1, AR.floor + 4); calm(); }
  function beaten() { B.hp = 0; B.awake = false; B.shocks.length = 0; B.dirt = Math.max(B.dirt, .5); M.dir = level.exit.x < B.x ? -1 : 1; act('out', 1); stats.boss = Math.max(.1, M.time); block(); for (const s of shots) s.spent = true; cam.shake = Math.max(cam.shake, 12); ev('bossdown', B.x, B.y - 120, 1); prize(B.x, B.y - 170, M.dir * 20); }
  /** on its feet, out from the wall */
  function waddle(q) { const d = home(B.x) - B.x; if (Math.abs(d) < .5) return; B.x += Math.sign(d) * Math.min(Math.abs(d), WADDLE * q); M.walkT = .1; }
  function step(dt) {
    M.flash -= dt; M.hurt -= dt; M.singeT -= dt; M.biteT -= dt; M.soapT -= dt; M.walkT -= dt; if ((M.hitT -= dt) <= 0 && M.hitV > 0) { ev('bosshit', M.hx, M.hy, M.hitV); M.hitV = 0; M.hitT = .1; }
    const play = A.world.state === 'play', inside = A.py <= AR.floor + .5; stepShocks(dt, play);
    if (B.state === 'out') { doorAt(); if (play && inside) cater(dt * .5); return; } if (B.hp <= 0) { beaten(); return; }
    if (!B.awake) {
      const D = AR.door; B.hp = Math.min(B.max, B.hp + .004 * B.max * dt); B.phase = grade(); doorAt(); block(); if (!play || !inside || (D && hero.x + HW > D.x0 - 1 && hero.x - HW < D.x1 + 1) || !(M.power || M.met || Math.abs(hero.x - B.x) < 480 || A.py < AR.floor - 60)) return;
      B.awake = M.met = true; M.foodT = .05; M.tick = 0; M.power = 0; act('wake', 1.5); restFlag(); ev('boss', B.x, B.y - 200, 1); bar(true); return;
    }
    M.time += dt; M.out = !inside && play && A.py > AR.floor + 40 ? M.out + dt : 0; if (M.out > 1.5) { calm(); return; }
    const p = grade(); if (p > B.phase) { B.phase = p; ev('bossroar', B.x, B.y - 260, p); } if (play) { cater(dt); tread(dt); }
    const q = dt * Math.max(.1, A.world.tune.bossSpeed); M.t -= q; const over = M.t <= 0, since = M.T - M.t;
    switch (B.state) {
      case 'wake': if (since > M.T * .5) waddle(q); if (over) act('idle', .8); break;
      case 'idle': waddle(q); M.dir = hero.x < B.x ? -1 : 1; if (over) { if (!play || !inside) M.t = .3; else choose(); } break;
      case 'fill': if (!M.on && since > M.T - JET_T) { M.on = B.jet.on = true; ev('soapjet', B.jet.x, B.jet.y, 1); } if (B.jet) stepJet(since, M.T, play, dt); if (over) rest(); break;
      case 'spit': { const t0 = tell('spit'); if (since > t0) M.on = true; while (M.left > 0 && since > t0 + (BALLS[B.phase] - M.left) * GAP && play) spit(); if (over) { ev('doorshut', B.door.x, B.door.y, B.dirt); rest(.8); } break; }
      case 'hop':
        if (M.up <= 0 && !M.on) { M.dir = hero.x < B.x ? -1 : 1; if (over) { M.on = true; M.x0 = B.x; M.x1 = clamp(B.x + clamp(hero.x - B.x, -LEAP_X, LEAP_X), AR.x0 + EDGE, AR.x1 - EDGE); M.t = M.T = LEAP; ev('hop', B.x, B.y, 1); } break; }
        { const u = clamp(since / LEAP, 0, 1); M.up = 4 * LEAP_H * u * (1 - u); B.x = M.x0 + (M.x1 - M.x0) * u; if (!over) break; M.up = 0; M.on = false; flatten(B.x - 150, B.x + 150, 20); cam.shake = Math.max(cam.shake, 5); ev('shock', B.x, AR.floor, 1); for (const s of [-1, 1]) B.shocks.push({ x: B.x + s * 120, dir: s, d: 0 }); if (--M.left > 0) M.t = M.T = .34 / pace(); else rest(); } break;
      case 'spin': {
        const wind = tell('spin'); if (since < wind) break; if (!M.on) { if (B.dirt > DIRTY) { stagger(); break; } M.on = true; ev('spin', B.x, B.y - 100, 1); }
        const d = M.x1 - B.x, m = Math.min(Math.abs(d), SLIDE * Math.min(1.25, pace()) * clamp((since - wind) * 4 + .25, 0, 1) * q); B.x += Math.sign(d) * m; flatten(B.x - 150, B.x + 150, 12, 0); if (Math.abs(M.x1 - B.x) < 1) { cam.shake = Math.max(cam.shake, 9); ev('bump', B.x + M.dir * 146, B.y - 120, 1); reel(); } break;
      }
      case 'stun': { const u = clamp(since / REEL, 0, 1); if (!M.on) { B.x = M.x0 + (M.x1 - M.x0) * u * (2 - u); if (u >= 1) { M.on = B.open = true; M.dir = hero.x < B.x ? -1 : 1; const D = doorAt(); ev('dooropen', D.x, D.y, 1); } } if (over) { ev('doorshut', B.door.x, B.door.y, B.dirt); rest(.8); } break; }
      case 'wobble': { const u = since / M.T; B.x = clamp(M.x0 + (home(M.x0) - M.x0) * u + Math.sin(since * 6.5) * 95 * (1 - u * .5), X0, X1); if (!M.done && u > .45) { M.done = 1; cam.shake = Math.max(cam.shake, 6); ev('panel', B.x, B.y - 150, 1); } if (over) { flatten(B.x - 170, B.x + 170, 12); act('dizzy', DIZZY); M.dir = hero.x < B.x ? -1 : 1; ev('bosseat', B.x, B.y - 150, 1); } break; }
      case 'dizzy': if (over) { act('shake', SHAKE); B.dirt = 0; M.was = 0; M.spells++; A.scorch(AR.x0, AR.y0, AR.x1, AR.floor + 4); ev('shake', B.x, B.y - 150, 1); } break;       // it gives itself, and the room, a rinse: old heaps are gone
      case 'shake': if (over) act('idle', .8); break;
    }
    doorAt(); block();
  }

  // ---- the picture
  function draw() {
    const t = A.t, s = B.state, n = pose(), jig = s === 'fill' && !M.on ? Math.sin(t * 60) * 1.6 : s === 'spin' ? Math.sin(t * 70) * 2.4 : s === 'shake' ? Math.sin(t * 50) * 5 : s === 'hop' && !M.on ? Math.sin(t * 40) * 1.5 : 0;
    const tilt = s === 'sleep' ? Math.sin(t * 1.6) * .006 : M.walkT > 0 ? Math.sin(t * 17) * .07 : s === 'idle' ? Math.sin(t * 9.4) * .018 : s === 'stun' ? (M.on ? Math.sin(t * 5) * .03 : -M.dir * .1) : s === 'wobble' ? Math.sin(t * 6.5) * .16 : s === 'dizzy' ? Math.sin(t * 2.6) * .05 : s === 'spin' && M.on ? M.dir * .05 : s === 'hop' && M.up > 0 ? M.dir * .06 : 0;
    put('washer.' + n, B.x + jig, B.y - (n === 'hop' ? Math.max(0, M.up - 14) : M.up), tilt, M.dir, 1, clamp(M.flash * 4, 0, .3));
    if (B.dirt > .04 && s !== 'out') { const D = B.door, x = D.x - B.x, y = D.y - B.y + M.up, c = Math.cos(tilt), q = Math.sin(tilt); put('grime.' + (B.dirt > DIRTY ? 3 : B.dirt > .25 ? 2 : 1), B.x + jig + x * c - y * q, B.y - M.up + x * q + y * c, s === 'spin' ? t * 22 : 0, 1, clamp(B.dirt * 4, .3, 1), 0, D.r / 75); }       // it goes round with the wash
  }
  function over() {
    const t = A.t; for (const s of B.shocks) put('shock', s.x, AR.floor + 2, Math.sin(t * 30) * .04, s.dir, clamp((SHOCK_X - s.d) / 90, 0, 1), 0, .85 + .15 * Math.sin(t * 24));
    const j = B.jet; if (!j) return; if (!j.on) { put('warn', j.x + M.dir * 30, j.y - 6 + Math.sin(t * 22) * 2, 0, 1, 1, .6); return; }
    const f = 'soapjet.' + (t * 14 & 1), fr = frameOf(f), L = fr ? fr.w * (fr.s || 1) : 220, a = M.dir > 0 ? j.a : -j.a, c = Math.cos(j.a) * M.dir, q = Math.sin(j.a), k0 = clamp((M.T - M.t - (M.T - JET_T)) * 8, .2, 1), fade = clamp(M.t * 8, 0, 1); for (let d = 0; d < j.len * k0; d += L) { const left = j.len * k0 - d; put(f, j.x + c * d, j.y + q * d, a, M.dir, fade * .95, 0, left < L ? clamp(left / L, .3, 1) : 1); }
  }

  return {
    rec: B, M, mark: BE, half: 170, step, draw, over, touch, hit, harm, singe, gap, meets, shed, reset, mercy, begin, bitten, catches, at, soil, kick: 130, tasty: bare,
    bodies(see) { if (B.state !== 'out') see(B.x, at('bw') / 2 - 10, B.y - at('bh'), B.y, false); },
    /** a move or a state by name, for pictures and tests. 'wobble' and 'dizzy' come with a dirty wash */
    force(s) {
      if (s === 'out') { beaten(); return; } if (s === 'sleep') { calm(); return; } if (!B.awake) { B.awake = M.met = true; M.foodT = 1; bar(true); }
      if (s === 'fill' || s === 'spit' || s === 'hop' || s === 'spin') begin(s); else if (s === 'wobble') { B.dirt = 1; stagger(); } else if (s === 'dizzy') { B.dirt = 1; stagger(); M.t = 0; } else if (s === 'hurt') { act('idle', 2); M.hurt = 2; } else if (s === 'stun') reel(); else act(s, s === 'wake' ? 1.5 : s === 'shake' ? SHAKE : 2);
    },
  };
}
