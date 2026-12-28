// The Stoker of the Boiler Room (contract R8.1): a big fire salamander who keeps the furnace. See boss-monkey.js for what a boss is to the world.
// The fire is his strength, and it breathes through three flues. While it burns, poop bakes off him (a quarter of its worth).
//   sleep > wake > idle, and then one of
//   stoke: two shovel-loads into the door: the fire climbs back to what the open flues allow
//   fling: the shovel low and heaped (the tell), then three to five coals in high arcs. They glow for 3 s where they land, then they are food. Poop cools one at once
//   valve: goes to the other side of the furnace from the hero (nobody has to get past him to be safe) and heaves at a wheel while the pipes of ONE row hiss (the tell), then steam blasts along that row. The others are safe
//   lash:  turns his back and trembles (the tell), then whips his tail along the floor: jump it
//   walk:  between his places beside the furnace. Touching him costs half a heart
// All three flues plugged: cold (shuffles to the furnace on the hero's side) > doze (everything counts three times, and his tail can be bitten off) > relight
// (the plugs pop out one after another, and he is quicker than before). out: on his back, the furnace dark for good.
import { CELL, HERO } from './consts.js';

const HW = HERO.w / 2, HH = HERO.h;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, toward = (v, t, d) => v < t ? Math.min(t, v + d) : Math.max(t, v - d);
// by phase (whole, below two thirds, below a third): seconds between moves, how fast he does things, coals in a shovel
const REST = [3.1, 2.63, 2.16], PACE = [1, 1.08, 1.16], COALS = [3, 4, 5], QUICKER = 1.12, FASTEST = 1.7;
const RUN = 190, CRAWL = 150;                     // px/s: on all fours, and when he is cold
const TELL = { fling: 1.08, valve: 1.55, lash: .78 }, BLAST = 1.6, JET_V = 1500, JET_H = 60;       // seconds of warning at pace 1 (never under LEAST); the steam: seconds, how fast it fills the row, how high it stands
const LEAST = { fling: .6, valve: .9, lash: .5 };
const COLD = 1.5, DOZE = 9, POPS = [.5, .9, 1.3], WAKE = 1.7;       // relight: when each plug pops, and all of it
const WORTH = 1.6, BAKED = .25, EASE = .1, SOFTEST = .8, ASLEEP = 3, SHARE = .52, BOMB = 5, SINGE = 1, SMEAR = .92;       // what poop is worth on him (against the monkey's 1), then while the fire burns and while he dozes (each time he has flushed the player, on easy, the fire bakes off EASE less, down to SOFTEST: who never finds the flues still gets there); SHARE: the most he loses in one doze
const BITE = 6, BITE_T = .3, BITES = 3, MOUTHFUL = 680;       // a bite of tail: off his health (of 100), seconds between two, how many till it comes off, cells of gut it fills
const TIDY = 2;                                   // seconds between two breaths of an open flue that bake its mouth clear
const PLUG = 40, MOUTH = 44;                      // default chunks that plug a flue (three quarters of a second of a plain cannon that all goes in); how near the middle of the mouth counts as in
const GLOW = 3, COAL_R = 20, COAL_T = 16, COAL_MAX = 7, MEAL = 520;       // a coal: seconds it is hot, size, how long it lies about, how many cool ones at most, cells of gut
// Where things are in his pictures when a level comes without any (the tests in node); with pictures every number is read from the frame. The same as stokerAt in sprites.js gives:
// face, shovel blade or hand, tail (middle, width, height), body (width, height); from the floor point under him, y down, facing right
const KEYS = ['fx', 'fy', 'hx', 'hy', 'tx', 'ty', 'tw', 'th', 'bw', 'bh'], GEO = { sleep: [82, -60, 128, -134, -72, -36, 293, 72, 267, 150], walk0: [140, -106, -108, -158, -190, -64, 98, 95, 282, 156], walk1: [142, -100, -104, -162, -186, -72, 102, 109, 278, 150], stoke0: [4, -256, -138, -112, -183, -38, 177, 77, 165, 306], stoke1: [58, -246, 214, -104, -175, -52, 159, 90, 173, 296],
  fling0: [44, -226, 146, -50, -181, -41, 160, 81, 162, 276], fling1: [14, -268, 138, -344, -173, -36, 176, 71, 158, 318], valve: [4, -252, -116, -226, 174, -37, 174, 75, 165, 302], lash: [-62, -180, -126, -14, 259, -38, 268, 75, 169, 230], cold0: [8, -214, 30, -136, -69, -33, 207, 65, 165, 264], cold1: [3, -208, 26, -132, -71, -33, 207, 65, 162, 258],
  doze: [58, -176, 103, -42, -235, -33, 208, 66, 169, 226], stub: [58, -176, 103, -42, -124, -45, 72, 66, 169, 226], relight: [42, -246, -103, -42, -180, -37, 171, 74, 165, 296], hurt: [-28, -252, 166, -290, -158, -83, 146, 132, 165, 302], out: [132, -74, 60, -12, -216, -32, 178, 65, 233, 148] };
