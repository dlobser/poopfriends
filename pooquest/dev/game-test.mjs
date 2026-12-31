// node dev/game-test.mjs : the rules, checked (CONTRACT.md 3.8)
import { createGame, advance } from '../js/game/index.js';
import { newKitchen, newOven } from '../js/game/kitchen.js';
import { AREAS, AREA_IDS, BEASTS, BUS, CREW, GOALS, nextGoal, BLOWN, CROPS, CROP_IDS, FRUIT, GARDEN, GUT, KITCHEN, PLAYER, POOPS, RECIPES, TALK, THINGS, TIPS, UPGRADES } from '../js/core/catalog.js';

let good = 0, bad = 0;
const ok = (what, yes, more = '') => { if (yes) good++; else { bad++; console.log('FAIL', what, more); } };
const eq = (what, a, b) => ok(what, JSON.stringify(a) === JSON.stringify(b), `${JSON.stringify(a)} is not ${JSON.stringify(b)}`);
const T0 = 1.8e12, DT = 1 / 60;
const make = (area, now = T0) => { const g = createGame({ now }); if (area) g.debug.goto(area); return g; };
/** Step n times; -> all events. each(g, i) runs before each step. */
const run = (g, n, each) => { const ev = []; for (let i = 0; i < n; i++) { if (each && each(g, i) === false) break; g.step(DT, g.now + 1000 / 60); ev.push(...g.events.map((e) => ({ ...e }))); } return ev; };
const has = (ev, type) => ev.some((e) => e.type === type);
const sane = (g) => { const bads = []; const look = (o, path, depth) => { for (const k in o) { const v = o[k]; if (typeof v === 'number' && !Number.isFinite(v)) bads.push(`${path}.${k}`); else if (v && typeof v === 'object' && depth < 5) look(v, `${path}.${k}`, depth + 1); } }; look(g, 'game', 0); return bads; };
const only = (g, kind, x, y) => { const a = g.animals.find((b) => b.kind === kind); g.animals.length = 0; g.animals.push(a); Object.assign(a, { x, y }); a.home.x = x; a.home.y = y; a.herd = { ...a.herd, x, y }; return a; };
const put = (g, x, y, dx = 0, dy = 1) => { Object.assign(g.player, { x, y, dirX: dx, dirY: dy }); };

/* ---- the kitchen's sums */
const kit = (ovens, stock, pantry = {}) => { const k = newKitchen(0); k.ovens = ovens.map((r) => newOven(r)); k.stock = { ...stock }; k.pantry = { ...pantry }; k.pantryN = Object.values(pantry).reduce((a, b) => a + b, 0); return k; };
{
  const mods = { speed: 1, cap: 1000, batch: 1 };
  for (const [name, ovens, stock, m] of [['buns', ['bun'], {}, mods], ['a mixed kitchen', ['eggroll', 'bun', 'eggroll', 'pie'], { egg: 31, milk: 12 }, { ...mods, speed: 1.7 * 1.5 }], ['a full shelf', ['bun', 'eggroll'], { egg: 9 }, { ...mods, cap: 40 }]]) {
    const a = kit(ovens, stock), b = kit(ovens, stock), c = kit(ovens, stock);
    const r = advance(a, 3600, m); for (let i = 0; i < 3600; i++) advance(b, 1, m); for (let i = 0; i < 3600 * 60; i++) advance(c, DT, m);
    eq(`${name}: once or by the second`, [a.pantry, a.stock, a.ovens.map((o) => o.state)], [b.pantry, b.stock, b.ovens.map((o) => o.state)]);
    ok(`${name}: by the frame, within one bake an oven`, Math.abs(a.pantryN - c.pantryN) <= ovens.length, `${a.pantryN} ${c.pantryN}`);
    ok(`${name}: same place in the bake`, a.ovens.every((o, i) => Math.abs(o.t - b.ovens[i].t) < 1e-5));
    eq(`${name}: what it says it baked`, r.baked, a.pantry);
  }
  let k = kit(['bun'], {}); eq('an hour of buns', advance(k, 3600, mods).baked, { bun: 450 });
  k = kit(['eggroll', 'eggroll'], { egg: 1 }); advance(k, 1, mods); eq('one egg, two ovens: the first gets it', [k.ovens.map((o) => o.state), k.stock.egg], [['bake', 'need'], 0]);
  k.stock.egg = 1; advance(k, 0, mods); eq('it looks again when there is an egg', k.ovens[1].state, 'bake');
  k = kit(['eggroll'], { egg: 5 }, { bun: 12 }); advance(k, 100, { ...mods, cap: 12 }); eq('a full shelf takes no egg', [k.ovens[0].state, k.stock.egg, k.pantryN], ['full', 5, 12]);
  k = kit(['bun', 'bun', 'bun'], {}, { bun: 10 }); advance(k, 9999, { ...mods, cap: 12 }); eq('never past the cap', k.pantryN, 12);
  k = kit(['bun'], {}); advance(k, 4, mods); advance(k, 0, { ...mods, speed: 2 }); ok('hotter in mid-bake: still half way', Math.abs(k.ovens[0].t / k.ovens[0].need - 0.5) < 1e-9 && k.ovens[0].need === 4);
  k = kit(['bun', 'bun', 'bun', 'bun'], {}); const big = kit(['bun', 'bun', 'bun', 'bun'], {});
  let t = performance.now(); advance(k, 86400, { speed: 6, cap: 250 }); const ms = performance.now() - t; ok('24 h, four ovens, under 5 ms', ms < 5, ms);
  t = performance.now(); advance(big, 86400, { speed: 6, cap: 1e9 }); console.log(`24 h with four ovens: ${ms.toFixed(2)} ms (${k.pantryN} baked, shelf full); with an endless shelf ${(performance.now() - t).toFixed(0)} ms (${big.pantryN} baked)`);
}

/* ---- the kitchen in the game */
{
  let g = make(); run(g, 600); eq('nothing bakes before you first come in', [g.area, g.kitchen.pantry, g.kitchen.ovens[0].t], ['yard', { bun: 4 }, 0]);
  ok('starving at the start', g.player.hungry && g.player.gutN === 0);
  g.debug.goto('kitchen'); run(g, 60); ok('then it does', g.kitchen.ovens[0].t > 0.9 && g.things.find((q) => q.kind === 'oven').hot);
  const t = g.kitchen.ovens[0].t; g.poop(); let ev = run(g, 1); ok('a tap is a second', has(ev, 'tap') && Math.abs(g.kitchen.ovens[0].t - t - 1 - DT) < 1e-6);
  for (let i = 0; i < 9; i++) g.tap(0); ev = run(g, 1); ok('tapped to done, and the next is in', has(ev, 'bake') && g.kitchen.pantry.bun === 5 && g.kitchen.ovens[0].now === 'bun');
  g.recipe(0, 'pie'); g.kitchen.ovens[0].t = 99; run(g, 1); eq('no milk: it waits, and a tap does nothing', [g.kitchen.ovens[0].state, g.tap(0), g.kitchen.ovens[0].t], ['need', false, 0]);
  eq('eat', [g.eat('bun', 99), g.player.gut.plop, g.kitchen.pantryN], [6, 6, 0]);
  g.debug.give('food', 'pie', 5); eq('as many as fit', [g.eat('pie', 5), g.player.gutN, g.kitchen.pantryN], [1, 8, 4]); ok('full', has(run(g, 1), 'full'));
  eq('no corn, no oven', g.buy('oven'), false); g.debug.give('corn', null, 100); ok('bought', g.buy('oven') && g.kitchen.ovens.length === 2 && g.player.corn === 85 && g.things.filter((q) => q.kind === 'oven').length === 2);
  ok('an upgrade is felt', g.buy('belly') && g.player.gutCap === 12 && g.buy('pack') && g.player.pack.length === 3);
  g.debug.goto('yard'); run(g, 1); eq('only at home', [g.eat('pie'), g.buy('heat'), g.tap(0), g.sew('cow'), g.stow('food', 'pie')], [false, false, false, false, false]);

  g = make('kitchen'); run(g, 60); const s = g.snapshot();
  let h = createGame({ save: s, now: g.now + 50e3 }); ok('gone 50 s: baked, no card', h.kitchen.pantry.bun === 10 && !h.kitchen.away);
  h = createGame({ save: s, now: g.now + 8 * 3600e3 }); ok('a night away', h.kitchen.pantryN === 12 && h.kitchen.away.full && h.kitchen.away.baked.bun === 8 && h.kitchen.away.secs === 8 * 3600, JSON.stringify(h.kitchen.away)); h.seenAway(); eq('card seen', h.kitchen.away, null);
  h = createGame({ save: s, now: g.now - 9e6 }); ok('a clock gone backwards is no time', h.kitchen.pantryN === 4 && !h.kitchen.away); run(h, 60); ok('and it bakes on', h.kitchen.ovens[0].t > 1.9);
  g.step(DT, g.now + 40e3); eq('a tab that was asleep catches up', g.kitchen.pantry.bun, 9);
  g.debug.up('pantry', 4); g.debug.skip(3600); ok('skip', g.kitchen.pantryN === 250 && !g.kitchen.away); g.debug.away(3600); ok('away', g.kitchen.away && g.kitchen.away.full);
}

