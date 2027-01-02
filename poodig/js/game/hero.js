// A hero: walking, eating, the gut, and pushing it out again.
import { FIELD as F, MAT, HERO as H, GUT, POOP, POINTS, PUSH, BIG, FONDANT, FOODS, SLICK, TINT, tintOf } from '../core/catalog.js';
import { START } from './cake.js';
const T90 = Math.PI / 2, STRAIGHT = H.straight * Math.PI / 180, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const createHand = () => ({ x: 0, y: 0, poop: false, push: false, use: false });
export function createHero(k, friend) {
  return { k, friend, r: H.r, x: START[k][0], y: START[k][1], px: 0, py: 0, a: k ? Math.PI : 0, vx: 0, vy: 0, lives: H.lives, score: 0, state: 'up', t: 0, safe: 0, gut: [], moving: false, eating: 0, pooping: false, load: 0, chew: 0, taste: 0, idle: 9, fireT: 0, strainT: 0, digest: 0, wasFull: false, spares: 0, part: 0, pushT: -1, charge: 0, dash: 0, dashCool: 0, gnash: 0, item: null, useHeld: true, pepper: 0, mouth: 0, jelly: false, slide: false,
    stats: { bites: 0, poops: 0, set: 0, flat: 0, nuggets: 0, treats: 0, dashes: 0, bigs: 0, tools: 0, foods: 0, hurt: { touch: 0, fizz: 0, sweet: 0 }, walked: 0 } };
}
export function fillGut(h, tint) { h.gut.length = 0; for (let i = 0; i < GUT.start; i++) h.gut.push(tint); h.wasFull = false; }
/** the stick's direction with the help: near a straight line it is one */
export function straighten(a) { const q = Math.round(a / T90) * T90, o = wrap(a - q), s = Math.abs(o), m = T90 / 2; return s <= STRAIGHT ? q : q + Math.sign(o) * m * (s - STRAIGHT) / (m - STRAIGHT); }
/** how far to the side (units, + is right of the way he goes) the middle of a tunnel ahead lies, if there is one he nearly fits: 0 if there is none */
function laneOff(g, x, y, dx, dy) {
  const X = x + dx * (H.r + 9), Y = y + dy * (H.r + 9), free = (o) => !g.at(X - dy * o, Y + dx * o); let s = 0; while (s <= 21 && !free(s) && !free(-s)) s += 3; if (s > 21) return 0; const o = free(s) ? s : -s; let a = o, b = o; while (a > -70 && free(a - 3)) a -= 3; while (b < 70 && free(b + 3)) b += 3;
  if (b - a < 33 || b - a > 66) return 0; const mid = (a + b) / 2; return Math.abs(mid) > H.lane || Math.abs(mid) < 1.5 ? 0 : mid;
}
export function stepHero(w, h, hand) {
  const g = w.grid, dt = w.dt; h.px = h.x; h.py = h.y; if (h.safe > 0) h.safe -= dt; let ux = hand.x || 0, uy = hand.y || 0; for (const k of ['dashCool', 'pepper', 'mouth']) if (h[k] > 0 && (h[k] -= dt) <= 0 && k !== 'dashCool') w.say({ type: 'powerEnd', k: h.k, what: k, x: h.x, y: h.y });
  const eat = h.mouth > 0 ? FOODS.mouth.eat : H.eat, hot = h.pepper > 0 ? FOODS.pepper.speed : 1; h.slide = w.slicks.some((s) => Math.hypot(s.x - h.x, s.y - h.y) < s.r + 10);
  pushing(w, h, hand); if (h.dash > 0) { h.dash -= dt; ux = Math.cos(h.a); uy = Math.sin(h.a); }
  const push = Math.min(1, Math.hypot(ux, uy)); let tx = 0, ty = 0, dx = 0, dy = 0; h.moving = push > H.dead;
  if (h.moving) {
    h.a = straighten(Math.atan2(uy, ux)); dx = Math.cos(h.a); dy = Math.sin(h.a); const f = g.ahead(h.x, h.y, dx, dy, H.eat), wall = g.front[MAT.FONDANT]; h.load += (f - h.load) * 0.5; let v = g.pace(h.mouth > 0 ? WIDE : H.speed) * hot;
    if (h.dash > 0) { v = Math.min(PUSH.fast, v * PUSH.dig); if (wall > 0.1) crack(w, h, dx, dy); }
    else { if (wall > 0.12 && h.mouth <= 0) { v = 10; if ((h.gnash += dt) >= FONDANT.bite) crack(w, h, dx, dy); } v = Math.min(h.pooping ? (h.pepper > 0 ? FOODS.pepper.hose : H.hose) : h.charge > 0 ? PUSH.slow : 999, v) * Math.min(1, 0.35 + push * 0.8); if (h.slide) v *= SLICK.fast; }
    const off = laneOff(g, h.x, h.y, dx, dy), side = Math.max(-90, Math.min(90, off * 9)); tx = dx * v - dy * side; ty = dy * v + dx * side;
  } else h.load = 0;
  const grip = h.slide && h.dash <= 0 ? SLICK.grip : H.quick; h.vx += (tx - h.vx) * grip; h.vy += (ty - h.vy) * grip; let sx = 0, sy = 0; if (h.moving) for (const o of w.heroes) if (o !== h && o.state === 'up') { const X = h.x - o.x, Y = h.y - o.y, q = Math.hypot(X, Y); if (q < H.apart) { const s = 90 * (1 - q / H.apart) + 20; sx += (q > 0.5 ? X / q : h.k ? 1 : -1) * s; sy += (q > 0.5 ? Y / q : 0) * s; } }      // two heroes do not stand inside each other for long
  h.x = Math.max(h.r, Math.min(F.W - h.r, h.x + (h.vx + sx) * dt)); h.y = Math.max(F.air - h.r, Math.min(F.H - h.r, h.y + (h.vy + sy) * dt)); h.stats.walked += Math.hypot(h.x - h.px, h.y - h.py);

  /* what he has walked into is eaten */
  let n = 0, food = 0, hard = 0, tint = 0, cake = 0; const nug = new Set();
  if (h.moving || h.slide) g.disc(h.x, h.y, eat, (i, x, y, m) => { if (!m) return; n++; food += GUT.gives[m] * (eat > H.eat ? 0.6 : 1); hard = m; tint = g.tint[i]; if (m <= MAT.FUDGE || m >= MAT.BISCUIT) cake++; if (m === MAT.NUGGET || m === MAT.SWEET) nug.add(g.own[i]); g.set(i, 0); });
  h.eating = n; h.idle = n ? 0 : h.idle + dt; h.part += cake * POINTS.cell; if (h.part >= 1) { const p = Math.floor(h.part); h.part -= p; w.earn(h, p); }
  if (n) { h.chew += n; h.digest += food; h.taste = hard; const first = h.rested !== false; if (h.chew >= GUT.bite || first) { h.chew = first ? 0 : h.chew - GUT.bite; h.rested = false; h.stats.bites++; w.say({ type: 'bite', k: h.k, x: h.x + Math.cos(h.a) * h.r, y: h.y + Math.sin(h.a) * h.r, a: h.a, mat: hard, tint, first, power: Math.min(1, [0, 0.35, 0.45, 0.6, 0.8, 0.4, 0.9, 1, 0.3, 1, 1, 0.9, 0.4, 0.2, 0.35, 0.2, 0.8][hard]) }); } }
  else if (h.idle > 0.25) { h.rested = true; h.chew = 0; }
  while (h.digest >= GUT.bite) { h.digest -= GUT.bite; h.gut.push(tint || h.gut[h.gut.length - 1] || tintOf(w.cake.flavour, 1)); if (h.gut.length > GUT.holds) { h.gut.shift(); if (!h.wasFull) { h.wasFull = true; w.say({ type: 'full', k: h.k, x: h.x, y: h.y }); } } }
  if (h.gut.length < GUT.holds - 4) h.wasFull = false; for (const id of nug) w.nibbled(id, h);

  /* and out again */
  if (hand.use && !h.useHeld) w.use(h); h.useHeld = !!hand.use;
  h.pooping = false; if (h.fireT > 0) h.fireT -= dt; if (h.strainT > 0) h.strainT -= dt;
  if (hand.poop && h.charge <= 0 && h.dash <= 0) {
    if (!h.moving) { const c = w.nearestSeen(h.x, h.y, POOP.turn); if (c) h.a = Math.atan2(h.y - c.y, h.x - c.x); }
    if (h.fireT <= 0) {
      if (!h.gut.length) { if (h.strainT <= 0) { h.strainT = POOP.strain; w.say({ type: 'strain', k: h.k, x: h.x, y: h.y, a: h.a, why: 'empty' }); } }
      else if (w.fire(h)) { h.fireT = Math.max(0, h.fireT) + 1 / POOP.rate; h.pooping = true; h.stats.poops++; }
      else if (h.strainT <= 0) { h.strainT = POOP.strain; w.say({ type: 'strain', k: h.k, x: h.x, y: h.y, a: h.a, why: 'blocked' }); }
    } else h.pooping = h.gut.length > 0;
  }
}

