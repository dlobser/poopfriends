// What lands on the stage, and what becomes of it; flies, and the mop. The mess itself is liquid (goo.js) and
// this file only keeps house for it. Where the liquid cannot be made (no WebGL2, or the context was lost) it is turds, as
// pictures: they drop, bounce and stay, in piles that grow where people stand and wobble on the kick.
//
// Everything lies in fractions of the set (x of its width, y and sizes of its height), so a turn of the
// phone, a recording's fixed picture or a change of quality moves nothing about. A turd is one bitmap
// (props.js); 200 of them are 200 drawImage calls. The stage draws row by row: draw(c, 1) lies between the
// back row and the front row, draw(c, 0) in front of the front row, then drawOver (flies, the mop).

import { clamp, rand, pick, chance } from './set.js';

// What each of them leaves behind. n: how many at a time; size: share of the figure's height; k: which.
const TURD = { k: ['poo.1', 'poo.1', 'poo.2', 'poo.4'], n: 1, size: 0.17 };
const STYLE = {
  trike: { ...TURD, n: 3, size: 0.13, fling: 1 },           // the hippo's tail turns like a propeller
  fox: { ...TURD, k: ['cube'], n: 2, size: 0.13 },          // wombats make cubes. They really do
  raccoon: { ...TURD, k: ['splat'], size: 0.14 },           // a bird
  hedgehog: { ...TURD, k: ['pellet'], n: 5, size: 0.065 },  // a rabbit
  bear: { ...TURD, k: ['poo.1', 'poo.2'], size: 0.25 },     // an elephant
  moose: { ...TURD, k: ['splat', 'poo.4'], size: 0.24 },    // a cow
  snail: { ...TURD, size: 0.13 },
};
export const styleOf = (character) => STYLE[character] ?? TURD;

const G = 5.2, COLS = 9;                 // gravity in set heights a second squared; columns in a pile