/* ---- a snapshot */
{
  const g = make('pond'); g.debug.give('suit', 'goose'); g.debug.give('load', 'pie', 5); g.debug.up('heart', 2); g.debug.rescue('cook'); g.debug.give('stock', 'egg', 3); g.player.basket.milk = 2; g.player.pack[1] = { kind: 'suit', id: 'goose' }; g.slot(1); run(g, 100);
  const s = g.snapshot(), h = createGame({ save: JSON.parse(JSON.stringify(s)), now: g.now }); eq('a snapshot resumes', h.snapshot(), s);
  const x = createGame({ save: { area: 'nowhere', you: { gut: { zzz: 4 }, pack: [{ kind: 'suit', id: 'yeti' }] }, kitchen: { ovens: [{ recipe: 'soup', now: 'soup' }] } }, now: T0 }); run(x, 60); ok('a strange save still starts', x.area === 'yard' && !sane(x).length, sane(x).join());
}

/* ---- the world: through every exit and back */
{
  const seen = new Set();
  for (const id of AREA_IDS) for (const e of AREAS[id].exits) {
    const g = make(id); g.debug.god(true); g.debug.calm(true); g.debug.broken(); g.animals.length = 0;
    const ex = e.x + e.w / 2, ey = e.y + e.h / 2, p = g.player; put(g, ex + Math.sign(g.arena.w / 2 - ex) * (e.h > e.w ? 150 : 0), ey + (id === 'yard' && e.to === 'kitchen' ? 130 : e.w > e.h ? Math.sign(g.arena.h / 2 - ey) * 130 : 0));
    const ev = run(g, 300, () => { g.move(ex - p.x, ey - p.y); return g.area === id; });
    ok(`${id} to ${e.to}`, g.area === e.to && has(ev, 'area')); seen.add(g.area);
    g.move(0, 0); run(g, 120); ok(`and stays there`, g.area === e.to && !sane(g).length);
    const back = AREAS[e.to].exits.find((b) => b.to === id); ok(`${e.to} has a way back`, !!back && Math.hypot(back.x + back.w / 2 - p.x, back.y + back.h / 2 - p.y) < 400);
  }
  eq('all areas but the Moon', [seen.size, seen.has('moon')], [AREA_IDS.length - 1, false]);
  for (const id of AREA_IDS) {      // a long blind walk, everything on
    const g = make(id); let worst = 0; const homes = g.animals.map((a) => a.r);
    run(g, 60 * 90, (q, i) => { if (i % 40 === 0) { const a = i * 1.7; g.move(Math.cos(a), Math.sin(a)); } if (i % 25 === 0) { g.debug.give('load', ['plop', 'pellet', 'pie'][(i / 25) % 3], 1); g.next(); g.area !== 'kitchen' && g.poop(); } if (i % 90 === 0) g.jump();
      for (const o of [g.player, ...g.animals]) { const { w, h } = g.arena; if (o.x < o.r - 1 || o.y < o.r - 1 || o.x > w - o.r + 1 || o.y > h - o.r + 1) worst++; } });
    ok(`${id}: nothing odd in 90 s`, !sane(g).length && !worst, `${sane(g)} ${worst}`);
  }
}

/* ---- you */
{
  let g = make('yard'); g.animals.length = 0; g.things.length = 0; g.debug.give('load', 'plop', 2); g.debug.give('load', 'pie', 1); put(g, 100, 100);
  g.move(1, 0); let ev = run(g, 60); ok('walking speed', Math.abs(g.player.vx - PLAYER.speed) < 1, g.player.vx);
  ev.push(...run(g, Math.ceil(60 * (3 * GUT.walk / PLAYER.speed + 0.5)), () => { if (g.player.x > 2000) g.move(-1, 0); if (g.player.x < 200) g.move(1, 0); })); eq('the gut burns, plainest first', [ev.filter((e) => e.type === 'burn').map((e) => e.poop), g.player.hungry, ev.filter((e) => e.type === 'hungry').length], [['plop', 'plop', 'pie'], true, 1]);
  ok('hungry is slow', Math.abs(Math.abs(g.player.vx) - PLAYER.speed * PLAYER.hungry) < 1); g.move(0, 0); g.poop(); ok('nothing to poop', run(g, 1).some((e) => e.type === 'nope' && e.why === 'load'));

  g = make('yard'); g.animals.length = 0; g.debug.give('load', 'plop', 3); put(g, 900, 900, 0, -1); g.poop(); ev = run(g, 60); const sp = ev.find((e) => e.type === 'splat');
  ok('it leaves the back and lands', has(ev, 'fire') && sp && sp.y > 1100 && Math.abs(sp.x - 900) < 1);
  const nest = g.things.find((t) => t.kind === 'nest'); put(g, nest.x, nest.y); run(g, 1); eq('an egg', [g.player.basket.egg, nest.state], [1, 0]);
  put(g, 560, 640); ok('regrows by the clock', (g.step(DT, g.now + THINGS.nest.regrow * 1000), nest.state === 2));
  g.move(0, -1); ev = run(g, 60, () => g.area === 'yard'); eq('the basket goes in the stock', [g.kitchen.stock.egg, g.player.basket, has(ev, 'deliver')], [1, {}, true]);

  g = make('yard'); g.animals.length = 0; const bus = g.things.find((t) => t.kind === 'bus'), [bw, bd] = THINGS.bus.box;
  for (const [x, y] of [[bus.x + bw / 2 - 5, bus.y + 55], [bus.x + bw / 2 + 55, bus.y - bd / 2], [bus.x, bus.y - bd - 55]]) { put(g, x, y); run(g, 1); eq('beside the bus', [g.player.prompt, g.use(), has(run(g, 1), 'bus')], ['bus', true, true]); }
  put(g, bus.x, bus.y + 65); run(g, 1); eq('not from further off', [g.player.prompt, g.use()], [null, false]); put(g, bus.x, bus.y - 20); run(g, 1); ok('it is in the way', g.player.y >= bus.y + PLAYER.r - 1e-6, g.player.y);
}