for (const n in GEO) GEO[n] = Object.fromEntries(KEYS.map((k, i) => [k, GEO[n][i]]));

export function stoker(A) {
  const { level, AR, hero, parts, X, Y, VX, VY, IX, IY, R, ST, S2, GO, FL, shot, richM, cam, stats, shots, rnd, ev, massOf, frameOf, put, art, strike, sweepX, blkAt, bar, restFlag, flatten, cater, prize } = A, { V0, VOL, ACID, HIT } = A.N;
  const F = level.furnace || { x: (AR.x0 + AR.x1) / 2, y: AR.floor, w: 300, h: 210 }, DOOR = level.door || { x: F.x, y: F.y - 80 }, ROWS = level.rows && level.rows.length ? level.rows : [AR.floor];
  const flues = (level.flues || []).map((f) => ({ x: f.x, y: f.y, dx: f.dx || 0, dy: f.dy || 0, fill: 0, shut: false }));
  const coals = [];                               // { x, y, vx, vy, t, hot (seconds left; -1 in the air), down, gone }
  const B = { kind: 'stoker', name: 'The Stoker', hp: 100, max: 100, x: level.boss.x, y: AR.floor, state: 'sleep', phase: 0, awake: false, heat: 1, flues, coals, door: { x: DOOR.x, y: DOOR.y }, jet: null };       // jet: { y, on, reach } while a row is hissing or blowing
  const BE = { kind: 'boss', x: 0, y: 0, dead: -1, proof: true, inv: 0, slip: 0, grip: 0, glue: 0, air: true };
  const M = { t: 0, T: 1, dir: 1, flash: 0, hurt: 0, sum: 0, hitT: 0, hitV: 0, hx: 0, hy: 0, singeT: 0, time: 0, out: 0, foodT: 0, tick: 0, shutIn: false, moves: 0, last: '', next: '', x1: 0, done: 0, on: false, power: 0, spells: 0, lost: 0, bites: 0, biteT: 0, falls: 0, told: false, met: false, bakedN: 0, side: 1, gone: 0, tidy: 0 };
  const stageB = level.stage && level.stage.boss || {}; if (stageB.name) B.name = stageB.name;

  // ---- how he is
  const cold = () => B.state === 'cold' || B.state === 'doze' || B.state === 'relight', grade = () => B.hp < B.max * .33 ? 2 : B.hp < B.max * .66 ? 1 : 0;
  const plugged = () => flues.reduce((n, f) => n + (f.shut ? 1 : 0), 0), cap = () => flues.length ? 1 - plugged() / flues.length : 1;
  /** how fast he does things: his phase, the cold spells he has had, and the fire */
  const pace = () => Math.min(FASTEST, PACE[B.phase] * QUICKER ** M.spells) * (.78 + .22 * B.heat);
  const tell = (k) => Math.max(LEAST[k], TELL[k] / pace());
  /** which picture he is in */
  function pose() {
    const s = B.state, t = A.t; if (s === 'idle') return M.hurt > 0 ? 'hurt' : 'walk0'; if (s === 'wake') return M.t < M.T * .4 ? 'walk0' : 'sleep'; if (s === 'walk') return 'walk' + (t * 7 & 1); if (s === 'stoke') return M.on ? 'stoke1' : 'stoke0'; if (s === 'fling') return M.on ? 'fling1' : 'fling0';
    if (s === 'lash') return M.on ? 'lash' : 'walk0'; if (s === 'cold') return 'cold' + (t * 6 & 1); if (s === 'doze') return M.hurt > 0 ? 'hurt' : M.bites >= BITES ? 'stub' : 'doze'; return s;
  }
  /** a number of the picture he is in, in the world: across it is mirrored with him */
  function at(k, n = pose()) { const f = frameOf('stoker.' + n), g = GEO[n] || GEO.doze, v = f && f[k] != null ? f[k] : g[k]; return k === 'fx' || k === 'hx' || k === 'tx' ? v * M.dir : v; }
  const box = (x, y, bx, by, w, h) => Math.hypot(Math.max(0, Math.abs(x - bx) - w), Math.max(0, Math.abs(y - by) - h));
  /** px from (x, y) to him, 0 inside: body, face, and the tail */
  function gap(x, y) {
    if (B.state === 'out') return 1e9; const n = pose(), h = at('bh', n);
    return Math.min(box(x, y, B.x, B.y - h / 2, at('bw', n) / 2, h / 2), box(x, y, B.x + at('fx', n), B.y + at('fy', n), 50, 40), box(x, y, B.x + at('tx', n), B.y + at('ty', n), at('tw', n) / 2, at('th', n) / 2));
  }
  function act(state, secs) { B.state = state; M.t = M.T = secs; M.on = false; M.done = 0; }
  /** he loses v. The fire bakes most of it off him; dozing he takes three times as much, up to SHARE of all he has: then he comes to */
  function harm(v, x, y, bite) {
    if (B.state === 'out' || !(v > 0)) return; const doze = B.state === 'doze';
    if (!bite) { v *= doze ? ASLEEP : B.state === 'cold' ? 1 : Math.min(SOFTEST, BAKED + EASE * M.falls); if (!doze && B.state !== 'cold' && B.awake && !M.told && ++M.bakedN > 8) { M.told = true; ev('bosshint', B.x, B.y - 200, 1); } }
    if (B.state === 'sleep') M.power = 1;
    if (doze) v = Math.min(v, Math.max(0, SHARE * B.max - M.lost)); if (!(v > 0)) return;
    B.hp = Math.max(0, B.hp - v); if (M.flash < -.14) M.flash = .1; M.hitV += v; M.hx = x; M.hy = y; if ((M.sum += v) > 6) { M.sum = 0; M.hurt = .3; }
    if (doze && (M.lost += v) >= SHARE * B.max - .01 && B.hp > 0) M.t = Math.min(M.t, .2);
  }
  function hit(i) {
    const v = HIT * WORTH * massOf(i) * Math.max(Math.hypot(VX[i], VY[i]), Math.hypot(IX[i], IY[i])) / V0 * (FL[i] & ACID ? 2 : 1); harm(v, X[i], Y[i]);
    shot[i] = 0; VX[i] *= -.35; VY[i] *= .3; if ((!ST[i] || !S2[i]) && rnd() < SMEAR) { A.burnt += VOL * R[i] * R[i]; GO[i] = 1; }
  }
  function singe(k) { if (M.singeT > 0) return; M.singeT = SINGE; harm(BOMB * k, B.x, B.y - 120); }
  /** loose matter slides off him while he is up */
  function shed(i) { if (ST[i] || shot[i] > 0 || B.state === 'out' || B.state === 'doze') return; const a = X[i] - B.x, w = 80; if (a > w || a < -w || Y[i] > B.y || Y[i] < B.y - 150) return; X[i] += (a < 0 ? -1 : 1) * Math.min(3, w - Math.abs(a) + .5); }
  function block() { BE.x = B.x; BE.y = B.y - at('bh') / 2 + 18; if (B.state === 'out') { A.keepOut(0, 0, 0, 0); return; } A.keepOut(Math.floor((B.x - 80) / CELL), Math.ceil((B.x + 80) / CELL), Math.floor((B.y - 150) / CELL), Math.floor(B.y / CELL)); }

  // ---- the flues
  function stuff(f, n) {
    if (f.shut || B.state === 'out' || B.state === 'relight') return; const was = Math.floor(f.fill * 3 + 1e-6); f.fill = Math.min(1, f.fill + n / PLUG); const now = Math.floor(f.fill * 3 + 1e-6); if (f.fill >= 1 - 1e-6) { f.fill = 1; f.shut = true; }
    if (now > was) events(f);
  }
  const events = (f) => { ev('flue', f.x, f.y, f.fill); const e = A.world.events[A.world.events.length - 1]; e.i = flues.indexOf(f); e.fill = f.fill; };
  /** chunk i is in the mouth of a flue (it is gone then), or it cools a coal. Asked for every chunk he has fired */
  function catches(i) {
    const x = X[i], y = Y[i]; if (B.state !== 'out') for (const f of flues) if (!f.shut && Math.abs(x - f.x) < MOUTH + R[i] && Math.hypot(x - f.x, y - f.y) < MOUTH + R[i] * .5) { stuff(f, Math.max(.5, massOf(i))); A.burnt += VOL * R[i] * R[i]; return true; }
    for (const c of coals) if (c.hot > 0 && !c.gone && Math.hypot(x - c.x, y - c.y) < COAL_R + R[i] + 3) { chill(c); break; } return false;
  }
  /** a bomb at a flue's mouth packs it, too */
  function boomed(x, y, size) { for (const f of flues) if (Math.hypot(x - f.x, y - f.y) < MOUTH + 24) stuff(f, 3 * size); for (const c of coals) if (c.hot > 0 && Math.hypot(x - c.x, y - c.y) < 60) chill(c); }

  // ---- coals
  const coalM = () => { for (const re of [/^Food coal/i, /^Coal/i, /^Food/]) { const m = level.materials.findIndex((q) => q && re.test(q.name || '')); if (m > 0) return m; } return A.softId; };
  function chill(c) { c.hot = 0; c.t = 0; ev('sizzle', c.x, c.y, .8); }
  function lob(tx, ty, T) { const x = B.x + at('hx', 'fling1'), y = B.y + at('hy', 'fling1'), g = 820; coals.push({ x, y, vx: (tx - x) / T, vy: (ty - y) / T - g * T / 2, g, t: 0, hot: GLOW, down: false, rot: rnd() * 6, gone: 0 }); }
  function stepCoals(dt, play) {
    for (let k = coals.length - 1; k >= 0; k--) {
      const c = coals[k]; c.t += dt; if (c.gone > 0) { if ((c.gone += dt) > .3) coals.splice(k, 1); continue; }
      if (!c.down) {                              // up it flies past the ledges, down it lands on them
        c.vy = Math.min(760, c.vy + c.g * dt); c.x = clamp(c.x + c.vx * dt, AR.x0 + COAL_R, AR.x1 - COAL_R); c.y += c.vy * dt; c.rot += c.vx * dt / 40;
        if (c.y > AR.floor + 60) { coals.splice(k, 1); continue; }
        if (c.vy > 0 && blkAt(c.x, c.y + COAL_R - 4) && !blkAt(c.x, c.y - 8)) { c.down = true; c.y = Math.floor((c.y + COAL_R - 4) / CELL) * CELL - COAL_R + 4; while (blkAt(c.x, c.y + COAL_R - 6) && !blkAt(c.x, c.y - COAL_R)) c.y -= CELL; c.vx = c.vy = 0; c.t = 0; ev('land', c.x, c.y, .5); }
      } else {
        if (!blkAt(c.x, c.y + COAL_R - 2) && !blkAt(c.x, c.y + COAL_R + 2)) { c.down = false; c.vy = 20; c.g = 820; } if (c.hot > 0) { if ((c.hot -= dt) <= 0) { c.hot = 0; c.t = 0; } } else if (c.t > COAL_T) { c.gone = .001; continue; }
      }
      if (c.hot > 0 && play && A.safe <= 0) { const qx = c.x - clamp(c.x, hero.x - HW + 3, hero.x + HW - 3), qy = c.y - clamp(c.y, A.py - HH + 5, A.py); if (qx * qx + qy * qy < (COAL_R - 3) ** 2) strike(.5, hero.x >= c.x ? 1 : -1, null); }
    }
    let n = 0; for (let k = coals.length - 1; k >= 0; k--) if (coals[k].down && !(coals[k].hot > 0) && !coals[k].gone && ++n > COAL_MAX) coals[k].gone = .001;
  }
  const meal = (x0, y0, x1, y1) => coals.find((c) => c.down && !(c.hot > 0) && !c.gone && c.x + COAL_R > x0 && c.x - COAL_R < x1 && c.y + COAL_R > y0 && c.y - COAL_R < y1);
  const bare = (x0, y0, x1, y1) => { if (B.state !== 'doze' || M.bites >= BITES) return false; const x = B.x + at('tx', 'doze'), y = B.y + at('ty', 'doze'), w = at('tw', 'doze') / 2, h = at('th', 'doze') / 2 + 8; return x1 > x - w && x0 < x + w && y1 > y - h && y0 < y + h; };
  /** his teeth close on this box: the tail, or a coal that has gone dark: { v: cells, m: material }, or null */
  function bitten(x0, y0, x1, y1) {
    if (M.biteT <= 0 && bare(x0, y0, x1, y1)) {
      M.biteT = BITE_T; M.flash = .12; const x = (x0 + x1) / 2, y = (y0 + y1) / 2; harm(BITE, x, y, true); if (++M.bites >= BITES) { M.hurt = .5; ev('tailoff', B.x + at('tx', 'doze'), B.y - 30, 1); } const m = coalM(); return { v: MOUTHFUL / (richM[m] || 1), m };
    }
    const c = meal(x0, y0, x1, y1); if (!c) return null; coals.splice(coals.indexOf(c), 1); const m = coalM(); return { v: MEAL / (richM[m] || 1), m };
  }

  // ---- him against it
  /** touching him hurts while the fire burns, but only his lower half: who stands on the furnace is out of his way */
  function touch() {
    if (!B.awake || cold() || B.state === 'wake' || B.state === 'out') return; const w = Math.min(at('bw'), 260) / 2 - 14 + HW, h = Math.min(at('bh'), 165) - 16, a = hero.x - B.x;
    if (Math.abs(a) < w && A.py > B.y - h && A.py - HH < B.y) strike(.5, a < 0 ? -1 : 1, null);
  }

  // ---- what he does
  const spot = (q) => clamp(F.x + q * (F.w / 2 + 95), AR.x0 + 130, AR.x1 - 130), nearSide = () => hero.x < F.x ? -1 : 1;
  const fireSpot = (q) => clamp(DOOR.x + q * Math.abs(at('hx', 'stoke1')), AR.x0 + 130, AR.x1 - 130);
  /** can his tail reach him where he stands now? */
  const inLash = () => { const g = Math.abs(at('tx', 'lash')) + at('tw', 'lash') / 2; return A.py > AR.floor - 70 && Math.abs(hero.x - B.x) < g + 10; };
  function choose() {
    const n = M.moves, low = cap() - B.heat; let k = ['fling', 'stoke', 'valve'][n];       // the first three are the lesson
    if (inLash() && M.last !== 'lash' && n > 0) k = 'lash';
    if (!k) { const o = { stoke: M.last === 'stoke' ? 0 : .3 + 3 * Math.max(0, low), fling: M.last === 'fling' ? .4 : 1.3, valve: M.last === 'valve' ? .15 : 1.2 }; let u = rnd() * (o.stoke + o.fling + o.valve); k = (u -= o.stoke) < 0 ? 'stoke' : (u -= o.fling) < 0 ? 'fling' : 'valve'; }
    if (k === 'lash') { begin(k); return; }
    const q = k === 'stoke' ? (B.x < F.x ? -1 : 1) : k === 'valve' ? -nearSide() : rnd() < .35 ? -M.side : M.side, x = k === 'stoke' ? fireSpot(q) : spot(q); M.side = q; if (Math.abs(x - B.x) > 24) { M.next = k; M.x1 = x; act('walk', 5); M.dir = x < B.x ? -1 : 1; } else begin(k);
  }
  function begin(k) {
    M.moves++; M.last = k; M.next = ''; const side = hero.x < B.x ? -1 : 1;
    if (k === 'stoke') { M.dir = DOOR.x < B.x ? -1 : 1; act('stoke', 1.9 / pace()); }
    else if (k === 'fling') { M.dir = side; act('fling', tell('fling') + .5); }
    else if (k === 'valve') { M.dir = side; act('valve', tell('valve') + BLAST); let y = ROWS[0]; for (const r of ROWS) if (Math.abs(r - A.py) < Math.abs(y - A.py)) y = r; B.jet = { y, on: false, reach: 0, t: 0 }; ev('valveturn', B.x + at('hx', 'valve') * .6, B.y - 160, 1); }
    else if (k === 'lash') { M.dir = -side; act('lash', tell('lash') + .4); }      // his back to him: in the picture before it the tail points at the hero
  }
  /** the steam: along the whole row, from both walls to the middle */
  function stepJet(dt, play) {
    const j = B.jet; if (!j || !j.on) return; j.t += dt; j.reach = Math.min((AR.x1 - AR.x0) / 2, j.reach + JET_V * dt); const d = Math.min(hero.x - AR.x0, AR.x1 - hero.x);
    if (play && d < j.reach + HW && A.py > j.y - JET_H + 4 && A.py - HH < j.y - 6) strike(1, hero.x < (AR.x0 + AR.x1) / 2 ? 1 : -1, null);
  }
  function chillDown() { B.jet = null; act('cold', COLD); M.lost = M.bites = 0; M.side = nearSide(); M.x1 = clamp(F.x + M.side * (F.w / 2 + 45), AR.x0 + 130, AR.x1 - 130); ev('cold', B.x, B.y - 160, 1); }
  let swept = 0; /** the fire comes back with a breath that bakes the old poop off his room, from the floor up: it would be full of heaps by the third time */
  function sweep(u) { const y = AR.floor - (AR.floor - AR.y0) * u; if (u <= 1 / flues.length + 1e-6) swept = AR.floor + 4; A.scorch(AR.x0, y, AR.x1, swept); swept = y; }
  /** while it burns, an open flue breathes: old poop is baked away round its mouth, and off the iron under the chimney. Shots that miss, or a fish that falls on the chimney, would wall a mouth up till nothing hits it any more */
  function clean() { A.scorch(F.x - F.w / 2, Math.min(F.y - F.h, ...flues.filter((f) => f.dy).map((f) => f.y)) - 130, F.x + F.w / 2, F.y - 60); for (const f of flues) if (!f.shut) A.scorch(f.x - MOUTH - 50, f.y - MOUTH - 50, f.x + MOUTH + 50, f.y + MOUTH + 50, true); }
  /** asleep again, the door open. The flues stay as they are, unless all of them were shut: then he has had time to clear them */
  function calm() { B.awake = false; B.x = level.boss.x; B.y = AR.floor; B.jet = null; act('sleep', 1); M.power = M.moves = M.lost = M.bites = M.out = 0; M.last = M.next = ''; coals.length = 0; if (flues.length && plugged() === flues.length) for (const f of flues) { f.fill = 0; f.shut = false; } B.heat = cap(); M.dir = B.x < F.x ? 1 : -1; M.side = B.x < F.x ? -1 : 1; bar(false); block(); }
  function reset() { A.lockUp(); B.max = B.hp = 100 * Math.max(.05, A.world.tune.bossHealth * (stageB.health || 1)); B.phase = 0; for (const k in M) M[k] = typeof M[k] === 'string' ? '' : typeof M[k] === 'boolean' ? false : 0; M.T = 1; for (const f of flues) { f.fill = 0; f.shut = false; } calm(); }
  /** he was flushed, on easy: some health back, and the old poop is baked away. Food and flues stay */
  function mercy() { if (B.state === 'out') return; B.hp = Math.min(B.max, B.hp + .15 * B.max); B.phase = grade(); M.time = 0; M.falls++; A.scorch(AR.x0, AR.y0, AR.x1, AR.floor + 4); calm(); }
  function beaten() {
    B.hp = 0; B.awake = false; B.heat = 0; B.jet = null; M.dir = level.exit.x < B.x ? -1 : 1; act('out', 1); stats.boss = Math.max(.1, M.time); block(); for (const c of coals) c.hot = 0; for (const s of shots) s.spent = true; cam.shake = Math.max(cam.shake, 10); ev('bossdown', B.x, B.y - 120, 1); prize(B.x, B.y - 170, M.dir * 20);
  }
  function step(dt) {
    M.flash -= dt; M.hurt -= dt; M.singeT -= dt; M.biteT -= dt; if ((M.hitT -= dt) <= 0 && M.hitV > 0) { ev('bosshit', M.hx, M.hy, M.hitV); M.hitV = 0; M.hitT = .1; }
    const play = A.world.state === 'play', inside = A.py <= AR.floor + .5; stepCoals(dt, play);
    if (B.state === 'out') { if (play && inside) cater(dt * .5); return; } if (B.hp <= 0) { beaten(); return; }
    if (!B.awake) {
      const D = AR.door; B.hp = Math.min(B.max, B.hp + .004 * B.max * dt); B.phase = grade(); block(); if (!play || !inside || (D && hero.x + HW > D.x0 - 1 && hero.x - HW < D.x1 + 1) || !(M.power || M.met || Math.abs(hero.x - B.x) < 460 || A.py < AR.floor - 60)) return;       // clear of the door, and near (or on his way past him); who has met him once finds him a light sleeper
      B.awake = M.met = true; M.foodT = .05; M.tick = 0; M.power = 0; act('wake', 1.5); restFlag(); ev('boss', B.x, B.y - 200, 1); bar(true); return;
    }
    M.time += dt; M.out = !inside && play && A.py > AR.floor + 40 ? M.out + dt : 0; if (M.out > 1.5) { calm(); return; }
    const p = grade(); if (p > B.phase) { B.phase = p; ev('bossroar', B.x, B.y - 260, p); } if (play) cater(dt);
    const top = cap(); if (!cold()) { B.heat = B.heat > top ? Math.max(top, B.heat - .8 * dt) : Math.max(Math.min(top, .3), B.heat - .012 * dt); if (flues.length && plugged() === flues.length && B.state !== 'wake') { chillDown(); return; } } else if (B.state !== 'relight') B.heat = Math.max(0, B.heat - 1.4 * dt);
    if (!cold() && B.heat > .04 && (M.tidy += dt) > TIDY) { M.tidy = 0; clean(); }
    stepJet(dt, play); const speed = Math.max(.1, A.world.tune.bossSpeed), q = dt * speed; M.t -= q; const over = M.t <= 0, since = M.T - M.t;
    switch (B.state) {
      case 'wake': if (over) act('idle', .9); break;
      case 'idle': M.dir = hero.x < B.x ? -1 : 1; if (over) { if (!play || !inside) M.t = .3; else choose(); } break;
      case 'walk': {
        const d = M.x1 - B.x, s = d < 0 ? -1 : 1; M.dir = s; if (since > .3) { B.x += s * Math.min(Math.abs(d), RUN * pace() * q); if ((M.gone -= dt) <= 0) { M.gone = .2; flatten(B.x - 110, B.x + 110, 24); } } if (Math.abs(d) < 3 || over) { const k = M.next; if (k) begin(k); else act('idle', .4); } break;
      }
      case 'stoke': { const half = M.T / 2, u = (since % half) / half; M.on = u > .6 && !over; if (M.done < 2 && since > half * (M.done + .6)) { M.done++; B.heat = Math.min(cap(), B.heat + .3); ev('stoke', DOOR.x, DOOR.y, B.heat); } if (over) act('idle', REST[B.phase] / pace()); break; }
      case 'fling': if (!M.on && since > M.T - .5) {
        M.on = true; const n = COALS[B.phase]; for (let k = 0; k < n; k++) { const T = 1.3 + k * .11, off = [0, -1, 1, -2, 2][k] * 150; lob(clamp(hero.x + (k ? off : clamp(hero.vx * T * .5, -110, 110)), AR.x0 + 30, AR.x1 - 30), A.py - 20, T); } ev('fling', B.x + at('hx', 'fling1'), B.y + at('hy', 'fling1'), n);
      } if (over) act('idle', REST[B.phase] / pace()); break;
      case 'valve': { const j = B.jet; if (j && !j.on && since > M.T - BLAST) { j.on = true; ev('jet', B.x, j.y, 1); } if (over) { B.jet = null; act('idle', REST[B.phase] / pace()); } break; }
      case 'lash': if (!M.on && since > M.T - .4) { M.on = true; M.dir *= -Math.sign((frameOf('stoker.lash') || GEO.lash).tx); ev('lash', B.x, AR.floor, 1); }
        if (M.on && since < M.T - .1 && play) { const x = B.x + at('tx', 'lash'), s = x < B.x ? -1 : 1, d = (hero.x - B.x) * s; if (d > 0 && d < Math.abs(at('tx', 'lash')) + at('tw', 'lash') / 2 + HW - 8 && A.py > AR.floor - 34 && A.py <= AR.floor + 1) strike(1, s, null); } if (over) act('idle', REST[B.phase] / pace()); break;
      case 'cold': { const d = M.x1 - B.x, s = d < 0 ? -1 : 1; if (Math.abs(d) > 3) { M.dir = s; B.x += s * Math.min(Math.abs(d), CRAWL * dt); } else M.dir = -M.side; if (over && (Math.abs(d) <= 3 || since > 3)) { act('doze', DOZE); M.dir = M.side * (Math.sign((frameOf('stoker.doze') || GEO.doze).tx)); flatten(B.x - 60, B.x + M.side * 330, 12); ev('bosseat', B.x, B.y - 150, 1); } break; }       // the tail lies away from the furnace, where he can get at it
      case 'doze': if (over) { act('relight', WAKE); M.dir = DOOR.x < B.x ? -1 : 1; ev('relight', B.x, B.y - 200, 1); } break;
      case 'relight': while (M.done < flues.length && since > (POPS[M.done] || 1.3)) { const i = M.done++, f = flues[i]; f.fill = 0; f.shut = false; sweep(M.done / flues.length); ev('plugpop', f.x, f.y, 1); A.world.events[A.world.events.length - 1].i = i; } if (since > .5) B.heat = Math.min(.75, B.heat + .7 * dt); if (over) { M.spells++; M.bites = 0; act('idle', .8); } break;
    }
    block();
  }

  // ---- the picture
  const STEAM = (u) => art('steam.' + (u < .33 ? 0 : u < .7 ? 1 : 2));
  function draw() {
    const t = A.t, s = B.state, n = pose(), fire = B.heat > .5 ? 'fire.' + (t * 9 & 1) : B.heat > .04 ? 'fire.low' : 'fire.out'; put(fire, DOOR.x, DOOR.y, 0, 1, 1, 0);
    flues.forEach((f, k) => { const a = f.dx < 0 ? 0 : Math.atan2(f.dy, f.dx || (f.dy ? 0 : 1)), pop = s === 'relight' && f.shut ? Math.sin(t * 70) * 1.5 : 0; put(f.shut ? 'flue.shut' : f.fill > .3 ? 'flue.half' : 'flue', f.x + pop, f.y, a, f.dx < 0 ? -1 : 1, 1, 0);
      if (!f.shut && B.heat > .1) for (let q = 0; q < 2; q++) { const u = (t * .5 + q * .5 + k * .3) % 1; put(STEAM(u), f.x + f.dx * (20 + 60 * u), f.y + f.dy * (20 + 60 * u) - 26 * u * (f.dy ? 0 : 1), u * 2 + q, 1, .4 * (1 - u) * B.heat, 0, .4 + .5 * u); } });       // smoke: it breathes
    const jig = (s === 'fling' && !M.on) || (s === 'lash' && !M.on) || s === 'valve' ? Math.sin(t * 60) * 1.6 : s === 'cold' ? Math.sin(t * 45) * 1.4 : s === 'relight' ? Math.sin(t * 50) : 0, breath = s === 'sleep' || s === 'doze' ? Math.sin(t * 2) * .012 : s === 'idle' ? Math.sin(t * 3) * .006 : 0;
    put('stoker.' + n, B.x + jig, B.y, breath, M.dir, 1, clamp(M.flash * 4, 0, .3));
    if (s === 'relight' && M.T - M.t < .5) { const u = (M.T - M.t) / .5, x = B.x + at('fx'), y = B.y + at('fy'); put(art('spark'), x + (DOOR.x - x) * u, y + (DOOR.y - y) * u - 50 * u * (1 - u), t * 9, M.dir, 1, .3, .8); }
  }
  /** in front of everybody but the hero: coals, and the steam along the row */
  function over() {
    const t = A.t; for (const c of coals) { const hot = c.hot > 0, a = c.gone ? 1 - c.gone / .3 : 1, wink = hot && c.down && c.hot < .8 && (t * 10 & 1); put(art(hot && !wink ? 'coal.hot' : 'coal.cool'), c.x, c.y, c.rot, 1, clamp(a, 0, 1), 0); }
    const j = B.jet; if (!j) return; const y = j.y - JET_H / 2 - 3;
    if (!j.on) {                                  // the hiss: thick at both walls, thin all along the row, and a mark at each end
      const u = clamp((M.T - M.t) / Math.max(.1, M.T - BLAST), 0, 1); for (let k = 0; k < 15; k++) { const x = AR.x0 + 24 + (AR.x1 - AR.x0 - 48) * k / 14, end = k === 0 || k === 14, v = (t * 1.8 + k * .37) % 1; put(STEAM(v), x + (end ? (k ? -1 : 1) * 40 * v : 0), y + 14 - 30 * v, v * 2, 1, (end ? 1 : .85) * (1 - v * v) * (.55 + .45 * u), 0, (end ? .9 : .5) + .5 * v); }
      for (const s of [0, 1]) put('warn', s ? AR.x1 - 34 : AR.x0 + 34, y + Math.sin(t * 22) * 2, 0, 1, 1, .6); return;
    }
    const fade = clamp((BLAST - j.t) * 6, 0, 1), f = 'jet.' + (t * 14 & 1), L = (frameOf(f) || { w: 220 }).w; for (const s of [1, -1]) for (let x = 0; x < j.reach; x += L) put(f, s > 0 ? AR.x0 + x : AR.x1 - x, y + Math.sin(t * 40 + x) * 1.5, 0, s, fade * .95, 0, x + L > j.reach ? clamp((j.reach - x) / L, .25, 1) : 1);
  }

  return {
    rec: B, M, mark: BE, half: 130, coals, flues, step, draw, over, touch, hit, harm, singe, gap, shed, reset, mercy, begin, bitten, catches, boomed, at, kick: 130,
    tasty: (x0, y0, x1, y1) => bare(x0, y0, x1, y1) || !!meal(x0, y0, x1, y1),
    bodies(see) { if (B.state !== 'out') see(B.x, at('bw') / 2 - 10, B.y - at('bh'), B.y, false); },
    /** a move or a state by name, for pictures and tests */
    force(s) {
      if (s === 'out') { beaten(); return; } if (s === 'sleep') { calm(); return; } if (!B.awake) { B.awake = true; M.foodT = 1; M.moves = 9; bar(true); } B.jet = null;
      const shut = () => { for (const f of flues) { f.fill = 1; f.shut = true; } };
      if (s === 'stoke') { B.x = fireSpot(B.x < F.x ? -1 : 1); begin(s); } else if (s === 'fling' || s === 'valve' || s === 'lash') begin(s); else if (s === 'cold') { shut(); chillDown(); }
      else if (s === 'doze') { shut(); chillDown(); B.x = M.x1; B.heat = 0; M.t = 0; M.T = COLD; } else if (s === 'relight') { shut(); B.heat = 0; act('relight', WAKE); }
      else if (s === 'walk') { M.side = -M.side; M.x1 = spot(M.side); M.next = ''; act('walk', 5); } else if (s === 'hurt') { act('idle', 2); M.hurt = 2; } else act(s, s === 'wake' ? 1.5 : 2);
    },
  };
}
