// The Big Mushroom of the Sump (contract R7.2). See boss-monkey.js for what a boss is to the world.
// Rooted in the middle of the floor. Its cap throws him up (from it he reaches the ledges), its stalk is what he is after.
//   sleep > wake > idle, and then one of
//   puff:  swells (the tell), then blows spore clouds that drift down after him: half a heart, poop bursts them
//   spawn: shakes (the tell), then two or three of its young drop out of its gills; squashed, they are a meal
//   lean > slam: leans over toward him (the tell), brings the rim down: a wave runs along the floor both ways. Then it is dazed: eat the stalk
// Three bounces on its cap while it is idle make it slam. out: it topples toward the way out, and its cap stays there to bounce on.
import { CELL, HERO } from './consts.js';

const HW = HERO.w / 2, HH = HERO.h;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// by phase (whole, below two thirds, below a third): seconds between moves, how fast it does things, seconds dazed, clouds, young
const REST = [2.1, 1.7, 1.35], PACE = [1, 1.12, 1.25], DAZE = [3.4, 3, 2.6], CLOUDS = [5, 6, 8], YOUNG = [2, 2, 3], ALIVE = 5;
const LEAN = .95, FALL = .16;                     // seconds: leaning over, and from there to the floor
const BITE = 4.2, BITE_T = .19, MEAL = 120, SHARE = .32;       // a mouthful of stalk: off its health (of 100), seconds between two, cells of food; SHARE: the most it loses in one daze
const BOMB = 5, SINGE = 1, TOUGH = .35, FACE = .7, SMEAR = .92;       // a chili bomb; what poop does to the cap and to the face and stalk (against the monkey's 1)
const WAVE_V = 400, WAVE_R = 760;                 // the wave: px/s, how far
const CLOUD_R = 34, CLOUD_T = 6, CLOUD_MAX = 14;
// Where things are, for a frame that does not say (measured on the ones that do): the cap (cx, cy = the middle of its top, cw = the width he can land on), the face, the stalk (its middle,
// width, height), from the foot of the stalk, y down, facing right. In slam and dazed the cap lies on its edge, its rim on the floor
const geo = (cx, cy, cw, fx, fy, sx, sy, sw, sh) => ({ cx, cy, cw, fx, fy, sx, sy, sw, sh });
const GEO = {
  sleep: geo(1, -166, 204, 2, -40, 0, -34, 150, 60), idle0: geo(5, -394, 336, 8, -206, 0, -74, 164, 148), idle1: geo(-5, -383, 348, -6, -200, 0, -70, 168, 140), puff0: geo(0, -427, 363, 0, -208, 0, -74, 176, 148),
  puff1: geo(0, -358, 376, 0, -196, 0, -70, 156, 140), spawn: geo(10, -405, 340, 0, -196, -4, -70, 164, 140), lean: geo(78, -413, 321, 70, -212, -2, -72, 168, 144), slam: geo(205, -352, 228, 112, -158, 0, -64, 164, 128),
  dazed: geo(205, -385, 210, 96, -206, -6, -84, 156, 168), hurt: geo(-29, -390, 326, -32, -194, 0, -70, 166, 140), out: geo(147, -142, 321, -66, -78, -190, -66, 170, 130),
};
const FRAME = { wake: 'sleep', puff: 'puff0', lean: 'lean' };