/* ---- the garden */
{
  const yard = (now) => { const g = make('yard', now); g.animals.length = 0; return g; }, beds = (g) => g.things.filter((t) => t.kind === 'bed');
  let g = yard(); eq('the beds you start with', [g.garden.length, beds(g).map((t) => t.bed), g.garden[0]], [UPGRADES.garden.n[0], [0, 1, 2, 3], { crop: null, state: 0, at: 0, readyAt: 0, grow: 0 }]);
  for (const id of CROP_IDS) {      // each kind of poop, from 200 units off with a slightly crooked back
    const C = CROPS[id]; g = yard(); const [x, y] = GARDEN.spots[2], p = g.player; g.debug.give('load', C.from, 2); g.select(C.from); put(g, x - 200, y, -1, 0.15); g.poop(); let ev = run(g, 60, () => { if (g.mess.stampN && C.from !== 'pellet') ok('no mess on a bed', false); });
    const t = beds(g).find((q) => q.bed === 2), b = g.garden[2]; eq(`${C.from} plants ${id}, once`, [ev.filter((e) => e.type === 'plant').map((e) => [e.bed, e.crop, e.x, e.y])[0], b.crop, b.state, t.crop, t.state], [[2, id, x, y], id, 1, id, 1]);
    if (C.from === 'pellet') ok('the other pellets fly on', ev.filter((e) => e.type === 'splat').length + ev.filter((e) => e.type === 'plant').length === POOPS.pellet.n && has(ev, 'splat')); else eq('no patch', g.zones.length, 0);
    put(g, x, y); run(g, 1); eq('not ripe, not picked', b.state, 1); put(g, 900, 1000);
    g.step(DT, b.at + C.secs * 500); ok('half grown at half time', Math.abs(b.grow - 0.5) < 1e-9 && t.grow === b.grow);
    g.debug.goto('pond'); g.step(DT, b.readyAt - 100); eq('nearly', b.state, 1); ev = run(g, 10); eq('ripe while you are in another area', [b.state, b.grow, ev.filter((e) => e.type === 'ripe' && e.bed === 2).length], [2, 1, 1]);
    g.debug.goto('yard'); g.animals.length = 0; put(g, x - GARDEN.r + 5, y); ev = run(g, 1); eq('picked', [C.gives === 'corn' ? p.corn : p.basket[C.gives], ev.some((e) => e.type === 'give' && e.thing === 'bed' && e.kind === C.gives), has(ev, 'corn'), g.garden[2].crop, beds(g)[2].state], [C.n, true, C.gives === 'corn', null, 0]);
  }
  g = yard(); g.debug.give('load', 'pie', 1); g.select('pie'); put(g, GARDEN.spots[2][0], GARDEN.spots[2][1] + POOPS.pie.range + 70, 0, 1); g.poop(); run(g, 60); eq('a bed at the end of its range', g.garden[2].crop, 'pumpkin');
  g = yard(); g.debug.plant('berry'); const at = g.garden[2].at; g.debug.give('load', 'plop', 1); run(g, 1); put(g, 710, 570, -1, 0); g.poop(); let mess = 0, ev = run(g, 60, () => { mess += g.mess.stampN; }); eq('a poop on a planted bed changes nothing', [mess, has(ev, 'plant'), has(ev, 'splat'), g.garden[2].crop, g.garden[2].at], [0, false, true, 'berry', at]);
  g = yard(); g.debug.give('load', 'plop', 1); const hen = make('yard').animals[0]; Object.assign(hen, { x: 1010, y: 700, vx: 0, vy: 0 }); g.animals.push(hen); g.debug.calm(true); put(g, 810, 640, -1, 0); g.poop(); ev = run(g, 40); ok('an animal comes before a bed', has(ev, 'hit'));

  g = yard(); g.debug.plant('corn'); g.debug.plant('berry'); run(g, 1); eq('debug.plant: only the empty ones', g.garden.map((b) => b.crop), ['corn', 'corn', 'corn', 'corn']); g.debug.skip(100); g.step(DT, g.now); ok('skip', Math.abs(g.garden[0].grow - 100 / CROPS.corn.secs) < 1e-3 && g.garden[0].state === 1);
  const s = JSON.parse(JSON.stringify(g.snapshot())); eq('in the snapshot', createGame({ save: s, now: g.now }).snapshot(), s);
  let h = createGame({ save: s, now: g.now + 3600e3 }); eq('ripe when you come back, and the card says so', [h.garden.map((b) => b.state), h.kitchen.away && h.kitchen.away.ripe], [[2, 2, 2, 2], 4]); ok('told once', !has(run(h, 2), 'ripe'));
  h = createGame({ save: h.snapshot(), now: h.now + 3600e3 }); ok('not counted twice', !h.kitchen.away || h.kitchen.away.ripe !== 4 || h.kitchen.away.secs !== 3600);
  h = createGame({ save: s, now: g.now + 30e3 }); ok('a short while: further on, no card', !h.kitchen.away && (run(h, 1), h.garden[0].grow > 0.53));
  h = createGame({ save: s, now: g.now - 9e6 }); run(h, 1); ok('a clock gone backwards: never longer than from new', h.garden[0].state === 1 && h.garden[0].readyAt <= h.now + CROPS.corn.secs * 1000 && h.garden[0].grow >= 0);
  g.debug.away(3600); eq('away', g.kitchen.away.ripe, 4);
  g = yard(); g.debug.plant('pumpkin'); g.debug.ripen(); run(g, 1); ok('debug.ripen', g.garden.every((b) => b.state === 2));
  g = make('kitchen'); g.debug.give('corn', null, 30); ok('more garden', g.buy('garden') && g.garden.length === 6); g.debug.goto('yard'); eq('and there it is', beds(g).length, 6); g.debug.up('garden', 0); eq('gone again', [beds(g).length, g.garden.length], [4, 4]);
}

/* ---- fruit trees */
{
  const S = THINGS.tree.shake, K = FRUIT[S.fruit];
  let g = make('yard'); g.animals.length = 0; const trees = g.things.filter((t) => t.kind === 'tree'), t = trees[0], p = g.player; ok('every tree is ready', trees.every((q) => q.state === 2 && q.s === THINGS.tree.s2));
  put(g, t.x, t.y + 90); g.move(0, -1); let ev = run(g, 40); g.move(0, 0); eq('run into it', [ev.filter((e) => e.type === 'shake').length, t.state, t.s, t.readyAt > g.now], [1, 0, THINGS.tree.s, true]);
  put(g, 1000, 900); ev = run(g, 60); eq('its fruit lies about', [g.drops.map((d) => d.kind), g.drops.every((d) => { const l = Math.hypot(d.x - t.x, d.y - t.y); return l > THINGS.tree.r && l < 150; })], [Array(S.n).fill(S.fruit), true]);
  g.debug.give('load', 'pie', 99); let d = g.drops[0]; put(g, d.x, d.y); ev = run(g, 60); ok('no room: it stays', !has(ev, 'eat') && g.drops.length === S.n && !d.to && !has(ev, 'nope'));
  p.gut.pie -= K.loads; p.gutN -= K.loads; ev = run(g, 30); eq('room for one: one is eaten', [ev.filter((e) => e.type === 'eat').map((e) => [e.food, e.n]), ev.filter((e) => e.type === 'pickup').length, p.gut[K.poop], g.drops.length], [[[S.fruit, 1]], 1, K.loads, S.n - 1]);
  put(g, 1000, 900); run(g, 60 * K.lie); eq('the rest is gone in the end', g.drops.length, 0);
  g.step(DT, t.readyAt - 50); eq('still bare', t.state, 0); ev = run(g, 6); ok('fruit again', t.state === 2 && ev.some((e) => e.type === 'ripe' && e.thing === 'tree'));
  g = make('yard'); g.animals.length = 0; g.debug.give('load', 'plop', 1); const o = g.things.filter((q) => q.kind === 'tree')[0]; put(g, o.x - POOPS.plop.range + 60, o.y, -1, 0); g.poop(); ev = run(g, 60); ok('a poop shakes it too', has(ev, 'shake') && g.drops.length === S.n);
  const h = createGame({ save: g.snapshot(), now: g.now }); eq('remembered', h.things.filter((q) => q.kind === 'tree').map((q) => q.state), g.things.filter((q) => q.kind === 'tree').map((q) => q.state)); h.debug.ripen(); run(h, 1); ok('debug.ripen', h.things.filter((q) => q.kind === 'tree').every((q) => q.state === 2));
}

