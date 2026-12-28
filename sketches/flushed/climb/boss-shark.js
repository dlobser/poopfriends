// The Disposal of the Kitchen Drain (contract R9.2): a big shark who lives in the grease trap and eats whatever comes down. See boss-monkey.js for what a boss is to the world.
// The floor of its room is under water (level.sea). Only what is over the water is drawn and can be hit; B.y is the waterline.
//   sleep (the fin goes to and fro) > wake > swim, and then one of
//   lunge:  the fin circles under him, then stays put and the water boils (the tell), then it comes straight up with its mouth open and hangs there: THE OPENING. It falls back with a splash: a wave both ways that shoves, no hurt
//   gulp:   head back at the surface, mouth wide: everything loose is pulled in, him too (on a ledge he can run against it): THE OPENING
//   spit:   cheeks full (the tell), then four to six bits of rubbish in high arcs. Bone and can hurt; fishbone and core are food where they land
//   thrash: rolls over (the tell), then slaps the water twice: each time a wave runs both ways along the lowest ledges. Jump it, be higher up, or be under water
// ITS TEETH ARE ITS HEALTH: three rows of eight, and the bare gums under them. Poop on its hide is worth a quarter; poop into its open mouth knocks teeth out.
// A row gone: sore (it flees to the wall on his side) > ache (still, its back fin up: everything counts three times, and the fin can be bitten) > dive: the next row has moved forward and it is quicker.
// The last row gone it has only its gums left: finish it in that ache, or new teeth have come through: four, the next time three, two, one, none (then any hit will do). out: belly up, a gummy grin.
import { CELL, HERO } from './consts.js';

const HW = HERO.w / 2, HH = HERO.h;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, toward = (v, t, d) => v < t ? Math.min(t, v + d) : Math.max(t, v - d);
// by phase (rows of teeth gone): seconds between moves, how fast it does things, bits of rubbish
const REST = [2.6, 2.2, 1.8], PACE = [1, 1.06, 1.12], BITS = [3, 3, 4], QUICKER = 1.12, FASTEST = 1.5;
const SWIM = 330, FLEE = 760;                     // px/s under water: between moves, and with a toothache
const ROWS = 3, ROW = 8, ALL = ROWS * ROW, GUMS = .08;       // GUMS: the share of its health that is left when the last tooth is out
const TOOTH = 24, HIDE = .25, EASE = .06, SOFTEST = 1;       // default chunks into the mouth that knock out one tooth; what a chunk on its hide is worth against one in its mouth (on easy EASE more each time it has flushed him, up to SOFTEST: who never finds the mouth still gets there; and a tenth more in its mouth)
const WET = .9;       // so much longer the sea boils when he was swimming as it began: he swims at a third of the pace he runs at
const SORE = 3, SHARE = 4, BITE = 1.3, BITE_T = .3, MOUTHFUL = 560, FIN = 6;       // toothache: everything counts so many times, the most teeth it loses in one ache, teeth a bite of fin costs it, seconds between two, cells of gut a bite fills, bites there are in a fin
const STOCK = 1200, HEAP = 150;                   // cells of rich food in the room when no more falls, and about one place when none falls there
const LIPS = 30;                                  // px round its open mouth where a shot is on its way in and not on its hide
const BOMB = 1.1, SINGE = 1, SMEAR = .92;         // a chili bomb on its hide, in teeth
const CIRCLE = .4, BOIL = .56, RISE = .2, HANG = 1.05, SNAP = .55, SURE = .46;       // the lunge: it follows him, it stays where it is (never under SURE), it comes up, it hangs there open, its jaws are shut
const OPEN = .55, SUCK = 2.4, REACH = 560;        // the gulp: opening up (already soft, not yet pulling), pulling, how far
const PULL = { ground: 118, air: 100, water: 70 };       // px/s he is pulled at (he runs 240, he swims 85)
const PUFF = .7, ROLL = .75, WAVE_V = 340, WAVE_GAP = .8, OVER = 30;       // tells of spit and thrash; the wave: px/s, seconds between two, how far over the lowest ledges it reaches
const ACHE = 5.2, DIVE = .9, TEETH_BACK = 4, MEAL = 150;       // seconds of ache; teeth it grows (he was flushed on easy, or its gums got away: then one less each time, and when none came the gums can be hurt at any time); a tooth on the ground: cells of gut
// Where things are in its pictures when a level comes without any (the tests in node): the numbers of the real ones; with pictures every number is read from the frame.
// From the waterline under the middle of what shows, y down, facing right: mouth (middle, width, height), back fin (middle, width, height), what can be hit (width, height)
const KEYS = ['mx', 'my', 'mw', 'mh', 'tx', 'ty', 'tw', 'th', 'bw', 'bh'], GEO = { fin0: [0, 0, 0, 0, -1, -32, 61, 63, 66, 58], fin1: [0, 0, 0, 0, -1, -30, 61, 60, 66, 58], peek: [0, 0, 0, 0, -129, -34, 64, 67, 200, 100], lunge0: [34, -169, 132, 64, 0, 0, 0, 0, 200, 240], lunge1: [25, -265, 160, 128, 0, 0, 0, 0, 204, 344], snap: [0, 0, 0, 0, 0, 0, 0, 0, 200, 286],
  gulp0: [56, -112, 144, 100, -142, -38, 72, 76, 230, 170], gulp1: [53, -125, 158, 116, -142, -37, 72, 74, 230, 174], spit: [0, 0, 0, 0, -135, -36, 68, 71, 230, 156], thrash: [0, 0, 0, 0, 0, 0, 0, 0, 330, 124], ache0: [0, 0, 0, 0, -86, -93, 88, 98, 310, 128], ache1: [0, 0, 0, 0, -86, -91, 88, 98, 310, 126], hurt: [104, -58, 108, 60, -86, -92, 86, 96, 310, 124], out: [0, 0, 0, 0, 0, 0, 0, 0, 330, 124] };
