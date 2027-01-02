// Poop Quest, the rules (CONTRACT.md section 3): pure, no DOM, the clock comes from the caller. Tests: dev/game-test.mjs.
import { AREAS, AREA_IDS, BUS, GUT, FIRST, HOME, CREW, CREW_IDS, CROPS, THINGS, INGREDIENTS, KITCHEN, POOPS, POOP_IDS, RECIPES, SUITS, UPGRADES, UPGRADE_IDS } from '../core/catalog.js';
import { advance, newKitchen, newOven, count, shelve } from './kitchen.js';
import { enter, stepThings, stepFriends, placeFriends, placeRow, find, outhouseOf } from './world.js';
import { newBed, plant, growBeds, stepGarden } from './garden.js';
import { stepBeasts, daze } from './beasts.js';
import { trips, newPot, fillPot, stepScene } from './trip.js';
import { stepShots, stepDrops } from './shots.js';
import { newPlayer, stepYou, tally, swallow, change, takeOff, nextKind, burn, fling } from './you.js';
export { advance, V as SNAPSHOT };

const V = 4;      // of the snapshot. Version 3 (before the Moon) loads whole: an empty tank, the Moon not seen, not done. Version 2 (before the woods) carries on where it was; version 1 keeps what you own, not where you were or what the ground looked like