/* ---- teachers */
{
  const g = make('yard'); g.animals.length = 0; const w = g.things.find((t) => t.tip === 'garden'), p = g.player; ok('a worm knows its tip', w.text === TIPS.garden && w.heard === false && p.tip === null);
  put(g, w.x + TALK.r - 5, w.y); let ev = run(g, 30); eq('it talks while you are there, and says so once', [p.tip, ev.filter((e) => e.type === 'tip').map((e) => [e.id, e.x, e.y]), w.heard, g.heard], [{ uid: w.uid, id: 'garden', text: TIPS.garden }, [['garden', w.x, w.y]], true, { garden: true }]);
  g.move(-1, 0); run(g, 60); ok('you walk through it', p.x < w.x - 20); g.move(0, 0); put(g, w.x + TALK.r + 5, w.y); run(g, 1); eq('then not', p.tip, null);
  const h = createGame({ save: g.snapshot(), now: g.now }); eq('remembered', [h.heard, h.things.filter((t) => t.heard).map((t) => t.tip)], [{ garden: true }, ['garden']]);
  for (const id of AREA_IDS) for (const [kind, , , more] of AREAS[id].things) if (kind === 'worm') ok(`${id}: ${more.tip} is a tip`, !!TIPS[more.tip]);
}

/* ---- a save from before the garden */
{
  const g = make('pasture'); run(g, 1); g.debug.give('corn', null, 44); g.debug.up('belly', 2); g.debug.up('oven', 1); g.debug.rescue('cook'); g.debug.give('suit', 'cow'); g.player.pack[0] = { kind: 'suit', id: 'cow' }; g.kitchen.on = true; g.debug.give('food', 'pie', 3); g.debug.give('stock', 'milk', 2);
  const s = g.snapshot(); s.v = 1; delete s.broken; delete s.outhouses; delete s.garden; delete s.heard; delete s.up.garden; s.grown = { 'yard/sprout/1100/1300': g.now + 1e6, 'yard/tree/120/400': g.now + 1e5, 'yard/nest/1700/600': g.now + 5e4 };
  const h = createGame({ save: s, now: g.now }); run(h, 1); const p = h.player;
  eq('what you own is kept', [p.corn, h.up.belly, h.kitchen.ovens.length, h.crew, p.suits, p.pack[0], h.kitchen.pantry.pie, h.kitchen.stock.milk, h.stats.found], [44, 2, 2, { cook: true }, ['cow'], { kind: 'suit', id: 'cow' }, 3, 2, 1]);
  eq('at the start, all ready, the garden empty', [h.area, p.x, p.y, h.things.filter((t) => THINGS[t.kind].regrow || THINGS[t.kind].shake).every((t) => t.state === 2), h.garden.map((b) => b.crop), h.heard, sane(h)], ['yard', ...AREAS.yard.start, true, [null, null, null, null], {}, []]);
  ok('and it is a new one from now on', h.snapshot().v === 4);
}

/* ---- suits and the pack */
{
  const g = make('kitchen'); eq('no tufts', g.sew('goose'), false); g.debug.give('stock', 'tuft.goose', 3); ok('sewn', g.sew('goose') && g.kitchen.stock['tuft.goose'] === 0 && !g.sew('goose'));
  ok('packed once', g.stow('suit', 'goose') && !g.stow('suit', 'goose') && g.stow('food', 'bun') && g.kitchen.pantryN === 3 && !g.stow('food', 'bun')); g.unstow(1); eq('unpacked', g.kitchen.pantryN, 4); g.stow('food', 'bun');
  g.debug.goto('pond'); g.animals.length = 0; eq('a suit costs a load', g.slot(0), false); eq('a snack', [g.slot(1), g.player.gutN, g.player.pack[1]], [true, 1, null]);
  put(g, 1400, 500); g.move(0, 1); run(g, 90); ok('no suit, no swimming', !g.player.swim && g.player.y < 645, g.player.y);
  g.move(0, 0); ok('dressed', g.slot(0) && g.player.suit === 'goose' && g.player.gutN === 0); g.move(0, 1); run(g, 60); ok('swims', g.player.swim && g.player.y > 660);
  const ev = run(g, 60 * 8, () => { if (g.crew.navigator) g.move(0, 0); }); ok('onto the island, and the Navigator is found', has(ev, 'friend') && g.crew.navigator && !g.player.swim);
  run(g, 60 * 4); eq('gone home', g.friends.length, 0); ok('no way to be stranded there', g.slot(0) && g.player.suit === null && !g.player.swim && g.slot(0));
  g.debug.give('load', 'plop', 2); put(g, 1400, 800); run(g, 1); g.slot(0); ok('undressed in the water: on dry land', !g.player.swim && g.player.y < 660, g.player.y);
  g.debug.goto('kitchen'); eq('at home', g.friends.map((f) => [f.id, f.state]), [['navigator', 'home']]);
}

/* ---- the animals against a walking dummy */
{
  let g = make('yard'), a = only(g, 'chicken', 900, 850); g.debug.fill(); put(g, 770, 850); g.move(1, 0);
  let ev = run(g, 120, () => { g.player.x = Math.min(g.player.x, a.x - 60); }); ok('shy: runs and never hurts', has(ev, 'flee') && a.x > 1000 && !has(ev, 'hurt'), a.x);
  g.move(0, 0); put(g, 300, 1400); run(g, 120); eq('and calms down', a.state, 'calm');

  g = make('pasture'); a = only(g, 'cow', 1500, 1000); g.debug.fill(); put(g, 1500, 1350); const types = [];
  ev = run(g, 60 * 3); for (const e of ev) if (['alert', 'wind', 'lob', 'hurt', 'splat'].includes(e.type)) types.push(e.type); eq('lob: looks, winds up, throws, hits who stands still', types, ['alert', 'wind', 'lob', 'hurt', 'splat']);
  ok('and leaves a patch', g.zones.some((z) => z.kind === 'pat' && !z.mine)); eq('a heart less', g.player.hp, 2);
  g = make('pasture'); a = only(g, 'cow', 1500, 1000); g.debug.fill(); put(g, 1250, 1350); let marks = 0; g.move(1, 0);
  ev = run(g, 60 * 14, () => { g.debug.give('load', 'plop', 1); if (g.zones.some((z) => z.kind === 'mark')) marks++; if (g.player.x > 1750) g.move(-1, 0); if (g.player.x < 1250) g.move(1, 0); });
  const lobs = ev.filter((e) => e.type === 'lob').length; ok('a walker is missed by most of them, with a mark as warning', lobs >= 2 && lobs <= 4 && marks > 60 && ev.filter((e) => e.type === 'hurt').length < lobs, `${lobs} lobs ${marks}`); ok('she stays put', Math.hypot(a.x - 1500, a.y - 1000) < 150);

  g = make('pond'); a = only(g, 'goose', 700, 420); g.debug.fill(); put(g, 1000, 420); ev = run(g, 60 * 4); ok('chase: comes and bites', has(ev, 'alert') && has(ev, 'bite') && g.player.hp < 3);
  g = make('pond'); a = only(g, 'goose', 700, 420); g.debug.fill(); g.debug.god(true); put(g, 1000, 420); ev = run(g, 60 * 8); ok('and squirts', has(ev, 'wind') && has(ev, 'squirt') && has(ev, 'splat'));
  put(g, 2300, 420); run(g, 60 * 12); ok('gives up and goes home', a.state === 'calm' && Math.hypot(a.x - 700, a.y - 420) < 250, `${a.state} ${a.x} ${a.y}`);
  g = make('pond'); a = only(g, 'goose', 700, 420); g.debug.fill(); put(g, 1000, 420); g.player.jumpT = -1; ev = run(g, 200, () => { if (Math.hypot(a.x - g.player.x, a.y - g.player.y) < 130) g.jump(); }); ok('a stomp', has(ev, 'stomp') && has(ev, 'hit'));

  for (const id of ['cow', 'goose']) {
    g = make(id === 'cow' ? 'pasture' : 'pond'); a = only(g, id, 700, 420); const b = { ...a, uid: 9999, x: a.x - 200, home: { ...a.home }, herd: a.herd }; g.animals.push(b); g.debug.give('suit', id); g.player.pack[0] = { kind: 'suit', id }; g.debug.fill(); g.slot(0);
    put(g, 950, 420, 1, 0); ev = run(g, 60 * 6); ok(`${id} suit: ignored`, !has(ev, 'alert') && !has(ev, 'hurt') && g.player.hp === 3);
    a.hits = 1; put(g, a.x + 280, a.y, 1, 0); g.poop(); ev = run(g, 45); ok('hit one: dazed, blown, its friend is mad', has(ev, 'blown') && a.state === 'dazed' && has(ev, 'daze') && b.mad > BLOWN.secs - 1 && g.player.blown > 0 && b.state !== 'calm', `${a.state} ${b.state} ${b.mad}`);
    ok('it drops corn', g.drops.length >= 2); g.debug.god(true); run(g, 240, () => { const d = g.drops[0]; if (d) put(g, d.x, d.y); }); ok('which comes to you', g.player.corn >= BEASTS[id].corn && !g.drops.length);
    g.debug.calm(true); run(g, 60 * BEASTS[id].daze); ok('and it gets up', a.state !== 'dazed' && a.hits === BEASTS[id].hits);
  }
  g = make('pasture'); a = only(g, 'cow', 1500, 1000); g.debug.calm(true); g.debug.give('load', 'pie', 2); g.select('pie'); put(g, 1500, 1200, 0, 1); g.poop(); run(g, 60); eq('a cow pie: two hits and a patch', [a.hits, a.slowed, g.zones.length], [2, true, 1]);
  g.debug.give('load', 'pellet', 2); g.select('pellet'); put(g, 1500, 1250, 0, 1); a.hits = 4; g.poop(); run(g, 40); ok('pellets', a.hits < 3, a.hits);
}

