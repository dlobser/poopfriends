// node dev/game-test.mjs : the rules, checked (CONTRACT.md 3.8)
import { createGame, advance } from '../js/game/index.js';
import { newKitchen, newOven } from '../js/game/kitchen.js';
import { AREAS, AREA_IDS, BEASTS, BLOWN, CROPS, CROP_IDS, FRUIT, GARDEN, GUT, KITCHEN, PLAYER, POOPS, RECIPES, TALK, THINGS, TIPS, UPGRADES } from '../js/core/catalog.js';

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
    const g = make(id); g.debug.god(true); g.debug.calm(true); g.animals.length = 0;
    const ex = e.x + e.w / 2, ey = e.y + e.h / 2, p = g.player; put(g, ex + Math.sign(g.arena.w / 2 - ex) * (e.h > e.w ? 150 : 0), ey + (id === 'yard' && e.to === 'kitchen' ? 130 : e.w > e.h ? Math.sign(g.arena.h / 2 - ey) * 130 : 0));
    const ev = run(g, 300, () => { g.move(ex - p.x, ey - p.y); return g.area === id; });
    ok(`${id} to ${e.to}`, g.area === e.to && has(ev, 'area')); seen.add(g.area);
    g.move(0, 0); run(g, 120); ok(`and stays there`, g.area === e.to && !sane(g).length);
    const back = AREAS[e.to].exits.find((b) => b.to === id); ok(`${e.to} has a way back`, !!back && Math.hypot(back.x + back.w / 2 - p.x, back.y + back.h / 2 - p.y) < 400);
  }
  eq('all areas', seen.size, AREA_IDS.length);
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
  const s = g.snapshot(); s.v = 1; delete s.garden; delete s.heard; delete s.up.garden; s.grown = { 'yard/sprout/1100/1300': g.now + 1e6, 'yard/tree/120/400': g.now + 1e5, 'yard/nest/1700/600': g.now + 5e4 };
  const h = createGame({ save: s, now: g.now }); run(h, 1); const p = h.player;
  eq('what you own is kept', [p.corn, h.up.belly, h.kitchen.ovens.length, h.crew, p.suits, p.pack[0], h.kitchen.pantry.pie, h.kitchen.stock.milk, h.stats.found], [44, 2, 2, { cook: true }, ['cow'], { kind: 'suit', id: 'cow' }, 3, 2, 1]);
  eq('at the start, all ready, the garden empty', [h.area, p.x, p.y, h.things.filter((t) => THINGS[t.kind].regrow || THINGS[t.kind].shake).every((t) => t.state === 2), h.garden.map((b) => b.crop), h.heard, sane(h)], ['yard', ...AREAS.yard.start, true, [null, null, null, null], {}, []]);
  ok('and it is a new one from now on', h.snapshot().v === s.v + 1);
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