export function createPoo({ geo, prop, cfg = () => ({}), reduced = () => false, onLand = () => {}, goo = null }) {
  const wet = () => !!goo?.ok;
  let piles = [], air = [], swept = [], flies = [], mop = null, clock = 0, streak = null;
  const count = { turds: 0, landed: 0, mopped: 0, mops: 0, puffs: 0, most: 0, piles: 0, tallest: 0 };
  const cap = () => cfg().poo ?? 90;
  const X = (x) => geo.set.x + x * geo.set.w, Y = (y) => geo.set.y + y * geo.set.h;
  const fx = (x) => (x - geo.set.x) / geo.set.w, fy = (y) => (y - geo.set.y) / geo.set.h;
  const wide = () => geo.set.w / geo.set.h;             // sizes are in set heights: so many of them across
  const lying = () => piles.reduce((n, p) => n + p.items.length, 0), total = () => (wet() ? goo.total() : lying());
  const shadow = document.createElement('canvas');
  shadow.width = 64; shadow.height = 24;
  { const c = shadow.getContext('2d'); c.scale(1, 24 / 64); const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(34,14,20,.5)'); g.addColorStop(0.55, 'rgba(34,14,20,.28)'); g.addColorStop(1, 'rgba(34,14,20,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }

  // ---------- piles ----------
  function pileAt(x, y, row, reach, limit) {
    let best = null, d0 = reach;
    for (const p of piles) { const d = Math.abs(p.x - x) * wide(); if (p.row === row && d < d0 && p.top < limit && !p.going) { best = p; d0 = d; } }
    if (best) return best;
    best = { x: clamp(x, 0.05, 0.95), y, row, items: [], cols: new Float32Array(COLS), top: 0, wob: 0, vel: 0, sq: 0, sv: 0, going: false };
    piles.push(best);
    count.piles++;
    return best;
  }
  // Where the next one of size s comes to lie: low and near the middle, so a pile is as tall as it can carry.
  // ox, oy: from the pile's foot, in set heights.
  function slot(p, s, flat) {
    let best = 4, cost = 1e9;
    for (let i = 1; i < COLS - 1; i++) {
      const h = Math.max(p.cols[i], (p.cols[i - 1] + p.cols[i + 1]) * 0.35), v = h + Math.abs(i - 4) * s * 0.42 + rand(s * 0.25);
      if (v < cost) { cost = v; best = i; }
    }
    const step = 0.021, h = p.cols[best], reach = Math.max(1, Math.round((s * 0.42) / step));
    for (let i = Math.max(0, best - reach); i <= Math.min(COLS - 1, best + reach); i++) p.cols[i] = Math.max(p.cols[i], h + s * (flat ? 0.16 : 0.5) * (i === best ? 1 : 0.62));
    p.top = Math.max(...p.cols);
    return { ox: (best - 4) * step + rand(-0.006, 0.006), oy: h * 0.94 };
  }

  /** One drops from (x, y), world pixels, and lands about `ground`. h: how tall the figure is, px; side: which way it goes. */
  function drop({ x, y, ground, h, row, side = 1, character = '', big = 1, small = 1, late = 0 }) {
    const st = styleOf(character), k = pick(st.k), flat = k === 'splat', size = (h / geo.set.h) * st.size * big * small * rand(0.88, 1.14);
    if (lying() + air.length >= cap()) thin();
    const far = st.fling ? rand(-0.05, 0.11) * side : rand(-0.012, 0.02) * side, foot = fx(x) + far / wide();
    const p = pileAt(foot, fy(ground), row, st.fling ? 0.07 : 0.085, (h / geo.set.h) * 0.42), o = slot(p, size, flat);
    const t = { k, size, flat, p, ox: o.ox, oy: o.oy, x: fx(x), y: fy(y), vx: 0, vy: 0, rot: rand(-0.4, 0.4), vr: rand(-5, 5), rest: rand(-0.16, 0.16), flip: chance(0.5) ? -1 : 1, age: late, sq: 0, sv: 0, hops: 0, row, mass: size };
    const tx = p.x + o.ox / wide(), ty = p.y - o.oy, fall = Math.max(0.02, ty - t.y), up = st.fling ? 0.55 : 0.05;
    t.vy = -up;
    const time = (up + Math.sqrt(up * up + 2 * G * fall)) / G;
    t.vx = (tx - t.x) / time; t.tx = tx; t.ty = ty;
    air.push(t);
    count.turds++;
    return t;
  }
  function settle(t) {
    t.state = 'rest'; t.sv = -7; t.rot = t.rest;
    t.p.items.push(t);
    count.landed++;
    count.most = Math.max(count.most, lying());
    count.tallest = Math.max(count.tallest, t.p.top);
  }
  // Too many: the oldest pile sinks into the floor by one (it was at the bottom, nobody sees it go).
  function thin() { const p = piles.reduce((a, b) => (b.items.length > (a?.items.length ?? 0) ? b : a), null); p?.items.shift(); }

  // ---------- time ----------
  function tick(dt, now, beat) {
    clock += dt;
    if (wet()) { if (piles.length || air.length || swept.length) { piles = []; air = []; swept = []; } goo.tick(dt); }      // (the liquid is back after it was lost: the pictures go)
    for (let i = air.length - 1; i >= 0; i--) {
      const t = air[i];
      t.age += dt; t.vy += G * dt; t.x += t.vx * dt; t.y += t.vy * dt; t.rot += t.vr * dt;
      if (t.y < t.ty || t.vy < 0) continue;
      const hit = t.vy;
      t.y = t.ty; t.p.vel += clamp(t.vx * 9, -1.4, 1.4) + rand(-0.5, 0.5); t.p.sv -= 1.6;
      if (!t.hops) onLand(t, X(t.x), Y(t.y));
      if (t.flat || hit < 0.42 || t.hops > 2) { air.splice(i, 1); t.x = t.tx; settle(t); } else { t.hops++; t.vy = -hit * 0.36; t.vx = (t.tx - t.x) / Math.max(0.05, (2 * -t.vy) / G); t.vr *= -0.5; t.sv = -9; }
    }
    const spring = (o, a, v, k, c) => { o[v] += (-k * o[a] - c * o[v]) * dt; o[a] += o[v] * dt; };
    for (const t of air) spring(t, 'sq', 'sv', 420, 16);
    for (const p of piles) { spring(p, 'wob', 'vel', 150, 5); spring(p, 'sq', 'sv', 260, 9); for (const t of p.items) if (t.sv || t.sq) { spring(t, 'sq', 'sv', 420, 16); if (Math.abs(t.sv) + Math.abs(t.sq) < 0.01) t.sv = t.sq = 0; } }
    if (mop) sweep(dt, beat);
    for (let i = swept.length - 1; i >= 0; i--) {
      const t = swept[i];
      if (mop) { const x = mop.x + mop.dir * t.ahead; if ((x - t.x) * mop.dir > 0) t.x += (x - t.x) * Math.min(1, dt * 14); } else t.x += t.dir * dt * 0.9;
      t.y += (t.gy - t.y) * Math.min(1, dt * 9);
      t.rot += t.dir * dt * (2.5 + 0.12 / Math.max(0.03, t.size));
      if (t.x < -0.06 || t.x > 1.06) { swept.splice(i, 1); count.mopped++; }
    }
    if (streak) { streak.age += dt; if (streak.age > 2.2) streak = null; }
    buzz(dt);
  }

  // The kick: every pile jumps, the tall ones most.
  function thump(strength = 1) {
    if (reduced()) return;
    if (wet()) goo.thump(strength);
    for (const p of piles) { p.sv += -2.6 * strength; p.vel += (chance(0.5) ? 1 : -1) * strength * (0.35 + p.top * 9); }
  }

  // ---------- the mop ----------
  // Sweeps the stage from one side to the other between beats `from` and `to`, with a scrub on every beat.
  function startMop(from, to, onPass = () => {}) {
    if (mop) return false;
    const dir = chance(0.5) ? 1 : -1;
    for (const p of piles) p.keep = false;
    mop = { dir, from, to, x: dir > 0 ? -0.12 : 1.12, best: dir > 0 ? -0.12 : 1.12, passed: new Set(), onPass, tilt: 0 };
    count.mops++;
    return true;
  }
  function sweep(dt, beat) {
    const u = (beat - mop.from) / (mop.to - mop.from);
    if (u < 0) return;
    if (u >= 1) { mop = null; goo?.mopGone(); for (const t of swept) t.dir = Math.sign(t.dir) || 1; return; }
    const run = -0.12 + 1.24 * u, scrub = Math.sin(beat * Math.PI * 2), x = run + scrub * 0.022;
    mop.x = mop.dir > 0 ? x : 1 - x;
    mop.tilt = -0.3 * mop.dir + scrub * 0.17;
    mop.reach = 0.72 + 0.22 * Math.cos(beat * Math.PI * 2);
    const was = mop.best;
    mop.best = mop.dir > 0 ? Math.max(mop.best, mop.x) : Math.min(mop.best, mop.x);
    if (wet()) goo.wipe(was, mop.best, mop.dir);
    streak = { from: mop.dir > 0 ? 0 : 1, to: mop.best, age: 0 };
    const under = (px) => (mop.best - px) * mop.dir > -0.015;
    for (let i = piles.length - 1; i >= 0; i--) {
      const p = piles[i];
      if (p.keep || !under(p.x)) continue;
      const left = p.items.length && chance(0.45) ? p.items.shift() : null;       // it always misses a bit
      for (const t of p.items) swept.push({ ...t, x: p.x + t.ox / wide(), y: p.y - t.oy, gy: p.y + rand(-0.012, 0.012), dir: mop.dir, ahead: rand(0.012, 0.03 + Math.min(0.07, swept.length * 0.0022)), sq: 0 });
      for (const t of air) if (t.p === p) { t.p = null; swept.push({ ...t, gy: p.y, dir: mop.dir, ahead: rand(0.015, 0.05), sq: 0 }); }        // caught before it landed
      piles.splice(i, 1);
      if (left) { const q = pileAt(p.x, p.y, p.row, 0, 1), o = slot(q, left.size, left.flat); Object.assign(left, { p: q, ox: o.ox, oy: 0, sv: -6 }); q.items.push(left); q.keep = true; count.piles--; }
    }
    for (let i = air.length - 1; i >= 0; i--) if (!air[i].p) air.splice(i, 1);
    for (const [id, a] of geo.actors) if (!mop.passed.has(id) && (mop.best - fx(a.x)) * mop.dir > -0.045) { mop.passed.add(id); mop.onPass(id); }
  }

  // ---------- flies ----------
  let wanted = 0;
  const pool = () => { const f = goo.fullest(); return f && f.n > 0.8 ? { x: f.x, y: f.y, top: 0.04 } : null; };
  function buzz(dt) {
    const at = wet() ? pool() : piles.reduce((a, b) => (b.items.length > (a?.items.length ?? 0) ? b : a), null), n = at ? wanted : 0;
    while (flies.length < n) flies.push({ x: chance(0.5) ? -0.05 : 1.05, y: rand(0.2, 0.6), a: rand(6.28), w: rand(2.6, 4.6) * (chance(0.5) ? 1 : -1), r: rand(0.035, 0.09), up: rand(0.03, 0.12), ph: rand(6.28), out: false, vx: 0, vy: 0 });
    flies.forEach((f, i) => { f.out = i >= n; });
    for (let i = flies.length - 1; i >= 0; i--) {
      const f = flies[i];
      f.a += f.w * dt; f.ph += dt;
      const tx = f.out ? (f.x < 0.5 ? -0.2 : 1.2) : at.x + (Math.cos(f.a) * f.r + Math.sin(f.ph * 5.1) * 0.012) / wide(), ty = f.out ? 0.2 : at.y - at.top - f.up + Math.sin(f.a * 1.7) * 0.03;
      f.vx += ((tx - f.x) * 30 - f.vx * 7) * dt; f.vy += ((ty - f.y) * 30 - f.vy * 7) * dt;
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.out && (f.x < -0.1 || f.x > 1.1)) flies.splice(i, 1);
    }
  }

  // ---------- drawing (world coordinates, the camera already applied) ----------
  function stamp(c, t, x, y, sx = 1, sy = 1) {          // (x, y): where it touches the floor
    const pic = prop(t.k), w = (t.size * geo.set.h) * (t.flat ? 1.5 : 1), h = w * (pic.h / pic.w);
    c.save();
    c.translate(x, y - h * 0.42);
    if (t.rot) c.rotate(t.rot);
    c.scale(t.flip * sx, sy);
    c.drawImage(pic.cv, -w / 2, -h * 0.58, w, h);
    c.restore();
  }
  function draw(c, row) {
    const U = geo.set.h;
    c.globalAlpha = 1;
    for (const p of piles) {
      if (p.row !== row || !p.items.length) continue;
      const px = X(p.x), py = Y(p.y), w = (0.05 + Math.min(0.1, p.items.length * 0.006) + p.items[0].size * 0.7) * U;
      c.drawImage(shadow, px - w * 0.95, py - w * 0.24, w * 1.9, w * 0.52);
      const sy = 1 + clamp(p.sq, -0.2, 0.2) * 0.5;
      for (const t of p.items) {
        const lean = p.wob * (0.15 + (t.oy / 0.12) ** 1.2) * 0.02, q = clamp(t.sq, -0.35, 0.35);
        stamp(c, t, px + (t.ox + lean) * U, py - t.oy * U * sy, 1 - q * 0.6 - (sy - 1), (1 + q) * sy);
      }
    }
    for (const t of air) {
      if (t.row !== row) continue;
      const k = Math.min(1, 0.35 + t.age * 9), long = 1 + clamp(t.vy, 0, 1.6) * 0.16 + clamp(t.sq, -0.3, 0.3), w = t.size * U * 1.2;
      c.globalAlpha = clamp(1 - (t.ty - t.y) * 3, 0.15, 0.8);
      c.drawImage(shadow, X(t.x) - w / 2, Y(t.p.y) - w * 0.14, w, w * 0.3);
      c.globalAlpha = 1;
      stamp(c, t, X(t.x), Y(t.y), k / Math.sqrt(long), k * long);
    }
    for (const t of swept) if (t.row === row) stamp(c, t, X(t.x), Y(t.y));
  }
  function drawFloor(c) {                               // the wet, clean stripe behind the mop, under everybody
    if (!streak) return;
    const a = X(streak.from), b = X(streak.to), y = geo.floorY, h = geo.set.y + geo.set.h - geo.ah - y;
    c.globalAlpha = 0.2 * (1 - streak.age / 2.2);
    c.fillStyle = '#eafcff';
    c.fillRect(Math.min(a, b), y + h * 0.3, Math.abs(b - a), h * 0.62);
    c.globalAlpha = 1;
  }
  function drawOver(c) {
    const U = geo.set.h;
    if (mop) {
      const pic = prop('mop'), h = U * 0.42, w = h * (pic.w / pic.h), depth = geo.set.y + geo.set.h - geo.ah - geo.floorY, x = X(mop.x), y = geo.floorY + depth * (wet() ? mop.reach ?? 0.9 : 0.94);
      c.drawImage(shadow, x - w * 0.7, y - w * 0.18, w * 1.4, w * 0.34);
      c.save(); c.translate(x, y); c.rotate(mop.tilt); c.drawImage(pic.cv, -w / 2, -h, w, h); c.restore();
    }
    if (!flies.length) return;
    const pic = prop('fly'), w = Math.max(5, U * 0.022), h = w * (pic.h / pic.w);
    for (const f of flies) { c.save(); c.translate(X(f.x), Y(f.y)); c.scale(f.vx < 0 ? -1 : 1, 1 + 0.18 * Math.sin(f.ph * 60)); c.drawImage(pic.cv, -w / 2, -h / 2, w, h); c.restore(); }
  }

  function clear() { goo?.clear(); rest = 0; piles = []; air = []; swept = []; flies = []; mop = null; streak = null; wanted = 0; }
  // Outside the film there is no mop: what lies there sinks away after a while.
  let rest = 0;
  function fade(old) {
    if (wet()) { rest = goo.spraying() || !goo.any() ? 0 : rest + old; goo.fade(rest > 9 ? 0.93 : 1); return; }
    for (let i = piles.length - 1; i >= 0; i--) { const p = piles[i]; p.old = (p.old ?? 0) + old; if (p.old > 14) { p.items.shift(); p.old = 13; if (!p.items.length) piles.splice(i, 1); } }
  }
  function reset() { clear(); goo?.reset(); for (const k of Object.keys(count)) count[k] = 0; }
  return {
    drop, tick, thump, draw, drawFloor, drawOver, clear, reset, fade, startMop, count, styleOf,
    flies: (n) => { wanted = n; }, total, mopping: () => !!mop, falling: () => (wet() ? goo.live() : air.length),
    active: () => (wet() && goo.moving()) || air.length + swept.length + flies.length > 0 || !!mop || !!streak || piles.some((p) => Math.abs(p.wob) + Math.abs(p.sq) + Math.abs(p.vel) + Math.abs(p.sv) > 0.02),
    biggest: () => (wet() ? (goo.fullest()?.n ?? 0) * 1.6 : piles.reduce((m, p) => Math.max(m, p.items.length), 0)),
    any: () => (wet() ? goo.any() : piles.length > 0),
    debug: () => ({ ...count, now: total(), air: air.length, piles: piles.map((p) => ({ x: p.x, y: p.y, row: p.row, n: p.items.length, top: p.top })), swept: swept.length, flies: flies.length, mop: mop ? { x: mop.x } : null, wet: wet(), goo: goo ? { ...goo.count, live: goo.live() } : null }),
  };
}