/* ---- round three: the woods and the hill */
{
  const goTo = (g, list, secs = 60) => { const ev = []; for (const [x, y] of list) ev.push(...run(g, secs * 60, () => { const p = g.player, dx = x - p.x, dy = y - p.y; if (Math.hypot(dx, dy) < 15) { g.move(0, 0); return false; } g.move(dx, dy); })); g.move(0, 0); return ev; };
  const at = (g, x, y) => Math.hypot(g.player.x - x, g.player.y - y) < 16, quiet = (id) => { const g = make(id); g.animals.length = 0; g.debug.god(true); return g; };
  // the save from round two carries on where it was
  { const g = make('pond'); g.debug.rescue('cook'); g.debug.plant('corn'); g.debug.give('corn', null, 9); run(g, 5); const s = g.snapshot(); s.v = 2; delete s.broken; delete s.outhouses; delete s.up.boots; delete s.up.sauce; delete s.you.gut.gas; delete s.you.gut.brick;
    const h = createGame({ save: s, now: g.now }); run(h, 5); eq('a save from round two', [h.area, h.player.corn, h.crew, h.garden[0].crop, h.up.boots, h.player.gut.gas, h.broken, h.outhouses, sane(h)], ['pond', 9, { cook: true }, 'corn', 0, 0, {}, {}, []]); }
  // blockages: a brick, a wombat; and the long way round
  let g = quiet('pasture'); put(g, 1900, 300); g.move(0, -1); run(g, 120); ok('the rockfall is in the way', g.area === 'pasture' && g.player.y > 200); for (const x of [1500, 1540, 2250]) { put(g, x, 200); goTo(g, [[1900, 10]], 4); ok(`no way round it from ${x}`, g.area === 'pasture'); }
  g.move(0, 0); put(g, 1900, 400, 0, 1); g.debug.give('load', 'plop', 1); g.select('plop'); g.poop(); run(g, 60); ok('a plop does nothing to it', g.things.some((t) => t.kind === 'rockfall'));
  g.debug.give('load', 'brick', 1); g.select('brick'); g.poop(); let ev = run(g, 80); ok('a brick breaks it', has(ev, 'smash') && !g.things.some((t) => t.kind === 'rockfall') && g.drops.length === 2); goTo(g, [[1900, 10]], 5); eq('and up you go', g.area, 'hill'); g.debug.goto('pasture'); ok('it stays broken', !g.things.some((t) => t.kind === 'rockfall'));
  { const h = createGame({ save: g.snapshot(), now: g.now }); ok('in the save too', !h.things.some((t) => t.kind === 'rockfall')); h.debug.broken(false); ok('debug: back again', h.things.some((t) => t.kind === 'rockfall')); }
  g = quiet('woods'); goTo(g, [[1800, 500], [2300, 500]], 8); ok('the logs are in the way', g.player.x < 2000, g.player.x); ev = goTo(g, [[1850, 700], [1850, 1250], [2480, 1300], [2470, 700], [2560, 440]]); ok('the long way to the Mechanic', g.crew.mechanic && has(ev, 'friend'), `${g.player.x} ${g.player.y}`);
  g = make('woods'); let a = only(g, 'wombat', 1750, 500); a.herd = { x: 1750, y: 500 }; g.debug.god(true); put(g, 1930, 500); ev = run(g, 60 * 5, () => { if (a.state === 'chase' && a.stateT < 0.02) put(g, 1890, 760); }); ok('a wombat run into the logs breaks them and is dazed', has(ev, 'smash') && a.state === 'dazed', a.state);
  g = quiet('hill'); ev = goTo(g, [[1700, 1840], [2490, 1780], [2490, 1500], [1800, 1290], [100, 1100], [100, 850], [500, 720], [1300, 370]]); ok('the long way to the Doctor', g.crew.doctor, `${g.player.x} ${g.player.y}`);
  // the animals
  g = make('woods'); a = only(g, 'wombat', 1100, 1080); put(g, 1100, 1330); g.debug.fill(); ev = run(g, 60 * 3); eq('charge: looks, scrapes, hits who stands still', [has(ev, 'alert'), has(ev, 'wind'), ev.some((e) => e.type === 'bite'), g.player.hp], [true, true, true, 2]);
  g = make('woods'); a = only(g, 'wombat', 900, 600); a.herd = { x: 900, y: 600 }; g.debug.fill(); put(g, 1150, 600); let shots = 0; ev = run(g, 60 * 3, () => { if (a.state === 'wind' && a.stateT > 0.7) put(g, 1150, 720); shots = Math.max(shots, g.shots.length); }); ok('one that steps aside is missed, and shot at from behind', !has(ev, 'bite') && has(ev, 'squirt') && shots === 3, shots);
  g = make('woods'); a = g.animals.find((q) => q.kind === 'squirrel' && q.x === 830); g.animals.length = 0; g.animals.push(a); g.debug.fill(); put(g, 830, 1100); ev = run(g, 60 * 3); ok('a squirrel throws from its oak', a.up > 0 && has(ev, 'lob') && a.x === 830 && a.y === 830); g.debug.god(true); ev = goTo(g, [[830, 880]], 3); eq('bump the trunk: down it comes', [a.state, a.up, g.drops.length > 0], ['dazed', 0, true]); put(g, 100, 100); g.move(0, 0); run(g, 60 * BEASTS.squirrel.daze); eq('and climbs back', [a.up > 0, a.y], [true, 830]);
  g.debug.give('load', 'pellet', 1); g.debug.calm(true); g.debug.fill(); g.debug.give('load', 'pellet', 1); g.player.gut.pellet = 2; g.select('pellet'); put(g, 830, 1150, 0, 1); g.poop(); ev = run(g, 60); eq('pellets fetch it down too', a.state, 'dazed');
  g = make('hill'); a = only(g, 'goat', 1300, 1300); g.debug.fill(); put(g, 1300, 1900); shots = 0; ev = run(g, 60 * 4, () => { shots = Math.max(shots, g.shots.length); }); ok('a goat rolls three, over the ledge, and they arrive', has(ev, 'squirt') && shots === 3 && has(ev, 'hurt')); g = make('hill'); a = only(g, 'goat', 1300, 1300); g.debug.fill(); put(g, 1300, 1900); ev = run(g, 60 * 4, () => { if (g.shots.some((s) => Math.hypot(s.x - g.player.x, s.y - g.player.y) < 75)) g.jump(); }); ok('a jump goes over them', has(ev, 'squirt') && !has(ev, 'hurt'));
  g = make('hill'); a = only(g, 'goat', 1300, 1300); g.debug.fill(); put(g, 1300, 1420); const y0 = g.player.y; ev = run(g, 60 * 2); ok('and it butts who comes close, hard', has(ev, 'bite') && g.player.y > y0 + 60, g.player.y - y0);
  g = make('hill'); const R = g.animals.filter((q) => q.kind === 'rabbit' && q.herd.n === 7); g.animals.length = 0; g.animals.push(...R); g.debug.fill(); put(g, 1600, 1760); shots = 0; ev = run(g, 60 * 5, () => { shots = Math.max(shots, g.shots.length); }); ok('the flock runs through you and lets go together', shots >= 4 && g.zones.length + ev.filter((e) => e.type === 'squirt').length >= 7 && ev.filter((e) => e.type === 'squirt').length >= 6, `${shots}`);
  // gas
  for (const [id, kind, x, y] of [['pasture', 'cow', 1500, 1000], ['pond', 'goose', 700, 420], ['woods', 'wombat', 1100, 1080], ['hill', 'goat', 1300, 1300]]) { g = make(id); a = only(g, kind, x, y); g.debug.god(true); g.debug.give('load', 'gas', 1); g.select('gas'); put(g, x, y + 220, 0, 1); g.poop(); ev = run(g, 150); const z = g.zones.find((q) => q.kind === 'gas'); ok(`gas: a ${kind} backs out of it, unhurt`, z && has(ev, 'gas') && has(ev, 'flee') && Math.hypot(a.x - z.x, a.y - z.y) > z.r && a.hits === BEASTS[kind].hits, z && Math.hypot(a.x - z.x, a.y - z.y)); }
  // outhouses, the doctor, the mechanic, the rest
  g = quiet('yard'); const O = (q) => q.things.find((t) => t.kind === 'outhouse'); put(g, O(g).x, O(g).y + 40); run(g, 1); eq('an outhouse', [g.player.prompt, g.travel('pond')], ['outhouse', false]); g.use(); ev = run(g, 1); eq('used once', [ev.find((e) => e.type === 'outhouse').fresh, g.outhouses], [true, { yard: true }]); g.debug.outhouses(); eq('nothing in your gut: no', [g.travel('hill'), run(g, 1).some((e) => e.why === 'travel')], [false, true]);
  for (const id of ['pasture', 'pond', 'woods', 'hill', 'yard']) { g.debug.give('load', 'plop', 2); const was = g.player.gutN; ok(`to ${id}`, g.travel(id)); ev = run(g, 2); eq(`there, ${GUT.travel} loads lighter, beside its outhouse`, [g.area, was - g.player.gutN, g.player.prompt, has(ev, 'area') && has(ev, 'travel')], [id, GUT.travel, 'outhouse', true]); g.animals.length = 0; }
  g = quiet('hill'); g.debug.god(false); g.debug.up('heart', 1); g.player.hp = 1; const sp = g.things.find((t) => t.kind === 'spring'); put(g, sp.x, sp.y); ev = run(g, 2); eq('a drink is a heart', [g.player.hp, has(ev, 'heal'), sp.state], [2, true, 0]); g.debug.rescue('doctor'); put(g, 1300, 1900); run(g, 60 * CREW.doctor.heal + 5); eq('the Doctor: one more on the road', g.player.hp, 3); g.debug.goto('kitchen'); eq('all of them at home', [g.player.hp, g.friends.map((f) => f.id)], [4, ['doctor']]);
  g = quiet('hill'); g.player.hp = g.player.hpMax; const s2 = g.things.find((t) => t.kind === 'spring'); put(g, s2.x, s2.y); run(g, 2); eq('nobody thirsty: it stays', s2.state, 2);
  g = make('kitchen'); g.debug.rescue('mechanic'); run(g, 1); const t = g.kitchen.ovens[0].t; g.tap(0); eq('the Mechanic: a tap is three seconds', Math.round(g.kitchen.ovens[0].t - t), 3);
  g.debug.give('corn', null, 1000); ok('boots and sauce', g.buy('boots') && g.buy('sauce')); g.debug.goto('pasture'); a = only(g, 'cow', 1500, 1000); g.debug.calm(true); g.debug.fill(); put(g, 1500, 1200, 0, 1); g.poop(); run(g, 50); eq('sauce', a.hits, BEASTS.cow.hits - UPGRADES.sauce.dmg[1]); g.move(1, 0); run(g, 60); ok('boots', Math.abs(g.player.vx - PLAYER.speed * UPGRADES.boots.speed[1]) < 1, g.player.vx);
}

