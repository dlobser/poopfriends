// The Hand (contract R9.3), the last boss: a giant hand in a yellow rubber glove that comes down into the bathroom on a long arm. Whoever keeps flushing. See boss-monkey.js for what a boss is to the world.
// B.x, B.y is the middle of its palm. It is in front of the room: ledges do not stop it, and it is not in his way either.
//   sleep (up out of sight) > wake > wait (it hangs over him, fingers drumming) > point (it has picked), and then one of
//   shadow > slap:  a shadow on the row he is on, then the flat hand. One heart under it, and a shock both ways along the row (half). It stays down: its fingers are there to be pooped on
//   claw > grab > shut:  an open claw over him, then down on where he was. In it: half a heart, a squeeze (hold), and he is thrown down. Else the fist closes on air and is still
//   flick:  three bath toys, one after another
//   reach > pull:  from the first disgust on. It hauls the lever down and the room is flushed: under cover he is safe, else a heart and down to the floor. Poop on the lever: slip, no flush, and it is still for a second
// ITS FINGERS ARE ITS WEAKNESS: poop on the glove is worth a quarter. A soiled finger curls away (there is a gap in the slap where it was). All five soiled:
// eww > wipe, low over the floor: everything counts three times, and each finger can be bitten once. Then it is clean, shakes its fist, and is quicker. out: a floppy wave, and it is pulled up out of sight.
import { CELL, HERO } from './consts.js';

const HW = HERO.w / 2, HH = HERO.h;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, toward = (v, t, d) => v < t ? Math.min(t, v + d) : Math.max(t, v - d);
// by phase (spells of disgust it has had): seconds between moves; how much quicker it is after each
const REST = [1.5, 1.3, 1.1], QUICKER = 1.12, FASTEST = 1.5;
const BITS = 20, UNIT = .127, HIDE = .25, EASE = .06, SOFTEST = .6;         // default chunks that soil a finger (and the lever); what one on a fingertip takes from its health; what one on the glove is worth against that (on easy EASE more each time he was flushed, up to SOFTEST: who never thinks of the fingers still gets there)
const SORE = 3, SHARE = 21, BITE = 6.9, BITE_T = .3, MOUTHFUL = 480;        // disgust: everything counts so many times, the most it loses in one spell, a bite of finger (a second of poop), seconds between two, cells of gut it fills
const STOCK = 1100, NEAR = 150, HEAP = 150;        // cells of rich food in the room when no more falls (more than that and he has to wade) unless there are fewer than NEAR about him; and about one place when none falls there
const TIP = 30, LEVER = 48;                       // px round a fingertip, and round the lever, that take poop
const BOMB = 2.6, SINGE = 1, SMEAR = .92, BACK = 12;         // a chili bomb on the glove; health that is back when he was flushed on easy
const REACHES = 155, FOLLOW = 250, POINT = .4;      // how high over his feet the lowest clean fingertip hangs (soil the long ones and it comes down to him with the thumb), px/s it follows him at, seconds it points
const SHADOW = .7, LOCK = .54, STAY = 1, SHOCK_V = 370, SHOCK_R = 290;      // the slap: the shadow shows, and stays where it is for the last LOCK of it; it stays down; px/s and reach of the shock
const CLAW = .6, DIVE = 400, STEER = 30, GRIP = 50, SHUT = .8, SQUEEZE = .4;         // the grab: the tell, px/s down, px/s it still follows him, how near its middle is caught
const STANDS = 120, WIDE = 110;                   // the palm over the row it has slapped; half as wide as the shadow, and as what the flat hand hurts: its outer fingers only show
const COCK = .5, FLICK = .42, REACH = 1.2, PULL = .3, FLOOD = 2.6, SLIP = 1, EWW = 2, WIPE = 3.5, FIST = 1.1;
const TOYS = ['toy.duck', 'toy.boat', 'toy.brush'], HINT = 'It hates dirty fingers. Poop on all five!';
// Where things are in its pictures when a level comes without any (the tests in node): the numbers of the real ones; with pictures all of it is read from the frame. From the middle of the palm, y down: the five fingertips (thumb first), the wrist, the palm's box
const GEO = {}; for (const [n, f, w, p] of [
  ['wait0', [[151, 92], [86, 201], [16, 239], [-40, 226], [-92, 191]], [6, -172], [185, 177]], ['wait1', [[171, 57], [85, 210], [36, 234], [-24, 198], [-87, 169]], [-4, -172], [185, 177]], ['point', [[53, 49], [124, 232], [28, 44], [-12, 49], [-50, 49]], [-24, -172], [202, 196]],
  ['slap0', [[102, 47], [209, -97], [232, -76], [233, -50], [213, -20]], [-70, -172], [215, 134]], ['slap1', [[-178, 36], [-116, 74], [-28, 92], [74, 84], [158, 52]], [0, -172], [224, 96]], ['grab0', [[138, 106], [98, 214], [26, 244], [-50, 236], [-118, 194]], [0, -172], [176, 168]],
  ['grab1', [[44, 58], [58, 44], [20, 48], [-20, 46], [-58, 40]], [0, -172], [176, 168]], ['flick0', [[160, 27], [137, 58], [143, 175], [75, 217], [12, 212]], [-70, -172], [232, 228]], ['flick1', [[185, -46], [244, 99], [143, 175], [75, 217], [12, 212]], [-70, -172], [232, 228]],
  ['reach', [[111, -110], [239, -51], [250, 10], [232, 67], [185, 116]], [-236, -172], [196, 203]], ['pull', [[72, -12], [66, -31], [52, 5], [31, 39], [8, 70]], [-196, -172], [231, 234]], ['eww0', [[214, -25], [114, 231], [4, 257], [-107, 229], [-193, 139]], [34, -172], [202, 196]],
  ['eww1', [[184, -114], [198, 161], [98, 238], [-12, 255], [-119, 209]], [-30, -172], [200, 193]], ['wipe', [[108, 124], [44, 212], [-7, 220], [-56, 207], [-103, 176]], [16, -172], [193, 185]], ['hurt', [[68, 76], [192, 11], [13, 50], [-26, 43], [-63, 32]], [26, -172], [198, 191]],
  ['fist', [[64, 35], [71, 17], [38, 36], [0, 50], [-37, 60]], [-84, -172], [229, 225]], ['out', [[103, 132], [96, 231], [33, 259], [-27, 250], [-80, 212]], [30, -172], [207, 201]]]) GEO[n] = { f0: f[0], f1: f[1], f2: f[2], f3: f[3], f4: f[4], wx: w[0], wy: w[1], pw: p[0], ph: p[1] };