const WIDE = H.speed.map((v, m) => (m && m !== MAT.SWEET ? Math.max(v, FOODS.mouth.speed) : v));
/** one bite into fondant: it cracks all round, and the next goes through */
function crack(w, h, dx, dy) { const g = w.grid, x = h.x + dx * 20, y = h.y + dy * 20; h.gnash = 0; let n = 0; g.disc(x, y, FONDANT.crack, (i, cx, cy, m) => { if (m === MAT.FONDANT) { g.set(i, MAT.BITTEN, TINT.fondant); n++; } }); if (n) w.say({ type: 'crack', k: h.k, x: x + dx * 8, y: y + dy * 8, a: h.a, power: 0.6 }); }
/** the Push button: a tap is a dash, held long enough it is the Big One, which goes when he lets go */
function pushing(w, h, hand) {
  const strain = (why) => { if (h.strainT <= 0) { h.strainT = POOP.strain; w.say({ type: 'strain', k: h.k, x: h.x, y: h.y, a: h.a, why }); } };
  if (hand.push) {
    if (h.pushT < 0) h.pushT = 0; h.pushT += w.dt; if (h.pushT < PUSH.soon) return; if (h.gut.length < BIG.cost) { h.charge = 0; if (h.pushT > PUSH.tap) strain('few'); return; }
    const was = h.charge; h.charge = Math.min(1, (h.pushT - PUSH.soon) / (PUSH.ready - PUSH.soon)); if (!was) w.say({ type: 'charge', k: h.k, x: h.x, y: h.y }); if (h.charge >= 1 && was < 1) w.say({ type: 'ready', k: h.k, x: h.x, y: h.y });
    if (!(Math.hypot(hand.x || 0, hand.y || 0) > H.dead)) { const c = w.nearestSeen(h.x, h.y, 330); if (c) h.a = Math.atan2(h.y - c.y, h.x - c.x); } return;
  }
  const t = h.pushT, full = h.charge >= 1; h.pushT = -1; h.charge = 0; if (t < 0) return;
  if (full) { if (w.fireBig(h)) { h.stats.bigs++; h.pooping = true; h.fireT = 0.25; } else strain('blocked'); }
  else if (t < PUSH.tap && h.dashCool <= 0) { if (h.gut.length < PUSH.dash) return strain('empty'); const tint = h.gut[0]; h.gut.splice(0, PUSH.dash); h.dash = PUSH.secs; h.dashCool = PUSH.cool; h.stats.dashes++; w.say({ type: 'dash', k: h.k, x: h.x, y: h.y, a: h.a, tint, power: 0.7 }); w.blow(h); }
}