/* ---- round four: the tank, the Moon, the dark, the way home (CONTRACT.md 14) */
{
  const M = AREAS.moon, still = (id) => { const g = make(id); g.animals.length = 0; run(g, 1); return g; }, thing = (g, kind) => g.things.find((t) => t.kind === kind), by = (g, kind) => { const t = thing(g, kind); put(g, t.x, t.y + (THINGS[kind].box ? 40 : 75)); return run(g, 1); };
  // the tank
  let g = still('yard'), ev; by(g, 'bus'); eq('at the bus', g.player.prompt, 'bus'); g.debug.give('load', 'gas', 3);
  eq('no Mechanic, no tank', [g.fuel(), g.fly(), g.tank], [false, false, 0]); g.debug.rescue('mechanic'); run(g, 1);
  eq('all the gas on you that fits', [g.fuel(), g.tank, g.player.gut.gas], [3, 3, 0]); eq('not full: it says no', [g.fly(), g.fuel()], [false, false]); ok('and why', run(g, 1).filter((e) => e.type === 'nope').map((e) => e.why).join() === 'tank,gas');
  g.debug.give('load', 'gas', 3); g.player.dirY = 1; g.select('gas'); g.poop(); ev = run(g, 60); eq('pooped at the bus it goes in the tank, and is no cloud', [g.tank, has(ev, 'fuel'), has(ev, 'gas')], [BUS.tank, true, false]);
  g.poop(); ev = run(g, 60); ok('a full tank: a cloud again', has(ev, 'gas') && g.tank === BUS.tank && g.fuel() === false);
  { const h = still('yard'); h.debug.give('load', 'gas', 2); by(h, 'bus'); h.select('gas'); h.poop(); ok('without the Mechanic gas is gas', has(run(h, 60), 'gas') && h.tank === 0); }
  // there
  ok('lift off', g.fly() && g.scene.kind === 'fly' && g.player.prompt === 'skip'); g.move(1, 0); const x0 = g.player.x; run(g, 30); eq('nothing else meanwhile', [g.player.x, g.area, g.tank], [x0, 'yard', BUS.tank]);
  { const h = createGame({ save: g.snapshot(), now: g.now }); eq('closed in mid-air: still on the ground, tank full', [h.area, h.tank, h.scene], ['yard', BUS.tank, null]); }
  g.move(0, 0); ev = run(g, 60 * BUS.up); eq('and there', [g.area, g.tank, g.scene, has(ev, 'area')], ['moon', 0, null, true]); g.animals.length = 0; by(g, 'bus'); ok('home is free', g.fly()); g.use(); ev = run(g, 2); eq('any button skips it', [g.area, g.tank], ['yard', 0]);
  g.debug.tank(); by(g, 'bus'); g.fly(); g.jump(); run(g, 1); eq('jump, too', g.area, 'moon');
  // light on your feet
  const hop = (id) => { const h = still(id); h.debug.god(true); h.debug.fill(); h.things.length = 0; h.debug.broken(); h.animals.length = 0; put(h, 1300, 1900, 1, 0); h.move(1, 0); run(h, 20); const x = h.player.x; h.jump(); let top = 0, n = 0; run(h, 400, () => { top = Math.max(top, h.player.z); n++; return n < 3 || h.player.jumpT >= 0; }); return [h.player.x - x, top]; };
  const [far, high] = hop('pasture'), [farM, highM] = hop('moon'); ok('a jump goes about twice as far and high', farM / far > 1.8 && farM / far < 2.5 && highM / high > 1.8, `${far} ${farM} ${high} ${highM}`);
  const lob = (id) => { const h = still(id); h.debug.fill(); put(h, 1300, 1900, 0, 1); h.poop(); const e = run(h, 120).find((q) => q.type === 'splat'); return 1900 - e.y; }; ok('a poop flies further', lob('moon') > lob('pasture') * 1.3);
  // holes
  g = still('moon'); let hole = g.things.find((t) => t.kind === 'pit' && t.x < M.dark), dark = g.things.find((t) => t.kind === 'pit' && t.x > M.dark); put(g, hole.x - 180, hole.y); g.move(1, 0); ev = run(g, 60); ok('a hole on foot: a heart, and you are beside it', has(ev, 'pit') && g.player.hp === 2 && Math.abs(g.player.x - hole.x) > 100); g.move(0, 0);
  g = still('moon'); g.debug.fill(); put(g, hole.x - 135, hole.y); g.move(1, 0); run(g, 1); g.jump(); ev = run(g, 62); ok('jumped over', !has(ev, 'pit') && g.player.x > hole.x + 100, g.player.x);
  g = still('moon'); put(g, dark.x, dark.y); ev = run(g, 1); eq('in the dark: back to its edge', [g.player.x < M.dark, g.player.hp, ev.find((e) => e.type === 'pit').dark], [true, 2, true]);
  g.player.hp = 1; g.player.safe = 0; put(g, dark.x, dark.y); run(g, 200); eq('the last heart: home, and nobody is stuck', [g.area, g.player.hp], ['kitchen', 3]);
  // everything can be walked to
  { const h = still('moon'), S = 20, W = M.w / S, H = M.h / S, seen = new Uint8Array(W * H), clear = (x, y) => x > 25 && y > 25 && x < M.w - 25 && y < M.h - 25 && !h.things.some((t) => { const K = THINGS[t.kind]; if (K.pit) return ((x - t.x) / (K.pit[0] + 12)) ** 2 + ((y - t.y) / (K.pit[1] + 12)) ** 2 < 1; if (K.box) return x > t.x - K.box[0] / 2 - 23 && x < t.x + K.box[0] / 2 + 23 && y > t.y - K.box[1] - 23 && y < t.y + 23; return K.r && Math.hypot(x - t.x, y - t.y) < K.r + 23; });
    const go = [[Math.floor(M.start[0] / S), Math.floor(M.start[1] / S)]]; while (go.length) { const [i, j] = go.pop(); if (i < 0 || j < 0 || i >= W || j >= H || seen[j * W + i] || !clear(i * S, j * S)) continue; seen[j * W + i] = 1; go.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
    const near = (x, y, r) => { for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (seen[j * W + i] && Math.hypot(i * S - x, j * S - y) < r) return true; return false; };
    ok('on foot, without a jump: the Driver', near(...CREW.driver.at, 60)); for (const t of h.things) { const K = THINGS[t.kind]; if (t.tip || K.gives || K.shake || K.prompt) ok(`on foot: ${t.kind} ${t.x} ${t.y}`, near(t.x, t.y, (K.r || K.size[0] / 2) + (t.tip ? 60 : 45))); } }
  // the pot
  g = still('moon'); const tree = thing(g, 'moontree'); put(g, tree.x + 51, tree.y); run(g, 1); ok('a moon tree: star fruit', g.drops.filter((d) => d.kind === 'starfruit').length === 3); run(g, 200); ok('it goes in the basket', g.player.basket.starfruit >= 1); g.player.basket = { starfruit: 3, 'tuft.cow': 1 };
  const cheese = thing(g, 'mooncheese'); put(g, cheese.x, cheese.y); run(g, 2); eq('moon cheese', g.player.basket.mooncheese, 1); by(g, 'cauldron'); eq('at the pot', g.player.prompt, 'cauldron'); g.use(); ev = run(g, 1); eq('what it can cook goes in', [ev.find((e) => e.type === 'cauldron').put, g.player.basket, g.pot.ovens[0].now], [{ mooncheese: 1, starfruit: 3 }, { 'tuft.cow': 1 }, 'fondue']);
  const s = g.snapshot(); let h = createGame({ save: s, now: g.now + 3600e3 }); eq('an hour with the page closed: cooked, and the pot waits', [h.pot.pantry.fondue, h.pot.stock.starfruit, h.pot.ovens[0].state], [1, 2, 'need']);
  h = createGame({ save: s, now: g.now }); h.debug.goto('pasture'); run(h, 1); h.step(DT, h.now + 61e3); eq('it cooks while you are elsewhere', h.pot.pantry.fondue, 1);
  for (let i = 0; i < 80; i++) g.stir(); ev = run(g, 1); ok('stirred to done', has(ev, 'brew') && g.pot.pantry.fondue === 1); eq('the other recipe', [g.brew('jelly'), g.brew('bun'), g.recipe(0, 'fondue')], [true, false, false]); ev = run(g, 1); ok('needs only star fruit', g.pot.ovens[0].now === 'jelly');
  eq('eaten: glow', [g.ladle('fondue'), g.player.gut.glow, g.pot.pantryN, g.stats['ate.fondue']], [true, 4, 0, 1]); g.debug.skip(600); eq('or packed for the road', [g.ladle('jelly', 'pack'), g.player.pack[0], g.pot.pantry.jelly], [true, { kind: 'food', id: 'jelly' }, 1]); put(g, 900, 1400); run(g, 1); eq('only at the pot', [g.ladle('jelly'), g.brew('fondue'), g.stir()], [false, false, false]);
  // glow
  g = make('moon'); const R = g.animals.filter((a) => a.kind === 'raptor').slice(0, 3); g.animals.length = 0; g.animals.push(...R); R.forEach((a, i) => { a.x = 1500 + i * 60; a.y = 1200; }); g.debug.god(true); g.debug.give('load', 'glow', 2); g.select('glow'); put(g, 1500, 1500, 0, 1); g.zones.push({ uid: 1, kind: 'glow', mine: true, x: 1500, y: 1500, r: POOPS.glow.light.r, t: 0, life: 99, color: 1, slow: 1 });
  let inside = 0; run(g, 900, () => { if (g.time > 3) inside += R.filter((a) => a.state !== 'dazed' && Math.hypot(a.x - 1500, a.y - 1500) < POOPS.glow.light.r - 30).length; }); ok('raptors keep out of the light', inside < 40, inside); g.animals.length = 0; g.poop(); ev = run(g, 90); const z = g.zones.find((q) => q.kind === 'glow' && q.uid !== 1); ok('glow lies and shines', has(ev, 'light') && z && z.life === POOPS.glow.light.secs);
  // raptors, the bronto, the dino suit
  g = make('moon'); let a = only(g, 'raptor', 1500, 1200); put(g, 1500, 1420); ok('a raptor bites or kicks', has(run(g, 600), 'hurt')); g = make('moon'); g.debug.give('suit', 'dino'); g.player.pack[0] = { kind: 'suit', id: 'dino' }; g.player.suit = 'dino'; const B = only(g, 'bronto', 1300, 640); g.debug.fill(); put(g, 1300, 820); run(g, 1); eq('beside the bronto, dressed for it', g.player.prompt, 'ride'); ok('up', g.use()); ev = run(g, 120); ok('over the rocks', has(ev, 'fling') && has(ev, 'land') && Math.hypot(g.player.x - M.over[0], g.player.y - M.over[1]) < 60, [g.player.x, g.player.y]);
  g.player.suit = null; put(g, B.x, B.y + 220); ev = run(g, 60 * 12, () => { put(g, B.x, B.y + 220); }); ok('undressed: it drops one on you', has(ev, 'lob') && has(ev, 'hurt') && g.player.prompt !== 'ride'); g.debug.daze(); eq('nothing dazes it', B.state === 'dazed', false);
  // the witches
  g = still('moon'); g.player.hp = 1; by(g, 'healer'); ok('the Healer', g.player.hp === 3 && has(g.events, 'heal')); g.player.hp = 1; run(g, 60); eq('once a visit', g.player.hp, 1); g.debug.goto('moon'); g.animals.length = 0; by(g, 'healer'); eq('and again on the next', g.player.hp, 3);
  by(g, 'seamstress'); eq('at the Seamstress', [g.player.prompt, g.swap('goose')], ['seamstress', false]); g.player.basket = { 'tuft.raptor': 1 }; g.debug.give('stock', 'tuft.cow', 5); eq('four tufts of anything, from the house too', [g.swap('goose'), g.player.basket['tuft.raptor'], g.kitchen.stock['tuft.cow'], g.player.suits, g.player.pack[0]], [true, 0, 2, ['goose'], { kind: 'suit', id: 'goose' }]);
  // the outhouse, the Driver, home
  g = still('yard'); g.debug.give('load', 'plop', 8); by(g, 'outhouse'); g.use(); eq('the Moon is not on the list yet', g.travel('moon'), false); g.debug.goto('moon'); g.animals.length = 0; by(g, 'outhouse'); g.use(); run(g, 1); ok('used once: home and back', g.travel('yard') && (run(g, 2), g.travel('moon')));
  g = still('moon'); put(g, CREW.driver.at[0] - 60, CREW.driver.at[1]); ev = run(g, 2); ok('the Driver', has(ev, 'friend') && g.crew.driver); g.debug.goto('kitchen'); ok('at home with the others', g.friends.some((f) => f.id === 'driver')); g.debug.rescue('mechanic'); g.debug.goto('yard'); by(g, 'bus'); eq('no gas needed', [g.tank, g.fuel(), g.fly()], [0, false, true]); g.use(); run(g, 1); eq('there', g.area, 'moon');
  g.debug.goto('yard'); by(g, 'bus'); eq('three are missing', g.driveHome(), false); for (const id in CREW) g.debug.rescue(id); g.debug.goto('moon'); by(g, 'bus'); eq('not from the Moon', g.driveHome(), false); g.debug.goto('yard'); by(g, 'bus'); ok('home', g.driveHome()); ev = run(g, 60 * BUS.home + 2); ok('the end', has(ev, 'end') && g.done && g.area === 'yard' && !g.scene); run(g, 60); h = createGame({ save: g.snapshot(), now: g.now }); ok('the save knows', h.done && h.snapshot().v === 4); by(h, 'bus'); ok('it can be seen again', h.driveHome());
  g = make('pasture'); ok('the ~ menu shows it', g.debug.ending() && g.scene.kind === 'home');
  // what to do next, in order
  g = make('yard'); const said = [], next = () => said.push(nextGoal(g).id); next(); g.stats.eaten = 1; next(); g.stats.baked = 1; next(); for (const id of ['cook', 'navigator', 'mechanic', 'doctor']) { g.debug.rescue(id); next(); } g.debug.tank(); next(); g.debug.goto('moon'); next(); g.debug.give('load', 'glow', 1); next(); g.debug.rescue('driver'); next(); g.debug.goto('yard'); next(); g.done = true; next();
  eq('what to do next', said, ['eat', 'bake', 'cook', 'navigator', 'mechanic', 'doctor', 'tank', 'fly', 'glow', 'driver', 'home', 'home', 'free']); ok('one line each', GOALS.every((q) => { const t = typeof q.text === 'function' ? q.text(g) : q.text; return t && t.length < 130; }));
  // a save from before
  g = make('hill'); g.debug.rescue('cook'); g.player.corn = 9; const old = g.snapshot(); old.v = 3; delete old.tank; delete old.done; delete old.pot; delete old.you.gut.glow; delete old.crew.driver; h = createGame({ save: old, now: g.now }); run(h, 60); eq('a version 3 save', [h.area, h.player.corn, h.tank, h.done, h.crew, h.player.gut.glow, h.pot.ovens[0].recipe, sane(h).length], ['hill', 9, 0, false, { cook: true }, 0, 'fondue', 0]);
}

/* ---- knocked out */
{
  const g = make('pasture'); only(g, 'cow', 1500, 1000); g.debug.give('suit', 'goose'); g.player.basket.milk = 2; g.player.corn = 7; g.debug.fill(); g.player.hp = 1; put(g, 1500, 1350);
  const ev = run(g, 60 * 6, () => g.area === 'pasture'); ok('out, then home', has(ev, 'out') && has(ev, 'home') && g.area === 'kitchen');
  eq('hearts full, basket gone, corn and suits kept', [g.player.hp, g.player.basket, g.kitchen.stock.milk, g.player.corn, g.player.suits, g.player.out], [3, {}, undefined, 7, ['goose'], 0]);
  ok('the gut is kept', g.player.gutN > 0);
}

/* ---- the crew, debug, time */
{
  const g = make('kitchen'); run(g, 1); const need = g.kitchen.ovens[0].need; g.debug.rescue('cook'); run(g, 1); ok('the cook helps', Math.abs(g.kitchen.ovens[0].need - need / 1.5) < 1e-9 && g.friends.length === 1); g.debug.unrescue('cook'); eq('and is lost again', g.friends.length, 0);
  g.debug.speed(100); const n = g.kitchen.pantryN; run(g, 60); ok('speed', g.kitchen.pantryN - n >= 7 || g.kitchen.pantryN === 12); g.debug.up('oven', 3); eq('four ovens', g.things.filter((t) => t.kind === 'oven').length, 4); g.debug.up('oven', 0); eq('one oven', g.things.filter((t) => t.kind === 'oven').length, 1);
  ok('state() is plain', JSON.parse(JSON.stringify(g.debug.state())).area === 'kitchen');
  for (const id of [...AREA_IDS, 'crowd']) {
    const q = make(id === 'crowd' ? 'pasture' : id); q.debug.god(true); q.debug.fill(); q.player.x = q.arena.w / 2;
    if (id === 'crowd') while (q.animals.length < 40) { const a = q.animals[q.animals.length % 7]; q.animals.push({ ...a, uid: 5e4 + q.animals.length, x: 400 + (q.animals.length * 377) % 2400, y: 200 + (q.animals.length * 211) % 1600, home: { ...a.home }, to: null }); }
    run(q, 300); const t = performance.now(); run(q, 6000, (_, i) => { if (i % 60 === 0) q.move(Math.cos(i), Math.sin(i)); if (i % 30 === 0) { q.debug.give('load', 'pellet', 1); q.select('pellet'); q.jump(); if (id !== 'kitchen') q.poop(); } });
    const ms = (performance.now() - t) / 6000; console.log(`a step in ${id}: ${ms.toFixed(4)} ms (${q.animals.length} animals)`); ok(`${id}: under 0.5 ms`, ms < 0.5);
  }
}
console.log(`${good} checks passed, ${bad} failed`); process.exitCode = bad ? 1 : 0;