const KEYS = ['f0', 'f1', 'f2', 'f3', 'f4'];

export function hand(A) {
  const { level, AR, hero, parts, X, Y, VX, VY, IX, IY, R, ST, S2, GO, FL, shot, mat, amt, occ, inFall, richM, setAmt, addCheck, cam, stats, shots, rnd, massOf, frameOf, put, strike, sweepX, blkAt, bar, restFlag, prize, hurl, falls, fromSky, larder } = A, { V0, VOL, ACID } = A.N;
  const X0 = AR.x0, X1 = AR.x1, MID = (X0 + X1) / 2, FLOOR = AR.floor, HX = level.boss.x, HY = level.boss.y, UP = Math.min(HY, AR.y0) - 330;        // HX, HY: where the arm comes in; UP: out of sight
  const LV = level.lever || null, SIDE = LV && LV.x < MID ? -1 : 1;       // a level without a lever is never flushed
  const shocks = [], dirt = [0, 0, 0, 0, 0], eaten = [false, false, false, false, false];        // shocks: { x, y, dir, r, hit, end }; dirt: 0 clean .. 1 soiled, thumb first; eaten: bitten in this spell
  const B = { kind: 'hand', name: 'The Hand', hp: 100, max: 100, x: HX, y: UP, state: 'sleep', phase: 0, awake: false, dirt, lever: 0, flood: 0 };       // lever: how dirty it is, 0..1; flood: seconds of flush left
  const BE = { kind: 'boss', x: 0, y: 0, dead: -1, proof: true, inv: 0, slip: 0, grip: 0, glue: 0, air: true };
  const M = { t: 0, T: 1, dir: 1, flash: 0, hurt: 0, sum: 0, hitT: 0, hitV: 0, hx: 0, hy: 0, singeT: 0, time: 0, out: 0, foodT: 0, tick: 0, shutIn: false, done: 0, moves: 0, last: '', next: '', tx: 0, ty: 0, x0: 0, y0: 0, spells: 0, lost: 0, biteT: 0, falls: 0, told: false, slidN: 0, dry: 0, eww: false, heldX: 0, heldY: 0, wash: 0, col: 0 };
  const stageB = level.stage && level.stage.boss || {}; if (stageB.name) B.name = stageB.name;
  /** an event, with fields of its own */
  const ev = (type, x, y, v, more) => { A.ev(type, x, y, v); if (more) { const l = A.world.events, e = l[l.length - 1]; if (e && e.type === type) Object.assign(e, more); } };

  // ---- how it is
  const pace = () => Math.min(FASTEST, QUICKER ** M.spells), since = () => M.T - M.t, disgusted = () => B.state === 'eww' || B.state === 'wipe';
  function pose() {
    const s = B.state, t = A.t; if (s === 'shadow') return 'slap0'; if (s === 'slap') return 'slap1'; if (s === 'claw' || s === 'grab') return 'grab0'; if (s === 'shut' || s === 'hold') return 'grab1'; if (s === 'flick') return M.done && since() - COCK / pace() - (M.done - 1) * FLICK < .2 ? 'flick1' : 'flick0';
    if (s === 'eww' || s === 'wipe') return M.hurt > 0 ? 'hurt' : s === 'wipe' ? 'wipe' : 'eww' + (t * 9 & 1); if (s === 'slip') return 'eww' + (t * 9 & 1); if (s === 'point' || s === 'reach' || s === 'pull' || s === 'fist' || s === 'out') return s; return 'wait' + (t * 3 & 1);
  }
  const num = (k, n) => { const f = frameOf('hand.' + n), g = GEO[n]; return f && f[k] != null ? f[k] : g[k]; };
  /** fingertip k in the picture n, from the palm, mirrored with it */
  const tipAt = (k, n) => { const p = num(KEYS[k], n); return [p[0] * M.dir, p[1]]; };
  const tip = (k, n = pose()) => { const p = tipAt(k, n); return [B.x + p[0], B.y + p[1]]; };
  const lowest = (n) => { let y = 0; for (const k of KEYS) y = Math.max(y, num(k, n)[1]); return y; }, middle = (n) => { let x = 0, y = 0; for (const k of KEYS) { const p = num(k, n); x += p[0] / 5; y += p[1] / 5; } return [x, y]; };
  /** how high over his feet its palm hangs */
  const hover = () => { let y = 0; for (let k = 0; k < 5; k++) if (dirt[k] < 1) y = Math.max(y, num(KEYS[k], 'wait0')[1]); return REACHES + (y || lowest('wait0')); };
  /** the hollow of the claw, from the palm */
  const hollow = () => { const m = middle('grab0'); return [m[0] * M.dir, m[1] * .75]; };
  const hidden = () => B.state === 'sleep' || B.state === 'out';
  const dirty = () => dirt.reduce((n, d) => n + (d >= 1 ? 1 : 0), 0);
  /** is finger k curled away: a soiled one, except while it is disgusted: then all five stick out */
  const curled = (k) => dirt[k] >= 1 && !disgusted();
  function tipOn(x, y, r) { const n = pose(); let b = -1, bd = r; for (let k = 0; k < 5; k++) { if (curled(k)) continue; const [tx, ty] = tip(k, n), d = Math.hypot(x - tx, y - ty); if (d < bd) { bd = d; b = k; } } return b; }
  /** px from (x, y) to it, 0 inside */
  function gap(x, y) {
    if (hidden() || Math.abs(x - B.x) > 420 || Math.abs(y - B.y) > 420) return 1e9; const n = pose(), w = num('pw', n) / 2, h = num('ph', n) / 2; let d = Math.hypot(Math.max(0, Math.abs(x - B.x) - w), Math.max(0, Math.abs(y - B.y) - h));
    for (let k = 0; k < 5; k++) { if (curled(k)) continue; const [tx, ty] = tip(k, n); d = Math.min(d, Math.max(0, Math.hypot(x - tx, y - ty) - TIP + 6)); } return d;
  }
  function act(state, secs) { B.state = state; M.t = M.T = secs; M.done = 0; M.x0 = B.x; M.y0 = B.y; }

  // ---- what it loses
  function lose(v, x, y) {
    if (B.state === 'out' || !(v > 0)) return; if (disgusted()) v = Math.min(v, Math.max(0, SHARE - M.lost)); if (!(v > 0)) return; B.hp = Math.max(0, B.hp - v); if (B.hp < 1e-6) B.hp = 0; if (M.flash < -.14) M.flash = .1; M.hitV += v; M.hx = x; M.hy = y; if (!disgusted()) return;
    M.lost += v; if ((M.sum += v) > 5) { M.sum = 0; M.hurt = Math.max(M.hurt, .3); } if (M.lost >= SHARE - .01) { if (B.state === 'eww') act('wipe', .3); else M.t = Math.min(M.t, .3); }
  }
  const worth = () => Math.min(SOFTEST, HIDE + EASE * M.falls);
  /** what chunk i is worth: 1 for a default one that comes in at full speed */
  const force = (i) => massOf(i) * clamp(Math.max(Math.hypot(VX[i], VY[i]), Math.hypot(IX[i], IY[i])) / V0, .5, 1.6) * (FL[i] & ACID ? 2 : 1);
  /** n default chunks at (x, y): on a fingertip they count in full and soil it (true), on the glove they slide off (false) */
  function poop(n, x, y) {
    if (disgusted()) { lose(n * UNIT * SORE, x, y); return true; } const k = tipOn(x, y, TIP + 10); if (k < 0) { lose(n * UNIT * worth(), x, y); return false; }
    const was = dirt[k]; dirt[k] = Math.min(1, was + n / BITS); lose(n * UNIT, x, y); if (dirt[k] >= 1 && was < 1) { const c = dirty() - 1; ev('finger', x, y, c / 4, { n: c }); if (c === 4) M.eww = true; } return true;
  }
  function harm(v, x, y) { if (B.awake) poop(v / A.N.HIT, x, y); }        // from the world: a blast, acid, a nut. HIT * a chunk is what it calls one default chunk
  function hit(i) {
    if (!poop(force(i), X[i], Y[i]) && B.awake && !M.told && ++M.slidN > 8) { M.told = true; ev('bosshint', B.x, B.y, 1, { text: HINT }); }
    shot[i] = 0; VX[i] *= -.35; VY[i] *= .3; if ((!ST[i] || !S2[i]) && rnd() < SMEAR) { A.burnt += VOL * R[i] * R[i]; GO[i] = 1; }
  }
  function singe(k) { if (M.singeT > 0 || !B.awake) return; M.singeT = SINGE; lose(BOMB * k * (disgusted() ? 2 : 1), B.x, B.y); }
  /** poop on the lever stays on it */
  function soilLever(v) { const was = B.lever; B.lever = Math.min(1, was + v); if (B.lever >= 1 && was < 1) ev('smear', LV.x, LV.y, .5); }
  function catches(i) { if (!LV || Math.abs(X[i] - LV.x) > LEVER || Math.abs(Y[i] - LV.y) > LEVER) return false; soilLever(force(i) / BITS); A.burnt += VOL * R[i] * R[i]; return true; }
  function boomed(x, y, size) { if (LV && Math.hypot(x - LV.x, y - LV.y) < LEVER + 30) soilLever(1); if (!B.awake || disgusted()) return; for (let k = 0; k < 5; k++) { const [tx, ty] = tip(k); if (!curled(k) && Math.hypot(x - tx, y - ty) < 60 + 20 * size) poop(BITS * .7 * size, tx, ty); } }
  const foodM = (() => { for (const re of [/^Food (sausage|ham|banana)/i, /^Food/]) { const m = level.materials.findIndex((q) => q && re.test(q.name || '')); if (m > 0) return m; } return A.softId; })();
  /** the finger his teeth would close on in this box, or -1: only while it is disgusted, and each of them once */
  function bare(x0, y0, x1, y1) { if (!disgusted() || M.biteT > 0) return -1; const n = B.state === 'wipe' ? 'wipe' : 'eww0'; for (let k = 0; k < 5; k++) { if (eaten[k]) continue; const [x, y] = tip(k, n); if (x1 > x - 20 && x0 < x + 20 && y1 > y - 44 && y0 < y + 26) return k; } return -1; }
  function bitten(x0, y0, x1, y1) { const k = bare(x0, y0, x1, y1); if (k < 0) return null; const [x, y] = tip(k, B.state === 'wipe' ? 'wipe' : 'eww0'); eaten[k] = true; M.biteT = BITE_T; M.flash = .12; lose(BITE, x, y); M.hurt = .28; ev('finbite', x, y, eaten.filter(Boolean).length); return { v: MOUTHFUL / (richM[foodM] || 1), m: foodM }; }

  // ---- food. The room is all ledges: it falls where he is, not where some lies already
  /** cells of rich food within w, h px of (x, y) */
  const heap = (x, y, w, h) => { const GW = A.world.grid.w; let n = 0; for (let r = Math.max(0, y - h >> 2); r < y + h >> 2; r++) for (let q = Math.max(0, x - w >> 2); q < Math.min(GW, x + w >> 2); q++) { const i = r * GW + q; if (amt[i] && mat[i] < 128 && richM[mat[i]] > 1) n++; } return n; };
  function shelf() { let best = null, bd = 1e9; for (let k = 0; k < 24; k++) { const x = clamp(hero.x + (rnd() - .5) * 640, X0 + 60, X1 - 60); if (Math.abs(x - hero.x) < 60) continue; let y = AR.y0 + 60; while (y < FLOOR && !blkAt(x, y)) y += 8; const d = Math.abs(y - A.py) + (heap(x, y, 80, 60) > HEAP ? 2000 : 0) + (y < A.py - 90 ? 200 : 0); if (d < bd) { bd = d; best = x; } } return best; }       // the place whose ground is nearest to his own height
  function feed(dt) {
    const rate = Math.max(0, A.world.tune.bossFood); if ((M.foodT -= dt * rate) > 0 || !rate) return; M.foodT = 1.75 + rnd() * .5; const n = larder() + falls.reduce((s, f) => s + (f.kind === 'rich' ? f.big ? 350 : 160 : 0), 0) + shots.reduce((s, q) => s + (q.kind === 'toss' ? q.big ? 350 : 160 : 0), 0);
    if (n > (B.state === 'out' ? 300 : STOCK) && (B.state === 'out' || n > STOCK * 1.8 || heap(hero.x, A.py - 27, 260, 90) >= NEAR)) return; const big = M.tick++ % 3 === 0, x = shelf(); fromSky('rich', big, M.tick === 1 ? .4 : .6, x == null ? undefined : x);
  }

  // ---- the flush. What is cover is the shaft's rule (A.covered); one heart and down to the floor is this fight's own
  const covered = (x, y) => A.covered(x, y);
  /** the sheet of water the renderer draws, in world.torrents: it goes in and comes out again, the list is the world's */
  const sheet = { x0: X0, x1: X1, top: AR.y0, bottom: AR.y0, strength: 0 };
  function pour(on) { const l = A.world.torrents; if (!l) return; const k = l.indexOf(sheet); if (!on) { if (k >= 0) l.splice(k, 1); return; } const t = FLOOD - B.flood; sheet.bottom = Math.min(FLOOR, AR.y0 + t * 2600); sheet.strength = clamp(Math.min(B.flood * 3, t * 5), 0, 1); if (k < 0) l.push(sheet); }
  const spared = [], ROOF = 60;       // columns that wait; so far to each side of him
  function rinse(col) {
    const GW = A.world.grid.w; let a = 0, b = 0; for (let r = Math.max(0, AR.y0 / CELL | 0) + 1; r < FLOOR / CELL; r++) { const i = r * GW + col; if (!occ[i]) continue; if (mat[i] < 128) break; A.burnt += amt[i] / 255; inFall[i] = 0; setAmt(i, 0); a ||= r; b = r; } if (b) addCheck(col * CELL - 8, a * CELL - 28, col * CELL + 12, b * CELL + 8);
  }
  function flood(dt, play) {
    B.flood = Math.max(0, B.flood - dt); pour(B.flood > 0); const t = FLOOD - B.flood;
    for (let n = 0; n < 6 && M.col < X1 / CELL; n++, M.col++) if (Math.abs(M.col * CELL + 2 - hero.x) < ROOF && covered(hero.x, A.py)) spared.push(M.col); else rinse(M.col);        // his piles in the open are washed away, a few columns a step; what he shelters under holds until the water stops
    for (let i = 0; i < parts.n; i++) if (!ST[i] && Y[i] < FLOOR && Y[i] > AR.y0 && shot[i] <= 0) VY[i] = Math.min(420, VY[i] + 1500 * dt);
    if (play && t > .25 && B.flood > 0 && !A.world.debug.god && A.py <= FLOOR + 4 && !covered(hero.x, A.py)) {
      if (!M.wash) { M.wash = 1; ev('washed', hero.x, A.py, 1); if (A.safe <= 0) strike(1, 0, null); }
      if (A.py < FLOOR - 6) {                     // over the nearer edge of what he stands on, and down
        hero.vy = Math.max(hero.vy, 300); if (hero.onGround) { let d = 0; for (let k = 8; k < 700 && !d; k += 8) d = !blkAt(hero.x + k, A.py + 3) ? 1 : !blkAt(hero.x - k, A.py + 3) ? -1 : 0; hero.x += sweepX(hero.x - HW, A.py - HH, hero.x + HW, A.py, (d || 1) * 270 * dt); }
      }
    }
    if (B.flood <= 0) { M.wash = 0; for (const c of spared) rinse(c); spared.length = 0; ev('flushend', LV.x, LV.y, 1); }
  }

  // ---- it against him
  function shock(x, y) { for (const dir of [-1, 1]) shocks.push({ x, y, dir, r: 60, hit: false, end: 0 }); ev('shock', x, y, 1); }
  function stepShocks(dt, play) {
    for (let k = shocks.length - 1; k >= 0; k--) {
      const q = shocks[k]; if (q.end > 0) { if ((q.end += dt) > .2) shocks.splice(k, 1); continue; } const r0 = q.r; q.r += SHOCK_V * dt; const x = q.x + q.dir * q.r; if (q.r > SHOCK_R || x < X0 + 10 || x > X1 - 10 || (q.r > 130 && !blkAt(x, q.y + 3)) || blkAt(x, q.y - 14)) { q.end = .001; continue; }
      const d = (hero.x - q.x) * q.dir; if (!play || q.hit || d < r0 - HW - 12 || d > q.r + HW || A.py < q.y - 30 || A.py > q.y + 12) continue; q.hit = true; if (A.safe <= 0) strike(.5, q.dir, null);
    }
  }
  /** his piles in this box are knocked to bits: what lands on him frees him too, if he has walled himself in */
  function sweep(x0, y0, x1, y1) {
    const GW = A.world.grid.w; let n = 0; for (let r = Math.max(0, y0 / CELL | 0); r < y1 / CELL; r++) for (let q = Math.max(0, x0 / CELL | 0); q < Math.min(GW, x1 / CELL); q++) { const i = r * GW + q; if (!amt[i] || mat[i] < 128) continue; A.burnt += amt[i] / 255; inFall[i] = 0; setAmt(i, 0); n++; } if (n) addCheck(x0 - 8, y0 - 28, x1 + 8, y1 + 8);
  }
  /** is x under the flat hand: its palm, and each finger that is not curled away */
  function under(x) { if (Math.abs(x - B.x) > WIDE) return false; let clean = false, gone = false; for (let k = 0; k < 5; k++) { const d = Math.abs(x - tip(k, 'slap1')[0]); if (dirt[k] < 1) clean ||= d < 16 + HW; else gone ||= d < 44; } return clean || (!gone && Math.abs(x - B.x) < num('pw', 'slap1') / 2 - 6); }
  /** what he stands on, or will: the first clay under (x, y) */
  function ground(x, y) { let r = Math.ceil((y - 4) / CELL); while (r * CELL < FLOOR && !occ[r * A.world.grid.w + (x / CELL | 0)]) r++; return Math.min(FLOOR, r * CELL); }
  function choose() {
    if (M.next) { const k = M.next; M.next = ''; return k; } const k = ['slap', 'grab', 'flick'][M.moves]; if (k) return k;       // the first three are the lesson
    const l = M.last, o = { slap: l === 'slap' ? .4 : 1.3, grab: l === 'grab' ? .2 : 1.1, flick: l === 'flick' ? .05 : .8, reach: LV && M.spells ? .35 * Math.max(0, M.dry - 1) : 0 };
    let u = rnd() * (o.slap + o.grab + o.flick + o.reach); return (u -= o.slap) < 0 ? 'slap' : (u -= o.grab) < 0 ? 'grab' : (u -= o.flick) < 0 ? 'flick' : 'reach';
  }
  function begin(k) {
    const P = pace(); M.moves++; M.last = k; M.dry = k === 'reach' ? 0 : M.dry + 1; if (k === 'slap' || k === 'grab') M.dir = hero.x < B.x ? -1 : 1;
    if (k === 'slap') { act('shadow', Math.max(.56, SHADOW / P)); M.tx = hero.x; M.ty = ground(hero.x, A.py); ev('slapwarn', M.tx, M.ty, 1); } else if (k === 'grab') { act('claw', Math.max(.5, CLAW / P)); ev('grab', B.x, B.y, 1); } else if (k === 'flick') { act('flick', COCK / P + 3 * FLICK + .25); ev('flick', B.x, B.y, 1); }
    else if (k === 'reach') { const m = middle('reach'); M.dir = SIDE * (Math.sign(m[0]) || 1); act('reach', REACH); M.tx = LV.x - m[0] * M.dir; M.ty = LV.y - m[1]; ev('reach', B.x, B.y, 1); ev('flushwarn', LV.x, LV.y, 1, { dur: REACH }); }
  }
  function toy(k) {
    const [x, y] = tip(1, 'flick1'), tx = hero.x + clamp(hero.vx * .35, -80, 80), ty = A.py - 26, g = 420, T = clamp(Math.hypot(tx - x, ty - y) / 430, .45, 1.1); hurl('suds', TOYS[k % 3], x, y, (tx - x) / T, (ty - y) / T - g * T / 2, { g, r: 20, hp: 3, life: T + .7 }); ev('toy', x, y, k);
  }
  function calm() { B.awake = false; B.x = HX; B.y = UP; B.flood = 0; pour(false); act('sleep', 1); M.moves = M.lost = M.out = M.dry = M.wash = 0; M.last = M.next = ''; M.eww = dirty() === 5; eaten.fill(false); shocks.length = 0; bar(false); A.keepOut(0, 0, 0, 0); }
  function reset() { A.lockUp(); B.max = B.hp = 100 * Math.max(.05, A.world.tune.bossHealth * (stageB.health || 1)); B.phase = 0; dirt.fill(0); B.lever = 0; for (const k in M) M[k] = typeof M[k] === 'string' ? '' : typeof M[k] === 'boolean' ? false : 0; M.T = M.dir = 1; calm(); }
  /** he was flushed, on easy: some of its health is back (less from the third time on). Its fingers are as dirty as he left them */
  function mercy() { if (B.state === 'out') return; B.hp = Math.min(B.max, B.hp + Math.max(2, BACK - 3 * Math.max(0, M.falls - 1))); M.falls++; M.time = 0; calm(); }
  function beaten() {
    B.hp = 0; B.awake = false; B.flood = 0; pour(false); act('out', 4); shocks.length = 0; stats.boss = Math.max(.1, M.time); A.keepOut(0, 0, 0, 0); for (const s of shots) s.spent = true; cam.shake = Math.max(cam.shake, 9); ev('bossdown', B.x, B.y, 1); ev('lidopen', level.exit.x, level.exit.y, 1); prize(B.x, clamp(B.y, AR.y0 + 80, FLOOR - 120), 0);
  }
  function step(dt) {
    M.flash -= dt; M.hurt -= dt; M.singeT -= dt; M.biteT -= dt; if ((M.hitT -= dt) <= 0 && M.hitV > 0) { ev('bosshit', M.hx, M.hy, M.hitV); M.hitV = 0; M.hitT = .1; }
    const play = A.world.state === 'play', inside = A.py <= FLOOR + .5; stepShocks(dt, play); if (B.flood > 0) flood(dt, play);
    if (B.state === 'out') { M.t -= dt; if (since() > 1.7) B.y = Math.max(UP, B.y - 260 * dt * clamp(since() - 1.7, .2, 2)); if (play && inside) feed(dt * .5); return; } if (B.hp <= 0) { beaten(); return; }
    if (!B.awake) {
      const D = AR.door; if (!play || !inside || (D && A.py > FLOOR - 20 && hero.x + HW > D.x0 - 1 && hero.x - HW < D.x1 + 1)) return;       // clear of the door
      B.awake = true; M.foodT = .05; M.tick = 0; B.x = HX; act('wake', 1.7); restFlag(); ev('boss', B.x, AR.y0 + 100, 1); bar(true); return;
    }
    M.time += dt; M.out = !inside && play && A.py > FLOOR + 40 ? M.out + dt : 0; if (M.out > 1.5) { calm(); return; } if (play) feed(dt);
    const speed = Math.max(.1, A.world.tune.bossSpeed), q = dt * speed, P = pace(), high = Math.max(AR.y0 + 40, A.py - hover()), inX = (x, m = 100) => clamp(x, X0 + m, X1 - m); M.t -= q; const over = M.t <= 0, rest = () => act('wait', REST[B.phase] / P);
    if (M.eww && !disgusted() && !['hold', 'pull', 'wake'].includes(B.state)) { M.eww = false; M.lost = 0; eaten.fill(false); act('eww', EWW); M.tx = inX(hero.x, 230); ev('eww', B.x, B.y, 1); ev('bosseat', B.x, B.y, 1); cam.shake = Math.max(cam.shake, 4); return; }
    const go = (x, y, v) => { const dx = x - B.x, dy = y - B.y, d = Math.hypot(dx, dy); if (d <= v * q) { B.x = x; B.y = y; return true; } B.x += dx / d * v * q; B.y += dy / d * v * q; return false; }, glide = (x, y, k) => { const e = k * k * (3 - 2 * k); B.x = M.x0 + (x - M.x0) * e; B.y = M.y0 + (y - M.y0) * e; };
    switch (B.state) {
      case 'wake': glide(inX(HX), Math.max(AR.y0 + 60, FLOOR - 640), clamp(since() / 1.2, 0, 1)); if (over) act('wait', .9); break;
      case 'wait': { const x = inX(hero.x + Math.sin(A.t * 1.7) * 46); B.x = toward(B.x, x, (Math.abs(x - B.x) > 260 ? 2 : 1) * FOLLOW * P * q); B.y = toward(B.y, high + Math.sin(A.t * 2.3) * 14, 330 * P * q); M.dir = hero.x < B.x - 60 ? -1 : hero.x > B.x + 60 ? 1 : M.dir; if (over && play && inside) { act('point', POINT / P); ev('point', B.x, B.y, 1); } break; }
      case 'point': if (over) { if (play && inside) begin(choose()); else rest(); } break;
      case 'shadow':                              // over him, then over where he was
        if (M.t > LOCK / Math.min(P, 1.2)) { M.tx = inX(hero.x, 60); M.ty = ground(hero.x, A.py); } B.x = toward(B.x, M.tx, 900 * q); B.y = toward(B.y, M.ty - STANDS - 200, 900 * q); if (over) { B.x = M.tx; act('slap', STAY / P + .1); } break;
      case 'slap':
        if (!M.done) { const y = M.ty - STANDS; B.y = toward(B.y, y, 2600 * q); if (B.y < y - .5) break; M.done = 1; M.t = M.T = STAY / P; cam.shake = Math.max(cam.shake, 8); ev('slap', B.x, M.ty, 1); if (play && A.safe <= 0 && A.py > M.ty - 70 && A.py - HH < M.ty && under(hero.x)) strike(1, Math.sign(hero.x - B.x) || 1, null); sweep(B.x - 150, M.ty - 110, B.x + 150, M.ty); shock(B.x, M.ty); } else if (over) rest(); break;
      case 'claw': { const h = hollow(); go(inX(hero.x) - h[0], Math.max(AR.y0 - 60, A.py - 277 - h[1]), 760); if (over) { M.tx = hero.x; M.ty = A.py - 27; act('grab', 1.6); } break; }
      case 'grab': {
        const h = hollow(); M.tx = toward(M.tx, hero.x, STEER * q); if (!go(M.tx - h[0], M.ty - h[1], DIVE * P) && !over) break; sweep(B.x + h[0] - 80, B.y + h[1] - 80, B.x + h[0] + 80, B.y + h[1] + 60); const d = Math.hypot(hero.x - B.x - h[0], (A.py - 27 - B.y - h[1]) * .8);
        if (play && A.safe <= 0 && !A.world.debug.god && d < GRIP - 6 * dirty()) { act('hold', SQUEEZE); M.heldX = hero.x; M.heldY = A.py; strike(.5, 0, null); ev('squeeze', hero.x, A.py - 27, 1); } else { act('shut', SHUT / P); ev('clench', B.x, B.y, 1); } break;
      }
      case 'hold': if (play) { hero.x = M.heldX; A.py = hero.y = M.heldY; hero.vx = hero.vy = 0; } if (over) { if (play) { hero.vx = (hero.x < MID ? 1 : -1) * 460; hero.vy = -380; hero.onGround = false; ev('thrown', hero.x, A.py - 27, 1); } act('shut', SHUT / P); } break;       // out into the open middle of the room, and down
      case 'shut': if (over) rest(); break;
      case 'flick': B.x = toward(B.x, inX(hero.x + (hero.x < MID ? 210 : -210), 120), 260 * q); B.y = toward(B.y, high + 30, 300 * q); M.dir = (hero.x < B.x ? -1 : 1) * (Math.sign(num('f1', 'flick1')[0]) || 1); while (M.done < 3 && since() > COCK / P + M.done * FLICK) { if (play) toy(M.done); M.done++; } if (over) rest(); break;
      case 'reach': glide(M.tx, M.ty, clamp(since() / (REACH * .75), 0, 1)); if (!over) break; if (B.lever >= 1) { B.lever = 0; act('slip', SLIP); ev('slippery', LV.x, LV.y, 1); ev('shake', B.x, B.y, 1); } else { act('pull', PULL + FLOOD); ev('pull', LV.x, LV.y, 1); } break;
      case 'slip': B.x = M.x0 + Math.sin(A.t * 40) * 3; B.y = toward(B.y, M.y0 + 60, 120 * q); if (over) rest(); break;
      case 'pull': { const m = middle('pull'); B.x = LV.x - m[0] * M.dir; B.y = LV.y + 26 * clamp(since() / PULL, 0, 1) - m[1]; if (!M.done && since() > PULL) { M.done = 1; B.flood = FLOOD; M.col = Math.ceil(X0 / CELL); spared.length = 0; M.wash = 0; cam.shake = Math.max(cam.shake, 7); ev('flush', LV.x, LV.y, 1, { dur: FLOOD }); } if (over && B.flood <= 0) rest(); break; }
      case 'eww': glide(M.tx, FLOOR - lowest('eww0') - 26, clamp(since(), 0, 1)); if (over) { act('wipe', WIPE); ev('wipe', B.x, B.y, 1); } break;
      case 'wipe': B.x = inX(M.x0 + Math.sin(since() * 2.6) * 40, 150); B.y = toward(B.y, FLOOR - lowest('wipe') - 26, 200 * q); if (!over || B.hp <= 0) break; dirt.fill(0); eaten.fill(false); M.lost = 0; M.spells++; B.phase = Math.min(2, M.spells); act('fist', FIST); if (LV) M.next = 'reach'; ev('bossroar', B.x, B.y, B.phase); break;       // clean again, and the next thing it does is flush him
      case 'fist': go(inX(B.x), high + 60, 420); if (over) act('wait', .6); break;
    }
    const n = pose(); let b = null; for (let k = 0; k < 5; k++) { if (curled(k)) continue; const [x, y] = tip(k, n), d = Math.hypot(x - hero.x, y - A.py); if (!b || d < b[2]) b = [x, y, d]; } BE.x = b ? b[0] : B.x; BE.y = (b ? b[1] : B.y) + 18;       // a magnet pulls to the nearest clean finger
  }

  // ---- the picture
  function draw() {
    if (LV) { put('lever.' + (B.state === 'pull' ? 1 : 0), LV.x, LV.y, B.state === 'reach' && since() > REACH * .7 ? Math.sin(A.t * 50) * .04 : 0, -SIDE, 1, 0); if (B.lever > .1) put('smear', LV.x, LV.y, 1, 1, clamp(B.lever, 0, 1), 0, .6 + .7 * B.lever); }
    if (B.state === 'shadow') put('shadow', M.tx, M.ty - 2, 0, 1, clamp(since() / .2, 0, 1), 0, .7 + .35 * since() / M.T);
  }
  /** it is in front of everybody but the hero */
  function over() {
    for (const q of shocks) put('shock', q.x + q.dir * q.r, q.y + 2, 0, q.dir, q.end ? 1 - q.end / .2 : clamp((SHOCK_R - q.r) / 60, .3, 1), 0);
    if (B.state === 'sleep' || (B.state === 'out' && B.y <= UP + 1)) return;
    const s = B.state, t = A.t, n = pose(), jig = s === 'eww' ? Math.sin(t * 46) * 4 : s === 'claw' ? Math.sin(t * 40) * 1.6 : s === 'hold' ? Math.sin(t * 60) * 2 : 0, rot = s === 'out' ? Math.sin(t * 5) * .16 : s === 'fist' ? Math.sin(t * 16) * .12 : s === 'wipe' ? Math.sin(t * 14) * .05 : 0, x = B.x + jig, y = B.y;
    const top = Math.min(AR.y0, cam.y) - 8, wx = B.x + num('wx', n) * M.dir; for (let wy = B.y + num('wy', n), k = 0; wy > top && k < 12; wy -= 128, k++) put('hand.arm', wx, wy, 0, M.dir, 1, 0);       // its arm, straight up out of sight
    put('hand.' + n, x, y, rot, M.dir, 1, clamp(M.flash * 4, 0, .3)); if (s === 'out') return;
    const c = Math.cos(rot), z = Math.sin(rot); for (let k = 0; k < 5; k++) if (dirt[k] > .15) { const [a, b] = tipAt(k, n); put('smear', x + a * c - b * z, y + a * z + b * c, k * 1.3, 1, clamp(dirt[k] * 1.2, 0, 1), 0, .5 + .5 * dirt[k]); }
  }

  return {
    rec: B, M, mark: BE, half: 60, kick: 160, step, draw, over, touch() { }, hit, harm, singe, gap, shed() { }, reset, mercy, begin, bitten, catches, boomed, tip, pose, covered, shocks, under, dirty, eaten, lever: LV, ground,
    tasty: (x0, y0, x1, y1) => bare(x0, y0, x1, y1) >= 0, bodies() { },
    /** a move or a state by name, for pictures and tests */
    force(s) {
      if (s === 'out') { if (B.y < AR.y0) { B.x = clamp(hero.x, X0 + 100, X1 - 100); B.y = Math.max(AR.y0 + 40, A.py - hover()); } beaten(); return; } if (s === 'sleep') { calm(); return; } if (!B.awake) { B.awake = true; M.foodT = 1; M.moves = 9; bar(true); } shocks.length = 0; B.flood = 0; pour(false); M.next = ''; M.eww = false; B.x = clamp(hero.x, X0 + 100, X1 - 100); B.y = Math.max(AR.y0 + 40, A.py - hover());
      if (s === 'slap' || s === 'grab' || s === 'flick' || (s === 'reach' && LV)) begin(s); else if (s === 'pull' && LV) { begin('reach'); B.x = M.tx; B.y = M.ty; act('pull', PULL + FLOOD); }
      else if (s === 'eww') { dirt.fill(1); act('wait', 1); M.eww = true; } else if (s === 'wipe' || s === 'hurt') { dirt.fill(1); M.lost = 0; eaten.fill(false); B.x = clamp(hero.x, X0 + 230, X1 - 230); B.y = FLOOR - lowest('wipe') - 26; act('wipe', WIPE); ev('bosseat', B.x, B.y, 1); if (s === 'hurt') M.hurt = 2; }
      else act(s, { wake: 1.7, fist: FIST, slip: SLIP, shut: SHUT, wait: 1, point: POINT }[s] || 1);
    },
  };
}
