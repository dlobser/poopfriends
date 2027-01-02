// A whole game: cake after cake, one or two heroes. Pure: no page, no Math.random, always RULE.hz steps a second.
//   const w = createWorld({ players: 1 | 2, friends, seed, cake });   write w.hands[k]; w.step(); read w.events (this step's only)
import { FIELD as F, HERO as H, GUT, NUGGET, TREAT, SWEET, POINTS, RISE, RULE, BAND, tintOf } from '../core/catalog.js';
import { createRng, mix } from './rng.js';
import { createGrid } from './grid.js';
import { bakeCake, START } from './cake.js';
import { createNav } from './nav.js';
import { createHero, createHand, stepHero, fillGut } from './hero.js';
import { fire, fireBig, stepLumps, nearestSeen } from './poop.js';
import { createCreature, stepCreatures, coat } from './creatures.js';
import { createSweet, stepSweets, crumble } from './sweets.js';
import { freshExtras, stepExtras, use, blow, atHand } from './extras.js';

export function createWorld({ players = 1, friends = ['rabbit', 'penguin'], seed = 1, cake = 1 } = {}) {
  const grid = createGrid(), nav = createNav(grid), events = [];
  const w = {
    grid, nav, events, dt: 1 / RULE.hz, seed, players, rng: createRng(mix(seed, 5)), ids: 0, nid: 0, tick: 0, time: 0,
    phase: 'serve', t: 0, n: cake, cake: null, rise: 1, secs: 0,      // phase: 'serve' (the cake is put down) | 'play' | 'cleared' | 'over'; t: seconds in it; n: which cake; secs: seconds of play on this cake
    heroes: Array.from({ length: players }, (_, k) => createHero(k, friends[k])), hands: [createHand(), createHand()].slice(0, players), creatures: [], nuggets: [], sweets: [], treats: [], lumps: [], things: [], slicks: [], traps: [], trail: [], bell: null, flowing: false, flowT: 0,      // things: to carry or to eat; slicks: slippery patches; traps: sticky toffee somebody left; trail: where he walked; bell: { x, y, t } while it rings
    stats: { cakes: 0, set: 0, flat: 0, how: [], secs: [] },
    say(e) { events.push(e); return e; }, fire: (h) => fire(w, h), fireBig: (h) => fireBig(w, h), use: (h) => use(w, h), blow: (h) => blow(w, h), atHand: (h) => atHand(w, h), coat: (c, l, hits) => coat(w, c, l, hits), nearestSeen: (...a) => nearestSeen(w, ...a), near: (a, b, d) => Math.hypot(a.x - b.x, a.y - b.y) < d,
    /** which band a height lies in: 0 the open air, 1..4 */
    bandAt: (y) => { let b = 0; while (b < 4 && y >= BAND.at[b]) b++; return b; },
    nearestHero(x, y) { let b = 0, d = 1e9; for (const h of w.heroes) { const q = Math.hypot(h.x - x, h.y - y); if (h.state === 'up' && q < d) { d = q; b = h.k; } } return b; },
    remove(c) { c.gone = true; const i = w.creatures.indexOf(c); if (i >= 0) w.creatures.splice(i, 1); },
    earn(h, pts) { const was = h.score; h.score += pts; const [a, b] = H.spare, n = (v) => (v < a ? 0 : 1 + Math.floor((v - a) / b)); if (n(h.score) > n(was)) { h.lives++; w.say({ type: 'spare', k: h.k, x: h.x, y: h.y, lives: h.lives }); } },
    /** one creature fewer */
    fell(how, c, half = false) { if (half) return; w.stats[how]++; w.stats.how.push([how, c.kind, w.n]); if (w.creatures.length === 1 && w.phase === 'play') w.say({ type: 'last', c: w.creatures[0].id, x: w.creatures[0].x, y: w.creatures[0].y }); },
    /** somebody has bitten into a sweet (id < 100) or a nugget; gone: it is broken whatever is left of it */
    nibbled(id, h, gone = false) {
      let left = 0; const o = id < 100 ? w.sweets.find((s) => s.i === id) : w.nuggets.find((n) => n.id === id); if (!o) return; grid.disc(o.x, o.y, o.r + 6, (k) => { if (grid.own[k] === id) left++; }); o.left = left;
      if (id < 100) { if (left < o.cells * SWEET.gone) { crumble(w, o); w.say({ type: 'crumble', i: id, k: h ? h.k : -1, x: o.x, y: o.y, power: 0.5 }); } return; }
      if (!gone && left > o.cells * (1 - NUGGET.gone)) return; grid.disc(o.x, o.y, o.r + 6, (k) => { if (grid.own[k] === id) grid.set(k, 0); }); w.nuggets.splice(w.nuggets.indexOf(o), 1);
      if (h) { h.stats.nuggets++; w.earn(h, POINTS.nugget); h.digest += GUT.bite * 3; w.say({ type: 'nugget', i: id, k: h.k, kind: o.kind, x: o.x, y: o.y, pts: POINTS.nugget, tint: o.tints[3], power: 0.6 }); } else w.say({ type: 'nuggetGone', i: id, why: gone ? 'flat' : 'chewed', x: o.x, y: o.y });
    },
    hurt(h, by, from) {
      if (h.state !== 'up' || h.safe > 0 || w.phase !== 'play') return; if (by === 'sweet') from.squashed = (from.squashed || 0) + 1; if (h.jelly) { h.jelly = false; h.safe = 1.3; w.say({ type: 'saved', k: h.k, by, x: h.x, y: h.y, power: 0.8 }); return; }
      h.lives--; h.pushT = -1; h.charge = h.dash = 0; h.pepper = h.mouth = 0; h.stats.hurt[by]++; h.state = 'down'; h.t = 0; h.vx = h.vy = 0; h.moving = h.pooping = false; h.eating = 0; w.say({ type: 'hurt', k: h.k, by, kind: from.kind || '', x: h.x, y: h.y, a: h.a, lives: h.lives, power: by === 'sweet' ? 1 : 0.8 });
    },
    step,
    debug: { serve: (n) => { w.n = n; serve(); }, stand, clear: () => { for (const c of w.creatures.slice()) w.remove(c); } },
  };
  /** a hero back on the icing, where the fewest creatures are */
  function stand(h, fresh) {
    let x = players > 1 ? START[h.k][0] - 60 : START[0][0]; if (!fresh) { let best = -1; for (const q of [0.5, 0.25, 0.75, 0.1, 0.9]) { let d = 1e9; for (const c of w.creatures) d = Math.min(d, Math.hypot(c.x - q * F.W, c.y - F.air) + (q === 0.5 ? 60 : 0)); for (const o of w.heroes) if (o !== h && o.state === 'up') d = Math.min(d, Math.hypot(o.x - q * F.W, o.y - F.air) * 4); if (d > best) { best = d; x = q * F.W; } } }
    Object.assign(h, { x, y: F.air - h.r, vx: 0, vy: 0, a: x > F.W * 0.6 ? Math.PI : 0, state: 'up', t: 0, safe: fresh ? 0 : H.safe, load: 0, fireT: 0, pushT: -1, charge: 0, dash: 0, moving: false, pooping: false, eating: 0 }); h.px = h.x; h.py = h.y; if (!fresh || !h.gut.length) fillGut(h, tintOf(w.cake.flavour, 1));
  }
  function serve() {
    w.cake = bakeCake(grid, { n: w.n, seed, players }); w.rise = 1 + Math.min(RISE.most, RISE.cake * (w.n - 1)); nav.fresh(); w.lumps.length = 0; w.nuggets.length = 0; w.creatures.length = 0; w.cake.pockets.forEach((p, i) => w.creatures.push(createCreature(w, p, i, w.cake.waits[i]))); w.sweets.length = 0; w.cake.sweets.forEach((p, i) => w.sweets.push(createSweet(w, p, i)));
    w.treats.length = 0; w.cake.treats.forEach((p, i) => w.treats.push({ i, x: p.x, y: p.y, r: TREAT.r, seen: false })); freshExtras(w); grid.alive = true; for (const h of w.heroes) if (h.lives > 0) stand(h, true); w.phase = 'serve'; w.t = 0; w.secs = 0; w.say({ type: 'serve', n: w.n, flavour: w.cake.flavour, name: w.cake.name, fresh: w.cake.plan.fresh, creatures: w.creatures.length });
  }
  function treats() {
    for (const t of w.treats.slice()) { if (!t.seen && (w.tick + t.i) % 6 === 0) { let n = 0, f = 0; grid.disc(t.x, t.y, t.r, (k, x, y, m) => { n++; if (m) f++; }); if (f < n * 0.55) { t.seen = true; w.say({ type: 'treatSeen', i: t.i, x: t.x, y: t.y }); } } for (const h of w.heroes) if (h.state === 'up' && Math.hypot(h.x - t.x, h.y - t.y) < h.r + t.r - 6) { w.treats.splice(w.treats.indexOf(t), 1); h.stats.treats++; w.earn(h, POINTS.treat); w.say({ type: 'treat', i: t.i, k: h.k, x: t.x, y: t.y, pts: POINTS.treat, power: 0.7 }); break; } }
  }
  function step() {
    events.length = 0; if (w.first) { w.first = false; events.push(...held); } w.tick++; w.time += w.dt; w.t += w.dt; if (w.phase === 'over') return;
    if (w.phase === 'serve') { for (const h of w.heroes) { h.px = h.x; h.py = h.y; } if (w.t < RULE.serve) return; w.phase = 'play'; w.t = 0; w.say({ type: 'go', n: w.n }); }
    if (w.phase === 'play') w.secs += w.dt;
    w.heroes.forEach((h, k) => {
      if (h.state === 'up') return stepHero(w, h, w.hands[k]); h.px = h.x; h.py = h.y; h.t += w.dt; if (h.state !== 'down' || h.t < H.down) return;
      if (h.lives > 0) { stand(h, false); w.say({ type: 'back', k, x: h.x, y: h.y, lives: h.lives }); } else { h.state = 'out'; w.say({ type: 'out', k, x: h.x, y: h.y, score: h.score }); }
    });
    stepExtras(w); stepLumps(w); stepCreatures(w); stepSweets(w); treats();
    if (w.heroes.every((h) => h.state === 'out')) { w.phase = 'over'; w.t = 0; w.say({ type: 'over', scores: w.heroes.map((h) => h.score), n: w.n }); return; }
    if (w.phase === 'play' && !w.creatures.length && !w.sweets.some((s) => s.state !== 'rest' && s.state !== 'wobble')) { w.phase = 'cleared'; w.t = 0; w.stats.cakes++; w.stats.secs.push(w.secs); w.say({ type: 'cleared', n: w.n, secs: w.secs }); }
    else if (w.phase === 'cleared' && w.t >= RULE.cleared && w.heroes.every((h) => h.state !== 'down')) { w.n++; serve(); }
  }
  serve(); const held = events.slice(); w.first = true; return w;      // the first cake's 'serve' comes out of the first step
}