for (const n in GEO) GEO[n] = Object.fromEntries(KEYS.map((k, i) => [k, GEO[n][i]]));
const ACROSS = new Set(['mx', 'tx']), HINT = 'Poop slides off its hide. Its teeth are its health: poop in its mouth!';

export function shark(A) {
  const { level, AR, hero, parts, X, Y, VX, VY, IX, IY, R, ST, S2, GO, FL, shot, mat, amt, inFall, richM, setAmt, addCheck, cam, stats, shots, falls, rnd, ev, massOf, frameOf, put, art, strike, sweepX, blkAt, bar, restFlag, larder, fromSky, prize, hurl } = A, { V0, VOL, ACID } = A.N;
  // STAND-IN: a level without `sea` (R9.2) has its water 170 px deep over the floor
  const SEA = level.sea || { x0: AR.x0, x1: AR.x1, y: AR.floor - 170, depth: 170 }, W = SEA.y, X0 = Math.max(AR.x0, SEA.x0), X1 = Math.min(AR.x1, SEA.x1), MID = (X0 + X1) / 2;
  /** how high over the water the lowest ledges are: the waves run along them */
  const LOWEST = (() => { let y = -1e9; for (const l of AR.ledges || []) if (l.y < W - 20 && l.y > y) y = l.y; for (const q of level.rows || []) if (!(AR.ledges || []).length && q < W - 20 && q > y) y = q; return clamp(y < 0 ? 90 : W - y, 36, 130); })();
  const waves = [], teeth = [], plumes = [], bits = [];      // waves: { x, dir, r, hurt, hit }; teeth lying about: { x, y, vx, vy, t, rot, down, wet, gone }; plumes: { x, t, k }; bits: rubbish on its way up: { f, x, y, vx, vy, g, rot, o }
  const B = { kind: 'shark', name: 'The Disposal', hp: 100, max: 100, x: level.boss.x, y: W, state: 'sleep', phase: 0, awake: false, teeth: { rows: ROWS, left: ALL }, waves, sea: SEA, mouth: false };       // teeth: main draws the bar with it; mouth: is it open now
  const BE = { kind: 'boss', x: 0, y: 0, dead: -1, proof: true, inv: 0, slip: 0, grip: 0, glue: 0, air: true };
  const M = { t: 0, T: 1, dir: 1, flash: 0, hurt: 0, sum: 0, hitT: 0, hitV: 0, hx: 0, hy: 0, singeT: 0, time: 0, out: 0, foodT: 0, tick: 0, shutIn: false, on: false, done: 0, moves: 0, last: '', next: '', x1: 0, tx: 0, power: 0, spells: 0, grown: 0, lost: 0, bites: 0, biteT: 0, falls: 0, told: false, met: false, slidN: 0, side: 1, foamT: 0, dry: 0, chewT: 0, inMouth: 0, rowGone: false };
  const stageB = level.stage && level.stage.boss || {}; if (stageB.name) B.name = stageB.name;

  // ---- how it is
  const TV = () => B.max * (1 - GUMS) / ALL;      // what one tooth is, in health
  const left = () => clamp(Math.ceil((B.hp - GUMS * B.max) / TV() - 1e-6), 0, ALL), healthAt = (n) => B.max * GUMS + n * TV();
  function count() { const n = left(); B.teeth.left = n; B.teeth.rows = Math.ceil(n / ROW); return n; }
  const grade = () => clamp(ROWS - Math.ceil(left() / ROW), 0, 2);
  const pace = () => Math.min(FASTEST, PACE[B.phase] * QUICKER ** M.spells), under = () => ['sleep', 'swim', 'sore', 'dive'].includes(B.state);
  const since = () => M.T - M.t;
  /** the lunge, by the time it has gone on: 0 it follows him, 1 it stays put, 2 it comes up, 3 it hangs there, 4 its jaws are shut */
  const boil = () => Math.max(SURE, BOIL / pace()) + (M.wet ? WET : 0);
  function leg() { const s = since(), a = CIRCLE / pace(), b = a + boil(); return s < a ? 0 : s < b ? 1 : s < b + RISE ? 2 : s < b + RISE + HANG ? 3 : 4; }
  const risen = () => clamp((since() - CIRCLE / pace() - boil()) / RISE, 0, 1);
  /** which picture it is in */
  function pose() {
    const s = B.state, t = A.t, fin = 'fin' + (t * 5 & 1); if (s === 'wake' || s === 'peek') return 'peek'; if (s === 'lunge') return [fin, fin, risen() < .55 ? 'lunge0' : 'lunge1', 'lunge1', 'snap'][leg()];
    if (s === 'gulp') return since() < OPEN * .4 ? 'gulp0' : 'gulp' + (t * 6 & 1); if (s === 'spit') return 'spit'; if (s === 'thrash') return 'thrash'; if (s === 'ache') return M.hurt > 0 ? 'hurt' : 'ache' + (t * 2 & 1); if (s === 'snap') return 'snap'; if (s === 'out') return 'out'; return fin;
  }
  /** a number of the picture it is in: across it is mirrored with it */
  function at(k, n = pose()) { const f = frameOf('shark.' + n), g = GEO[n] || GEO.fin0, v = f && f[k] != null ? f[k] : g[k]; return ACROSS.has(k) ? v * M.dir : v; }
  const box = (x, y, bx, by, w, h) => Math.hypot(Math.max(0, Math.abs(x - bx) - w), Math.max(0, Math.abs(y - by) - h));
  /** its open mouth: { x, y, w, h (halves) }, or null while it is shut */
  function maw() {
    const s = B.state; if (!(s === 'gulp' || (s === 'lunge' && (leg() === 2 || leg() === 3)))) return null; const n = pose(), w = at('mw', n), h = at('mh', n); if (!(w > 0)) return null; const k = s === 'lunge' ? .25 + .75 * risen() : 1; return { x: B.x + at('mx', n) * k, y: W + at('my', n) * k, w: w / 2, h: h / 2 };
  }
  const within = (m, x, y, r) => m && Math.abs(x - m.x) < m.w + r && Math.abs(y - m.y) < m.h + r;
  /** px from (x, y) to its hide, 0 inside. Its open mouth is not hide */
  function gap(x, y) {
    if (B.state === 'out' || y > W + 6) return 1e9; const n = pose(), h = at('bh', n) * (B.state === 'lunge' && leg() === 2 ? .25 + .75 * risen() : 1), tw = at('tw', n); if (within(maw(), x, y, LIPS)) return 1e9;
    return Math.min(under() || (B.state === 'lunge' && leg() < 2) ? 1e9 : box(x, y, B.x, W - h / 2, at('bw', n) / 2, h / 2), tw > 0 ? box(x, y, B.x + at('tx', n), W + at('ty', n), tw / 2, at('th', n) / 2) : 1e9);
  }
  function act(state, secs) { B.state = state; M.t = M.T = secs; M.on = false; M.done = 0; }

  // ---- what it loses. All of it is counted in teeth
  /** n teeth worth of harm. A row stops it: then it has a toothache, and in that it loses SHARE teeth at most */
  function lose(n, x, y) {
    if (B.state === 'out' || !(n > 0)) return; const ache = B.state === 'ache', was = count(); let v = n * TV(); if (ache) v = Math.min(v, was ? Math.max(0, SHARE * TV() - M.lost) : B.hp);
    const floor = ache ? was ? healthAt(0) : 0 : was ? healthAt(Math.floor((was - 1) / ROW) * ROW) : M.rowGone || B.state === 'sore' ? B.hp : 0;       // it goes no further than the end of this row; bare gums cannot be hurt on the way to their ache, but when none is coming (no tooth has grown back, or he was flushed in between) anything will do
    v = Math.min(v, B.hp - floor); if (!(v > 0)) return; B.hp = Math.max(0, B.hp - v); if (B.hp < 1e-6) B.hp = 0; if (ache) M.lost += v; if (M.flash < -.14) M.flash = .1; M.hitV += v; M.hx = x; M.hy = y; if ((M.sum += v) > 6) { M.sum = 0; M.hurt = .3; }
    const now = count(); for (let k = now; k < was; k++) knockOut(x, y, k); if (ache && was && M.lost >= SHARE * TV() - .01) M.t = Math.min(M.t, .25);
    if (!ache && now < was && now % ROW === 0) M.rowGone = true;       // the row is gone: see step()
  }
  function harm(v, x, y) {                        // from the world: a blast, acid, a nut. HIT * a chunk is what it calls one default chunk
    if (B.state === 'sleep') M.power = 1; lose(v / A.N.HIT / TOOTH * worth(), x, y);
  }
  const worth = () => B.state === 'ache' ? SORE : Math.min(SOFTEST, HIDE + EASE * M.falls);
  /** what chunk i is worth: 1 for a default one that comes in at full speed */
  const force = (i) => massOf(i) * clamp(Math.max(Math.hypot(VX[i], VY[i]), Math.hypot(IX[i], IY[i])) / V0, .5, 1.6) * (FL[i] & ACID ? 2 : 1);
  function hit(i) {
    if (B.state === 'sleep') M.power = 1; lose(force(i) / TOOTH * worth(), X[i], Y[i]); if (B.awake && B.state !== 'ache' && !M.told && !under() && ++M.slidN > 8) { M.told = true; ev('bosshint', B.x, W - 160, 1); A.world.events[A.world.events.length - 1].text = HINT; }
    shot[i] = 0; VX[i] *= -.35; VY[i] *= .3; if ((!ST[i] || !S2[i]) && rnd() < SMEAR) { A.burnt += VOL * R[i] * R[i]; GO[i] = 1; }
  }
  function singe(k) { if (M.singeT > 0) return; M.singeT = SINGE; lose(BOMB * k * (B.state === 'ache' ? 2 : 1), B.x, W - 60); }
  /** a chunk he has fired is in its mouth: it is gone, and so are some teeth */
  function catches(i) { const m = maw(); if (!within(m, X[i], Y[i], R[i] * .5 + 4)) return false; M.inMouth++; lose(force(i) / TOOTH * (1 + Math.min(.6, .1 * M.falls)), m.x, m.y); A.burnt += VOL * R[i] * R[i]; return true; }
  function boomed(x, y, size) { if (within(maw(), x, y, 24)) lose(1.6 * size, x, y); }
  /** tooth number k flies out */
  function knockOut(x, y, k) { const m = maw(), a = (rnd() - .5) * 1.8, v = 330 + rnd() * 160; ev('tooth', x, y, k); teeth.push({ x: m ? m.x : B.x + M.dir * 50, y: m ? m.y : W - 90, vx: Math.sin(a) * v, vy: -Math.cos(a) * v, t: 0, rot: rnd() * 6, down: false, wet: false, gone: 0 }); if (teeth.length > 12) teeth.shift(); }

  // ---- loose matter
  function shed(i) { if (ST[i] || shot[i] > 0 || under() || B.state === 'out') return; const a = X[i] - B.x, w = at('bw') / 2 - 10; if (a > w || a < -w || Y[i] > W || Y[i] < W - at('bh') + 10) return; X[i] += (a < 0 ? -1 : 1) * Math.min(3, w - Math.abs(a) + .5); }
  function block() { const h = at('bh'); BE.x = B.x; BE.y = W - h / 2 + 18; if (under() || B.state === 'out' || (B.state === 'lunge' && leg() < 2)) { A.keepOut(0, 0, 0, 0); return; } const w = at('bw') / 2 - 14; A.keepOut(Math.floor((B.x - w) / CELL), Math.ceil((B.x + w) / CELL), Math.floor((W - h + 14) / CELL), Math.floor(W / CELL)); }
  /** poop and food in this box go down its throat (what stands there as part of the room does not) */
  function devour(x0, y0, x1, y1, food = true) {
    const GW = A.world.grid.w, a = Math.max(0, x0 / CELL | 0), b = Math.min(GW, x1 / CELL), c = Math.max(0, y0 / CELL | 0), d = y1 / CELL; let n = 0;
    for (let r = c; r < d; r++) for (let q = a; q < b; q++) { const i = r * GW + q; if (!amt[i] || !(mat[i] >= 128 || (food && richM[mat[i]] > 1))) continue; A.burnt += amt[i] / 255; inFall[i] = 0; setAmt(i, 0); n++; } if (n) addCheck(x0 - 8, y0 - 28, x1 + 8, y1 + 8); return n;
  }
  /** ripples where it is: the world makes them for whoever falls in; it makes its own */
  function foam(x, power) { const r = A.world.ripples; if (!r || r.n >= r.max) return; const i = r.n++; r.x[i] = x; r.y[i] = W; r.age[i] = 0; r.power[i] = clamp(power, 0, 1); }
  function plume(x, k = 1) { plumes.push({ x, t: 0, k }); foam(x, 1); ev('splash', x, W, k); }
  function makeWave(x, hurt) { for (const dir of [-1, 1]) waves.push({ x, dir, r: 30, hurt, hit: false }); ev('wave', x, W, hurt ? 1 : .6); }
  function stepWaves(dt, play) {
    const top = W - LOWEST - OVER; for (let k = waves.length - 1; k >= 0; k--) {
      const q = waves[k], r0 = q.r; q.r += WAVE_V * dt; const x = q.x + q.dir * q.r; if (x < X0 - 40 || x > X1 + 40) { waves.splice(k, 1); continue; }
      devour(Math.min(q.x + q.dir * r0, x) - 4, W - LOWEST - 60, Math.max(q.x + q.dir * r0, x) + 4, W - LOWEST + 6);       // it washes the lowest ledges clean: with a heap on it nobody gets out of the water onto one
      const d = (hero.x - q.x) * q.dir; if (!play || q.hit || d < r0 - HW - 14 || d > q.r + HW) continue; if (A.py < top || A.py - HH > W + 8) continue;       // over it, or under water
      q.hit = true; if (A.safe > 0 || A.world.debug.god) continue; if (q.hurt) strike(.5, q.dir, null); else { hero.vx = q.dir * 330; hero.vy = Math.min(hero.vy, -170); hero.onGround = false; ev('shove', hero.x, A.py, .6); }
    }
    for (let k = plumes.length - 1; k >= 0; k--) if ((plumes[k].t += dt) > .7) plumes.splice(k, 1);
  }
  function stepTeeth(dt) {
    let n = 0; for (let k = teeth.length - 1; k >= 0; k--) {
      const c = teeth[k]; c.t += dt; if (c.gone > 0) { if ((c.gone += dt) > .4) teeth.splice(k, 1); continue; }
      if (!c.down) {
        const sink = c.y > W; if (sink && !c.wet) { c.wet = true; foam(c.x, .3); } c.vy = sink ? toward(c.vy, 70, 1500 * dt) : Math.min(700, c.vy + 900 * dt); if (sink) c.vx *= 1 - 2 * dt; c.x = clamp(c.x + c.vx * dt, X0 + 16, X1 - 16); c.y += c.vy * dt; c.rot += c.vx * dt / 14;
        if (c.vy > 0 && blkAt(c.x, c.y + 13) && !blkAt(c.x, c.y - 6)) { c.down = true; c.y = Math.floor((c.y + 13) / CELL) * CELL - 13; c.t = 0; if (!c.wet) ev('land', c.x, c.y, .4); } else if (c.y > AR.floor + 40 || c.t > 9) teeth.splice(k, 1);
      } else if (!blkAt(c.x, c.y + 15) && !blkAt(c.x, c.y + 19)) { c.down = false; c.vy = 20; c.vx = 0; } else if (c.t > (c.wet ? 3 : 14) || ++n > 8) c.gone = .001;
    }
  }
  const toothM = (() => { for (const re of [/^Tooth/i, /^Food/i]) { const m = level.materials.findIndex((q) => q && re.test(q.name || '')); if (m > 0) return m; } return A.softId; })();
  const foodM = (re) => { for (const q of [re, /^Food/]) { const m = level.materials.findIndex((k) => k && q.test(k.name || '')); if (m > 0) return m; } return A.softId; };
  const lies = (x0, y0, x1, y1) => teeth.find((c) => c.down && !c.gone && c.x + 14 > x0 && c.x - 14 < x1 && c.y + 14 > y0 && c.y - 14 < y1);
  const bare = (x0, y0, x1, y1) => { if (B.state !== 'ache' || M.bites >= FIN) return false; const x = B.x + at('tx'), y = W + at('ty'), w = at('tw') / 2, h = at('th') / 2 + 14; return x1 > x - w && x0 < x + w && y1 > y - h && y0 < y + h; };
  /** his teeth close on this box: its back fin, or one of its own that lies about: { v: cells, m: material }, or null */
  function bitten(x0, y0, x1, y1) {
    if (M.biteT <= 0 && bare(x0, y0, x1, y1)) { M.biteT = BITE_T; M.bites++; M.flash = .12; M.hurt = .3; lose(BITE, (x0 + x1) / 2, (y0 + y1) / 2); ev('finbite', B.x + at('tx'), W + at('ty'), M.bites); const m = foodM(/^Food (fish|noodle)/i); return { v: MOUTHFUL / (richM[m] || 1), m }; }
    const c = lies(x0, y0, x1, y1); if (!c) return null; teeth.splice(teeth.indexOf(c), 1); return { v: MEAL / (richM[toothM] || 1), m: toothM };
  }

  // ---- food. It has to come down on the ledges: what falls in the water is the shark's
  /** cells of food that lie about (x, y) already: the ledges are narrow, a second feast on the first would wall him in */
  const heap = (x, y) => { const GW = A.world.grid.w; let n = 0; for (let r = Math.max(0, y - 60 >> 2); r < y + 70 >> 2; r++) for (let q = Math.max(0, x - 80 >> 2); q < Math.min(GW, x + 80 >> 2); q++) { const i = r * GW + q; if (amt[i] && mat[i] < 128 && richM[mat[i]] > 1) n++; } return n; };
  /** a place over a ledge, near him if there is one, with little on it */
  function shelf() { let best = null; for (let k = 0; k < 26; k++) { const x = k < 16 ? hero.x + (rnd() - .5) * 760 : X0 + 60 + rnd() * (X1 - X0 - 120); if (x < X0 + 50 || x > X1 - 50 || Math.abs(x - hero.x) < 60) continue; let y = AR.y0 + 60; while (y < W && !blkAt(x, y)) y += 8; if (y >= W - 20) continue; if (heap(x, y) > HEAP) continue; if (blkAt(x - 26, y + 10) && blkAt(x + 26, y + 10)) return x; best = best == null ? x : best; } return best; }
  function feed(dt) {
    const rate = Math.max(0, A.world.tune.bossFood); if ((M.foodT -= dt * rate) > 0 || !rate) return; M.foodT = 1.7 + rnd() * .5;
    const n = larder() + falls.reduce((s, f) => s + (f.kind === 'rich' ? f.big ? 350 : 160 : 0), 0) + shots.reduce((s, q) => s + (q.kind === 'toss' ? q.big ? 350 : 160 : 0), 0); if (n > (B.state === 'out' ? 300 : STOCK)) return;
    const big = M.tick++ % 3 === 0, x = shelf(); if (x == null && n > 500) { M.foodT = .6; return; } fromSky('rich', big, M.tick === 1 ? .4 : .6, x == null ? undefined : x);
  }

  // ---- it against him
  /** out of its mouth, across the room */
  function spat(m) { const s = hero.x < MID ? 1 : -1; if (A.safe > 0) return false; ev('chomp', m.x, m.y, 1); strike(1, s, null); hero.vx = s * 430; hero.vy = -470; hero.onGround = false; return true; }
  function touch() {
    if (!B.awake || B.state === 'out') return; const m = maw(), x = hero.x, py = A.py;
    const lip = B.state === 'gulp' ? -26 : 34;       // a lunge has him when he is well in its mouth, not at the corner of it
     if (m && x + HW > m.x - m.w + lip && x - HW < m.x + m.w - lip && py > m.y - m.h + 10 && py - HH < (B.state === 'gulp' || leg() === 2 ? W + 4 : m.y + m.h - 10)) { if (spat(m) && B.state === 'gulp') { act('snap', SNAP); } return; }
    if (under() || B.state === 'ache' || (B.state === 'lunge' && leg() < 2)) return; const h = at('bh') - 20, a = x - B.x, w = at('bw') / 2 - 16 + HW;       // its side pushes him away and does not hurt
    if (Math.abs(a) < w && py > W - h && py - HH < W + 10) { const s = a < 0 ? -1 : 1; hero.x += sweepX(x - HW, py - HH, x + HW, py, s * Math.min(6, w - Math.abs(a))); if (hero.vx * s < 120) hero.vx = s * 120; }
  }
  function suck(dt, play) {
    const m = maw(); if (!m) return; const far = (d) => clamp(1.5 - d / REACH, 0, 1);
    if (play && !A.world.debug.god) { const dx = m.x - hero.x, wet = A.py > W + 4, up = clamp(1 - (W - A.py - 160) / 420, .3, 1), v = (wet ? PULL.water : hero.onGround ? PULL.ground * up : PULL.air * up) * far(Math.abs(dx)); if (Math.abs(dx) > 4) hero.x += sweepX(hero.x - HW, A.py - HH, hero.x + HW, A.py, Math.sign(dx) * Math.min(Math.abs(dx), v * dt)); }
    for (let i = 0; i < parts.n; i++) { const dx = m.x - X[i], dy = m.y - Y[i], d = Math.hypot(dx, dy) || 1; if (d > REACH * .7) continue; if (d < 46 && !ST[i] && shot[i] <= 0) { GO[i] = 1; A.burnt += VOL * R[i] * R[i]; continue; } const k = (shot[i] > 0 || ST[i] ? 160 : 1500) * far(d) * dt / d; VX[i] += dx * k; VY[i] += dy * k; }
    for (const s of shots) { const dx = m.x - s.x, dy = m.y - s.y, d = Math.hypot(dx, dy) || 1; if (d < 60 && s.t > .5) { s.t = 99; ev('gulpdown', s.x, s.y, 1); } else if (d < REACH * .6 && s.kind === 'toss') { s.vx += dx / d * 700 * far(d) * dt; s.vy += dy / d * 500 * far(d) * dt; } }
  }

  // ---- what it does
  const inRoom = (x, m = 150) => clamp(x, X0 + m, X1 - m);
  /** the nearest place to x with nothing hanging over the water there: it wants room for its head and for what it spits */
  function clearing(x) { const open = (q) => { for (let a = -70; a <= 70; a += 20) for (let h = 24; h < 300; h += 12) if (blkAt(q + a, W - h)) return false; return true; }; for (let d = 0; d <= 420; d += 20) for (const s of [1, -1]) { const q = x + s * d * (x < MID ? 1 : -1); if (q > X0 + 150 && q < X1 - 150 && open(q)) return q; } return inRoom(x, 190); }
  const spotFor = (k, side) => k === 'lunge' ? inRoom(hero.x, 90) : k === 'thrash' ? inRoom(hero.x + side * 330, 190) : clearing(inRoom(hero.x + side * (k === 'spit' ? 300 : 250), 190));
  function choose() {
    const n = M.moves, l = M.last, low = A.py > W - LOWEST - 40; let k = ['lunge', 'spit', 'gulp', 'thrash'][n];       // the first four are the lesson
    if (!k) { const o = { lunge: l === 'lunge' ? .45 : 1.25, gulp: l === 'gulp' ? .1 : 1.2 + .5 * M.dry, spit: l === 'spit' ? .1 : .85, thrash: l === 'thrash' ? .05 : low ? 1 : .4 }; let u = rnd() * (o.lunge + o.gulp + o.spit + o.thrash); k = (u -= o.lunge) < 0 ? 'lunge' : (u -= o.gulp) < 0 ? 'gulp' : (u -= o.spit) < 0 ? 'spit' : 'thrash'; }
    M.dry = k === 'gulp' ? 0 : M.dry + 1; M.side = hero.x < MID ? 1 : -1;       // it opens up on the open side of him, not between him and the wall
    M.next = k; M.x1 = spotFor(k, M.side);
  }
  function begin(k) {
    M.moves++; M.last = k; M.next = ''; const P = pace(), face = hero.x < B.x ? -1 : 1;
    if (k === 'lunge') { M.wet = A.py > W + 4 ? 1 : 0; act(k, CIRCLE / P + boil() + RISE + HANG + SNAP); M.tx = 0; ev('circle', B.x, W, 1); } else if (k === 'gulp') { M.dir = face; act(k, OPEN + SUCK); plume(B.x, .5); ev('gulp', B.x, W - 100, 1); }
    else if (k === 'spit') { M.dir = face; act(k, PUFF / P + .8); plume(B.x, .4); ev('cheeks', B.x, W - 100, 1); } else if (k === 'thrash') { M.dir = face; act(k, ROLL / P + WAVE_GAP + .5); plume(B.x, .5); ev('thrash', B.x, W - 60, 1); } else act(k, 1.2);
  }
  /** which way it faces so that its fin is toward the wall, where the ledges are */
  const finSide = () => M.side * (Math.sign((frameOf('shark.ache0') || GEO.ache0).tx) || 1);
  /** a row of teeth is gone */
  function sting() { M.rowGone = false; waves.length = 0; act('sore', 2.2); M.lost = M.bites = 0; M.side = hero.x < MID ? -1 : 1; M.x1 = M.side < 0 ? X0 + 215 : X1 - 215; ev('row', B.x, W - 120, B.teeth.rows); plume(B.x, .8); }
  function lob() {
    const n = BITS[B.phase], x = B.x + M.dir * 56, y = W - 110, g = 900, enough = larder() > STOCK * 1.3; for (let k = 0; k < n; k++) {
      const T = 1.25 + k * .12, off = [0, -1, 1, -2, 2, -3][k] * 130, tx = inRoom(hero.x + (k ? off : clamp(hero.vx * T * .4, -90, 90)), 40), ty = A.py - 24, food = k % 2 === 1, fish = (k + M.moves * 2) % 4 === 1, vx = (tx - x) / T, vy = (ty - y) / T - g * T / 2;
      bits.push(food && !enough ? { kind: 'toss', f: fish ? 'trash.fishbone' : 'trash.core', x, y, vx, vy, g, rot: k, o: { m: foodM(fish ? /^Food fish/i : /^Food (banana|peel|apple)/i), g, half: true, r: 20 } } : { kind: 'suds', f: k % 4 < 2 ? 'trash.bone' : 'trash.can', x, y, vx, vy, g, rot: k, o: { g, r: 20, hp: 3, life: 1 } });
    }
    ev('spit', x, y, n);
  }
  /** going up it flies past the ledges; once it comes down and is clear of them it is a thrown thing like any other */
  function stepBits(dt, play) {
    for (let k = bits.length - 1; k >= 0; k--) {
      const c = bits[k]; c.vy = Math.min(800, c.vy + c.g * dt); c.x = clamp(c.x + c.vx * dt, X0 + 22, X1 - 22); c.y += c.vy * dt; c.rot += c.vx * dt / 30; const open = !blkAt(c.x - 18, c.y) && !blkAt(c.x + 18, c.y) && !blkAt(c.x, c.y - 18) && !blkAt(c.x, c.y + 18);
      if (play && c.vy < 0 && A.safe <= 0 && Math.abs(c.x - hero.x) < HW + 14 && c.y > A.py - HH - 12 && c.y < A.py + 12) { strike(.5, Math.sign(c.vx) || 1, null); }
      if (c.vy > 0 && open) { const s = hurl(c.kind, c.f, c.x, c.y, c.vx, c.vy, c.o); s.rot = c.rot; bits.splice(k, 1); } else if (c.y > W) bits.splice(k, 1);
    }
  }
  /** asleep again, the door open. The teeth it has lost stay lost */
  function calm() { B.awake = false; B.mouth = false; B.x = level.boss.x; act('sleep', 1); M.power = M.moves = M.lost = M.bites = M.out = M.dry = 0; M.last = M.next = ''; M.rowGone = false; waves.length = teeth.length = plumes.length = bits.length = 0; bar(false); count(); block(); }
  function reset() { A.lockUp(); B.max = B.hp = 100 * Math.max(.05, A.world.tune.bossHealth * (stageB.health || 1)); B.phase = 0; for (const k in M) M[k] = typeof M[k] === 'string' ? '' : typeof M[k] === 'boolean' ? false : 0; M.T = M.dir = 1; calm(); }
  /** he was flushed, on easy: four teeth have grown back (from the third time on one less each time, never under one before the eighth), and what lay in the water is gone. The food on the ledges stays */
  function mercy() { if (B.state === 'out') return; B.hp = Math.min(B.max, healthAt(Math.min(ALL, count() + Math.max(M.falls > 7 ? 0 : 1, TEETH_BACK - Math.max(0, M.falls - 1))))); M.falls++; M.time = 0; devour(X0, W, X1, AR.floor); calm(); B.phase = grade(); }
  function beaten() {
    B.hp = 0; B.awake = B.mouth = false; count(); B.x = inRoom(B.x, 190); M.dir = level.exit.x < B.x ? -1 : 1; act('out', 1); waves.length = 0; stats.boss = Math.max(.1, M.time); block(); for (const s of shots) s.spent = true; cam.shake = Math.max(cam.shake, 9); plume(B.x, 1); ev('bossdown', B.x, W - 80, 1); prize(hero.x, Math.max(AR.y0 + 80, A.py - 150), 0);       // the hearts come down on him: out over the water they would sink
  }
  function step(dt) {
    M.flash -= dt; M.hurt -= dt; M.singeT -= dt; M.biteT -= dt; M.foamT -= dt; M.chewT -= dt; if ((M.hitT -= dt) <= 0 && M.hitV > 0) { ev('bosshit', M.hx, M.hy, M.hitV); M.hitV = 0; M.hitT = .1; }
    const play = A.world.state === 'play', inside = A.py <= AR.floor + .5; stepTeeth(dt); stepWaves(dt, play); stepBits(dt, play);
    if (B.state === 'out') { if (play && inside) feed(dt * .5); return; } if (B.hp <= 0) { beaten(); return; }
    if (!B.awake) {
      const D = AR.door; B.phase = grade(); block(); B.x = level.boss.x + Math.sin(A.t * .5) * 150; M.dir = Math.cos(A.t * .5) < 0 ? -1 : 1;       // to and fro
      if (!play || !inside || (D && A.py > W - 20 && hero.x + HW > D.x0 - 1 && hero.x - HW < D.x1 + 1) || !(M.power || M.met || Math.abs(hero.x - B.x) < 480 || A.py < W - 10)) return;       // clear of the door, and near, or up out of the water
      B.awake = M.met = true; M.foodT = .05; M.tick = 0; M.power = 0; act('wake', 1.6); M.dir = hero.x < B.x ? -1 : 1; restFlag(); plume(B.x, .8); ev('boss', B.x, W - 100, 1); bar(true); return;
    }
    M.time += dt; M.out = !inside && play && A.py > AR.floor + 40 ? M.out + dt : 0; if (M.out > 1.5) { calm(); return; }
    const p = grade(); if (p > B.phase && B.state === 'swim') { B.phase = p; ev('bossroar', B.x, W - 100, p); } if (play) feed(dt);
    if (M.rowGone && B.state !== 'sore' && B.state !== 'ache') { sting(); return; }
    const speed = Math.max(.1, A.world.tune.bossSpeed), q = dt * speed; M.t -= q; const over = M.t <= 0, P = pace();
    const swim = (x, v) => { const d = x - B.x; if (Math.abs(d) < 2) return true; if (Math.abs(d) > 12) M.dir = d < 0 ? -1 : 1; B.x += Math.sign(d) * Math.min(Math.abs(d), v * q); if (M.foamT <= 0) { M.foamT = .22; foam(B.x - M.dir * 30, .35); } return Math.abs(x - B.x) < 2; };
    if (under() && M.chewT <= 0) { M.chewT = .1; if (devour(B.x - 70, W + 4, B.x + 70, AR.floor) > 30) ev('munch', B.x, W, .5); }       // what is in the water is his
    switch (B.state) {
      case 'wake': if (over) act('swim', .8); break;
      case 'swim': {                              // to and fro near him, then to where the next move is
        if (!play || !inside) { M.t = Math.max(M.t, .3); swim(MID + Math.sin(A.t * .7) * 300, SWIM * .6); break; } if (!M.next && M.t < .75) choose(); if (M.next) { if (M.next === 'lunge') M.x1 = inRoom(hero.x, 90); if (swim(M.x1, SWIM * P) && over || M.t < -2.2) begin(M.next); } else swim(inRoom(hero.x + Math.sin(A.t * 1.3) * 260, 80), SWIM * .55 * P); break;
      }
      case 'peek': if (over) act('swim', REST[B.phase]); break;
      case 'lunge': {
        const k = leg(); if (k === 0) { B.x = toward(B.x, inRoom(hero.x + Math.sin(since() * 17) * 26, 60), 460 * q); M.dir = Math.cos(since() * 17) < 0 ? -1 : 1; } else if (k === 1) { M.dir = hero.x < B.x ? -1 : 1; if (M.foamT <= 0) { M.foamT = .09; foam(B.x + (rnd() - .5) * 70, .7); } }
        if (k >= 2 && !M.done) { M.done = 1; plume(B.x, 1); cam.shake = Math.max(cam.shake, 5); ev('lunge', B.x, W - 160, 1); } if (k === 2 || k === 3) devour(B.x - 70, W - at('bh') * risen(), B.x + 70, W, false); if (k === 4 && M.done < 2) { M.done = 2; ev('snap', B.x, W - 240, 1); }
        if (over) { plume(B.x, 1); makeWave(B.x, false); act('swim', REST[B.phase] / P); } break;
      }
      case 'gulp': if (since() > OPEN && play) { if (!M.on) { M.on = true; ev('suck', B.x, W - 100, 1); } suck(q, play); if (M.foamT <= 0) { M.foamT = .2; foam(B.x + M.dir * 90 + (rnd() - .5) * 120, .5); } } if (over) { act('snap', SNAP * .7); ev('snap', B.x, W - 100, .7); } break;
      case 'snap': if (over) { plume(B.x, .6); act('swim', REST[B.phase] / P); } break;
      case 'spit': if (!M.on && since() > PUFF / P) { M.on = true; lob(); } if (over) { plume(B.x, .5); act('swim', REST[B.phase] / P); } break;
      case 'thrash': while (M.done < 2 && since() > ROLL / P + M.done * WAVE_GAP) { M.done++; M.on = true; M.dir = -M.dir; plume(B.x, .9); makeWave(B.x, true); cam.shake = Math.max(cam.shake, 5); } if (over) act('swim', REST[B.phase] / P); break;
      case 'sore': if (swim(M.x1, FLEE) || over) { act('ache', ACHE); M.dir = finSide(); plume(B.x, .7); ev('bosseat', B.x, W - 100, 1); } break;       // its fin to the wall, where the ledges are
      case 'ache': if (over) { if (!left()) { const n = Math.max(0, TEETH_BACK - M.grown++); if (n) { B.hp = healthAt(n); count(); ev('teethback', B.x, W - 60, n); } } M.spells++; M.lost = M.bites = 0; plume(B.x, .8); act('dive', DIVE); ev('dive', B.x, W, 1); } break;
      case 'dive': swim(MID, SWIM * 1.4); if (over) act('swim', .7); break;
    }
    B.mouth = !!maw(); block();
  }

  // ---- the picture
  function draw() {
    const t = A.t, s = B.state, n = pose(), l = s === 'lunge' ? leg() : -1, jig = (s === 'spit' && !M.on) || l === 1 ? Math.sin(t * 60) * 1.8 : s === 'ache' ? Math.sin(t * 9) * 1.2 : s === 'thrash' ? Math.sin(t * 34) * 5 : 0, bob = l > 1 ? 0 : Math.sin(t * 2.6) * 2.5;
    if (s === 'gulp') put('whirl.' + (t * 8 & 1), B.x + at('mx', n), W + 4, 0, M.dir, clamp(since() * 3, 0, 1) * .9, 0);
    if (s === 'dive') { put('shark.' + n, B.x, W + 50 * clamp(since() / .3, 0, 1), 0, M.dir, clamp(1 - since() / .3, 0, 1), 0); return; }
    put('shark.' + n, B.x + jig, W + bob, s === 'thrash' ? Math.sin(t * 17) * .06 : s === 'gulp' ? Math.sin(t * 20) * .012 : 0, M.dir, 1, clamp(M.flash * 4, 0, .3), l === 2 ? .35 + .65 * risen() : 1);
  }
  /** in front of everybody but the hero: splashes, waves, the teeth that fly */
  function over() {
    const t = A.t, k = (LOWEST + OVER + 6) / 60; for (const p of plumes) put('splash.' + (p.t < .22 ? 0 : 1), p.x, W + 6, 0, 1, clamp((.7 - p.t) * 4, 0, 1), 0, (.45 + .6 * p.k) * (.6 + .4 * Math.min(1, p.t * 6)));
    for (const q of waves) put('wave', q.x + q.dir * q.r, W + 4, Math.sin(t * 20 + q.x) * .03, q.dir, clamp(q.r / 60, 0, 1) * (q.hurt ? 1 : .75), 0, q.hurt ? k : k * .75);
    for (const c of bits) put(c.f, c.x, c.y, c.rot, 1, 1, 0);
    for (const c of teeth) put('tooth', c.x, c.y, c.rot, 1, c.gone ? 1 - c.gone / .4 : 1, 0);
  }

  return {
    rec: B, M, mark: BE, half: 150, waves, teeth, bits, step, draw, over, touch, hit, harm, singe, gap, shed, reset, mercy, begin, bitten, catches, boomed, at, maw, pose, kick: 160, sea: SEA, lowest: LOWEST, healthAt, leg,
    tasty: (x0, y0, x1, y1) => bare(x0, y0, x1, y1) || !!lies(x0, y0, x1, y1),
    bodies(see) { if (!under() && B.state !== 'out') see(B.x, at('bw') / 2 - 10, W - at('bh'), W, false); },
    /** a move or a state by name, for pictures and tests */
    force(s) {
      if (s === 'out') { beaten(); return; } if (s === 'sleep') { calm(); return; } if (!B.awake) { B.awake = M.met = true; M.foodT = 1; M.moves = 9; bar(true); } M.rowGone = false; waves.length = 0;
      if (s === 'lunge') { B.x = inRoom(hero.x, 90); begin(s); } else if (s === 'gulp' || s === 'spit' || s === 'thrash') { M.next = s; B.x = spotFor(s, hero.x < MID ? 1 : -1); begin(s); }
      else if (s === 'sore' || s === 'ache' || s === 'hurt') { if (left() > ROW * (ROWS - 1) || left() % ROW) B.hp = healthAt(Math.max(0, Math.floor((left() - 1) / ROW) * ROW)); count(); B.phase = grade(); sting(); if (s !== 'sore') { B.x = M.x1; act('ache', ACHE); M.dir = finSide(); ev('bosseat', B.x, W - 100, 1); if (s === 'hurt') M.hurt = 2; } }
      else act(s, s === 'wake' ? 1.6 : s === 'dive' ? DIVE : s === 'snap' ? SNAP : 2); block();
    },
  };
}