export function mushroom(A) {
  const { level, AR, LOW, hero, parts, X, Y, VX, VY, IX, IY, R, ST, S2, GO, FL, shot, cam, stats, shots, splats, foes, rnd, ev, massOf, frameOf, baked, put, art, strike, sweepX, bar, restFlag, flatten, cater, prize, brood, sink } = A, { V0, VOL, ACID, HIT } = A.N;
  const B = { kind: 'mushroom', name: 'The Big Mushroom', hp: 100, max: 100, x: level.boss.x, y: AR.floor, state: 'sleep', phase: 0, awake: false };
  const BE = { kind: 'boss', x: 0, y: 0, dead: -1, proof: true, inv: 0, slip: 0, grip: 0, glue: 0, air: true };
  const M = { t: 0, T: 1, dir: 1, flash: 0, hurt: 0, sum: 0, hitT: 0, hitV: 0, hx: 0, hy: 0, singeT: 0, time: 0, out: 0, foodT: 0, tick: 0, shutIn: false, ring: -1, rx: 0, hops: 0, moves: 0, last: '', done: 0, biteT: 0, bitten: 0, dip: 0, dipV: 0, on: false, power: 0, gone: 0 };
  const clouds = [], G = { ...GEO.sleep };        // G: where its parts are now; they move from pose to pose, they do not jump
  const stageB = level.stage && level.stage.boss || {}; if (stageB.name) B.name = stageB.name;

  /** which picture it is in */
  function pose() {
    const s = B.state; if (s === 'idle') return M.hurt > 0 ? 'hurt' : 'idle' + (A.t * 1.6 & 1); if (s === 'puff') return M.on ? 'puff1' : 'puff0'; if (s === 'wake') return M.t < M.T * .35 ? 'idle0' : 'sleep'; return FRAME[s] || s;
  }
  function place(k) {
    const n = pose(), f = frameOf('shroom.' + n), g = GEO[n], d = M.dir;
    for (const q in g) { const v = (f && f[q] != null ? f[q] : g[q]) * (q === 'cx' || q === 'fx' || q === 'sx' ? d : 1); G[q] += (v - G[q]) * k; }
  }
  /** the top of the cap at x, or null beside it. It is a dome: its rim lies a sixth of its width lower */
  function roof(x) { const u = (x - B.x - G.cx) / (G.cw / 2); return Math.abs(u) > 1 ? null : B.y + G.cy + M.dip + G.cw * .17 * u * u; }
  /** px from (x, y) to it, 0 inside: the cap, the face under it and the stalk */
  function gap(x, y) {
    if (B.state === 'out') return 1e9; const cx = B.x + G.cx, ry = Math.min(80, G.cw * .24), u = Math.hypot((x - cx) / (G.cw / 2), (y - B.y - G.cy - ry) / ry), c = u <= 1 ? 0 : (u - 1) * ry;
    return Math.min(c, box(x, y, G.fx, G.fy, 60, 45), box(x, y, G.sx, G.sy, G.sw / 2, G.sh / 2));
  }
  const box = (x, y, bx, by, w, h) => Math.hypot(Math.max(0, Math.abs(x - B.x - bx) - w), Math.max(0, Math.abs(y - B.y - by) - h));
  const inCap = (y) => y < B.y + G.cy + G.cw * .3;

  function act(state, secs) { B.state = state; M.t = M.T = secs; M.on = false; M.done = 0; }
  const grade = () => B.hp < B.max * .33 ? 2 : B.hp < B.max * .66 ? 1 : 0;
  /** it loses v; twice that while it is dazed (a bite already counts as what it is). What it loses in one daze has an end: then it comes to */
  function harm(v, x, y, bite) {
    if (B.state === 'out' || !(v > 0)) return; const dazed = B.state === 'dazed'; if (dazed && !bite) v *= 2; if (B.state === 'sleep') { v *= .5; stir(); }
    B.hp = Math.max(0, B.hp - v); if (M.flash < -.14) M.flash = .1; M.hitV += v; M.hx = x; M.hy = y; M.sum += v; if (M.sum > 6) { M.sum = 0; M.hurt = .3; }
    if (dazed && (M.bitten += v) > SHARE * B.max && B.hp > 0) { M.t = Math.min(M.t, .15); }
  }
  function hit(i) {
    const v = HIT * massOf(i) * Math.max(Math.hypot(VX[i], VY[i]), Math.hypot(IX[i], IY[i])) / V0 * (FL[i] & ACID ? 2 : 1); harm(v * (inCap(Y[i]) ? TOUGH : FACE), X[i], Y[i]);
    shot[i] = 0; VX[i] *= -.35; VY[i] *= .3; if ((!ST[i] || !S2[i]) && rnd() < SMEAR) { A.burnt += VOL * R[i] * R[i]; GO[i] = 1; }
  }
  function singe(k) { if (M.singeT > 0) return; M.singeT = SINGE; harm(BOMB * k, B.x + G.fx, B.y + G.fy); }
  /** loose matter slides off the stalk */
  function shed(i) {
    if (ST[i] || shot[i] > 0 || B.state === 'out') return; const a = X[i] - B.x - G.sx, w = G.sw / 2; if (a > w || a < -w || Y[i] > B.y || Y[i] < B.y + G.sy - G.sh / 2) return; X[i] += (a < 0 ? -1 : 1) * Math.min(3, w - Math.abs(a) + .5);
  }
  function block() {
    BE.x = B.x + G.fx; BE.y = B.y + G.fy + 18; if (B.state === 'out') { A.keepOut(0, 0, 0, 0); return; }
    const x = B.x + G.sx, w = G.sw / 2; A.keepOut(Math.floor((x - w) / CELL), Math.ceil((x + w) / CELL), Math.floor((B.y + G.sy - G.sh / 2) / CELL), Math.floor(B.y / CELL));
  }

  // ---- him against it
  /** the cap throws him up; the stalk is solid; nothing of it hurts to touch */
  function touch(dt) {
    if (A.squash > 0) return; const top = roof(hero.x), py = A.py, was = py - hero.vy * dt;
    if (top != null && !hero.onGround && hero.vy > 30 && py >= top && was <= top + 14 && !A.down && !(A.dirY > .8)) {
      sink(top); M.dipV = 130; if (B.state === 'sleep') stir(); if (B.state === 'idle' && ++M.hops >= 3) begin('slam'); return;
    }
    if (B.state === 'out') return; const a = hero.x - B.x - G.sx, s = a < 0 ? -1 : 1, w = G.sw / 2 - 6 + HW - Math.abs(a); if (w <= 0 || py <= B.y + G.sy - G.sh / 2 || py - HH >= B.y) return;
    hero.x += sweepX(hero.x - HW, py - HH, hero.x + HW, py, s * Math.min(w, 8)); if (hero.vx * s < 0) hero.vx = 0;
  }
  const meatM = () => { let m = level.materials.findIndex(q => q && q.name === 'Food mushroom'); if (m < 0) m = level.materials.findIndex(q => q && /^Mushroom stalk/.test(q.name || '')); return m > 0 ? m : A.softId; };
  const bare = (x0, y0, x1, y1) => { const x = B.x + G.sx, y = B.y + G.sy; return B.state === 'dazed' && M.on && x1 > x - G.sw / 2 && x0 < x + G.sw / 2 && y1 > y - G.sh / 2 && y0 < y + G.sh / 2; };
  /** his teeth close on this box: { v: cells, m: material } of stalk, or null */
  function bitten(x0, y0, x1, y1) { if (M.biteT > 0 || !bare(x0, y0, x1, y1)) return null; M.biteT = BITE_T; M.flash = .12; harm(BITE, (x0 + x1) / 2, (y0 + y1) / 2, true); return { v: MEAL, m: meatM() }; }

  // ---- what it does
  function stir() { if (B.state === 'sleep' && B.awake === false) M.power = 1; }
  function choose() {
    const n = M.moves, young = foes.reduce((s, e) => s + (e.meal && e.dead < 0 ? 1 : 0), 0); let k = ['puff', 'slam', 'spawn', 'slam'][n];       // the first four are the lesson; then as it likes, but never long without a slam
    if (!k) { const o = { puff: M.last === 'puff' ? .3 : 1.2, spawn: M.last === 'spawn' ? .1 : 1, slam: M.last === 'slam' ? .35 : 1.5 + .9 * (n - M.gone) }; let u = rnd() * (o.puff + o.spawn + o.slam); k = (u -= o.puff) < 0 ? 'puff' : (u -= o.spawn) < 0 ? 'spawn' : 'slam'; }
    if (k === 'spawn' && young >= ALIVE - 1) k = M.last === 'puff' ? 'slam' : 'puff'; begin(k);
  }
  function begin(k) {
    M.moves++; M.last = k; M.hops = 0; const p = PACE[B.phase]; if (Math.abs(hero.x - B.x) > 30) M.dir = hero.x < B.x ? -1 : 1;
    if (k === 'puff') { act('puff', .85 / p); ev('swell', B.x, B.y + G.cy, 1); } else if (k === 'spawn') act('spawn', 1.5 / p); else { M.gone = M.moves; act('lean', LEAN / p); ev('lean', B.x, B.y + G.cy, 1); }
  }
  /** cloud number j of n leaves the gills */
  function blow(j, n) {
    if (clouds.length >= CLOUD_MAX) return; const u = n > 1 ? j / (n - 1) * 2 - 1 : 0, x = B.x + G.cx + u * G.cw * .42, y = B.y + G.cy + G.cw * .36;
    clouds.push({ x, y, vx: u * 90 + (rnd() - .5) * 40, vy: 20 + rnd() * 30, t: -rnd() * .5, ph: rnd() * 6, pop: 0 });
  }
  function stepClouds(dt, play) {
    for (let k = clouds.length - 1; k >= 0; k--) {
      const c = clouds[k]; c.t += dt; if (c.pop > 0) { if ((c.pop += dt) > .26) clouds.splice(k, 1); continue; } if (c.t > CLOUD_T || B.state === 'out') { if ((c.fade = (c.fade || 0) + dt) > .6) clouds.splice(k, 1); }
      const dx = hero.x - c.x, dy = A.py - 30 - c.y, d = Math.hypot(dx, dy) || 1, v = c.t < .6 ? 0 : 74 * PACE[B.phase]; c.vx += (dx / d * v + Math.sin(c.t * 2 + c.ph) * 16 - c.vx) * 1.1 * dt; c.vy += (Math.max(dy / d * v, -26) + Math.cos(c.t * 1.6 + c.ph) * 12 - c.vy) * 1.1 * dt;       // after him, lazily, and down rather than up
      c.x = clamp(c.x + c.vx * dt, AR.x0 + 30, AR.x1 - 30); c.y = Math.min(AR.floor - 26, c.y + c.vy * dt); if (c.fade) continue;
      for (let i = 0; i < parts.n; i++) if (shot[i] > 0 && Math.abs(X[i] - c.x) < CLOUD_R + 8 && Math.hypot(X[i] - c.x, Y[i] - c.y) < CLOUD_R + 6 + R[i]) { c.pop = .001; shot[i] = 0; VX[i] *= .4; VY[i] *= .4; ev('pop', c.x, c.y, .5); break; }
      const qx = c.x - clamp(c.x, hero.x - HW + 3, hero.x + HW - 3), qy = c.y - clamp(c.y, A.py - HH + 6, A.py - 4); if (play && !c.pop && qx * qx + qy * qy < (CLOUD_R - 8) ** 2) { if (A.safe <= 0) { strike(.5, dx >= 0 ? 1 : -1, null); c.pop = .001; } }
    }
  }
  /** the rim comes down on the floor */
  function crash() {
    M.on = true; M.rx = B.x + G.cx + M.dir * G.cw * .3; M.ring = 10; cam.shake = Math.max(cam.shake, 13); ev('slam', M.rx, AR.floor, 1); const a = (hero.x - B.x) * M.dir;
    if (A.world.state === 'play' && a > 20 && a < Math.abs(G.cx) + G.cw / 2 + 4 && A.py > AR.floor - 110) strike(1, M.dir, null);       // under it
    flatten(B.x - 420, B.x + 420, 16);       // and what he has piled up round it comes down: the way to the stalk is free
    for (const c of clouds) if (!c.pop) c.pop = .001;        // the gust of it bursts what is in the air: while it lies there he has his hands free
  }
  /** asleep again, the door open */
  function calm() { B.awake = false; act('sleep', 1); M.ring = -1; M.hops = M.moves = M.gone = M.power = 0; M.last = ''; clouds.length = 0; bar(false); place(1); block(); }
  function reset() {
    A.lockUp(); B.max = B.hp = 100 * Math.max(.05, A.world.tune.bossHealth * (stageB.health || 1)); B.phase = 0; B.x = level.boss.x; B.y = AR.floor; for (const k in M) M[k] = typeof M[k] === 'string' ? '' : typeof M[k] === 'boolean' ? false : 0; M.dir = AR.door && (AR.door.x0 + AR.door.x1) / 2 < B.x ? -1 : 1; calm();
  }
  /** he was flushed, on easy: some of its health is back (less than the monkey gets: this is the first one he meets), its young are gone, the food stays */
  function mercy() { if (B.state === 'out') return; B.hp = Math.min(B.max, B.hp + .15 * B.max); B.phase = grade(); M.time = 0; for (let k = foes.length - 1; k >= 0; k--) if (foes[k].meal) foes.splice(k, 1); calm(); }
  function beaten() {
    B.hp = 0; B.awake = false; M.dir = level.exit.x < B.x ? -1 : 1; act('out', 1); M.ring = -1; stats.boss = Math.max(.1, M.time); block(); cam.shake = Math.max(cam.shake, 12); ev('bossdown', B.x, B.y - 150, 1);
    for (const e of foes) if (e.meal && e.dead < 0) A.world.debug.stomp(e); for (const s of shots) s.spent = true; prize(B.x, B.y - 190, M.dir * 20);
  }
  function step(dt) {
    M.flash -= dt; M.hurt -= dt; M.singeT -= dt; M.biteT -= dt; if ((M.hitT -= dt) <= 0 && M.hitV > 0) { ev('bosshit', M.hx, M.hy, M.hitV); M.hitV = 0; M.hitT = .1; }
    M.dipV += (-M.dip * 420 - M.dipV * 13) * dt; M.dip += M.dipV * dt;        // the cap gives and swings back
    const play = A.world.state === 'play', inside = A.py <= AR.floor + .5; place(1 - Math.exp(-dt * (B.state === 'slam' ? 26 : B.state === 'wake' ? 6 : 10))); stepClouds(dt, play);
    if (B.state === 'out') { if (play && inside) cater(dt * .5); return; } if (B.hp <= 0) { beaten(); return; }
    if (!B.awake) {
      const D = AR.door; B.hp = Math.min(B.max, B.hp + .02 * B.max * dt); B.phase = grade(); block(); if (!play || !inside || (D && hero.x + HW > D.x0 - 1 && hero.x - HW < D.x1 + 1) || !(M.power || Math.abs(hero.x - B.x) < 430)) return;        // he has to be clear of the door, and near
      B.awake = true; M.foodT = .05; M.tick = 0; M.power = 0; act('wake', 1.5); restFlag(); ev('boss', B.x, B.y - 200, 1); bar(true); return;
    }
    M.time += dt; M.out = !inside && play && A.py > AR.floor + 40 ? M.out + dt : 0; if (M.out > 1.5) { calm(); return; }
    const p = grade(); if (p > B.phase) { B.phase = p; ev('bossroar', B.x, B.y - 300, p); } if (play) cater(dt * .9);
    if (M.ring >= 0) {                            // the wave: he has to be off the floor as it passes
      const r0 = M.ring; M.ring += WAVE_V * dt; const d = Math.abs(hero.x - M.rx) - HW; if (play && hero.onGround && A.py > AR.floor - 26 && A.py <= AR.floor + 1 && d < M.ring && d > r0 - 20) strike(1, hero.x < M.rx ? -1 : 1, null);
      for (const q of [-1, 1]) flatten(M.rx + q * r0, M.rx + q * M.ring, 40); if (M.ring > WAVE_R) M.ring = -1;
    }
    const speed = Math.max(.1, A.world.tune.bossSpeed); M.t -= dt * speed; const over = M.t <= 0, u = 1 - M.t / M.T;
    switch (B.state) {
      case 'wake': if (over) act('idle', 1); break;
      case 'idle': if (over) { if (!play || !inside) M.t = .3; else choose(); } break;
      case 'puff': { const n = CLOUDS[B.phase]; if (!M.on) { if (over) { M.on = true; M.t = M.T = .7; ev('puff', B.x + G.fx, B.y + G.fy, 1); } } else { while (M.done < n && u * 1.15 * n >= M.done) blow(M.done++, n); if (over) act('idle', REST[B.phase]); } break; }
      case 'spawn': { const n = YOUNG[B.phase]; while (M.done < n && u > .5 + M.done * .16) { const q = M.done++ & 1 ? -M.dir : M.dir; if (foes.filter(e => e.meal && e.dead < 0).length < ALIVE) { const x = B.x + q * (G.cw * .3 + M.done * 14); brood(x, B.y + G.cy + G.cw * .4, q); ev('spawn', x, B.y - 220, 1); } } if (over) act('idle', REST[B.phase]); break; }
      case 'lean': if (over) act('slam', FALL + .3); break;
      case 'slam': if (!M.on && u * (FALL + .3) >= FALL) crash(); if (over) { act('dazed', DAZE[B.phase]); M.on = true; M.bitten = 0; ev('bosseat', B.x + G.sx, B.y - 120, 1); } break;
      case 'dazed': if (over) { act('idle', REST[B.phase] * .7); M.hurt = .45; } break;
    }
    block();
  }

  // ---- the picture
  function draw() {
    const t = A.t, s = B.state, n = pose(), shake = s === 'spawn' ? Math.sin(t * 55) * 3 : (s === 'puff' && !M.on) || (s === 'wake' && n === 'sleep') ? Math.sin(t * 60) * 1.8 : s === 'lean' ? Math.sin(t * 40) * .8 : 0, breath = s === 'idle' ? Math.sin(t * 2.1) * .008 : s === 'dazed' ? Math.sin(t * 5) * .012 : 0;
    put('shroom.' + n, B.x + shake, B.y + clamp(M.dip * .5, -4, 12), breath, M.dir, 1, clamp(M.flash * 4, 0, .3));
  }
  /** in front of everybody: the crest of the wave, and the clouds */
  function over() {
    const t = A.t, dust = baked('cloud.0') ? 'cloud.0' : 'bubble.0';
    if (M.ring >= 0) { const f = clamp((WAVE_R - M.ring) / 200, 0, 1); for (const q of [-1, 1]) for (let k = 0; k < 6; k++) put(dust, M.rx + q * (M.ring - k * 15), AR.floor - 13 - (k === 1 ? 16 : k === 0 ? 5 : 0), t * 5 * q + k, q, f * (1 - k * .15), k < 2 ? .25 : .1, (dust === 'cloud.0' ? .5 : .9) - k * .05); }
    for (const c of clouds) { const a = c.fade ? 1 - c.fade / .6 : c.pop ? 1 - c.pop / .26 : clamp((c.t + .5) * 3, 0, 1); put(art('cloud.' + (t * 2.2 + c.ph & 1)), c.x, c.y, Math.sin(t * .9 + c.ph) * .15, c.ph > 3 ? 1 : -1, clamp(a, 0, 1) * .95, 0, (baked('cloud.0') ? 1 : 1.8) * (c.pop ? 1 + c.pop * 3 : clamp(.5 + (c.t + .5) * .9, .4, 1))); }
  }

  return {
    rec: B, M, mark: BE, half: 175, geo: G, clouds, step, draw, over, touch, hit, harm, singe, gap, shed, reset, mercy, begin, bitten, roof, kick: 130,
    tasty: bare,
    bodies(see) { const x = B.x + G.cx, y = B.y + G.cy; if (B.state !== 'out') see(x, G.cw / 2, y + 20, y + G.cw * .35, false); },
    force(s) {
      if (s === 'out') { beaten(); return; } if (s === 'sleep') { calm(); return; } if (!B.awake) { B.awake = true; M.foodT = 1; M.moves = 9; }
      if (s === 'slam' || s === 'lean' || s === 'puff' || s === 'spawn') begin(s === 'lean' ? 'slam' : s); else if (s === 'dazed') { act('dazed', DAZE[B.phase]); M.on = true; M.bitten = 0; ev('bosseat', B.x, B.y - 120, 1); } else if (s === 'hurt') { act('idle', 2); M.hurt = 2; } else act(s, s === 'wake' ? 1.5 : 2);
    },
  };
}
