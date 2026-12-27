// The monkey of `Behind the Wall` (contract R4.2, R5.2). Out of world.js since round 7, unchanged.
// A boss is `kind(A) -> { rec, M, mark, half, step(dt), draw(), touch(dt), hit(i), harm(v, x, y), singe(k), gap(x, y), shed(i), bodies(see), kick, reset(), mercy(), begin(move) }`:
//   A     what the world lends it (see "the boss room" in world.js); numbers that change are read and written on it (A.py, A.burnt, A.coyote ...)
//   rec   world.boss: { kind, name, hp, max, x, y, state, phase, awake }; M: everything else about him; mark: how the chunks see him; half: half his width
// The room itself (door, floor, food from the ceiling) belongs to the world.
import { VW, CELL, GW, HERO, MAT } from './consts.js';

const W = VW, HW = HERO.w / 2, HH = HERO.h;
// half widths and heights of his body and head, damage of a chili bomb (one counts every SINGE s), of a stomp
const BODY_W = 150, BODY_H = 215, HEAD_W = 92, TALL = 392, BOMB = 6, SINGE = 1, STOMP = 8, SHOCK_R = 290, SHOCK_V = 620, SMEAR = .92;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, toward = (v, t, d) => v < t ? Math.min(t, v + d) : Math.max(t, v - d);