const copy = (o) => JSON.parse(JSON.stringify(o));
const known = (o, table) => Object.fromEntries(Object.entries(o || {}).filter(([id, n]) => table[id] && n > 0));      // a save may know things the catalog no longer has
const random = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export function createGame({ save = null, now = 0 } = {}) {
  const game = {
    area: FIRST, arena: { w: 0, h: 0 }, time: 0, now, player: newPlayer(), kitchen: newKitchen(now),
    up: Object.fromEntries(UPGRADE_IDS.map((id) => [id, 0])), crew: {}, stats: {}, garden: [], heard: {}, broken: {}, outhouses: {},      // broken: log piles and rockfalls that are gone. outhouses: the areas whose outhouse has been used
    tank: 0, done: false, scene: null, pot: newPot(),      // round four: gas in the bus; the end was seen; the lift-off or the drive home that is on ({ kind, t, secs, to }); the witch's cauldron
    animals: [], shots: [], zones: [], drops: [], things: [], friends: [], exits: [], water: [], islands: [],
    mess: { stamps: [], stampN: 0 }, events: [],
  };
  const p = game.player, K = game.kitchen;
  let later = [], stepping = false, clock = 1;      // later: what methods called between steps have to tell

  // what the other files share: the game, its odds and ends that nobody else reads
  const g = {
    game, uid: 0, rng: random(now | 0), solids: [], grown: {}, pits: [], gravity: 1, light: 1, healed: false, mx: 0, my: 0, kx: 0, ky: 0, hop: 1, walked: 0, want: { poop: false, jump: false }, god: false, calm: false, healT: 0,
    emit(type, x, y, more) { (stepping ? game.events : later).push({ type, x, y, ...more }); },
    nope(why) { g.emit('nope', p.x, p.y, { why }); return false; },
    count(what, n = 1) { game.stats[what] = (game.stats[what] || 0) + n; },
    gain(kind, n, x, y) {
      if (kind === 'corn') { p.corn += n; g.emit('corn', x, y, { n }); } else if (kind === 'heart') { p.hp = Math.min(p.hpMax, p.hp + n); g.emit('heal', x, y); } else p.basket[kind] = (p.basket[kind] || 0) + n;
      g.count(`got.${kind}`, n);
    },
    suitSwims: () => !!(p.suit && SUITS[p.suit].swim),
    bonus: (what) => CREW_IDS.reduce((k, id) => k * ((game.crew[id] && CREW[id].bonus && CREW[id].bonus[what]) || 1), 1),
  };

  /** Everything an upgrade's level decides. */
  function fit() {
    const at = (id, list) => UPGRADES[id][list][game.up[id]];
    p.hpMax = at('heart', 'hp'); p.hp = Math.min(p.hp, p.hpMax);
    p.gutCap = at('belly', 'cap'); for (const id of POOP_IDS) { tally(p); p.gut[id] -= Math.min(p.gut[id], Math.max(0, p.gutN - p.gutCap)); } tally(p);
    p.packCap = at('pack', 'cap'); while (p.pack.length < p.packCap) p.pack.push(null);
    for (const it of p.pack.splice(p.packCap)) if (it) putBack(it);
    K.cap = at('pantry', 'cap');
    const n = at('oven', 'n'); while (K.ovens.length < n) K.ovens.push(newOven()); K.ovens.length = n;
    const beds = at('garden', 'n'), G = game.garden; while (G.length < beds) G.push(newBed()); G.length = beds;
    placeRow(g);
  }
  function putBack(it) { if (it.kind === 'food') shelve(K, it.id, 1); else if (p.suit === it.id) takeOff(g); }
  const bake = (secs) => {
    const pot = advance(game.pot, secs, { cap: KITCHEN.potCap }); if (pot.done.length) g.count('baked', pot.done.length);      // the witch stirs, wherever you are
    if (!K.on) return { baked: pot.baked, done: [], pot: pot.done };
    const r = advance(K, secs, { speed: UPGRADES.heat.speed[game.up.heat] * g.bonus('bake'), cap: K.cap, batch: 1 });
    if (r.done.length) g.count('baked', r.done.length);
    return { baked: { ...r.baked, ...pot.baked }, done: r.done, pot: pot.done };
  };
  /** The page was closed, or as good as. */
  function gone(secs, tell) {
    const { baked } = bake(Math.min(secs, KITCHEN.awayMax));
    const ripe = tell ? growBeds(g, true) : 0;      // no card: the next step tells
    if (tell && (K.on || ripe)) K.away = { secs, baked, full: K.pantryN >= K.cap, ripe };
  }
  const forward = (secs) => { const ms = secs * 1000; for (const k in g.grown) g.grown[k] -= ms; for (const b of game.garden) if (b.state === 1) { b.at -= ms; b.readyAt -= ms; } };
  const atHome = () => game.area === HOME || g.nope('kitchen');

  Object.assign(game, {
    step(dt, at = game.now + dt * 1000) {
      stepping = true; game.events.length = 0; game.events.push(...later); later = [];
      game.mess.stampN = game.mess.stamps.length = 0;
      game.time += dt; game.now = at;
      const secs = Math.max(0, Math.min(KITCHEN.awayMax, (at - K.last) / 1000)) * clock; K.last = at;
      const made = bake(secs), pot = made.pot.length && game.things.find((t) => t.kind === 'cauldron');
      for (const d of made.done) if (game.area === HOME) { const [x, y] = KITCHEN.ovenSpots[d.oven]; g.emit('bake', x, y, d); }
      if (pot) for (const d of made.pot) g.emit('brew', pot.x, pot.y, { recipe: d.recipe });
      const was = game.area; if (game.scene) { stepScene(g, dt); stepGarden(g); stepping = false; return; }
      stepYou(g, dt);
      if (game.area === was) { stepBeasts(g, dt); stepShots(g, dt); stepDrops(g, dt); }
      stepGarden(g); stepThings(g); stepFriends(g, dt);
      stepping = false;
    },
    move(x, y) { x = +x || 0; y = +y || 0; const l = Math.max(1, Math.hypot(x, y)); g.mx = x / l; g.my = y / l; },
    ...trips(g),
    poop() { if (game.scene) return game.skipScene(); if (game.area === HOME) { K.ovens.forEach((_, i) => game.tap(i)); return true; } g.want.poop = true; return true; },
    jump() { if (game.scene) return game.skipScene(); g.want.jump = true; return true; },
    use() {
      if (game.scene) return game.skipScene(); if (!p.prompt || p.out > 0) return false; if (p.prompt === 'ride') return fling(g); if (p.prompt === 'cauldron') { g.emit('cauldron', p.x, p.y, { put: fillPot(g) }); return true; } if (p.prompt !== 'outhouse') { g.emit(p.prompt, p.x, p.y); return true; }
      const fresh = !game.outhouses[game.area]; game.outhouses[game.area] = true; if (fresh) g.count('outhouses'); g.emit('outhouse', p.x, p.y, { id: game.area, fresh }); return true;
    },
    /** From the outhouse you stand at to another you have used. */
    travel(id) {
      const at = outhouseOf(id); if (p.prompt !== 'outhouse' || p.out > 0 || !at || id === game.area || !game.outhouses[id]) return false;
      if (p.gutN < GUT.travel) return g.nope('travel');
      burn(g, GUT.travel); p.jumpT = -1; p.z = 0; g.count('travelled'); enter(g, id, at, game.area); g.emit('travel', p.x, p.y, { id }); return true;
    },
    select(id) { if (!POOPS[id]) return false; p.sel = id; return true; },
    next() { p.sel = nextKind(p); return p.sel; },
    slot(i) {
      const it = p.pack[i]; if (!it || p.out > 0 || game.scene) return false;
      if (it.kind === 'suit') return change(g, it.id);
      if (!swallow(g, it.id, 1)) return false;
      p.pack[i] = null; return true;
    },

    tap(i) {
      const o = K.ovens[i]; if (!o || !atHome()) return false;
      if (!o.now) return false;
      o.t += KITCHEN.tap * g.bonus('tap'); g.emit('tap', ...KITCHEN.ovenSpots[i], { oven: i }); return true;      // done or not is for the next step's advance()
    },
    recipe(i, id) { if (!atHome() || !K.ovens[i] || !RECIPES[id] || RECIPES[id].at) return false; K.ovens[i].recipe = id; return true; },
    buy(id) {
      if (!atHome() || !UPGRADES[id]) return false;
      const cost = UPGRADES[id].cost[game.up[id]]; if (cost === undefined) return false;
      if (p.corn < cost) return g.nope('corn');
      p.corn -= cost; game.debug.up(id, game.up[id] + 1); g.count('bought'); g.emit('buy', p.x, p.y, { id, level: game.up[id] }); return true;
    },
    eat(id, n = 1) {
      if (!atHome() || !RECIPES[id]) return false;
      const have = Math.min(n, K.pantry[id] || 0); if (have < 1) { g.nope('food'); return 0; }
      const ate = swallow(g, id, have); shelve(K, id, -ate); return ate;
    },
    sew(id) {
      const S = SUITS[id]; if (!atHome() || !S || p.suits.includes(id)) return false;
      if ((K.stock[S.tuft] || 0) < S.need) return g.nope('tufts');
      K.stock[S.tuft] -= S.need; p.suits.push(id); g.count('sewn'); g.emit('sew', p.x, p.y, { suit: id }); return true;
    },
    stow(kind, id) {
      if (!atHome()) return false;
      if (kind === 'suit' ? !p.suits.includes(id) || p.pack.some((it) => it && it.kind === 'suit' && it.id === id) : kind !== 'food' || !(K.pantry[id] > 0)) return false;
      const i = p.pack.indexOf(null); if (i < 0) return g.nope('room');
      if (kind === 'food') shelve(K, id, -1);
      p.pack[i] = { kind, id }; return true;
    },
    unstow(i) { if (!atHome() || !p.pack[i]) return false; const it = p.pack[i]; p.pack[i] = null; putBack(it); return true; },
    seenAway() { K.away = null; },

    snapshot() {
      const out = p.out > 0;      // closing the page does not save you from a knock-out
      return copy({ v: V, area: out ? HOME : game.area, x: out ? null : p.x, y: out ? null : p.y, time: game.time, walked: g.walked, grown: g.grown, garden: game.garden, heard: game.heard, broken: game.broken, outhouses: game.outhouses,
        you: { hp: out ? p.hpMax : p.hp, gut: p.gut, sel: p.sel, suit: out ? null : p.suit, suits: p.suits, pack: p.pack, basket: out ? {} : p.basket, corn: p.corn, dirX: p.dirX, dirY: p.dirY, face: p.face },
        kitchen: { on: K.on || out, ovens: K.ovens, pantry: K.pantry, stock: K.stock, last: K.last, away: K.away }, up: game.up, crew: game.crew, stats: game.stats,
        tank: game.tank, done: game.done, pot: game.pot });
    },
  });

  game.debug = {
    give(what, id, n = 1) {
      if (what === 'food' && RECIPES[id]) shelve(K, id, n);
      else if (what === 'load' && POOPS[id]) { p.gut[id] += Math.min(n, p.gutCap - p.gutN); tally(p); if (!p.gut[p.sel]) p.sel = id; }
      else if (what === 'stock' && INGREDIENTS[id]) { K.stock[id] = (K.stock[id] || 0) + n; g.count(`got.${id}`, n); }
      else if (what === 'corn') p.corn += typeof id === 'number' ? id : n;
      else if (what === 'suit' && SUITS[id]) { if (!p.suits.includes(id)) p.suits.push(id); }
      else if (what === 'heart') p.hp = Math.min(p.hpMax, p.hp + n);
      else return false;
      return true;
    },
    fill() { for (const id of POOP_IDS) p.gut[id] = id === p.sel ? p.gutCap : 0; tally(p); p.hp = p.hpMax; },
    up(id, level) { const U = UPGRADES[id]; if (!U) return false; const was = p.hpMax; game.up[id] = Math.max(0, Math.min(U.cost.length, level | 0)); fit(); if (p.hpMax > was) p.hp += p.hpMax - was; return true; },
    goto(id) { if (!AREAS[id]) return false; game.scene = null; p.out = 0; p.hp = Math.max(1, p.hp); p.jumpT = -1; p.z = 0; enter(g, id, null, game.area); return true; },
    rescue(id) {
      if (!CREW[id] || !CREW[id].area || game.crew[id]) return false;
      const f = game.friends.find((q) => q.id === id); if (f) find(g, f); else { game.crew[id] = true; g.count('found'); placeFriends(g); }
      return true;
    },
    /** every outhouse can be gone to (or none) */
    outhouses(on = true) { game.outhouses = on ? Object.fromEntries(AREA_IDS.filter(outhouseOf).map((id) => [id, true])) : {}; },
    /** every log pile and rockfall is gone (or back) */
    broken(on = true) { game.broken = on ? Object.fromEntries(AREA_IDS.flatMap((id) => AREAS[id].things.filter(([k]) => THINGS[k].breaks).map(([k, x, y]) => [`${id}/${k}/${x}/${y}`, true]))) : {}; enter(g, game.area, [p.x, p.y]); },
    tank(n = BUS.tank) { game.tank = Math.max(0, Math.min(BUS.tank, n | 0)); },
    /** something for the witch: in the basket, as if you had found it */
    find(id, n = 1) { if (!INGREDIENTS[id]) return false; g.gain(id, n, p.x, p.y); return true; },
    /** the drive home, with everybody */
    ending() { for (const id of CREW_IDS) if (!game.crew[id]) game.debug.rescue(id); game.debug.goto(FIRST); p.x = BUS.at[0]; p.y = BUS.at[1]; p.prompt = 'bus'; return game.driveHome(); },
    unrescue(id) { if (!game.crew[id]) return false; delete game.crew[id]; placeFriends(g); return true; },
    god(on) { g.god = !!on; }, calm(on) { g.calm = !!on; },
    skip(secs) { K.on = true; forward(secs); gone(secs, false); },
    away(secs) { K.on = true; forward(secs); gone(secs, true); },
    ripen() {
      for (const b of game.garden) if (b.state === 1) { b.at -= b.readyAt - game.now; b.readyAt = game.now; }
      for (const k in g.grown) if (THINGS[k.split('/')[1]]?.shake) delete g.grown[k];
    },
    plant(id) { if (!CROPS[id]) return false; game.garden.forEach((b, i) => { if (!b.crop) plant(g, i, id); }); return true; },
    speed(x) { clock = Math.max(0, +x || 0); },
    daze() { for (const a of game.animals) daze(g, a); },
    state: () => copy({ area: game.area, time: game.time, x: p.x, y: p.y, hp: p.hp, out: p.out, gut: p.gut, corn: p.corn, suit: p.suit, suits: p.suits, pack: p.pack, basket: p.basket,
      ovens: K.ovens, pantry: K.pantry, stock: K.stock, away: K.away, up: game.up, crew: game.crew, stats: game.stats, garden: game.garden, heard: game.heard, broken: game.broken, outhouses: game.outhouses, tip: p.tip && p.tip.id, tank: game.tank, done: game.done, scene: game.scene, pot: game.pot, prompt: p.prompt, god: g.god, calm: g.calm, speed: clock,
      animals: game.animals.map((a) => `${a.kind}:${a.state}`), shots: game.shots.length, drops: game.drops.length }),
  };

  if (save) load(save);
  fit();
  const ok = save && save.v >= 2 && AREAS[save.area];
  enter(g, ok ? save.area : FIRST, ok && save.x != null ? [+save.x || 0, +save.y || 0] : null);
  if (save) { const secs = Math.max(0, (now - K.last) / 1000) || 0; gone(secs, secs > KITCHEN.awayTell); K.last = now; }
  later = [];
  return game;

  function load(s) {
    s = copy(s); const y = s.you || {}, k = s.kitchen || {};
    for (const id of UPGRADE_IDS) game.up[id] = Math.max(0, Math.min(UPGRADES[id].cost.length, (s.up || {})[id] | 0));
    for (const id of CREW_IDS) if ((s.crew || {})[id]) game.crew[id] = true;
    game.stats = s.stats || {}; game.time = +s.time || 0; g.walked = +s.walked || 0;
    game.broken = s.broken || {}; game.outhouses = Object.fromEntries(Object.keys(s.outhouses || {}).filter(outhouseOf).map((id) => [id, true]));
    game.tank = Math.max(0, Math.min(BUS.tank, s.tank | 0)); game.done = !!s.done;
    if (s.pot) { const P = game.pot, o = (s.pot.ovens || [])[0] || {}; P.pantry = known(s.pot.pantry, RECIPES); P.pantryN = count(P.pantry); P.stock = known(s.pot.stock, INGREDIENTS); P.ovens = [ovenOf(o, P.ovens[0].recipe, 'cauldron')]; }
    if (s.v >= 2) {
      g.grown = s.grown || {}; game.heard = s.heard || {};
      game.garden = (s.garden || []).map((b) => (b && CROPS[b.crop] ? { crop: b.crop, state: b.state === 2 ? 2 : 1, at: +b.at || 0, readyAt: +b.readyAt || 0, grow: +b.grow || 0 } : newBed()));
    }
    p.hpMax = 99; p.hp = Math.max(1, y.hp || 1); p.gutCap = 99;      // fit() brings these down to size
    Object.assign(p.gut, known(y.gut, POOPS)); if (POOPS[y.sel]) p.sel = y.sel;
    p.suits = (y.suits || []).filter((id) => SUITS[id]);
    p.pack = (y.pack || []).map((it) => (it && (it.kind === 'suit' ? SUITS : RECIPES)[it.id] ? it : null));
    p.suit = p.pack.some((it) => it && it.kind === 'suit' && it.id === y.suit) ? y.suit : null;
    p.basket = known(y.basket, INGREDIENTS); p.corn = y.corn || 0;
    if (y.dirX || y.dirY) { p.dirX = y.dirX; p.dirY = y.dirY; p.face = y.face || 1; }
    K.on = !!k.on; K.pantry = known(k.pantry, RECIPES); K.pantryN = count(K.pantry); K.stock = known(k.stock, INGREDIENTS);
    K.last = Number.isFinite(k.last) ? k.last : now; K.away = k.away || null;
    K.ovens = (k.ovens || []).map((o) => ovenOf(o, 'bun'));
  }
  /** an oven out of a save; at: whose recipes it bakes */
  function ovenOf(o, plain, at) { const fits = (id) => RECIPES[id] && RECIPES[id].at === at, n = newOven(fits(o.recipe) ? o.recipe : plain); if (fits(o.now)) { n.now = o.now; n.t = +o.t || 0; n.need = o.need > 0 ? o.need : RECIPES[o.now].secs; } n.n = o.n | 0; return n; }
}