export function monkey(A) {
  const { level, AR, LOW, CAP, cols, hero, parts, X, Y, VX, VY, IX, IY, R, ST, S2, GO, FL, shot, still, mat, amt, occ, fix, loose, inFall, richM, cam, stats, shots, splats, puffs, rnd, ev, setAmt, lay, addCheck, spawn, freeAt, heroFree, sweepX, massOf, frameOf, baked, put, strike, hurl, toss, dropPuff, bar, restFlag, flatten, larder, fromSky, cater, prize } = A, { DUNG, HIT, V0, VOL, JUMP_V, MAXP, ACID } = A.N;
  // state: sleep, sit (between moves), squat > pick > wind > throw (dung), reach > wind > throw (food, or the barrage), walk, eat, roar > jump >
  // rest (leap and slam), roar > roll > rest, pound > rest, moon, out. Whatever can hurt has at least half a second of warning before it.
  const B = { kind: 'monkey', name: 'The Monkey', hp: 100, max: 100, x: level.boss.x, y: level.boss.y, state: 'sleep', phase: 0, awake: false };
  const BE = { kind: 'boss', x: 0, y: 0, dead: -1, proof: true, inv: 0, slip: 0, grip: 0, glue: 0, air: true };       // how the chunks see him
  const M = { t: 0, T: 1, dir: 1, kind: '', left: 0, flash: 0, hurt: 0, sum: 0, hitT: 0, hitV: 0, hx: 0, hy: 0, singeT: 0, stompT: 0, out: 0, time: 0, foodT: 0, x0: 0, x1: 0, ring: -1, reach: 0, rx: 0, on: false, next: '', last: '', twice: 0, dull: 0, power: 0, eatT: 0, bite: 0, ate: 0, want: 0, spin: 0, side: 0, bounced: false, gust: 0, gdir: 1, tick: 0, shutIn: false };
  const PACE = [1, 1.12, 1.28], XL = AR.x0 + 168, XR = AR.x1 - 168, PILE = 24;       // XL, XR: how far he can stand; PILE: px of squashed food he stands on at most
  const HANDS = { pick: [110, -40], wind: [-243, -314], throw: [280, -193], reach: [-120, -160], squat: [120, -200], moon: [62, -223] };       // for sprites that do not say
  const handAt = (st) => { const f = frameOf('monkey.' + st), q = HANDS[st] || HANDS.wind; return [B.x + M.dir * (f && f.hx != null ? f.hx : q[0]), B.y + (f && f.hy != null ? f.hy : q[1])]; };
  /** px from (x, y) to him, 0 inside; far away when he is beaten */
  function gap(x, y) {
    if (B.state === 'out') return 1e9; const a = Math.abs(x - B.x), d = B.y - y;
    const q0 = Math.hypot(Math.max(0, a - BODY_W), Math.max(0, -d, d - BODY_H)), q1 = Math.hypot(Math.max(0, a - HEAD_W), Math.max(0, BODY_H - d, d - TALL)); return Math.min(q0, q1);
  }
  /** loose matter slides off him */
  function shed(i) {
    if (ST[i] || shot[i] > 0 || B.state === 'out') return; const a = X[i] - B.x, d = B.y - Y[i], w = d < BODY_H ? BODY_W : HEAD_W; if (d < 0 || d > TALL || a > w || a < -w) return;
    X[i] += (a < 0 ? -1 : 1) * Math.min(3, w - Math.abs(a) + .5);
  }
  /** he loses v; twice that while he eats, and enough of it makes him put his food down */
  function harm(v, x, y) {
    if (!B || B.state === 'out' || !(v > 0)) return; const eats = B.state === 'eat'; if (eats) v *= 2;
    B.hp = Math.max(0, B.hp - v); if (M.flash < -.14) M.flash = .1; M.hitV += v; M.hx = x; M.hy = y; M.sum += v; if (M.sum > 5) { M.sum = 0; if (!eats) M.hurt = .3; }
    if (eats && (M.ate += v) > .08 * B.max) { act('sit', .8); M.hurt = .5; M.eatT = 6; }
  }
  /** a chunk hits him: weight x speed, acid double. Most of them smear on him and are gone (and do not get in the way of the next), the rest drop */
  function hit(i) {
    const v = HIT * massOf(i) * Math.max(Math.hypot(VX[i], VY[i]), Math.hypot(IX[i], IY[i])) / V0 * (FL[i] & ACID ? 2 : 1); harm(v, X[i], Y[i]);
    shot[i] = 0; VX[i] *= -.35; VY[i] *= .3; if ((!ST[i] || !S2[i]) && rnd() < SMEAR) { A.burnt += VOL * R[i] * R[i]; GO[i] = 1; }
  }
  function singe(k) { if (M.singeT > 0) return; M.singeT = SINGE; harm(BOMB * k, B.x, B.y - 200); }
  function act(state, secs) { B.state = state; M.t = M.T = secs; M.on = false; }
  const grade = () => B.hp < B.max * .33 ? 2 : B.hp < B.max * .66 ? 1 : 0;
  /** as he is at the start of the level */
  function reset() {
    A.lockUp(); B.max = B.hp = 100 * Math.max(.05, A.world.tune.bossHealth); B.phase = 0; for (const k in M) M[k] = typeof M[k] === 'string' ? '' : typeof M[k] === 'boolean' ? false : 0; M.ring = -1; M.T = 1; calm();
    M.dir = (AR.door ? (AR.door.x0 + AR.door.x1) / 2 : W / 2) < B.x ? -1 : 1; block();
  }
  /** asleep again where he started, the door open */
  function calm() { B.awake = false; act('sleep', 1); B.x = level.boss.x; B.y = AR.floor; M.out = M.gust = 0; M.ring = -1; bar(false); block(); if (A.shut && occ[(LOW - 1) * GW + (B.x / CELL | 0)]) trample(0, 0); }
  /** the hero has died, on easy: some health back, the dung is gone, the food stays */
  function mercy() { if (B.state === 'out') return; B.hp = Math.min(B.max, B.hp + .3 * B.max); B.phase = grade(); M.time = 0; for (const q of splats) q.t = 0; calm(); }
  function block() {                              // where no chunk may set, and where the chunks' stand-in is
    BE.x = B.x; BE.y = B.y - 182; if (B.state === 'out') { A.keepOut(0, 0, 0, 0); return; }
    A.keepOut(Math.floor((B.x - BODY_W) / CELL), Math.ceil((B.x + BODY_W) / CELL), Math.floor((B.y - BODY_H) / CELL), Math.floor(B.y / CELL));
  }
  /** the top of what lies squashed under him at x: the floor, or up to PILE higher */
  function seat(x) { let h = 0; for (; h < PILE / CELL; h++) { let n = 0; for (let c = Math.max(0, x - 100) / CELL | 0; c < Math.min(W, x + 100) / CELL; c++) if (occ[(LOW - 1 - h) * GW + c]) n++; if (n < 30) break; } return AR.floor - h * CELL; }
  /** whatever is in the way of his body goes: `layer` rows of it are pressed flat under him, `share` of the rest flies off to both sides (or ahead: dir), what is left is squashed for good */
  function trample(share, dir, layer = 0, up = BODY_H, w = BODY_W) {
    const ca = Math.max(1, Math.floor((B.x - w) / CELL)), cb = Math.min(GW - 1, Math.ceil((B.x + w) / CELL)), base = layer ? LOW : Math.min(LOW, Math.floor(B.y / CELL)), ra = Math.max(0, Math.floor((B.y - up) / CELL)); let v = 0, food = 0, fm = 0, pm = 0;
    for (let gy = ra; gy < base; gy++) for (let gx = ca; gx < cb; gx++) { const i = gy * GW + gx, m = mat[i]; if (!amt[i] || (fix[i] && m < MAT.SET && loose[i] !== DUNG)) continue; const a = amt[i] / 255; v += a; if (loose[i] !== DUNG) { if (m < MAT.SET) { food += a; fm = m; } else pm = m; } inFall[i] = 0; setAmt(i, 0); }
    if (!v) return 0; A.burnt += v; let left = v; const m = food > v * .3 ? fm : pm || fm, h = Math.min(layer, left * .7 / (cb - ca) | 0);
    if (m) for (let r = LOW - h; r < LOW; r++) for (let c = ca; c < cb; c++) { const i = r * GW + c; if (amt[i]) continue; lay(i, m, 1); setAmt(i, 255); A.burnt--; left--; }
    if (fm || pm) for (let n = Math.min(44, left * share / 6 | 0); n > 0 && parts.n < MAXP - 300; n--) { const s = dir || (n & 1 ? 1 : -1), x = B.x + s * (w + 8 + rnd() * 14), y = B.y - 14 - rnd() * 40; if (!freeAt(x, y)) continue; spawn(x, y, s * (90 + rnd() * 330), -160 - rnd() * 300, 6, rnd() < food / v || !pm ? fm || pm : pm, .15); A.burnt -= 6; }
    addCheck(B.x - w - 8, B.y - up - 8, B.x + w + 8, AR.floor); return v;
  }
  /** the hero against his body: solid, but touching it only pushes. On his head it is a stomp */
  function touch(dt) {
    if (B.state === 'out') return; const a = hero.x - B.x, s = a < 0 ? -1 : 1;
    if (B.state === 'roll' && M.on) {             // rolled over, unless his feet are 60 px up: then he bounces across the top
      if (Math.abs(a) > 105 + HW || A.py < B.y - 290 || A.py - HH > B.y) return; if (A.py > B.y - 60) strike(1, M.side, null); else if (hero.vy > -200) { A.jumping = false; hero.vy = -430; hero.vx = -M.side * 160; hero.onGround = false; A.coyote = A.lift = A.jetT = 0; } return;
    }
    const top = B.y - TALL, sh = B.y - BODY_H, body = A.py > sh && A.py - HH < B.y && Math.abs(a) < BODY_W + HW, head = A.py > top && A.py - HH < sh && Math.abs(a) < HEAD_W + HW; if (!body && !head) return;
    if (B.state === 'jump' && M.t < M.T * .5 && A.py > B.y - 60) strike(1, s, null);       // under him as he comes down
    const cap = head ? top : sh, came = A.py - hero.vy * dt;
    if (!hero.onGround && hero.vy > 40 && came <= cap + 6) {      // from above
      if (head && M.stompT <= 0) { M.stompT = 1.2; harm(STOMP, hero.x, top); ev('squash', hero.x, top, .7); }
      A.py = cap - 1; A.jumping = A.pJump; hero.vy = A.pJump ? -JUMP_V : -400; hero.vx = s * 320; A.coyote = A.lift = A.jetT = 0; return;
    }
    const w = (body ? BODY_W : HEAD_W) + HW - Math.abs(a); hero.x += sweepX(hero.x - HW, A.py - HH, hero.x + HW, A.py, s * Math.min(w, 8)); if (hero.vx * s < 0) hero.vx = 0;
  }
  // ---- the food in his room
  /** where he would sit down to eat (larder() first): the most food within his reach for the shortest walk; -1 = nothing worth it */
  function table() { let b = -1, bv = 0; for (let x = XL; x <= XR; x += 16) { let n = 0; for (let c = (x - ARM) / CELL | 0; c < (x + ARM) / CELL; c++) n += cols[c] || 0; if (n < 150) continue; const v = Math.min(n, 700) - Math.abs(x - B.x) * .35; if (v > bv) { bv = v; b = x; } } return b; }
  const ARM = BODY_W + 110;
  /** a mouthful: the tallest heaps within his reach lose `n` cells from the top */
  function nibble(n) {
    larder(); const ca = Math.max(0, (B.x - ARM) / CELL | 0), cb = Math.min(GW, (B.x + ARM) / CELL); let v = 0, m0 = 0;
    for (let k = 0; k < n; k++) { let b = -1; for (let c = ca; c < cb; c++) if (cols[c] > 0 && (b < 0 || cols[c] > cols[b])) b = c; if (b < 0) break; for (let r = LOW - 48; r < LOW; r++) { const i = r * GW + b, m = mat[i]; if (m && m < MAT.SET && richM[m] > 1) { v += amt[i] / 255; m0 = m; inFall[i] = 0; setAmt(i, 0); break; } } cols[b]--; }
    if (v) { A.burnt += v; addCheck(B.x - ARM, AR.floor - 200, B.x + ARM, AR.floor); for (let k = 0; k < 2; k++) { spawn(B.x + M.dir * 40, B.y - 230, M.dir * 120 * rnd(), -160 * rnd(), 1, m0, .2); A.burnt--; } } return v;
  }
  // ---- what he does next
  const POWER = ['roll', 'pound', 'moon', 'barrage'], ODDS = { dung: [3, 2.3, 1.7], toss: [1.1, .8, .6], leap: [1.1, 1.3, 1.2], walk: [1.4, .9, .7], roll: [.6, 1.4, 1.4], pound: [.5, 1.3, 1.3], moon: [.7, .8, .7], barrage: [0, 0, 1.8], eat: [3.2, 3, 2.8] };
  /** is there still room for the hero between him and the wall if he stands at x? */
  const roomAt = (x) => (hero.x < x ? x - BODY_W - AR.x0 : AR.x1 - x - BODY_W) > 215;
  function choose(force) {
    const p = B.phase, d = Math.abs(hero.x - B.x), high = A.py < AR.floor - 190, food = larder(), at = table(); M.dir = hero.x < B.x ? -1 : 1; let sum = 0; const w = {};
    for (const k in ODDS) {
      let v = ODDS[k][p]; if (d < 320) v *= k === 'moon' ? 2 : k === 'leap' || k === 'roll' ? .7 : 1; else if (d > 620) v *= k === 'roll' || k === 'leap' ? 1.6 : k === 'moon' ? .4 : 1;
      if (high) v *= k === 'roll' ? .15 : k === 'pound' || k === 'leap' ? .5 : k === 'dung' || k === 'barrage' ? 1.4 : 1;
      if (k === M.last) v *= M.twice ? 0 : k === 'dung' ? .5 : .08; if (k === 'eat') v *= at < 0 || M.eatT > 0 ? 0 : M.eatT < -8 ? 5 : 1; if (k === 'toss' && food > CAP) v = 0; if (M.dull > 2 && POWER.includes(k)) v *= 3; if (force) v = k === 'leap' || k === 'roll' || k === 'pound' ? 1 : 0;
      sum += w[k] = v;
    }
    let u = rnd() * sum, k = 'dung'; for (const q in w) { if (w[q] > 0) k = q; if ((u -= w[q]) < 0) break; }
    M.twice = k === M.last ? 1 : 0; M.last = k; M.dull = POWER.includes(k) ? 0 : M.dull + 1; begin(k, at);
  }
  /** move k starts. Also debug.boss(k): the tests and the developer can ask for one */
  function begin(k, at = -1) {
    M.dir = hero.x < B.x ? -1 : 1; M.kind = '';
    if (k === 'dung') { M.kind = 'dung'; M.left = B.phase > 1 || (B.phase && rnd() < .5) ? 2 : 1; act('squat', .9); }
    else if (k === 'toss') { M.kind = 'toss'; M.left = B.phase ? 2 : 1; act('reach', .7); }
    else if (k === 'barrage') { M.kind = 'barrage'; M.left = 5; act('reach', .7); }
    else if (k === 'leap' || k === 'roll') { M.next = k === 'leap' ? 'jump' : 'roll'; act('roar', .85); ev('bossroar', B.x, B.y - 300, .6); }
    else if (k === 'pound') act('pound', 1.6);
    else if (k === 'moon') act('moon', 1.5);
    else if (k === 'eat' && Math.abs(at - B.x) < 60) dine();
    else {                                        // on foot: to the food, or to the other side of the room (past the hero he leaps instead)
      M.want = k === 'eat' ? 1 : 0; M.x1 = k === 'eat' ? at : B.x < (XL + XR) / 2 ? XR - rnd() * 220 : XL + rnd() * 220; if (!M.want && !roomAt(M.x1)) M.x1 = hero.x < B.x ? XL + 230 : XR - 230;
      if ((M.x1 - hero.x) * (B.x - hero.x) < 0 && A.py > AR.floor - 120) { M.next = 'jump'; M.kind = 'over'; act('roar', .85); ev('bossroar', B.x, B.y - 300, .5); } else act('walk', 4);
    }
  }
  function dine() { M.dir = B.x < (XL + XR) / 2 ? 1 : -1; M.ate = 0; M.bite = .4; M.eatT = 6; act('eat', 3.6); ev('bosseat', B.x, B.y - 150, 1); }
  /** where a leap ends: beside the hero, or right across the room; never where the hero would have no room left */
  function landing() {
    if (M.kind === 'over' && roomAt(M.x1) && Math.abs(M.x1 - hero.x) > BODY_W + 45) return M.x1; const near = rnd() < .5; let b = B.x, bv = -1e9;
    for (let k = 0; k < 24; k++) { const x = XL + (XR - XL) * (k + rnd()) / 24, d = Math.abs(x - hero.x); if (d < BODY_W + 45 || !roomAt(x) || Math.abs(x - B.x) > 820) continue; const v = near ? -Math.abs(d - 215) : Math.abs(x - B.x) + rnd() * 200; if (v > bv) { bv = v; b = x; } } return clamp(b, XL, XR);
  }
  function fling() {
    const [x, y] = handAt('throw');
    if (M.kind === 'barrage') { const j = 5 - M.left, tx = clamp(hero.x + [0, -1, 1, -2, 2][j] * 135, AR.x0 + 20, AR.x1 - 20), T = clamp(Math.hypot(tx - x, A.py - 24 - y) / 400, 1, 1.5), g = 820; hurl('dung', 'dung', x, y, (tx - x) / T, (A.py - 24 - y) / T - g * T / 2, { g, half: true, hp: 2, life: 2.5 }); ev('bossthrow', x, y, .6); return; }
    const T = clamp(Math.hypot(hero.x - x, A.py - 24 - y) / 365, 1.1, 1.7), g = 820, tx = clamp(hero.x + (M.left > 1 || !B.phase ? clamp(hero.vx * T * .75, -170, 170) : 0), AR.x0 + 20, AR.x1 - 20), vx = (tx - x) / T, vy = (A.py - 24 - y) / T - g * T / 2;
    if (M.kind === 'toss') toss(x, y, vx, vy, false, g); else hurl('dung', 'dung', x, y, vx, vy, { g }); ev('bossthrow', x, y, 1);
  }
  /** the shock runs out along the floor from where he is */
  function shock(reach) { M.ring = BODY_W - 20; M.reach = reach; M.rx = B.x; }
  /** his gas: a row of green clouds that drifts across the room, blows the hero along and lifts the top of what lies loose */
  function gas() {
    const [x, y] = handButt(); M.gust = .75; M.gdir = M.dir; ev('bossgas', x, y, 1);
    for (let k = 0; k < 7; k++) { if (puffs.n === puffs.max) dropPuff(0); const i = puffs.n++; puffs.x[i] = x + M.dir * k * 26; puffs.y[i] = Math.min(AR.floor - 60, y + 24 * k - 20 * (k & 1)); puffs.r[i] = 62 + k * 7; puffs.age[i] = -k * .03; puffs.kind[i] = 1; puffs.vx[i] = M.dir * (170 + k * 85); }
    let n = 0; for (let c = 3; c < 160 && n < 46; c += 3) {        // every third column: its top two by two cells
      const gx = Math.round((B.x + M.dir * (BODY_W + 6)) / CELL) + M.dir * c; if (gx < 11 || gx > GW - 12) break; let r = LOW - 60; while (r < LOW && !occ[r * GW + gx]) r++; if (r >= LOW) continue;
      let v = 0, m = 0; for (const i of [r * GW + gx, r * GW + gx + 1, (r + 1) * GW + gx, (r + 1) * GW + gx + 1]) if (amt[i] && !fix[i] && !inFall[i] && loose[i] !== DUNG && i < LOW * GW) { v += amt[i] / 255; m = mat[i]; setAmt(i, 0); }
      if (v) { spawn(gx * CELL, r * CELL - 6, M.dir * (180 + rnd() * 320), -180 - rnd() * 260, v, m, .1); addCheck(gx * CELL - 8, r * CELL - 8, gx * CELL + 12, r * CELL + 12); n++; }
    }
  }
  const handButt = () => { const f = frameOf('monkey.moon'); return [B.x + M.dir * (f && f.bx != null ? f.bx : 62), B.y + (f && f.by != null ? f.by : -223)]; };
  function beaten() {
    B.hp = 0; B.awake = false; act('out', 1); B.y = AR.floor; M.ring = -1; M.gust = 0; block(); stats.boss = M.time; ev('bossdown', B.x, B.y - 150, 1); for (const q of splats) q.t = Math.min(q.t, .8); for (const s of shots) s.spent = true;
    prize(B.x, B.y - 120, -M.dir * 20);
  }
  function step(dt) {
    M.flash -= dt; M.hurt -= dt; M.singeT -= dt; M.stompT -= dt; if ((M.hitT -= dt) <= 0 && M.hitV > 0) { ev('bosshit', M.hx, M.hy, M.hitV); M.hitV = 0; M.hitT = .1; }       // the hits of a tenth of a second in one event
    const play = A.world.state === 'play', inside = A.py <= AR.floor + .5; if (B.state === 'out') { if (play && inside) cater(dt * .5); return; } if (B.hp <= 0) { beaten(); return; }
    if (!B.awake) {
      const D = AR.door; B.hp = Math.min(B.max, B.hp + .02 * B.max * dt); B.phase = grade(); if (!play || !inside || (D && hero.x + HW > D.x0 - 1 && hero.x - HW < D.x1 + 1)) return;        // he has to be clear of the door: it shuts behind him
      B.awake = true; M.foodT = .05; M.tick = 0; M.last = 'toss'; M.eatT = 5; act('sit', 1.3); restFlag(); ev('boss', B.x, B.y - 200, 1); bar(true); return;
    }
    M.time += dt; M.out = !inside && play && A.py > AR.floor + 40 ? M.out + dt : 0; if (M.out > 1.5) { calm(); return; }       // only somebody put outside by hand gets here
    const p = grade(); if (p > B.phase) { B.phase = p; M.power = 1; ev('bossroar', B.x, B.y - 300, p); }
    if (play) cater(dt); M.eatT -= dt;
    if (M.ring >= 0) {                            // he has to be off the floor as it passes
      const r0 = M.ring; M.ring += SHOCK_V * dt; const d = Math.abs(hero.x - M.rx) - HW; if (play && hero.onGround && A.py > AR.floor - 30 && A.py <= AR.floor + 1 && d < M.ring && d > r0 - 24) strike(1, hero.x < M.rx ? -1 : 1, null);
      for (const q of [-1, 1]) flatten(M.rx + q * r0, M.rx + q * M.ring, 40);
      if (M.ring > M.reach) M.ring = -1;
    }
    if (M.gust > 0) {
      M.gust -= dt; const a = (hero.x - B.x) * M.gdir; if (play && a > 0 && a < 640 && A.py > AR.floor - 420) { if (hero.onGround && M.gust > .55 && heroFree(hero.x, A.py - 4)) { hero.vy = -430; hero.onGround = A.jumping = false; A.coyote = 0; } hero.vx = toward(hero.vx, M.gdir * 540, 5200 * dt); }
      for (let i = 0; i < parts.n; i++) { const b = (X[i] - B.x) * M.gdir; if (b > 0 && b < 640 && Y[i] > AR.floor - 380) { VX[i] += M.gdir * 700 * dt; still[i] = 0; } } for (const s of shots) if ((s.x - B.x) * M.gdir > 0) s.vx += M.gdir * 500 * dt;
    }
    const speed = Math.max(.1, A.world.tune.bossSpeed) * PACE[B.phase], q = dt * speed, busy = B.state === 'jump' || (B.state === 'roll' && M.on); M.t -= q; const over = M.t <= 0;
    if (!busy) B.y += clamp(seat(B.x) - B.y, -3, 3);
    switch (B.state) {
      case 'sit': case 'rest': if (over) { if (!play || !inside) M.t = .3; else { choose(M.power > 0); M.power = 0; } } break;
      case 'squat': if (over) act('pick', .35); break;
      case 'pick': case 'reach': if (over) act('wind', .7); break;
      case 'wind': M.dir = hero.x < B.x ? -1 : 1; if (over) { act('throw', M.kind === 'barrage' ? .13 : .35); fling(); } break;
      case 'throw': if (over) { if (--M.left > 0) { if (M.kind === 'barrage') { M.t = M.T = .13; fling(); } else act(M.kind === 'toss' ? 'reach' : 'pick', .35); } else act('sit', [1.7, 1.55, 1.4][B.phase]); } break;
      case 'walk': {
        const s = M.x1 < B.x ? -1 : 1, d = Math.abs(M.x1 - B.x), gap = (hero.x - B.x) * s - BODY_W - HW; M.dir = s; if (d < 6 || over || (gap > -40 && gap < 46 && A.py > B.y - BODY_H)) { if (M.want && d < 90) dine(); else act('sit', .45); break; }
        B.x += s * Math.min(d, 190 * q); trample(.6, s); break;
      }
      case 'eat': if ((M.bite -= q) <= 0) { M.bite = .3; if (!nibble(26)) M.t = Math.min(M.t, .3); } if (over) act('sit', .8); break;
      case 'roar': if (over) { if (M.next === 'roll') { M.side = M.dir = hero.x < B.x ? -1 : 1; if ((M.side < 0 ? B.x - XL : XR - B.x) < 160) M.side = M.dir = -M.side; M.bounced = false; act('roll', .55); } else { M.x0 = B.x; M.x1 = landing(); act('jump', .8 + Math.abs(M.x1 - M.x0) / 1500); M.dir = M.x1 < M.x0 ? -1 : 1; } } break;
      case 'jump': {
        const u = clamp(1 - M.t / M.T, 0, 1); B.x = M.x0 + (M.x1 - M.x0) * u; B.y = AR.floor - 4 * Math.min(110 + Math.abs(M.x1 - M.x0) * .2, AR.floor - AR.y0 - TALL - 12) * u * (1 - u);
        if (over) { B.x = M.x1; B.y = AR.floor; trample(.5, 0, PILE / CELL); B.y = seat(B.x); flatten(AR.x0, AR.x1, 100); shock(SHOCK_R); act('rest', 2); cam.shake = Math.max(cam.shake, 14); ev('bossslam', B.x, AR.floor, 1); if (larder() < CAP) for (let k = 0, n = 1 + (rnd() < .5 ? 1 : 0); k < n; k++) fromSky('rich', false); }
        break;
      }
      case 'roll': {                              // it trembles for half a second, then goes; off the far wall, and half way back
        if (!M.on) { M.spin += M.side * q * 9; if (over) { M.on = true; M.t = M.T = 5; ev('bossroll', B.x, B.y - 100, 1); } break; }
        const v = 600 * Math.sqrt(speed) * (M.bounced ? clamp(((M.side < 0 ? B.x - M.x1 : M.x1 - B.x) + 40) / 260, .25, 1) : 1); B.x = clamp(B.x + M.side * v * dt, XL, XR); M.spin += M.side * v / 150 * dt; B.y += clamp(seat(B.x) - B.y, -3, 3); trample(.5, M.side, 0, 200, 118);
        const end = M.side < 0 ? B.x <= (M.bounced ? M.x1 : XL) : B.x >= (M.bounced ? M.x1 : XR);
        if (end) { if (M.bounced) { act('rest', 1.8); M.dir = hero.x < B.x ? -1 : 1; } else { M.bounced = true; M.side = -M.side; M.x1 = B.x + M.side * 480; cam.shake = Math.max(cam.shake, 12); ev('land', B.x - M.side * 150, B.y - 100, 1); if (larder() < CAP) fromSky('rich', false); } } break;
      }
      case 'pound': if (!M.on && M.t < .6) {      // a second with his fists up; then the floor, and the ceiling
        M.on = true; shock(720); cam.shake = Math.max(cam.shake, 16); ev('bosspound', B.x, AR.floor, 1);
        const n = 6 + B.phase; for (let k = 0; k < n; k++) fromSky('rain', false, .75 + k * .16, k === 1 ? hero.x : undefined);
      } if (over) act('rest', 1.5); break;
      case 'moon': if (!M.on && M.t < .75) { M.on = true; gas(); } if (over) act('sit', .5); break;
    }
    block();
  }
  const OLD = { walk0: 'sit0', walk1: 'sit1', eat0: 'reach', eat1: 'sit1', roll: 'jump', pound0: 'wind', pound1: 'pick', moon: 'squat' };
  function draw() {
    const t = A.t, s = B.state, two = (k) => 'sit' + (t * k & 1); let f = s === 'sleep' ? two(.8) : s === 'sit' ? two(.7) : s === 'rest' ? 'sit1' : s === 'walk' ? 'walk' + (t * 4.5 & 1) : s === 'eat' ? 'eat' + (t * 5 & 1) : s === 'pound' ? M.on ? 'pound1' : 'pound0' : s; if (M.hurt > 0 && (s === 'sit' || s === 'rest' || s === 'sleep')) f = 'hurt';
    const ball = f === 'roll' && baked('monkey.roll'), jig = s === 'squat' || s === 'roar' || (s === 'pound' && !M.on) || (s === 'moon' && !M.on) || (s === 'roll' && !M.on) ? Math.sin(t * 60) * 1.5 : 0; if (!baked('monkey.' + f)) f = OLD[f] || f;
    put('monkey.' + f, B.x + jig, B.y - (ball ? 150 : 0), ball ? M.spin : 0, M.dir, 1, clamp(M.flash * 4, 0, .3));
    if ((M.kind === 'dung' && (s === 'squat' || s === 'pick' || s === 'wind')) || (M.kind === 'barrage' && s === 'wind')) {
      // it leaves him, drops to the floor behind him, is picked up and held
      const b = frameOf('monkey.squat'), bx = B.x + M.dir * (b && b.bx != null ? b.bx : -97), by = B.y + (b && b.by != null ? b.by : -180), u = clamp(1 - M.t / M.T, 0, 1), h = handAt(s === 'wind' ? 'wind' : 'pick'), fl = B.y - 26;
      if (s === 'squat') { if (u > .3) put('dung', bx, by + (fl - by) * clamp((u - .6) / .3, 0, 1) ** 2, 0, 1, clamp((u - .3) * 5, 0, 1), 0); } else if (s === 'pick') { const k = clamp(u * 2 - 1, 0, 1); put('dung', bx + (h[0] - bx) * k, fl + (h[1] - fl) * k, 0, 1, 1, 0); } else put('dung', h[0], h[1], 0, 1, 1, 0);
    }
    if (M.ring >= 0) for (const q of [-1, 1]) for (let k = 0; k < 7; k++) put('drip.splat', M.rx + q * (M.ring - (k % 4) * 16), AR.floor - 5 - (k >> 2 ? 16 : 0) - (k === 5 ? 14 : 0), (k - 3) * .2, q, 1 - (k % 4) * .2, .4);       // a crest of dust where the shock is
  }
  return {
    rec: B, M, mark: BE, half: BODY_W, step, draw, touch, hit, harm, singe, gap, shed, reset, mercy, begin,
    /** a move or a state by name, for pictures and tests */
    force(s) { if (s === 'out') { B.hp = 0; beaten(); return; } if (!B.awake && s !== 'sleep') { B.awake = true; M.foodT = 1; } if (s === 'sleep') calm(); else if (ODDS[s]) begin(s, B.x); else act(s, 3); },
    /** what falling water breaks on */
    bodies(see) { see(B.x, BODY_W, B.y - BODY_H, B.y, false); see(B.x, HEAD_W, B.y - TALL, B.y, false); },
    /** px/s at which a ball that has run into him leaves him */
    get kick() { return B.state === 'roll' && M.on ? 420 : 130; },
  };
}
