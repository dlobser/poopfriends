// node angrypoop2/dev/game-test.mjs [word ...]: plays real shots through debug.fire and checks what comes of them.
import { createWorld } from '../js/game/index.js';
import { DEVLEVELS } from '../js/game/devlevels.js';
import { ANIMALS, TOILETS, VIEW, SCORE, CRITTERS, SHAPES, GADGETS, WARS, THEME_IDS, THINGS, PHYS, SPRITES } from '../js/core/catalog.js';
import { LEVELS, warsMap } from '../js/levels/index.js';
import { Terrain } from '../js/game/terrain.js';

const words = process.argv.slice(2); let bad = 0, ran = 0;
function test(name, fn) {
  if (words.length && !words.some((w) => name.toLowerCase().includes(w))) return;
  ran++; const notes = [], fails = [], t0 = performance.now(), ok = (c, m) => { if (!c) fails.push(m); }, note = (m) => notes.push(m);
  try { fn(ok, note); } catch (e) { fails.push(e.stack); }
  if (fails.length) bad++; console.log(`${fails.length ? 'FAIL' : ' ok '} ${name}  (${Math.round(performance.now() - t0)} ms)${notes.length ? '\n        ' + notes.join('\n        ') : ''}${fails.map((f) => '\n     !! ' + f).join('')}`);
}
const G = 1000, FRAG_A = -0.1, FRAG_P = 0.55;      // the shot of the 'fragile' test
const lev = (o = {}) => ({ id: 't', name: 't', theme: 'bathroom', W: 3000, H: 1150, ground: [[0, G], [3000, G]], lumps: [], holes: [], sling: { x: 400, y: G - 180 }, queue: ['rabbit', 'rabbit', 'rabbit'], blocks: [], statics: [], toilets: [], critters: [], food: [], gadgets: [], rolls: [2000, 5000, 9000], ...o });
const T = (t, x, o = {}) => ({ t, x, y: G - TOILETS[t].h / 2, face: -1, a: 0, goal: true, lid: false, on: null, hang: null, ...o });
const B = (m, s, x, bottom = G, up = false) => { const d = SHAPES[s], h = up ? d.w : d.h || d.r * 2; return { m, s, x, y: bottom - h / 2, a: up ? Math.PI / 2 : 0 }; };
const tower = (m, x, n, s = 'square') => Array.from({ length: n }, (_, i) => B(m, s, x, G - i * SHAPES[s].h));
const world = (l, o = {}) => createWorld({ level: lev(l), mode: 'solo', players: [{ animal: null }], seed: 3, ...o });
const wait = (w, s) => { for (let i = 0; i < s * 60; i++) w.step(1 / 60); };
const types = (w) => w.debug.log.map((e) => e.type);
const has = (w, t) => w.debug.log.some((e) => e.type === t);
const shoot = (w, a, p, o) => { w.debug.fire(a, p, o); return w.debug.run(26); };
/** The first shot of a sweep that passes. */
function find(w, want, { a0 = -1.45, a1 = 0.1, da = 0.04, p0 = 0.1, p1 = 1, dp = 0.05, opt = {} } = {}) { for (let a = a0; a <= a1; a += da) for (let p = p0; p <= p1 + 1e-9; p += dp) { const r = w.debug.simulate(a, p, opt); if (want(r)) return { a, p, r }; } return null; }

/* ---- the dirt */
test('dirt: outlines, digging, piling up', (ok, note) => {
  const t = Terrain.fromLevel(lev({ holes: [[[1000, 1040], [1400, 1040], [1400, 1100], [1000, 1100]]], lumps: [[[600, 500], [900, 500], [900, 560], [600, 560]]] }));
  ok(Math.abs(t.floor(2000, 0) - G) < 0.3, 'flat ground at ' + t.floor(2000, 0)); ok(Math.abs(t.floor(700, 0) - 500) < 0.5, 'lump'); ok(t.outlines().length === 3, 'outlines ' + t.outlines().length);
  const v = t.version; t.carve(2000, G, 46); ok(Math.abs(t.floor(2000, 0) - G - 46) < 1.5, 'hole depth ' + (t.floor(2000, 0) - G)); ok(t.version > v && t.dirty, 'version / dirty');
  t.add(2300, G, 40); ok(Math.abs(t.floor(2300, 0) - G + 40) < 1.5, 'heap');
  const t0 = performance.now(); for (let i = 0; i < 20; i++) { t.carve(1500 + i * 20, G, 30); t.outlines(); } note(`dig and trace again: ${((performance.now() - t0) / 20).toFixed(2)} ms`);
});

/* ---- toilets */
test('a lob into a toilet: points x bounces, swish, won', (ok, note) => {
  const w = world({ toilets: [T('toilet', 1500)] }), f = find(w, (r) => r.plops.length && r.score === 2500); ok(f, 'no clean shot'); if (!f) return;
  shoot(w, f.a, f.p); const e = w.debug.log.find((q) => q.type === 'plop'); note(`angle ${f.a.toFixed(2)} power ${f.p.toFixed(2)}: ${JSON.stringify(e)}`);
  ok(e && e.swish && e.bounces === 0 && e.points === 2500, 'swish points'); ok(has(w, 'flush') && has(w, 'lid'), 'flush, lid'); ok(w.state.phase === 'won', w.state.phase); ok(w.state.done === false, 'done too soon'); wait(w, 3);
  ok(w.state.done && w.state.stars === 2 && w.state.score[0] === 2500 + 2 * SCORE.spareShooter, `end ${JSON.stringify([w.state.done, w.state.stars, w.state.score])}`);
  const w2 = world({ toilets: [T('squat', 1500)] }), g = find(w2, (r) => r.plops.length && r.score >= 3000, { a0: -1.2 }); ok(g, 'no bounced shot'); if (g) { shoot(w2, g.a, g.p); const q = w2.debug.log.find((z) => z.type === 'plop'); ok(q.points === 1500 * (1 + q.bounces) + (q.swish ? 500 : 0) && q.bounces > 0, 'bounce points ' + JSON.stringify(q)); }
});
for (const t in TOILETS) test(`toilet ${t}: every animal can land in it`, (ok, note) => {
  const out = []; for (const face of [-1, 1]) { const w = world({ toilets: [T(t, 1500, { face })] }); for (const animal of Object.keys(ANIMALS)) { let n = 0, k = 0; for (let a = -1.42; a <= -0.6; a += 0.04) for (let p = 0.2; p <= 1; p += 0.02) { const r = w.debug.simulate(a, p, { animal }); k++; if (r.plops.length) n++; } if (!n && !(t === 'urinal' && face === 1)) ok(false, `${animal} never (face ${face})`); out.push(`${animal}${face > 0 ? '>' : '<'}${(100 * n / k).toFixed(1)}`); } } note('% of lobs that land: ' + out.join(' '));
});
test('nothing climbs back out of a bowl', (ok) => {
  for (const t of ['toilet', 'potty', 'throne']) { const w = world({ toilets: [T(t, 1500)] }), sim = w.debug.sim(); w.debug.skip(); w.launch(-1, 0.1); const m = sim.mouthOf(sim.toilets[0], {}); let n = 0, k = 0;
    for (const id of ['goose', 'rabbit', 'penguin']) for (const v of [300, 900, 1600]) for (const vx of [-500, 0, 500]) { const s2 = world({ toilets: [T(t, 1500)] }), z = s2.debug.sim(); s2.debug.skip(); s2.state.shooter = id; s2.launch(-1, 0.1); const p = z.poos[0]; p.b.x = m.x; p.b.y = m.y + 6; p.b.vx = vx; p.b.vy = v; for (let i = 0; i < 200 && !z.plops.length; i++) z.step(); k++; if (z.plops.length) n++; } ok(n === k, `${t}: ${n} of ${k}`); }
});
test('lid: shut until it is knocked', (ok, note) => {
  const w = world({ toilets: [T('toilet', 1300, { lid: true })], queue: ['wombat', 'rabbit', 'rabbit'] }); const rate = (q) => { let n = 0, k = 0; for (const animal of ['rabbit', 'wombat', 'goose']) for (let a = -1.4; a < 0; a += 0.05) for (let p = 0.1; p <= 1; p += 0.05) { k++; if (q.debug.simulate(a, p, { animal }).plops.length) n++; } return 100 * n / k; };
  const shut = rate(w), open = rate(world({ toilets: [T('toilet', 1300)] })); note(`% of shots that land: shut ${shut.toFixed(1)}, no lid ${open.toFixed(1)}`); ok(shut < open * 0.3, 'the lid hardly matters');
  const f = find(w, () => { const l = w.ghost.toilets[0]; return l.lidOpen; }); ok(f, 'nothing opens it'); if (!f) return; shoot(w, f.a, f.p); ok(has(w, 'lid'), 'no lid event'); ok(w.debug.toilets()[0].lidA === 1, 'not open'); const g = find(w, (r) => r.plops.length); ok(g, 'open, but nothing goes in'); note(`opened by ${f.a.toFixed(2)}, ${f.p.toFixed(2)}`);
});
test('toilets that ride a lift, hang on a rope, hang from a balloon', (ok) => {
  const w = world({ toilets: [T('toilet', 1400, { y: 700 - 95, on: 0 }), T('potty', 1900, { y: 600, hang: { x: 1900, y: 200 } }), T('toilet', 2400, { y: 500 })], gadgets: [{ t: 'mover', x: 1400, y: 714, x2: 1400, y2: 400 }, { t: 'balloon', x: 2400, y: 300, holds: { kind: 'toilet', index: 2 } }] });
  let lo = 1e9, hi = -1e9; for (let i = 0; i < 600; i++) { w.step(1 / 60); const t = w.debug.toilets()[0]; lo = Math.min(lo, t.y); hi = Math.max(hi, t.y); } ok(hi - lo > 300, `lift travel ${hi - lo}`); ok(Math.abs(w.debug.toilets()[1].x - 1900) < 1, 'rope');
  const f = find(w, (r) => r.plops.includes(0)); ok(f, 'riding toilet cannot be hit'); const g = find(w, (r) => r.plops.includes(1)); ok(g, 'hanging toilet cannot be hit'); if (g) { shoot(w, g.a, g.p); ok(w.debug.toilets()[1].used, 'the real shot missed what the tried one hit'); }
  const h = find(w, () => w.ghost.gadgets[1].gone); ok(h, 'balloon cannot be popped'); if (h) { shoot(w, h.a, h.p); wait(w, 1.5); const t = w.debug.toilets()[2]; ok(Math.abs(t.y - (G - 95)) < 1.5, 'dropped toilet stands at ' + t.y); }
});

/* ---- towers */
test('a tower stands still, then falls and breaks', (ok, note) => {
  const bl = [...tower('wood', 1100, 3), ...tower('wood', 1200, 3), B('glass', 'plank', 1150, G - 168), ...[1120, 1180].map((x) => B('soap', 'square', x, G - 192)), B('card', 'plank', 1150, G - 248)];
  const w = world({ blocks: bl, queue: ['wombat', 'wombat'], toilets: [T('toilet', 2500)] }); const was = w.debug.blocks().map((e) => [e.b.x, e.b.y]); wait(w, 6); const drift = Math.max(...w.debug.blocks().map((e, i) => Math.hypot(e.b.x - was[i][0], e.b.y - was[i][1]))); ok(drift < 1, 'drift ' + drift); ok(w.state.score[0] === 0, 'scored by itself');
  shoot(w, -0.12, 0.7); const br = w.debug.log.filter((e) => e.type === 'break').map((e) => e.material); note(`drift ${drift.toFixed(3)}; broke ${br.join(' ')}; score ${w.state.score[0]}; cracked ${w.debug.blocks().filter((e) => !e.gone && e.dmg > 0).length}`); ok(br.length >= 1 && br.length <= 4, 'broke ' + br.length); ok(br.includes('glass'), 'glass'); ok(w.state.score[0] >= 150, 'score');
});
test('materials: what one full-power shot does', (ok, note) => {
  for (const m of ['soap', 'card', 'wood', 'glass', 'tile', 'iron', 'rubber']) { const line = []; for (const animal of Object.keys(ANIMALS)) { const s = m === 'rubber' ? 'plank' : 'square', w = world({ blocks: [B(m, s, 900, G, m === 'rubber')], statics: [{ s: 'crate', x: 988, y: G - 60, a: 0 }] }); w.debug.skip(); const r = w.debug.simulate(0.165, 0.7, { animal }), e = w.ghost.blocks[0]; line.push(`${animal} ${e.gone ? 'BREAK' : Math.round((e.dmg || 0) * 100) + '%'}`); if ((m === 'iron' || m === 'rubber') && e.gone) ok(false, m + ' broke'); if (m === 'glass' && !e.gone && !(e.dmg > 0.5)) ok(false, `glass shrugged off ${animal}`); } note(m + ': ' + line.join(', ')); }
});

/* ---- tricks */
const flat = (animal, o = {}) => { const w = world({ queue: [animal, animal, animal], toilets: [T('toilet', 2900)], ...o }); w.debug.skip(); return w; };
test('trick scatter: six pellets', (ok) => { const w = flat('rabbit'); w.debug.fire(-0.8, 0.5, { trickAt: 0.4 }); let n = 0; for (let i = 0; i < 40; i++) { w.step(1 / 60); n = Math.max(n, w.debug.sim().poos.length); } ok(n === 6, n + ' pieces'); w.debug.run(); });
test('trick brick: straight down, thumps things over', (ok, note) => { const w = flat('wombat', { blocks: [B('card', 'square', 1450), ...tower('soap', 1600, 2)] }); w.debug.fire(-0.8, 0.6, { trickAt: 0.6 }); let vy = 0, x = 0; for (let i = 0; i < 240; i++) { w.step(1 / 60); const p = w.debug.sim().poos[0]; if (p && !p.now) { if (p.b.vy > vy) { vy = p.b.vy; x = p.b.x; } } } ok(vy > 1600, 'fell at ' + vy); w.debug.run(); note(`landed near ${x | 0} at ${vy | 0}`); const r = w.debug.simulate(-0.8, 0.6, { trickAt: 0.6 }); ok(r, ''); });
test('trick jet: dead straight, twice as fast', (ok) => { const w = flat('penguin'); w.debug.fire(-0.5, 0.4); for (let i = 0; i < 18; i++) w.step(1 / 60); const b = () => w.debug.sim().poos[0].b, v0 = Math.hypot(b().vx, b().vy); w.pointer('down', 900, 500, { id: 1 }); const a0 = Math.atan2(b().vy, b().vx), v1 = Math.hypot(b().vx, b().vy); for (let i = 0; i < 20; i++) w.step(1 / 60); ok(v1 > v0 * 1.8, `${v0} -> ${v1}`); ok(Math.abs(Math.atan2(b().vy, b().vx) - a0) < 0.001, 'bends'); });
test('trick hop, coffee gives two', (ok) => { const w = flat('goose'); w.debug.fire(-0.5, 0.5, { food: ['coffee'] }); wait(w, 0.7); const p = w.debug.sim().poos[0]; ok(w.debug.sim().trick(), 'first'); ok(p.b.vy < -800, 'hop ' + p.b.vy); wait(w, 0.5); ok(w.state.trick.ready && w.state.trick.left === 1, 'second ready'); ok(w.debug.sim().trick(), 'second'); ok(!w.debug.sim().trick(), 'a third?'); });
test('trick pie: sticks, then blows everything away', (ok, note) => {
  const w = flat('cow', { blocks: tower('card', 1000, 3) }); w.debug.fire(0.05, 0.6); let stuck = false; for (let i = 0; i < 90 && !stuck; i++) { w.step(1 / 60); const p = w.debug.sim().poos[0]; stuck = p && p.stuck; } ok(stuck, 'never stuck'); wait(w, 0.3); ok(w.debug.sim().trick(), 'no trick while stuck'); w.debug.run(); ok(has(w, 'break') || w.debug.blocks().some((e) => !e.gone && Math.abs(e.b.x - 1000) > 120), 'nothing blown away'); note(`broke ${w.debug.log.filter((e) => e.type === 'break').length}`);
});
test('trick spray: ten lumps', (ok) => { const w = flat('hippo'); w.debug.fire(-0.8, 0.5, { trickAt: 0.5 }); let n = 0; for (let i = 0; i < 50; i++) { w.step(1 / 60); n = Math.max(n, w.debug.sim().poos.length); } ok(n === 11, n + ' pieces'); });
test('trick flap: toward the tap', (ok) => { const w = flat('bird'); w.debug.fire(-0.9, 0.5); wait(w, 0.6); const p = w.debug.sim().poos[0], tx = p.b.x - 400, ty = p.b.y - 100; w.pointer('down', tx, ty, { id: 1 }); let d = 1e9; for (let i = 0; i < 60; i++) { w.step(1 / 60); d = Math.min(d, Math.hypot(p.b.x - tx, p.b.y - ty)); } ok(d < 60, 'missed the spot by ' + d); });
test('trick trumpet: knocks a tower flat', (ok, note) => { const w = flat('elephant', { blocks: tower('wood', 1250, 4) }); const a = w.debug.simulate(-0.2, 0.3), b = w.debug.simulate(-0.2, 0.3, { trickAt: 0.4 }); w.debug.fire(-0.2, 0.3, { trickAt: 0.4 }); w.debug.run(); const down = w.debug.blocks().filter((e) => e.gone || Math.abs(e.b.x - 1250) > 40).length; note(`moved ${down} of 4; damage ${a.damage | 0} without, ${b.damage | 0} with`); ok(down >= 3, 'still standing'); });

/* ---- supercharges */
test('chili: a bomb where it lands', (ok) => { const w = flat('rabbit', { blocks: tower('wood', 1000, 4) }); shoot(w, 0.05, 0.6, { food: ['chili'] }); ok(has(w, 'explode'), 'no bang'); ok(w.debug.log.filter((e) => e.type === 'break').length >= 2, 'broke too little'); });
test('coffee: a third faster', (ok) => { const w = flat('rabbit'); w.debug.fire(-0.8, 0.5, { food: ['coffee'] }); const v = Math.hypot(w.debug.sim().poos[0].b.vx, w.debug.sim().poos[0].b.vy); ok(Math.abs(v / w.debug.speedOf(0.5) - 1.33) < 0.01, 'x' + v / w.debug.speedOf(0.5)); });
test('sprinkles: three', (ok) => { const w = flat('penguin'); w.debug.fire(-0.8, 0.5, { food: ['sprinkles'] }); ok(w.debug.sim().poos.length === 3, ''); });
test('nut: hits like a hammer', (ok, note) => { const w = flat('rabbit', { blocks: tower('tile', 1000, 2) }), a = w.debug.simulate(0.08, 0.6), b = w.debug.simulate(0.08, 0.6, { food: ['nut'] }); note(`${a.damage | 0} -> ${b.damage | 0}`); ok(b.damage > a.damage * 1.6, 'no harder'); });
test('gum: bounces', (ok, note) => { const h = (food) => { const w = flat('rabbit'); w.debug.fire(-1.2, 0.5, { food }); const p = w.debug.sim().poos[0]; let hit = 0, top = 1e9; for (let i = 0; i < 400 && !p.gone; i++) { w.step(1 / 60); if (p.first >= 0) { hit = 1; top = Math.min(top, p.b.y); } } return G - top; }; const a = h([]), b = h(['gum']); note(`first bounce ${a | 0} high, with gum ${b | 0}`); ok(b > a * 2.5, ''); });
test('marshmallow: big and slow to fall', (ok) => { const w = flat('rabbit'); const a = w.debug.simulate(-0.8, 0.3), b = w.debug.simulate(-0.8, 0.3, { food: ['marshmallow'] }); w.debug.fire(-0.8, 0.3, { food: ['marshmallow'] }); ok(w.debug.sim().poos[0].r > 34, 'size'); ok(b.end.x > a.end.x + 150, `${a.end.x} ${b.end.x}`); });
test('magnet: many more shots land', (ok, note) => { const w = world({ toilets: [T('toilet', 1500)] }), n = (food) => { let k = 0; for (let a = -1.3; a < -0.4; a += 0.08) for (let p = 0.2; p <= 1; p += 0.05) if (w.debug.simulate(a, p, { food }).plops.length) k++; return k; }; const a = n([]), b = n(['magnet']); note(`${a} -> ${b} of 204`); ok(b > a * 1.8 && b > 12, 'hardly helps'); });
test('lemon: straight through three', (ok) => { const w = flat('rabbit', { blocks: [900, 1000, 1100, 1200].flatMap((x) => tower('iron', x, 3, 'big')) }); shoot(w, 0, 0.9, { food: ['lemon'] }); const gone = w.debug.blocks().filter((e) => e.gone).length; ok(gone === 3, gone + ' eaten'); });
test('prune: a slick that things slide on', (ok, note) => { const w = flat('rabbit', { blocks: tower('wood', 1100, 4) }); shoot(w, -0.05, 0.4, { food: ['prune'] }); const s = w.debug.blocks().filter((e) => e.slick).length; note(`${s} blocks slick, moved ${w.debug.blocks().filter((e) => e.gone || Math.abs(e.b.x - 1100) > 20).length}`); ok(s > 0 && w.debug.sim().slicks.length === 1, 'no slick'); });
test('nugget: double', (ok) => { const w = world({ toilets: [T('toilet', 1500)] }), f = find(w, (r) => r.score === 2500); shoot(w, f.a, f.p, { food: ['nugget'] }); ok(w.state.score[0] === 5000, w.state.score[0]); });
test('tray: a bubble gives its food, three places, feeding two', (ok) => {
  const w = world({ critters: [{ t: 'bubble', x: 900, y: 600, food: 'gum' }], toilets: [T('toilet', 2900)] }), f = find(w, () => w.ghost.critters[0].gone); ok(f, 'cannot pop it'); shoot(w, f.a, f.p); ok(w.state.held[0].join() === 'gum', 'tray ' + w.state.held[0]); w.debug.skip(); w.debug.give('nut'); w.debug.give('chili'); ok(w.debug.give('coffee') === 3, 'fourth'); ok(w.useFood(1) && w.useFood(0) && !w.useFood(0), 'feeding'); ok(w.state.fed.join() === 'nut,gum' && w.state.held[0].join() === 'chili', JSON.stringify([w.state.fed, w.state.held]));
});

/* ---- creatures and gadgets */
test('every creature can be hit, and scores', (ok, note) => { for (const c in CRITTERS) { const d = CRITTERS[c], ground = d.kind !== 'fly', w = world({ critters: [{ t: c, x: 1000, y: ground ? G - (d.h || d.r * 2) / 2 : 600, x2: c === 'plane' ? 2000 : 1200, y2: ground ? G - (d.h || d.r * 2) / 2 : 600 }], toilets: [T('toilet', 2900)] }); wait(w, c === 'plane' ? 8.9 : 3); w.debug.skip(); const f = find(w, () => w.ghost.critters[0].gone, { da: 0.05 }); ok(f, `${c} cannot be hit`); if (f) { shoot(w, f.a, f.p); const e = w.debug.log.find((q) => q.type === 'critter'); ok(e && e.points === d.points, `${c} ${e && e.points}`); } } });
test('walkers patrol and turn at an edge', (ok) => { const w = world({ critters: [{ t: 'roach', x: 1000, y: 700 - 12, x2: 1600 }], statics: [{ s: 'shelf320', x: 1050, y: 714, a: 0 }] }); let lo = 1e9, hi = 0; for (let i = 0; i < 1200; i++) { w.step(1 / 60); const b = w.debug.critters()[0].b; lo = Math.min(lo, b.x); hi = Math.max(hi, b.x); if (b.y > 720) { ok(false, 'fell off'); break; } } ok(hi > 1150 && lo < 1010, `${lo} ${hi}`); });
test('bouncer sends it back faster', (ok) => { const w = flat('rabbit', { gadgets: [{ t: 'bouncer', x: 1500, y: 700, a: Math.PI / 2 }] }); const f = find(w, () => w.ghost.poos || true, { a0: -0.5, p0: 0.6 }); let best = 0; for (let a = -0.5; a < 0; a += 0.03) { const x = world({ queue: ['rabbit'], gadgets: [{ t: 'bouncer', x: 1500, y: 700, a: Math.PI / 2 }] }); x.debug.fire(a, 0.6); for (let i = 0; i < 120; i++) { x.step(1 / 60); const p = x.debug.sim().poos[0]; if (p && p.touched.length === 1 && p.b.vx < 0) { best = Math.min(best, p.b.vx); } } } ok(best < -1000, 'came back at ' + best); });
test('fan lifts, pipe carries, spinner turns, seesaw tips', (ok, note) => {
  let w; const hang = (gadgets) => { w = flat('cow', { gadgets }); w.debug.fire(-1.5, 0.1); const q = w.debug.sim().poos[0]; let n = 0; while (q.first < 0 && n < 900) { w.step(1 / 60); n++; } return n / 60; }, h0 = hang([]), h1 = hang([{ t: 'fan', x: 440, y: G - 38, a: -Math.PI / 2 }]); note(`in the air ${h0.toFixed(1)} s, over a fan ${h1.toFixed(1)} s`); ok(h1 > h0 * 1.8, 'fan does little');
  w = flat('rabbit', { gadgets: [{ t: 'pipe', x: 1200, y: 700, a: Math.PI, x2: 2000, y2: 500, a2: Math.PI / 2 }] }); const f = find(w, (r) => r.end.x > 1950 && r.end.x < 2050 && w.ghost.shot.main.touched.length > 1 && w.ghost.shot.main.pipeCd > 0); ok(f, 'pipe'); if (f) { shoot(w, f.a, f.p); ok(w.debug.log.filter((e) => e.type === 'pipe').length >= 2, 'pipe events'); }
  w = flat('rabbit', { gadgets: [{ t: 'spinner', x: 1200, y: 600, speed: 2 }, { t: 'seesaw', x: 1700, y: G - 60 }], blocks: [{ m: 'iron', s: 'square', x: 1800, y: G - 60 - 10 - 28, a: 0 }] }); wait(w, 2); const g = w.debug.sim().gadgets; ok(Math.abs(g[0].a - 2 * w.debug.sim().t) < 0.02, 'spinner ' + g[0].a); ok(g[1].b.a > 0.15 && g[1].b.a < 0.5, 'seesaw ' + g[1].b.a);
});
test('beans go off, and set each other off; lever opens its gate', (ok, note) => {
  let w = flat('rabbit', { gadgets: [1000, 1150, 1300].map((x) => ({ t: 'beans', x, y: G - 31 })), blocks: tower('card', 1400, 3) }); const f = find(w, () => w.ghost.gadgets[0].gone); ok(f, 'no bang'); if (f) { shoot(w, f.a, f.p); const n = w.debug.log.filter((e) => e.type === 'explode').length; ok(n === 3, n + ' bangs'); }
  w = flat('rabbit', { gadgets: [{ t: 'lever', x: 900, y: G - 38, gate: 1 }, { t: 'gate', x: 1500, y: G - 90, a: 0 }] }); const h = find(w, () => w.ghost.gadgets[1].on); ok(h, 'lever'); if (h) { shoot(w, h.a, h.p); wait(w, 1); ok(w.debug.sim().gadgets[1].y < G - 250, 'gate at ' + w.debug.sim().gadgets[1].y); }
});
test('a balloon holds a block up, and food', (ok) => { const w = flat('rabbit', { blocks: [{ m: 'iron', s: 'big', x: 1200, y: 600, a: 0 }], food: [{ id: 'gum', x: 1500, y: 620 }], gadgets: [{ t: 'balloon', x: 1200, y: 450, holds: { kind: 'block', index: 0 } }, { t: 'balloon', x: 1500, y: 520, holds: { kind: 'food', index: 0 } }] }); wait(w, 3); ok(Math.abs(w.debug.blocks()[0].b.y - 600) < 4, 'sagged ' + w.debug.blocks()[0].b.y); for (const i of [0, 1]) { const f = find(w, () => w.ghost.gadgets[i].gone && (i || !w.ghost.gadgets[1].gone)); ok(f, 'cannot pop'); if (f) shoot(w, f.a, f.p); } wait(w, 1); ok(w.debug.blocks()[0].b.y > G - 60, 'block did not fall'); const d = w.debug.sim().foods[0]; ok(d.gone || d.y > G - 40, 'food did not fall ' + d.y); });

/* ---- the flow */
test('lost when the queue runs out', (ok) => { const w = world({ toilets: [T('toilet', 2900)], queue: ['rabbit', 'rabbit'] }); shoot(w, -0.5, 0.1); w.debug.skip(); ok(w.state.phase === 'aim' && w.state.shot === 2, w.state.phase); shoot(w, -0.5, 0.1); ok(w.state.phase === 'lost' && w.state.done, w.state.phase); wait(w, 2); });
test('Take Turns: alternates, keeps two scores, flags, names a winner', (ok) => {
  const w = createWorld({ level: lev({ toilets: [T('toilet', 1500), T('squat', 1900)], queue: ['rabbit', 'rabbit'] }), mode: 'turns', players: [{ animal: 'rabbit' }, { animal: 'cow' }], seed: 1 }); const seen = []; w.debug.skip();
  seen.push(w.state.turn); shoot(w, -0.5, 0.1); seen.push(w.state.turn); w.debug.skip(); let f = find(w, (r) => r.plops.includes(0)); shoot(w, f.a, f.p); ok(w.debug.toilets()[0].by === 1, 'flag'); ok(w.state.score[1] >= 2000 && w.state.score[0] === 0, 'scores ' + w.state.score); seen.push(w.state.turn); shoot(w, -0.5, 0.1); seen.push(w.state.turn); w.debug.skip(); f = find(w, (r) => r.plops.includes(1)); shoot(w, f.a, f.p); ok(seen.join('') === '0101', seen.join('')); ok(w.state.phase === 'over' && w.state.winner === 1 && w.state.done, JSON.stringify([w.state.phase, w.state.winner]));
  const d = createWorld({ level: lev({ toilets: [T('toilet', 2900)], queue: ['rabbit'] }), mode: 'turns', players: [{}, {}] }); shoot(d, -0.5, 0.1); shoot(d, -0.5, 0.1); ok(d.state.phase === 'over' && d.state.winner === -1, 'draw');
});
test('pointer: pull, cancel, release, pan, zoom', (ok) => {
  const w = world({ toilets: [T('toilet', 2900)] }); w.debug.skip(); const s = w.sling; w.pointer('down', s.x, s.y, { id: 1 }); ok(w.state.phase === 'pull', w.state.phase); w.pointer('move', s.x - 10, s.y, { id: 1 }); w.pointer('up', s.x - 10, s.y, { id: 1 }); ok(w.state.phase === 'aim', 'short pull should cancel');
  w.pointer('down', s.x, s.y, { id: 1 }); for (let i = 1; i <= 20; i++) { w.pointer('move', s.x - i * 8, s.y + i * 6, { id: 1 }); w.step(1 / 60); } ok(w.fx.dots.n > 10, 'dots ' + w.fx.dots.n); ok(w.figures[0].pose === 'pull' && w.figures[0].pull > 0.6, 'figure'); w.pointer('up', s.x - 160, s.y + 120, { id: 1 }); for (let i = 0; i < 8; i++) w.step(1 / 60); const b = w.debug.sim().poos[0].b; ok(b.vx > 1000 && b.vy < -900, 'flew ' + b.vx + ' ' + b.vy); w.debug.run(); w.debug.skip(); wait(w, 1);
  const c = { ...w.cam }; w.pointer('down', 1500, 500, { id: 1, button: 2 }); w.pointer('move', 1300, 500, { id: 1 }); w.pointer('up', 1300, 500, { id: 1 }); ok(w.cam.x > c.x + 50, 'pan'); w.wheel(400, 1500, 500); ok(w.cam.zoom < c.zoom, 'zoom'); w.wheel(-4000, 1500, 500); w.wheel(-4000, 1500, 500); w.wheel(-4000, 1500, 500); w.wheel(-4000, 1500, 500); ok(w.cam.zoom <= 1.6, 'limit');
});
/* ---- round 2: pull from anywhere, a close camera, an upright sheet */
const sheet = (w, h, f) => { const o = { ...VIEW }; VIEW.w = w; VIEW.h = h; try { return f(); } finally { VIEW.w = o.w; VIEW.h = o.h; } };
/** What main sends for a pointer at (sx, sy) on the sheet. */
const at = (w, kind, sx, sy, o = {}) => { const c = w.cam; w.pointer(kind, c.x + (sx - VIEW.w / 2) / c.zoom, c.y + (sy - VIEW.h / 2) / c.zoom, { id: 1, button: 0, touch: false, px: 0.8, sx, sy, ...o }); };
const box = (w) => { const c = w.cam, a = VIEW.w / 2 / c.zoom, b = VIEW.h / 2 / c.zoom; return { l: c.x - a, r: c.x + a, t: c.y - b, b: c.y + b }; };
const SHEETS = [[1600, 900, 0.8, false], [900, 1950, 0.433, true], [900, 1035, 0.6, true]];
test('pointer: a pull from anywhere is the same pull, whatever the camera does', (ok, note) => {
  for (const [vw, vh, px, touch] of SHEETS) sheet(vw, vh, () => {
    const got = new Set(), o = { px, touch }; let full = 0;
    for (const [fx, fy] of [[0.27, 0.6], [0.95, 0.05], [0.02, 0.97], [0.6, 0.3]]) for (const view of ['', 'pan', 'look']) {
      const w = createWorld({ level: LEVELS[5], seed: 4 }); w.debug.skip(); wait(w, 0.5); if (view === 'pan') { w.pan(1400, -100); wait(w, 0.3); } if (view === 'look') { w.look(); wait(w, 0.4); }
      const x = vw * fx, y = vh * fy; at(w, 'down', x, y, o); ok(w.state.phase === 'pull' && w.pull.len === 0, 'the poo jumped'); w.step(1 / 60); ok(Math.hypot(w.pouch.x - w.sling.x, w.pouch.y - w.sling.y) < 12, 'jumped to the pointer');
      for (let i = 1; i <= 20; i++) { at(w, 'move', x - 6 * i, y + 5 * i, o); w.step(1 / 60); } got.add([w.pull.power, w.pull.angle, w.pull.len].map((v) => v.toFixed(9)).join());
      ok(!w.user && !w.state.look, 'the view is still away'); wait(w, 1.6); const b = box(w); ok(w.sling.x > b.l && w.sling.x < b.r && w.sling.y > b.t && w.sling.y < b.b, `${view}: the sling is not in view during the pull`);
      const p = w.pull, sim = w.debug.simulate(p.angle, p.power); ok(Math.abs(w.debug.pullFor(p.power) - p.len) < 1e-9, 'pullFor'); at(w, 'up', x - 120, y + 100, o); ok(w.state.phase === 'flight', w.state.phase); w.debug.run(26); ok(w.state.score[0] === sim.score, `flew another way: ${w.state.score[0]} for ${sim.score}`);
    }
    ok(got.size === 1, `${vw}x${vh}: ${[...got].join(' | ')}`);
    const w = createWorld({ level: LEVELS[0], seed: 4 }); w.debug.skip(); at(w, 'down', vw / 2, vh / 2, o); for (full = 0; w.pull.power < 1 && full < 900; full++) at(w, 'move', vw / 2 - full, vh / 2, o); note(`${vw}x${vh}: a full pull is ${full - 1} on the sheet, ${Math.round((full - 1) * px)} CSS px; power ${[...got][0].split(',')[0]}`); ok(full <= 302 && full * px >= 75, 'length ' + full);
  });
});
test('pointer: a tap or a second finger is not a shot, and leaves the view alone', (ok) => {
  for (const [vw, vh, px, touch] of SHEETS) sheet(vw, vh, () => {
    const w = createWorld({ level: LEVELS[5], seed: 4 }), o = { px, touch }; w.debug.skip(); wait(w, 1); w.pan(900, 0); wait(w, 1); const c = { ...w.cam }, still = () => Math.hypot(w.cam.x - c.x, w.cam.y - c.y) < 0.01 && w.cam.zoom === c.zoom;
    at(w, 'down', 700, 500, o); w.step(1 / 60); at(w, 'move', 700 - 4 / px, 500, o); w.step(1 / 60); at(w, 'up', 700 - 4 / px, 500, o); ok(w.state.phase === 'aim' && still(), 'a tap');
    at(w, 'down', 700, 500, o); at(w, 'move', 690, 505, o); w.step(1 / 60); ok(w.pull.len < 14, 'main would not cancel'); at(w, 'cancel', 300, 300, o); ok(w.state.phase === 'aim' && !w.pull && still(), 'a second finger'); w.pan(-100, 0); ok(w.cam.x < c.x - 90, 'pan');
    at(w, 'down', 700, 500, o); at(w, 'move', 500, 600, o); ok(w.pull.on && w.pull.len > 14, 'pull'); const x = w.cam.x; w.pan(500, 0); w.wheel(300, 0, 0); w.look(true); ok(w.cam.x === x && !w.user && !w.state.look, 'moved the view in the middle of a pull'); at(w, 'cancel', 0, 0, { id: 1 }); ok(w.state.phase === 'aim', 'cancel');
  });
});
test('camera: close on the sling, the goals out of view; the ground low on an upright sheet', (ok, note) => {
  for (const [vw, vh] of SHEETS) sheet(vw, vh, () => {
    const seen = [], wide = new Set(); let g0 = 9, g1 = 0;
    for (const L of LEVELS) { const w = createWorld({ level: L, seed: 1 }), b0 = box(w), T = L.toilets.filter((t) => t.goal), first = T.filter((t) => t.x > b0.l && t.x < b0.r && t.y > b0.t && t.y < b0.b); ok(first.length > 0, L.id + ': the intro opens on no goal'); let n = 0; for (; w.state.phase === 'intro' && n < 400; n++) w.step(1 / 60); ok(n > 120, 'a short intro'); w.debug.skip(); wait(w, 2.5);
      const b = box(w), u = (w.sling.x - b.l) / (b.r - b.l), g = (w.sling.ground - b.t) / (b.b - b.t); wide.add(Math.round(b.r - b.l)); ok(u > 0.2 && u < 0.4, `${L.id}: sling at ${u}`); ok(b.l >= -0.01 && b.r <= w.W + 0.01, 'sideways'); if (vh < vw) ok(b.b <= w.H + 0.01, 'below the level'); else { g0 = Math.min(g0, g); g1 = Math.max(g1, g); ok(g > 0.62 && g < 0.78, `${L.id}: ground at ${g.toFixed(2)}`); }
      ok(w.sling.y - b.t > 250 && b.b - w.sling.y > 190, L.id + ': no room around the sling'); for (const t of T) if (t.x - TOILETS[t.t].w / 2 < b.r - 20) seen.push(L.id + ' ' + t.x);
      w.look(); wait(w, 2); const o = box(w); ok(w.state.look && o.l <= 10 && o.r >= w.W - 10 && o.t <= 5 && o.b >= w.H - 5, `${L.id}: overview ${JSON.stringify(o)}`); w.key('KeyV', true); wait(w, 2); ok(!w.state.look && Math.abs(w.cam.x - (b.l + b.r) / 2) < 3, 'back from the overview'); }
    note(`${vw}x${vh}: ${[...wide].join()} units across${vh > vw ? `, ground at ${g0.toFixed(2)} to ${g1.toFixed(2)}` : ''}; goals near enough to be in view: ${seen.join(', ') || 'none'}`); ok(seen.length <= 4, 'too many goals in view');
  });
});
test('camera: goes with the poo, into the toilet and back; a view moved by hand stays', (ok, note) => {
  for (const [vw, vh] of SHEETS) sheet(vw, vh, () => {
    let out = 0, n = 0, plops = 0; for (const L of LEVELS.slice(0, 12)) { const w = createWorld({ level: L, seed: 2 }); w.debug.skip(); wait(w, 2); const f = find(w, (r) => r.plops.length, { da: 0.08, dp: 0.07 }) || { a: -0.8, p: 0.8 }; w.debug.fire(f.a, f.p); w.look(false); for (let i = 0; i < 1500 && w.state.phase !== 'walk' && w.state.phase !== 'won' && w.state.phase !== 'lost'; i++) { w.step(1 / 60); const p = w.sim.shot && w.sim.shot.main, b = box(w); if (w.events.some((e) => e.type === 'plop')) { plops++; const e = w.events.find((q) => q.type === 'plop'); ok(e.x > b.l && e.x < b.r && e.y > b.t && e.y < b.b, L.id + ': the plop is out of view'); } if (p && !p.gone && !p.hidden && p.b.y > -600 && p.b.x > 0 && p.b.x < w.W) { n++; if (p.b.x < b.l || p.b.x > b.r || p.b.y < b.t || p.b.y > b.b) out++; } } }
    note(`${vw}x${vh}: ${plops} plops, the poo out of view ${(100 * out / n).toFixed(2)}% of ${n} frames`); ok(out / n < 0.01, 'lost sight of it');
    const w = createWorld({ level: LEVELS[5], seed: 2 }); w.debug.skip(); wait(w, 1); at(w, 'down', 600, 400, { button: 2 }); at(w, 'move', 200, 400, { button: 2 }); at(w, 'up', 200, 400, { button: 2 }); const x = w.cam.x; ok(w.state.phase === 'aim' && x > 1000, 'right drag'); wait(w, 3); ok(Math.abs(w.cam.x - x) < 0.01, 'slid back'); w.debug.fire(-0.8, 0.5); ok(!w.user, 'a shot takes the view back');
    w.debug.run(); w.debug.skip(); wait(w, 2); const s = box(w); ok(w.sling.x > s.l && w.sling.x < s.r, 'not back at the sling');
  });
});
test('mark: where the last shot was pulled to; the poo put there again is the same shot', (ok, note) => {
  const shown = (w) => w.fx.bands.filter((b) => b.under), A = lev({ W: 3400, toilets: [T('toilet', 3200)] }), mk = (level, mode = 'solo') => createWorld({ level, mode, seed: 3, players: [{ animal: null }, { animal: null }] });
  const pull = (w, dx, dy, up = true) => { at(w, 'down', 900, 300); for (let i = 1; i <= 10; i++) { at(w, 'move', 900 + dx * i / 10, 300 + dy * i / 10); w.step(1 / 60); } const p = { ...w.pull }; if (up) at(w, 'up', 900 + dx, 300 + dy); return p; };
  const w = mk(A); ok(!w.mark && !shown(w).length, 'a mark in the intro'); w.debug.skip(); wait(w, 0.2); ok(!w.mark && !shown(w).length, 'a mark before the first shot');
  at(w, 'down', 900, 300); at(w, 'up', 902, 300); ok(!w.mark, 'a tap marks'); const p = pull(w, -120, 80), m = w.mark; ok(m && Math.abs(m.x - w.sling.x - p.dx) < 1e-9 && Math.abs(m.y - w.sling.y - p.dy) < 1e-9, 'not where it was let go'); w.step(1 / 60); ok(!shown(w).length, 'shown in flight'); w.debug.run(); ok(!shown(w).length, 'shown while he walks'); w.debug.skip(); w.step(1 / 60); const c = shown(w); ok(c.length === 4 && c.every((b) => b.al < 0.5 && b.layer === 2 && Math.abs((b.x0 + b.x1) / 2 - m.x) < 1e-6 && Math.abs((b.y0 + b.y1) / 2 - m.y) < 1e-6), 'the cross');
  const again = pull(w, -120, 80, false); wait(w, 0.5); ok(Math.hypot(w.pouch.x - m.x, w.pouch.y - m.y) < 0.5, 'the poo does not lie on the cross'); ok(again.power === p.power && again.angle === p.angle && shown(w).length === 4, 'another shot'); at(w, 'move', 800, 300); at(w, 'up', 800, 300); ok(Math.abs(w.mark.y - w.sling.y) < 1e-9, 'only the last one');
  const r = mk(A); ok(r.mark && r.mark.x === w.mark.x && !shown(r).length, 'lost by a retry'); ok(!mk(lev()).mark && !mk(A, 'turns').mark, 'kept on another level');
  const t = mk(A, 'turns'); t.debug.skip(); pull(t, -120, 80); const m0 = t.mark; t.debug.run(); t.debug.skip(); ok(t.state.turn === 1 && !t.mark, 'the other one has it too'); pull(t, -60, 90); ok(t.mark.x !== m0.x, 'his own'); t.debug.run(); t.debug.skip(); ok(t.state.turn === 0 && t.mark.x === m0.x && t.mark.y === m0.y, 'his was lost');
});
test('camera: the sheet turns in the middle of everything', (ok) => {
  const w = createWorld({ level: LEVELS[5], seed: 2 }), turn = (vw, vh) => { VIEW.w = vw; VIEW.h = vh; w.resize(); w.step(1 / 60); const b = box(w); ok(b.l >= -0.1 && b.r <= w.W + 0.1 && isFinite(b.t), `${w.state.phase} ${JSON.stringify(b)}`); };
  sheet(1600, 900, () => { turn(900, 1950); wait(w, 1); turn(1600, 900); w.debug.skip(); at(w, 'down', 500, 500); at(w, 'move', 400, 500); turn(900, 1950); ok(w.state.phase === 'aim' && !w.pull, 'pull goes on'); const s = box(w); ok(Math.abs((w.sling.ground - s.t) / (s.b - s.t) - 0.7) < 0.03, 'not at the sling at once'); w.look(); turn(1600, 900); ok(w.state.look && w.cam.zoom === w.minZoom(), 'overview'); w.debug.fire(-0.8, 0.6); wait(w, 0.5); turn(900, 1950); w.debug.run(); turn(1600, 900); });
});
test('a tried shot leaves no trace, and the real one comes out the same', (ok, note) => {
  const w = createWorld({ level: DEVLEVELS[0], seed: 5 }); wait(w, 5); const pic = () => JSON.stringify([w.debug.bodies().map((b) => [b.x, b.y, b.a, b.vx, b.vy, b.av, b.asleep]), w.state, w.sim.t, w.sim.rng.s]); let n = 0;
  for (const [a, p, o] of [[-0.1, 0.8, {}], [-0.9, 0.5, { trickAt: 0.7 }], [0.02, 0.9, { food: ['chili'] }], [-1.2, 0.6, {}]]) { w.debug.skip(); const was = pic(), r = w.debug.simulate(a, p, o); ok(pic() === was, 'the world changed'); const s0 = w.state.score[0], again = w.debug.simulate(a, p, o); ok(JSON.stringify(again) === JSON.stringify(r), 'two tries differ'); shoot(w, a, p, o); const got = w.state.score[0] - s0; if (w.state.phase !== 'won') ok(got === r.score, `tried ${r.score}, got ${got}`); n++; if (w.state.phase === 'won' || w.state.phase === 'lost') break; } note(n + ' shots compared');
});
test('the same shots twice: the same world to the last bit', (ok) => { const play = () => { const w = createWorld({ level: DEVLEVELS[0], seed: 9 }); shoot(w, -0.12, 0.8); shoot(w, 0, 0.9, { trickAt: 0.3 }); wait(w, 1); return JSON.stringify([w.debug.bodies().map((b) => [b.x, b.y, b.a]), w.state.score]); }; ok(play() === play(), 'they differ'); });
test('draw list, fx and figures are sane all through a level', (ok, note) => {
  const w = createWorld({ level: DEVLEVELS[0], seed: 2 }); let most = 0, parts = 0; const poses = new Set(); const look = () => { for (let i = 0; i < w.itemN; i++) { const t = w.items[i]; if (!t.s || !isFinite(t.x + t.y + t.a + t.k + t.al + t.dmg + t.glow) || (i && t.layer < w.items[i - 1].layer)) { ok(false, 'bad item ' + JSON.stringify(t)); return; } } for (let i = 0; i < w.fx.partN; i++) if (!isFinite(w.fx.parts[i].x + w.fx.parts[i].al)) ok(false, 'bad particle'); for (const f of w.figures) poses.add(f.pose); most = Math.max(most, w.itemN); parts = Math.max(parts, w.fx.partN); };
  for (let k = 0; k < 4 && w.state.phase !== 'lost'; k++) { for (let i = 0; i < 400 && w.state.phase !== 'aim'; i++) { w.step(1 / 60); look(); } w.debug.fire(-0.1 - k * 0.1, 0.8, { trickAt: 0.5, food: ['chili'] }); for (let i = 0; i < 900 && (w.state.phase === 'flight' || w.state.phase === 'settle'); i++) { w.step(1 / 60); look(); } } note(`${most} items, ${parts} particles, poses ${[...poses].join(' ')}`);
});

/* ---- what a bounce is */
test('bounces: scenery counts, once each; loose blocks, creatures and the toilet itself do not', (ok, note) => {
  const at = (o) => { const w = world({ toilets: [T('squat', 1500)], ...o }); w.debug.skip(); w.debug.fire(-1.2, 0); const p = w.sim.poos[0], b = p.b; return { w, p, b }; };
  const drop = (o, x, y, vx, vy) => { const { w, b } = at(o); b.x = x; b.y = y; b.vx = vx; b.vy = vy; w.debug.run(); const e = w.debug.log.find((q) => q.type === 'plop'); return e ? e.bounces : -1; };
  const over = { statics: [{ s: 'crate', x: 1500, y: 700, a: 0 }] }, count = (o, kinds) => { const { w, p } = at(o); const c = { nx: 0, ny: 1, x: 0, y: 0, began: false, speed: 0, impulse: 0 }; for (const k of kinds(w)) w.sim.pooHits(p, k, c, 1); w.sim.plop(w.sim.toilets[0], p); return w.sim.fx.events.filter((e) => e.type === 'plop').pop().bounces; };
  ok(drop({}, 1500, 700, 0, 300) === 0, 'straight in'); const all = { blocks: [B('soap', 'square', 900)], critters: [{ t: 'duck', x: 1100, y: G - 26 }], statics: over.statics, toilets: [T('squat', 1500), T('toilet', 2500)], gadgets: [{ t: 'bouncer', x: 2000, y: 500 }, { t: 'beans', x: 2200, y: G - 31 }] };
  const n = count(all, (w) => [w.sim.blocks[0], w.sim.critters[0], w.sim.gadgets[1], w.sim.toilets[0]]), m = count(all, (w) => [w.sim.statics[0], w.sim.statics[0], w.sim.gadgets[0], w.sim.toilets[1], w.sim.toilets[0]]); note(`loose things ${n}, scenery ${m}`); ok(n === 0, 'loose things counted'); ok(m === 3, 'scenery ' + m);
});

/* ---- fragile things: a first hit cracks and topples, a second breaks */
test('fragile: a stand of soap loses one or two pieces to a direct hit, wood wants a second, tile only moves', (ok, note) => {
  // (a stand built here: it used to borrow a campaign level, which the campaign has since replaced)
  const stand = () => world({ blocks: [...tower('soap', 950, 3), ...tower('soap', 1070, 3), ...tower('soap', 1190, 3), B('soap', 'plank', 1010, G - 168), B('soap', 'plank', 1130, G - 168)], queue: ['wombat', 'wombat'], toilets: [T('toilet', 2900)] });
  let best = null; for (const a of (process.env.FRAGILE ? [-0.9, -0.7, -0.5, -0.3, -0.1, 0.1] : [FRAG_A])) for (const p of (process.env.FRAGILE ? [0.45, 0.55, 0.65, 0.75] : [FRAG_P])) { const w = stand(); w.debug.skip(); const r = w.debug.simulate(a, p, { animal: 'wombat' }); let n = 0, moved = 0; w.ghost.blocks.forEach((e, i) => { const b = w.sim.blocks[i].b; if (e.gone) n++; else if (Math.hypot(e.b.x - b.x, e.b.y - b.y) > 30) moved++; }); note(`a stand of soap, wombat, ${a} at ${p}: broke ${n}, threw ${moved}, damage ${r.damage.toFixed(1)}`); best = { n, moved }; }
  ok(best.n >= 1 && best.n <= 2, `broke ${best.n}`); ok(best.moved >= 3, `threw ${best.moved}`);
  for (const [m, lo, hi] of [['soap', 1, 3], ['wood', 0, 0], ['tile', 0, 0]]) for (const animal of ['rabbit', 'elephant']) { const v = world({ blocks: [...tower(m, 950, 2), ...tower(m, 1070, 2), B(m, 'plank', 1010, G - 112)], queue: [animal, animal, animal], toilets: [T('toilet', 2900)] }); v.debug.skip(); const c = []; for (let k = 0; k < 2; k++) { shoot(v, 0, 0.7); c.push(v.debug.blocks().filter((e) => e.gone).length); } note(`${m}, ${animal}: gone after one hit ${c[0]}, after two ${c[1]}`); ok(c[0] >= lo && c[0] <= hi, `${m} ${animal}: ${c[0]} at the first hit`); }
});

/* ---- Poo Wars */
// player 1 begins unless `toss`: then the seed decides, as in the game
const duel = (seed = 1, a = 'rabbit', b = 'cow', o = {}) => { const w = createWorld({ level: warsMap(seed, o.theme), mode: 'wars', seed, players: [{ animal: a, name: 'a', cpu: 0, ...(o.cpu ? { cpu: o.cpu[0] } : {}) }, { animal: b, name: 'b', cpu: 0, ...(o.cpu ? { cpu: o.cpu[1] } : {}) }] }); if (!o.toss) w.starts(0); return w; };
const until = (w, f, n = 3000) => { const log = []; for (let i = 0; i < n && !f(); i++) { w.step(1 / 60); for (const e of w.events) log.push({ ...e }); } return log; };
const calm = (w) => { w.sim.wind = 0; };
const hitter = (w, want = 25) => { const f = w.sling.face, foe = 1 - w.state.turn; let best = null; for (let a = 0.5; a <= 1.3 && !(best && best.d >= 30); a += 0.12) for (let p = 0.4; p <= 1; p += 0.03) { const ang = f > 0 ? -a : a - Math.PI, r = w.debug.simulate(ang, p, { quick: true }); if (r.damage[1 - foe] === 0 && r.damage[foe] >= want && (!best || r.damage[foe] > best.d)) best = { a: ang, p, d: r.damage[foe] }; } return best; };
/** Pull and let go with the finger. */
const fling = (w, a, p, log = []) => { const s = w.sling, L = 20 + 170 * p; w.pointer('down', s.x, s.y, { id: 1, touch: true }); for (let i = 1; i <= 12; i++) { w.pointer('move', s.x - Math.cos(a) * L * i / 12, s.y - Math.sin(a) * L * i / 12, { id: 1 }); w.step(1 / 60); for (const e of w.events) log.push({ ...e }); } w.pointer('up', s.x - Math.cos(a) * L, s.y - Math.sin(a) * L, { id: 1 }); return log; };
const ready = (w) => until(w, () => w.state.phase === 'aim' || w.state.phase === 'cards' || w.state.done);

test('wars: a whole match by hand: shuffle, pull, hurt, crater, cards, rounds, a winner', (ok, note) => {
  const w = duel(5, 'rabbit', 'cow'), st = w.state, seen = {}, look = (l) => { for (const e of l) seen[e.type] = (seen[e.type] || 0) + 1; return l; }; look(ready(w)); ok(st.phase === 'aim' && st.turn === 0, st.phase); ok(w.figures.length === 2 && w.figures[0].player === 0 && w.figures[1].player === 1, 'two figures'); ok(st.walkLeft === WARS.walk && st.shooter === 'rabbit', 'turn state');
  const x0 = w.figures[0].x, s0 = w.sling.x; w.key('KeyD', true); look(until(w, () => false, 30)); w.key('KeyD', false); look(until(w, () => false, 15)); const d = w.figures[0].x - x0; ok(d > 30 && d < 130, `shuffled ${d}`); ok(Math.abs(w.sling.x - s0 - d) < 13, 'the sling stayed behind'); ok(Math.abs(WARS.walk - st.walkLeft - d) < 12, `walkLeft ${st.walkLeft} after ${d}`);
  w.key('KeyA', true); look(until(w, () => false, 240)); w.key('KeyA', false); ok(st.walkLeft === 0, 'walked further than allowed: ' + st.walkLeft); const x1 = w.figures[0].x; until(w, () => false, 10); w.key('KeyD', true); until(w, () => false, 30); w.key('KeyD', false); ok(Math.abs(w.figures[0].x - x1) < 12, 'still walks');
  let first = null, cards = 0, waited = false, shots = 0;
  for (let k = 0; k < 60 && !st.done; k++) {
    look(ready(w)); if (st.done) break;
    if (st.phase === 'cards') { ok(st.cards.length === 3 && new Set(st.cards).size === 3, 'cards ' + st.cards); const id = st.cards[1], p = st.turn; until(w, () => false, 60); waited = st.phase === 'cards'; ok(w.pickCard(7) === false, 'took card 7'); ok(w.pickCard(1) === true && w.sim.perks[p][id] >= 1, 'card not kept'); look([...w.events]); cards++; continue; }
    calm(w); const h = hitter(w, 6), me = st.turn, hp = st.hp.slice(), v = w.terrain.version, round = st.round; if (!h) { fling(w, w.sling.face > 0 ? -0.8 : 0.8 - Math.PI, 0.6); look(until(w, () => st.turn !== me || st.done || st.round !== round)); continue; }
    look(fling(w, h.a, h.p)); shots++; const l = look(until(w, () => st.phase !== 'flight' && st.phase !== 'settle')); if (!first) { first = l; const e = l.find((q) => q.type === 'hurt'); ok(e && e.player === 1 - me && st.hp[1 - me] === hp[1 - me] - e.damage, `hurt ${JSON.stringify(e)} hp ${st.hp}`); ok(l.some((q) => q.type === 'crater' && q.radius > 20) && w.terrain.version > v, 'no crater'); }
  }
  note(`${shots} shots; ${cards} cards; rounds ${st.rounds.join(':')}; events ${JSON.stringify(seen)}`); ok(waited, 'the cards did not wait'); ok(st.phase === 'over' && st.done && Math.max(...st.rounds) === 2 && st.winner === (st.rounds[0] > st.rounds[1] ? 0 : 1), `end ${st.phase} ${st.rounds} ${st.winner}`); ok(cards >= 2, 'too few cards');
  for (const t of ['turn', 'wind', 'fire', 'hurt', 'crater', 'levelup', 'card', 'roundover', 'newround', 'over', 'walk', 'load', 'stretch']) ok(seen[t], 'no event ' + t); ok(seen.roundover === seen.newround + 1, 'newround');
});
test('wars: the seed tosses for the first shot, the loser of a round begins the next', (ok, note) => {
  const c = [0, 0]; for (let s = 1; s <= 48; s++) { const w = duel(s, 'rabbit', 'cow', { toss: true }), t = w.state.turn; c[t]++; ok(duel(s, 'rabbit', 'cow', { toss: true }).state.turn === t, `seed ${s} tossed twice`); ok(w.sling === w.slings[t] && w.sling.face === (t ? -1 : 1), 'sling'); const l = ready(w), e = l.find((q) => q.type === 'turn'); ok(e && e.player === t && w.state.turn === t && w.state.shooter === w.animals[t], `seed ${s}: ${t} was to begin`); if (s > 6) continue; const lost = s & 1; w.sim.men[lost].hp = 0; until(w, () => w.state.round === 2); ok(w.state.turn === lost, 'the loser does not begin'); }
  note(`first shots over 48 seeds ${c.join(':')}`); ok(Math.min(...c) >= 15, 'a loaded coin ' + c);
});
test('wars: a new round fills the dirt in again and keeps what was learned', (ok) => {
  const w = duel(3), st = w.state; ready(w); const was = w.terrain.data.slice(); calm(w); w.debug.fire(-0.8, 0.5); w.debug.run(); ready(w); let n = 0; w.terrain.data.forEach((v, i) => { if (v !== was[i]) n++; }); ok(n > 20, 'nothing dug'); w.sim.perks[0].nut = 2; w.sim.xp[0] = 77; w.sim.men[1].hp = 0; const l = until(w, () => st.round === 2); ok(l.some((e) => e.type === 'roundover' && e.winner === 0), 'roundover'); n = 0; w.terrain.data.forEach((v, i) => { if (v !== was[i]) n++; });
  ok(n === 0, n + ' cells differ'); ok(st.hp[0] === 100 && st.hp[1] === 100 && st.perks[0].nut === 2 && st.xp[0] >= 77 && st.rounds[0] === 1 && st.turn === 1, JSON.stringify([st.hp, st.perks, st.xp, st.rounds, st.turn]));
});
test('wars: wind pushes the poo, and only as far as the state says', (ok, note) => {
  const w = duel(1); ready(w); const at = (v) => { w.sim.wind = v; return w.debug.simulate(-1.3, 0.35, { quick: true }).end.x; }, a = at(-WARS.windMax), b = at(0), c = at(WARS.windMax); note(`lands at ${[a, b, c].map(Math.round).join(', ')}`); ok(a < b - 40 && c > b + 40, 'no effect');
  const seen = new Set(); let worst = 0; for (let s = 1; s < 12; s++) { const v = duel(s); ready(v); seen.add(v.state.wind); worst = Math.max(worst, Math.abs(v.state.wind)); } ok(seen.size > 8 && worst <= WARS.windMax, [...seen].join());
});
test('wars: the dots are the path: pulled by pointer, in wind, the poo flies along them', (ok, note) => {
  let worst = 0, where = '', n = 0, windy = 0; const perks = [{}, { coffee: 2 }, { marshmallow: 2, sprinkles: 1 }, { magnet: 3 }, { nut: 1, gum: 1 }, { sprinkles: 3 }];
  for (let s = 1; s <= 12; s++) for (const [a, p] of [[0.5, 1], [0.8, 0.65], [1.1, 0.5], [1.4, 0.8]]) for (const turn of [0, 1]) {
    const w = duel(s, Object.keys(ANIMALS)[s % 8], 'penguin'); ready(w); if (turn) { w.debug.fire(-1.5, 0.05); w.debug.run(); ready(w); } if (w.state.turn !== turn) continue; w.sim.perks[turn] = { ...perks[s % 6] }; windy = Math.max(windy, Math.abs(w.state.wind));
    const ang = turn ? a - Math.PI : -a, S = w.sling, L = w.debug.pullFor(p), sx = S.x, sy = S.y; w.pointer('down', sx, sy, { id: 1 }); for (let i = 1; i <= 8; i++) { w.pointer('move', sx - Math.cos(ang) * L * i / 8, sy - Math.sin(ang) * L * i / 8, { id: 1 }); w.step(1 / 60); w.step(1 / 60); }
    const D = w.fx.dots, dots = []; for (let i = 0; i < D.n; i++) dots.push([D.xy[i * 2], D.xy[i * 2 + 1]]); ok(Math.abs(w.pull.power - p) < 1e-6, `power ${w.pull.power} for ${p}`); w.pointer('up', sx - Math.cos(ang) * L, sy - Math.sin(ang) * L, { id: 1 });
    const path = [[sx, sy]]; let free = true; for (let i = 0; i < 65 && free; i++) { w.step(1 / 60); const q = w.sim.shot && w.sim.shot.main; if (!q) continue; if (q.gone || q.first >= 0 || w.events.some((e) => e.type === 'critter')) free = false; else path.push([q.b.x, q.b.y]); }
    for (const [x, y] of dots) { let d = 1e9; for (let i = 1; i < path.length; i++) { const [x0, y0] = path[i - 1], ex = path[i][0] - x0, ey = path[i][1] - y0, u = Math.max(0, Math.min(1, ((x - x0) * ex + (y - y0) * ey) / (ex * ex + ey * ey || 1))); d = Math.min(d, Math.hypot(x - x0 - ex * u, y - y0 - ey * u)); } const e = path[path.length - 1]; if (!free && Math.hypot(x - sx, y - sy) > Math.hypot(e[0] - sx, e[1] - sy) - 60) continue; if (d > worst) { worst = d; where = `map ${s} player ${turn + 1} angle ${ang.toFixed(2)} power ${p}`; } n++; }
  }
  note(`${n} dots, wind up to ${windy}: furthest from the real path ${worst.toFixed(3)} units (${where})`); ok(n > 1000 && worst < 1.5, 'the dots lie');
});
test('wars: both players are in view while somebody aims, with sky above', (ok, note) => {
  let least = 1e9, zoom = 9; for (let s = 1; s <= 24; s++) { const w = duel(s, 'elephant', 'elephant'); for (let k = 0; k < 2; k++) { ready(w); until(w, () => false, 150); const c = w.cam, hw = 800 / c.zoom, hh = 450 / c.zoom; zoom = Math.min(zoom, c.zoom); for (const m of w.sim.men) { const side = Math.min(m.x - c.x + hw, c.x + hw - m.x), up = m.y - 190 - (c.y - hh), down = c.y + hh - m.y; least = Math.min(least, side); ok(side > 150 && up > 150 && down > 60, `map ${s} turn ${k}: ${[side, up, down].map(Math.round)}`); } w.debug.fire(k ? 1.5 - Math.PI : -1.5, 0.05); w.debug.run(); } } note(`nearest to an edge ${Math.round(least)}, smallest zoom ${zoom.toFixed(2)}`);
});
test('wars: upright, close on whoever aims, on his side of the sheet', (ok, note) => {
  sheet(900, 1950, () => { let g0 = 9, g1 = 0; for (let s = 1; s <= 12; s++) { const w = duel(s); for (let k = 0; k < 2; k++) { ready(w); wait(w, 2.5); const b = box(w), t = w.state.turn, u = (w.sling.x - b.l) / (b.r - b.l), g = (w.sling.ground - b.t) / (b.b - b.t), f = t ? 1 - u : u; g0 = Math.min(g0, g); g1 = Math.max(g1, g); ok(f > 0.2 && f < 0.45 && g > 0.6 && g < 0.8, `map ${s} player ${t}: ${f} ${g}`); at(w, 'down', 450, 900, { touch: true, px: 0.43 }); const d = t ? 1 : -1; for (let i = 1; i <= 10; i++) { at(w, 'move', 450 + d * 12 * i, 900 + 18 * i, { touch: true, px: 0.43 }); w.step(1 / 60); } ok(w.pull.power > 0.7 && Math.cos(w.pull.angle) * d < 0, 'pull'); at(w, 'up', 450 + d * 120, 1080, { touch: true, px: 0.43 }); w.debug.run(); } } note(`ground at ${g0.toFixed(2)} to ${g1.toFixed(2)}`); });
});
test('wars: the mark is his own, goes with his sling, and the computer has none', (ok) => {
  const go = (w, dx, dy) => { at(w, 'down', 800, 300); for (let i = 1; i <= 8; i++) { at(w, 'move', 800 + dx * i / 8, 300 + dy * i / 8); w.step(1 / 60); } at(w, 'up', 800 + dx, 300 + dy); w.debug.run(); ready(w); }, cross = (w) => w.fx.bands.filter((b) => b.under).length;
  const w = duel(3); ready(w); calm(w); go(w, -20, 60); ok(w.state.turn === 1 && !w.mark && !cross(w), 'a mark for the other'); go(w, 20, 80); w.step(1 / 60); ok(w.state.turn === 0 && w.mark && cross(w) === 4, 'none for the first'); const a = w.mark, x = w.sling.x; w.key('KeyA', true); wait(w, 0.4); w.key('KeyA', false); ok(Math.abs(w.sling.x - x) > 5 && Math.abs(w.mark.x - a.x - (w.sling.x - x)) < 1e-6, 'left behind'); go(w, -20, 60); ok(w.mark.x > w.sling.x, 'the second one\'s'); ok(!duel(3).mark, 'kept in a new match');
  const c = duel(3, 'rabbit', 'cow', { cpu: [0, 2] }); ready(c); calm(c); go(c, -20, 60); let n = 0; for (; n < 2000 && c.state.turn === 1; n++) { c.step(1 / 60); if (c.mark && c.state.turn === 1 || c.state.turn === 1 && cross(c)) { ok(false, 'the computer has a mark'); break; } } ready(c); c.step(1 / 60); ok(c.state.done || c.state.turn === 0 && c.mark, 'mine is gone');
});
test('wars: every card does what it says, more at each level', (ok, note) => {
  // on flat dirt, no wind: the same shot with a supercharge at 0, 1, 2 and 3
  const L = { ...lev(), W: 3200, H: 1700, sling: null, spawns: [{ x: 500, y: G }, { x: 2300, y: G }] }, mk = (id, k) => { const w = createWorld({ level: L, mode: 'wars', seed: 2, players: [{ animal: 'penguin', cpu: 0 }, { animal: 'rabbit', cpu: 0 }] }); w.starts(0); ready(w); calm(w); if (k) w.sim.perks[0][id] = k; return w; };
  const table = (id, f) => { const v = [0, 1, 2, 3].map((k) => f(mk(id, k), k)); note(`${id}: ${v.map((q) => +(+q).toFixed(2)).join(', ')}`); return v; }, up = (v, id) => ok(v[0] < v[1] && v[1] < v[2] && v[2] < v[3], id + ' ' + v.join());
  const dug = (w, a = -0.8, p = 0.4) => { const was = w.terrain.data.slice(); w.debug.fire(a, p); w.debug.run(); let n = 0, deep = 0; w.terrain.data.forEach((q, i) => { if (was[i] >= 128 && q < 128) { n++; deep = Math.max(deep, (Math.floor(i / w.terrain.w) + 1) * 6 - G); } }); return { n, deep, log: w.debug.log }; };
  up(table('chili', (w) => dug(w).n), 'chili'); up(table('coffee', (w) => w.debug.simulate(-0.8, 0.4, { quick: true }).end.x), 'coffee'); const n = table('sprinkles', (w) => { w.debug.fire(-0.8, 0.4); return w.sim.poos.length; }); ok(n.join() === '1,2,3,4', 'sprinkles ' + n);
  const straight = (w) => { const q = w.sim.men[1]; w.debug.fire(-0.6, 0.5); const p = w.sim.poos[0], b = p.b; b.x = q.b.x - 90; b.y = q.b.y; b.vx = 900; b.vy = 0; w.debug.run(); return w.debug.log.filter((e) => e.type === 'hurt' && e.player === 1).reduce((a, e) => a + e.damage, 0); };
  const h = table('nut', straight); up(h, 'nut'); ok(h[0] === WARS.direct, 'direct hit ' + h[0]); const g = table('gum', (w) => { w.debug.fire(-1.25, 0.3); w.debug.run(); return w.debug.log.filter((e) => e.type === 'bounce' && e.material === 'dirt').length - 1; }); ok(g.join() === '0,1,2,3', 'gum ' + g);
  up(table('marshmallow', (w) => { w.debug.fire(-0.8, 0.4); return w.sim.poos[0].r; }), 'marshmallow size'); up(table('marshmallow', (w) => { w.debug.fire(-0.8, 0.4); w.debug.run(); return w.debug.log.find((e) => e.type === 'explode').x; }), 'marshmallow float'); up(table('lemon', (w) => dug(w).deep), 'lemon');
  const near = (w) => { const q = w.sim.men[1]; let m = 1e9; w.debug.fire(-0.75, 0.86); for (let i = 0; i < 600 && w.sim.poos.length; i++) { w.step(1 / 60); const p = w.sim.poos[0]; if (p && p.b) m = Math.min(m, Math.hypot(p.b.x - q.x, p.b.y - q.y + 50)); } return -m; }; up(table('magnet', near), 'magnet');
  const slid = table('prune', (w) => { const q = w.sim.men[1], x = q.x; w.debug.fire(-0.8, 0.4); const b = w.sim.poos[0].b; b.x = x - 100; b.y = G - 60; b.vx = 0; b.vy = 500; w.debug.run(); until(w, () => !w.sim.men[1].vx, 600); return q === w.sim.men[1] ? 0 : Math.abs(w.sim.men[1].x - x); }); up(slid, 'prune');
  const x = table('nugget', (w) => { straight(w); return w.sim.xp[0]; }); ok(x[1] === 2 * x[0] && x[2] === 3 * x[0] && x[3] === 4 * x[0], 'nugget ' + x);
});
test('wars: digging under him drops him, right out of the bottom if need be; a toilet falls and heals', (ok) => {
  const L = { ...lev(), W: 3200, sling: null, spawns: [{ x: 500, y: G }, { x: 2300, y: G }], toilets: [T('squat', 1500)] }, w = createWorld({ level: L, mode: 'wars', seed: 2, players: [{ animal: 'penguin', cpu: 0 }, { animal: 'rabbit', cpu: 0 }] }), st = w.state; w.starts(0); ready(w);
  const m = w.sim.men[1], y = m.y; w.terrain.carve(m.x, G, 46); w.sim.trace(); until(w, () => false, 60); ok(m.y > y + 30 && !m.air, `fell ${m.y - y}`);
  w.sim.men[0].hp = 40; calm(w); let f = null; for (let a = 0.7; a < 1.4 && !f; a += 0.03) for (let p = 0.2; p < 0.8; p += 0.02) if (w.debug.simulate(-a, p, { quick: true }).plops.length) { f = [-a, p]; break; } ok(f, 'no way into the pan'); if (f) { w.debug.fire(...f); w.debug.run(); ok(st.hp[0] === 65, 'healed to ' + st.hp[0]); ok(has(w, 'heal') && w.sim.xp[0] === 40, 'heal ' + w.sim.xp[0]); }
  ready(w); for (let k = G; k < 1200; k += 30) w.terrain.carve(w.sim.men[1].x, k, 50); w.sim.trace(); const l = until(w, () => st.round === 2, 900); ok(l.some((e) => e.type === 'roundover' && e.winner === 0), 'falling out does not lose the round');
});
test('wars: a toilet stays where it is until the dirt under it goes, then drops onto what is left', (ok, note) => {
  let n = 0; for (let s = 1; s <= 12; s++) { const w = duel(s); ok(w.figures.length === 2, 'no figures before the first step'); ready(w); const was = w.sim.toilets.map((t) => t.y), m = w.sim.men[1]; w.sim.arm(w.sim.shot = { fed: [] }, { player: 0 }); w.sim.live = true; w.sim.harm(m.x + 100, m.y, 1, 1, null, null); until(w, () => false, 60); w.sim.toilets.forEach((t, i) => { ok(Math.abs(t.y - was[i]) < 1, `map ${s}: a far toilet moved ${t.y - was[i]}`); n++; });
    const T0 = w.sim.toilets[0], y0 = T0.y; for (let k = -3; k <= 3; k++) w.sim.harm(T0.x + k * 30, T0.y + TOILETS[T0.t].h / 2, 1, 1, null, null); w.sim.live = false; until(w, () => false, 90); const d = T0.y - y0; ok(d > 15 && d < 80 && !T0.fall, `map ${s}: dropped ${d}`); }
  note(n + ' toilets');
});
test('wars: a creature gives experience and a snack, a fed snack counts for one shot', (ok) => {
  const L = { ...lev(), W: 3200, sling: null, spawns: [{ x: 500, y: G }, { x: 2300, y: G }], critters: [{ t: 'duck', x: 1000, y: G - 26 }] }, w = createWorld({ level: L, mode: 'wars', seed: 2, players: [{ animal: 'penguin', cpu: 0 }, { animal: 'rabbit', cpu: 0 }] }); w.starts(0); ready(w); calm(w); let f = null; for (let p = 0; p < 1 && !f; p += 0.02) { const r = w.debug.simulate(-0.2, p, { quick: true }); if (w.ghost.critters[0].gone) f = p; } ok(f !== null, 'the duck cannot be hit'); if (f === null) return;
  w.debug.fire(-0.2, f); w.debug.run(); ok(w.sim.xp[0] === 35, 'xp ' + w.sim.xp[0]); ok(w.sim.held[0].length === 1, 'no snack'); w.sim.held[0][0] = 'sprinkles'; ready(w); w.debug.fire(0.8 - Math.PI, 0.2); w.debug.run(); ready(w); w.key('Digit1', true); w.key('Digit1', false); ok(w.state.fed.join() === 'sprinkles', 'not fed'); w.debug.fire(-0.8, 0.4); ok(w.sim.poos.length === 2, 'poos ' + w.sim.poos.length); ok(!w.sim.perks[0].sprinkles, 'kept for good');
});
test('wars: a tried shot leaves no trace, and the real one comes out the same', (ok, note) => {
  let n = 0; for (let s = 1; s <= 6; s++) { const w = duel(s, ['rabbit', 'cow', 'hippo'][s % 3], 'elephant'); ready(w); w.sim.perks[0] = [{}, { gum: 1, sprinkles: 1 }, { magnet: 2, lemon: 1 }][s % 3]; for (let k = 0; k < 4 && w.toAim(); k++) { const f = w.sling.face, a = f > 0 ? -0.6 - k * 0.1 : 0.6 + k * 0.1 - Math.PI, v = w.terrain.version, hp = w.sim.men.map((m) => m.hp), t = k & 1 ? 0.6 : -1, r = w.debug.simulate(a, 0.75, { trickAt: t }); ok(w.terrain.version === v && w.sim.men.every((m, i) => m.hp === hp[i]), 'the try left a mark'); w.debug.fire(a, 0.75, { trickAt: t }); w.debug.run(); const d = [0, 0]; for (const e of w.debug.log) if (e.type === 'hurt') d[e.player] += e.damage; ok(d.join() === r.damage.join(), `seed ${s} shot ${k}: tried ${r.damage}, came ${d}`); n++; } } note(n + ' shots compared');
});
test('wars: two computers play themselves to the end, every theme', (ok, note) => {
  let steps = 0, worst = 0, k = 0; for (const theme of THEME_IDS) for (let s = 1; s <= 5; s++) { const an = Object.keys(ANIMALS), w = duel(s * 7 + k, an[k % 8], an[(k * 3 + 1) % 8], { theme, toss: true, cpu: [1 + k % 3, 1 + (k + 1) % 3] }), st = w.state; let i = 0, fired = 0; for (; i < 60 * 60 * 15 && !st.done; i++) { w.step(1 / 60); for (const e of w.events) if (e.type === 'fire') fired++; if (i % 50 === 0) for (const f of w.figures) if (!isFinite(f.x + f.y)) { ok(false, 'a figure is nowhere'); break; } } ok(st.done && st.phase === 'over' && (st.winner === 0 || st.winner === 1), `${theme} seed ${s}: ${st.phase} winner ${st.winner} after ${fired} shots`); steps += i; worst = Math.max(worst, i); k++; } note(`${k} matches, ${(steps / k / 3600).toFixed(1)} minutes each, longest ${(worst / 3600).toFixed(1)}`);
  const run = () => { const w = duel(9, 'goose', 'hippo', { toss: true, cpu: [2, 3] }); while (!w.state.done && w.time < 900) w.step(1 / 60); return JSON.stringify([w.time, w.state.rounds, w.state.xp, w.state.perks, w.sim.men.map((m) => [m.x, m.y, m.hp])]); }; ok(run() === run(), 'the same seed gave another match');
});
test('wars: the computer takes its time, and may not be driven by the pointer', (ok, note) => {
  const w = duel(2, 'rabbit', 'cow', { cpu: [0, 2] }); ready(w); calm(w); w.debug.fire(-1.5, 0.1); w.debug.run(); ready(w); ok(w.state.turn === 1, 'turn'); let n = 0; for (; n < 1200 && w.state.phase !== 'pull'; n++) { w.pointer('down', w.sling.x, w.sling.y, { id: 1 }); w.pointer('move', w.sling.x + 90, w.sling.y, { id: 1 }); w.pointer('up', w.sling.x + 90, w.sling.y, { id: 1 }); w.step(1 / 60); } let m = 0; for (; m < 600 && w.state.phase === 'pull'; m++) w.step(1 / 60); note(`aims ${(n / 60).toFixed(1)} s, pulls ${(m / 60).toFixed(1)} s`); ok(n >= 55 && m >= 50, 'too quick'); ok(w.state.phase === 'flight', w.state.phase);
});

/* ================================================================ V2: buildings, things, machines, the chain (CONTRACT.md 14) */
const D = PHYS.g, near = (a, b, e) => Math.abs(a - b) <= e;
/** A world after its first shot has been let go, with the poo taken out of the way: whatever the level does next, it does by itself. */
const quiet = (o, opt) => { const w = world({ toilets: [T('toilet', 2900)], ...o }, opt); w.debug.skip(); w.debug.fire(-1.2, 0); const p = w.sim.poos[0]; if (!o.keep) { w.sim.poos[0].b.gravityScale = 0; p.b.x = 60; p.b.y = 200; p.b.vx = p.b.vy = 0; }
  for (const e of w.sim.things) { const b = e.b, l = o.things[e.i]; b.x = l.x; b.y = l.y; b.a = l.a; b.vx = b.vy = b.av = 0; w.sim.phys.wake(b); } w.log = []; return w; };           // a thing in the air fell while the level was loaded: up again
const drop = (w) => { w.sim.dropPoo(w.sim.poos[0], 'rest'); return w; };
const go = (w, s) => { for (let i = 0; i < s * 60; i++) { w.step(1 / 60); for (const e of w.events) w.log.push({ ...e }); } return w; };
const ev = (w, t) => w.log.filter((e) => e.type === t);
/** Send the poo from here, this fast. */
const throwAt = (w, x, y, vx, vy) => { const p = w.sim.poos[0], b = p.b; b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.gravityScale = p.grav ?? 1; p.first = -1; return p; };
const thing = (id, x, y, a = 0) => ({ id, x, y, a });

test('V2 things: every thing falls into every toilet, and lands as a poo does', (ok, note) => {
  let n = 0; const miss = []; for (const t in TOILETS) if (t !== 'urinal') for (const id in THINGS) for (const dx of [-14, 0, 14]) for (const a of [0, 0.9]) {
    const d = TOILETS[t], mx = -(d.mouth[0][0] + d.mouth[1][0]) / 2, w = quiet({ toilets: [T(t, 1500), T('toilet', 2900)], things: [thing(id, 1500 + mx + dx, G - d.h - 90, a), thing('keys', 300, G - 15)] }); go(w, 2.2); n++; const e = ev(w, 'plop')[0]; if (!e) { miss.push([t, id, dx, a].join(' ')); continue; }
    ok(e.thing === id && e.toilet === 0 && e.points === THINGS[id].points && e.chain === 0 && !e.swish, JSON.stringify(e)); ok(w.sim.toilets[0].used && w.state.things.sunk === 1 && w.state.things.total === 2 && !ev(w, 'sweep').length, 'used, sunk');
  }
  note(n - miss.length + ' of ' + n + ' landed' + (miss.length ? '; not: ' + miss.join(', ') : '')); ok(miss.length <= n * 0.02, 'too many stay out');
});
test('V2 things: a level won without a poo in a bowl; the sweep; the second one while it flushes; lost', (ok) => {
  let w = quiet({ toilets: [T('toilet', 1500)], things: [thing('phone', 1516, 700), thing('ring', 1516, 610)] }); drop(w); go(w, 6); const p = ev(w, 'plop'); ok(p.length === 2 && p[0].thing === 'phone' && p[1].extra && p[1].thing === 'ring' && p[1].points >= SCORE.extraPlop + THINGS.ring.points / 2, JSON.stringify(p));
  ok(ev(w, 'sweep').length === 1, 'sweep'); ok(w.state.phase === 'won', w.state.phase); ok(w.debug.things().every((e) => e.gone && e.sunk === 0), 'sunk');
  w = quiet({ ground: [[0, G], [2000, G], [2001, 1149], [3000, 1149]], H: 1150, holes: [[[2100, 900], [2400, 900], [2400, 1160], [2100, 1160]]], things: [thing('marble', 2250, 700)] }); go(w, 3); const l = ev(w, 'lost'); ok(l.length === 1 && l[0].thing === 'marble' && w.state.things.lost === 1, 'lost ' + JSON.stringify(l));
  const poo = quiet({ toilets: [T('toilet', 1500)] }); throwAt(poo, 1516, 700, 0, 100); go(poo, 1); ok(ev(poo, 'plop')[0].thing === null, 'a poo has thing: null');
});
test('V2 things: something that rolls in between two shots still counts, and ends the level', (ok) => {
  const w = quiet({ toilets: [T('toilet', 1500)], things: [thing('marble', 300, G - 20)], queue: ['rabbit', 'rabbit', 'rabbit'] }); drop(w); go(w, 0.2); w.debug.skip(); ok(w.state.phase === 'aim' && w.state.shot === 2, w.state.phase + w.state.shot); const b = w.sim.things[0].b; b.x = 1516; b.y = 760; b.vy = 10; w.sim.phys.wake(b); go(w, 0.7); ok(ev(w, 'plop').length === 1 && w.state.phase === 'won', w.state.phase); go(w, 3); ok(w.state.done && w.state.score[0] >= THINGS.marble.points + SCORE.cleanSweep + 2 * SCORE.spareShooter, 'score ' + w.state.score[0]);
});

test('V2 ropes: a poo cuts one, not one that may not be cut; so do a fast body, a bang and a wire', (ok) => {
  const L = (cut) => ({ things: [thing('phone', 1200, 700)], statics: [{ s: 'hook', x: 1200, y: 400, a: 0 }], ropes: [{ a: ['thing', 0], ax: 1200, ay: 667, b: null, bx: 1200, by: 413, cut }] });
  let w = quiet(L(true)); go(w, 1); ok(near(w.sim.things[0].b.y, 700, 1), 'it hangs'); throwAt(w, 1100, 550, 1500, 0); go(w, 0.3); const e = ev(w, 'snip'); ok(e.length === 1 && near(e[0].x, 1200, 3) && near(e[0].y, 552, 12) && w.sim.ropes[0].gone, JSON.stringify(e)); go(w, 1); ok(w.sim.things[0].b.y > G - 60, 'it did not fall'); ok(w.sim.steps[0] === 'snip' && ev(w, 'chain')[0].what === 'snip' && ev(w, 'chain')[0].n === 1, 'chain');
  w = quiet(L(false)); throwAt(w, 1100, 550, 1500, 0); go(w, 0.5); ok(!ev(w, 'snip').length && !w.sim.ropes[0].gone, 'cut all the same');
  w = quiet({ ...L(true), things: [thing('phone', 1200, 700), thing('marble', 1100, 550)] }); w.sim.things[1].b.vx = 400; go(w, 0.4); ok(!ev(w, 'snip').length, 'a slow one cuts'); const q = w.sim.things[1].b; q.x = 1100; q.y = 550; q.vx = 900; q.vy = 0; w.sim.phys.wake(q); go(w, 0.4); ok(ev(w, 'snip').length === 1, 'a fast one does not');
  w = quiet(L(true)); w.sim.explode(1300, 550, 230, 1, 'beans'); ok(w.sim.ropes[0].gone, 'a bang'); 
  w = quiet({ ...L(true), gadgets: [{ t: 'lever', x: 900, y: G - 38 }], wires: [{ from: 0, to: ['rope', 0], does: 'cut' }] }); throwAt(w, 850, G - 40, 800, 0); go(w, 0.4); ok(ev(w, 'trigger')[0].what === 'lever' && ev(w, 'snip').length === 1 && w.sim.steps.join().startsWith('trigger,snip'), 'wire ' + w.sim.steps);
});
test('V2 ropes: between two bodies, and a toilet that comes down when its rope is cut', (ok) => {
  let w = quiet({ blocks: [B('wood', 'big', 1200)], things: [thing('phone', 1200, 700)], statics: [{ s: 'hook', x: 1200, y: 400, a: 0 }], ropes: [{ a: ['thing', 0], ax: 1200, ay: 667, b: null, bx: 1200, by: 413, cut: true }, { a: ['thing', 0], ax: 1200, ay: 733, b: ['block', 0], bx: 1200, by: G - 96, cut: true }] }); go(w, 1); ok(w.fx.bands.filter((b) => b.w === 5 && b.color === 0xba8056).length >= 2, 'not drawn'); throwAt(w, 1100, 850, 1500, 0); go(w, 0.3); ok(w.sim.ropes[1].gone && !w.sim.ropes[0].gone, 'the wrong one');
  w = quiet({ toilets: [T('toilet', 1500, { y: 600 })], statics: [{ s: 'hook', x: 1500, y: 200, a: 0 }], ropes: [{ a: ['toilet', 0], ax: 1500, ay: 505, b: null, bx: 1500, by: 213, cut: true }] }); go(w, 0.5); ok(near(w.debug.toilets()[0].y, 600, 1), 'hangs'); throwAt(w, 1400, 380, 1600, 0); go(w, 1.5); ok(ev(w, 'snip').length === 1 && near(w.debug.toilets()[0].y, G - 95, 1.5), 'toilet at ' + w.debug.toilets()[0].y);
});
test('V2 pins: a pinned plank turns, keeps to its limits, and lets go when it breaks', (ok, note) => {
  const w = quiet({ blocks: [{ m: 'wood', s: 'plank', x: 1200, y: 600, a: 0 }, { m: 'iron', s: 'wheel', x: 1600, y: 600, a: 0 }], pins: [{ on: ['block', 0], x: 1130, y: 600, min: -0.2, max: 0.9 }, { on: ['block', 1], x: 1600, y: 600 }] }); go(w, 3); const b = w.sim.blocks[0].b; note('hangs at ' + b.a.toFixed(3)); ok(near(b.a, 0.9, 0.03), 'limit ' + b.a); ok(near(w.sim.blocks[1].b.y, 600, 0.5), 'the wheel fell');
  throwAt(w, 1500, 540, 900, 60); go(w, 0.5); ok(Math.abs(w.sim.blocks[1].b.a) > 0.1, 'the wheel does not turn'); const a = b.a; drop(w); w.debug.run(); w.debug.skip(); w.debug.fire(-1.2, 0); go(w, 0.5); ok(near(w.sim.blocks[0].b.a, a, 0.02), 'the limits moved with a new shot: ' + w.sim.blocks[0].b.a); ok(w.itemN && w.items.slice(0, w.itemN).filter((i) => i.s === 'gadget.pin').length === 2, 'no pins drawn');
  w.sim.breaks.push(w.sim.blocks[0]); go(w, 0.1); ok(w.sim.pins[0].gone && !w.sim.pins[1].gone, 'pin of a broken plank');
});
test('V2 pulleys: a thing in the bucket lifts the gate; without it, nothing moves', (ok, note) => {
  const L = { gadgets: [{ t: 'bucket', x: 1200, y: 700 }, { t: 'gate', x: 1500, y: G - 95 }], pulleys: [{ a: ['gadget', 0], ax: 1200, ay: 606, wx: 1200, wy: 400, b: ['gadget', 1], bx: 1500, by: G - 185, wx2: 1500, wy2: 400 }] };
  for (const id of Object.keys(THINGS)) { const w = quiet({ ...L, things: [thing(id, 700, G - 40)] }), y0 = w.sim.gadgets[1].b.y, b = w.sim.things[0].b; go(w, 1); ok(near(w.sim.gadgets[0].b.y, 700, 2) && near(y0, G - 95, 2), 'moved before'); b.x = 1200; b.y = 560; b.a = THINGS[id].w > 80 ? 1.3 : 0; b.vx = b.vy = 0; w.sim.phys.wake(b); go(w, 4); const up = y0 - w.sim.gadgets[1].b.y, light = THINGS[id].density * (THINGS[id].r ? Math.PI * THINGS[id].r ** 2 : THINGS[id].w * THINGS[id].h) < 1000; note(id + ' lifts it ' + up.toFixed(0)); if (!light) ok(up > 120 && w.sim.gadgets[1].on && w.sim.steps.includes('pulley') && w.sim.steps.includes('gate'), id + ' ' + w.sim.steps); ok(near(w.sim.gadgets[1].b.x, 1500, 1), 'the gate left its place'); }
});

test('V2 button: a knock or a weight presses it, once; and what the wires do', (ok) => {
  const btn = { t: 'button', x: 1200, y: G - 9 }; let w = quiet({ gadgets: [btn], things: [thing('phone', 1200, 700)] }); go(w, 1.5); ok(ev(w, 'trigger').length === 1 && ev(w, 'trigger')[0].what === 'button' && ev(w, 'trigger')[0].gadget === 0 && w.sim.gadgets[0].on, 'a knock');
  w = world({ gadgets: [btn], things: [thing('phone', 1200, G - 18 - 33)] }); wait(w, 4); ok(!w.sim.gadgets[0].on, 'pressed before the first shot'); w.debug.skip(); w.debug.fire(-1.2, 0); wait(w, 0.5); w.sim.phys.wake(w.sim.things[0].b); wait(w, 0.3); ok(w.sim.gadgets[0].on, 'a weight that lies on it');
  const wired = (g, does, more = {}) => { const v = quiet({ ...more, gadgets: [btn, ...[].concat(g)], wires: [{ from: 0, to: ['gadget', 1], does }] }); throwAt(v, 1200, G - 120, 0, 600); return go(v, 0.6); };
  ok(wired({ t: 'gate', x: 1600, y: G - 90 }, 'open').sim.gadgets[1].y < G - 200, 'gate'); w = wired({ t: 'trapdoor', x: 1600, y: 600 }, 'open'); ok(near(w.sim.gadgets[1].b.a, Math.PI / 2, 0.01) && near(w.sim.gadgets[1].b.x, 1500, 1) && near(w.sim.gadgets[1].b.y, 700, 1), 'trapdoor'); ok(ev(w, 'open')[0].what === 'trapdoor' && w.sim.steps.join().startsWith('trigger,trapdoor'), 'steps ' + w.sim.steps);
  w = wired({ t: 'trapdoor', x: 1600, y: 600, face: -1 }, 'open'); ok(near(w.sim.gadgets[1].b.a, -Math.PI / 2, 0.01) && near(w.sim.gadgets[1].b.x, 1700, 1), 'the other way round');
  ok(wired({ t: 'fan', x: 1600, y: 600, a: 0, on: false }, 'on').sim.gadgets[1].run === true, 'fan on'); ok(wired({ t: 'fan', x: 1600, y: 600, a: 0 }, 'off').sim.gadgets[1].run === false, 'fan off'); w = wired({ t: 'belt', x: 1600, y: 600, on: false }, 'toggle'); ok(w.sim.gadgets[1].run && w.sim.gadgets[1].b.surface === GADGETS.belt.speed && ev(w, 'switch')[0].on === true, 'belt toggle');
  w = wired({ t: 'spring', x: 1600, y: G - 20 }, 'fire', { things: [thing('marble', 1600, G - 60)] }); ok(ev(w, 'spring').length === 1 && ev(w, 'spring')[0].n === 1 && w.sim.things[0].b.y < 700, 'spring fired by wire'); ok(wired({ t: 'beans', x: 1900, y: G - 31 }, 'fire').sim.gadgets[1].gone, 'beans'); ok(wired({ t: 'balloon', x: 1900, y: 500 }, 'cut').sim.gadgets[1].gone, 'balloon');
  w = quiet({ toilets: [T('toilet', 1700, { lid: true })], gadgets: [btn], wires: [{ from: 0, to: ['toilet', 0], does: 'open' }] }); throwAt(w, 1200, G - 120, 0, 600); go(w, 1.2); ok(w.sim.toilets[0].lidA === 1, 'lid');
});
test('V2 spring: the same fling for a ring and a bowling ball, and for a poo; along its axis, or dir', (ok, note) => {
  const v = []; for (const id of ['ring', 'phone', 'bowling', 'roll']) { const w = quiet({ gadgets: [{ t: 'spring', x: 1500, y: G - 20, a: 0.3 }], things: [thing(id, 1490, 700)] }), b = w.sim.things[0].b; let n = 0; while (!ev(w, 'spring').length && n++ < 200) go(w, 1 / 60); v.push([b.vx, b.vy].map(Math.round).join()); ok(near(Math.atan2(b.vx, -b.vy), 0.3, 0.02) && near(Math.hypot(b.vx, b.vy), GADGETS.spring.power, 40), id + ' ' + v); } note(v.join(' | '));
  let w = quiet({ gadgets: [{ t: 'spring', x: 1500, y: G - 20, dir: -0.6, power: 900, delay: 0.5 }] }); throwAt(w, 1500, 800, 0, 200); let t = 0; while (!ev(w, 'spring').length && t++ < 200) go(w, 1 / 60); const p = w.sim.poos[0].b; ok(near(Math.atan2(p.vy, p.vx), -0.6, 0.03) && near(Math.hypot(p.vx, p.vy), 900, 40), 'dir'); ok(w.sim.steps.join() === 'spring', 'steps ' + w.sim.steps);
  w = quiet({ gadgets: [{ t: 'spring', x: 1500, y: G - 20 }] }); throwAt(w, 1500, 800, 0, 200); go(w, 12); ok(w.sim.steps.filter((s) => s === 'spring').length <= 1, 'a poo on a spring for ever is worth a fortune');
});
test('V2 belt, funnel, rail, bucket: they carry', (ok, note) => {
  let w = quiet({ gadgets: [{ t: 'belt', x: 1500, y: 700 }, { t: 'belt', x: 1500, y: 400, speed: -160 }], things: [thing('phone', 1400, 687 - 33), thing('wallet', 1600, 387 - 20)] }); const x0 = w.sim.things[0].b.x, x1 = w.sim.things[1].b.x; go(w, 0.8); note('belt: ' + (w.sim.things[0].b.x - x0).toFixed(0) + ' and ' + (w.sim.things[1].b.x - x1).toFixed(0) + ' in 0.8 s'); ok(w.sim.things[0].b.x > x0 + 80 && w.sim.things[1].b.x < x1 - 80, 'belt');
  let out = 0, n = 0; const stay = []; for (const id of Object.keys(THINGS)) for (const dx of [-70, 0, 55]) { if (id === 'bowling') continue; w = quiet({ gadgets: [{ t: 'funnel', x: 1500, y: 600 }], things: [thing(id, 1500 + dx, 450)] }); go(w, 2.5); n++; const b = w.sim.things[0].b; if (b.y > 700) out++; else stay.push(id + dx); } note('funnel: ' + out + ' of ' + n + ' through' + (stay.length ? ', not ' + stay : '')); ok(out >= n - 2, 'funnel');
  w = quiet({ statics: [{ s: 'rail480', x: 1500, y: 600, a: 0.14 }], things: [thing('marble', 1300, 530), thing('bowling', 1400, 520), thing('phone', 1520, 520)] }); go(w, 1); ok(w.rolling && w.rolling.speed > 60, 'rolling ' + JSON.stringify(w.rolling)); go(w, 2); ok(w.sim.things.every((e) => e.b.x > 1730), 'rail: ' + w.sim.things.map((e) => Math.round(e.b.x)));
  w = quiet({ gadgets: [{ t: 'bucket', x: 1500, y: G - 50 }], things: [thing('teeth', 1500, 700)] }); throwAt(w, 1495, 600, 0, 0); go(w, 1.5); ok(near(w.sim.things[0].b.x, 1500, 40) && w.sim.things[0].b.y < G - 12, 'teeth in the bucket'); ok(w.sim.gadgets[0].b.y > G - 52, 'bucket stands');
});
test('V2 things go through pipes, a fan carries the toilet roll', (ok) => {
  let w = quiet({ gadgets: [{ t: 'pipe', x: 1200, y: 700, a: -Math.PI / 2, x2: 2000, y2: 500, a2: 0 }], things: [thing('marble', 1200, 500)] }); go(w, 1); const b = w.sim.things[0].b; ok(ev(w, 'pipe').length === 2 && b.x > 2000 && w.sim.steps.join() === 'pipe', 'pipe ' + b.x); go(w, 0.5); ok(b.mask === 0xffff && b.y <= G, 'solid again');
  w = quiet({ gadgets: [{ t: 'fan', x: 1500, y: G - 40, a: -Math.PI / 2 }], things: [thing('roll', 1500, 700), thing('phone', 1800, 640)] }); go(w, 1.5); ok(w.sim.things[0].b.y < 700, 'roll at ' + w.sim.things[0].b.y);
});

test('V2 chain: bounces and steps, each once; what a landing is worth; at most chainMax', (ok) => {
  const w = quiet({ toilets: [T('toilet', 1500)], statics: [{ s: 'crate', x: 1000, y: G - 60, a: 0 }], gadgets: [{ t: 'balloon', x: 1450, y: 600 }] }), p = w.sim.poos[0]; throwAt(w, 1000, 780, 0, 300); go(w, 0.4); throwAt(w, 1000, 780, 0, 300); go(w, 0.4); ok(w.state.chain === 1, 'the crate twice: ' + w.state.chain); throwAt(w, 1380, 600, 700, 0); go(w, 0.05); ok(w.sim.gadgets[0].gone, 'balloon'); throwAt(w, 1516, 780, 0, 200); go(w, 0.6);
  const e = ev(w, 'plop')[0]; ok(e && e.chain === 2 && e.bounces === 1 && near(e.points, (2000 * 3 + SCORE.swish) * 1, 700), JSON.stringify(e)); ok(ev(w, 'chain').map((q) => q.n + q.what).join() === '1bounce,2balloon', 'events'); ok(p.gone, '');
  const v = quiet({}); for (let i = 0; i < 14; i++) v.sim.raise('snip', 0, 0); ok(v.sim.chain === SCORE.chainMax && v.sim.steps.length === 14, 'cap'); ok(v.fx.texts.some((t) => t.kind === 'chain' && t.text === 'x10'), 'text'); v.debug.run(); v.debug.skip(); v.debug.fire(-1, 0.2); v.step(1 / 60); ok(v.state.chain === 0, 'not back to 0 with a new shot');
});
test('V2 dominoes: a run is one step, each one counts', (ok) => {
  for (const [m, gap] of [['wood', 60], ['card', 55], ['soap', 65], ['tile', 70]]) { const w = quiet({ blocks: [0, 1, 2, 3, 4, 5, 6].map((i) => B(m, 'domino', 1200 + i * gap)) }); go(w, 0.5); ok(w.sim.blocks.every((e) => e.b.asleep), m + ' does not stand'); throwAt(w, 1120, G - 90, 500, 0); go(w, 3); ok(ev(w, 'domino').length === 7 && ev(w, 'domino')[6].n === 7, m + ' ' + gap + ': ' + ev(w, 'domino').length); ok(w.sim.steps.filter((s) => s === 'dominoes').length === 1, 'steps ' + w.sim.steps); }
});
test('V2 wreck: a building is counted piece by piece, and flattened once', (ok) => {
  const w = quiet({ blocks: [...tower('soap', 1200, 4), ...tower('soap', 1300, 4), ...tower('wood', 1800, 3)].map((b, i) => ({ ...b, g: i < 8 ? 0 : 1 })) }); ok(w.state.wreck.length === 2 && w.state.wreck[0].total === 8 && w.state.wreck[1].total === 3 && !w.state.wreck[0].down, JSON.stringify(w.state.wreck));
  for (const e of w.sim.blocks.slice(0, 6)) w.sim.breaks.push(e); go(w, 0.1); ok(w.state.wreck[0].down >= 6 && !w.state.wreck[0].done, 'six'); w.sim.breaks.push(w.sim.blocks[6]); go(w, 0.1); const f = ev(w, 'flatten'); ok(f.length === 1 && f[0].g === 0 && w.state.wreck[0].done && w.sim.steps.includes('flatten') && w.fx.texts.some((t) => t.kind === 'flatten'), JSON.stringify(w.state.wreck)); go(w, 1); ok(ev(w, 'flatten').length === 1 && !w.state.wreck[1].down, 'again');
});

test('V2 settle: 12 s at most, skip after 1.5 s is the same physics, only faster', (ok, note) => {
  const mk = () => { const w = createWorld({ level: DEVLEVELS[4], seed: 3 }); w.debug.skip(); w.debug.fire(-1.2, 0.5); return w; }, end = (hurry) => { const w = mk(); let n = 0, m = 0; while (w.state.phase === 'flight' || w.state.phase === 'settle') { if (hurry && w.state.phase === 'settle' && w.state.canSkip) w.key('Space', true); w.step(1 / 60); n++; if (w.state.phase === 'settle' && w.state.hurry) m++; if (w.state.phase === 'settle' && w.phaseT < 1.4) ok(!w.state.canSkip, 'can skip at ' + w.phaseT); } return { n, m, pic: JSON.stringify([w.sim.t, w.state.score, w.sim.steps, w.debug.bodies().map((b) => [b.x, b.y, b.a])]) }; };
  const a = end(false), b = end(true); note(a.n + ' frames, hurried ' + b.n + ' (' + b.m + ' of them fast)'); ok(b.m > 10 && b.n < a.n, 'not faster'); ok(a.pic === b.pic, 'another world');
  const w = quiet({ blocks: [{ m: 'iron', s: 'ball', x: 1500, y: G - 30, a: 0 }], things: [thing('marble', 1700, G - 20)] }); w.sim.dropPoo(w.sim.poos[0], 'rest'); let t = 0; while (t < 40 && w.state.phase !== 'walk') { w.sim.things[0].b.vx = 200; w.sim.things[0].b.x = 1700; w.step(1 / 60); t += 1 / 60; } note('something that never stops: ' + t.toFixed(1) + ' s'); ok(near(t, 12, 0.6), 'cap ' + t);
});
test('V2 a level without any of it has no machine; a first shot arms one', (ok) => { const w = world({ blocks: tower('wood', 1200, 3) }); ok(!w.sim.machine && !w.state.wreck.length && !w.state.things.total, 'machine'); const v = world({ things: [thing('phone', 1200, G - 33)] }); ok(v.sim.machine && !v.sim.armed, 'armed'); });

test('V2 dev level 3: forty pieces stand dead still, and the glass leg is the weak point', (ok, note) => {
  const w = createWorld({ level: DEVLEVELS[3], seed: 1 }), L = DEVLEVELS[3]; ok(L.blocks.length === 40, L.blocks.length + ' pieces'); wait(w, 8); w.debug.skip(); const d = Math.max(...w.sim.blocks.map((e) => Math.hypot(e.b.x - e.x0, e.b.y - e.y0))); note('drift ' + d.toFixed(2)); ok(d < 2 && w.sim.blocks.every((e) => e.b.asleep), 'creeps ' + d);
  let n = 0, leg = 0, legFlat = 0, other = 0, otherFlat = 0, sunk = 0, long = 0; for (const animal of ['rabbit', 'wombat', 'penguin']) for (let a = -0.5; a < 0.12; a += 0.04) for (let p = 0.4; p <= 1; p += 0.08) { const r = w.debug.simulate(a, p, { animal }), flat = r.wreck[0] >= SCORE.flattenAt; n++; long = Math.max(long, r.time); if (w.ghost.blocks[0].gone && w.ghost.blocks[0].dmg >= 1) { leg++; if (flat) legFlat++; } else if (r.wreck[0] > 0) { other++; if (flat) otherFlat++; } if (r.things.length) sunk++; }
  note(n + ' shots: broke the leg ' + leg + ', flattened by it ' + legFlat + '; hit it elsewhere ' + other + ', flattened ' + otherFlat + '; a thing in the bowl ' + sunk + '; longest ' + long.toFixed(1) + ' s'); ok(leg >= 5 && legFlat > leg * 0.7, 'the leg'); ok(otherFlat < other * 0.2, 'comes down anywhere'); ok(sunk > 0, 'nothing in the bowl');
});
test('V2 dev level 4: the machine runs to its end, twenty shots a little off', (ok, note) => {
  const w = createWorld({ level: DEVLEVELS[4], seed: 1 }); wait(w, 8); w.debug.skip(); ok(w.sim.phys.bodies.every((b) => b.type !== 'dynamic' || b.asleep), 'not still'); const f = find(w, (r) => r.steps.includes('snip') && r.things.includes(2), { a0: -1.1, da: 0.02 }); ok(f, 'no shot'); let n = 0, k = 0, seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2; let long = 0;
  while (n < 20) { const r = w.debug.simulate(f.a + rnd() * 0.02, f.p + rnd() * 0.02); if (!r.steps.includes('snip')) continue; n++; if (r.things.includes(2)) k++; long = Math.max(long, r.time); } note(k + ' of 20, longest ' + long.toFixed(1) + ' s'); ok(k === 20, k + ' of 20');
  const r = w.debug.simulate(f.a, f.p); shoot(w, f.a, f.p); note(r.steps.join(' > ') + ': ' + r.score); ok(w.state.phase === 'won' && w.state.score[0] === r.score, 'the real one: ' + w.state.score[0]); for (const s of ['snip', 'dominoes', 'trigger', 'trapdoor', 'pulley', 'gate']) ok(r.steps.includes(s), 'no ' + s); for (const e of ['snip', 'domino', 'trigger', 'open', 'pulley', 'chain', 'plop']) ok(has(w, e), 'no event ' + e);
});
test('V2 a tried shot leaves no trace, and the real one comes out the same, machines and all', (ok) => {
  for (const L of [DEVLEVELS[3], DEVLEVELS[4]]) { const w = createWorld({ level: L, seed: 5 }), pic = () => JSON.stringify([w.debug.bodies().map((b) => [b.x, b.y, b.a, b.vx, b.vy, b.av, b.asleep]), w.state, w.sim.wreck, w.sim.ropes.map((r) => r.gone), w.sim.chain]);
    for (const [a, p] of [[-0.05, 0.7], [-1.02, 0.5], [-0.3, 0.9]]) { if (!w.toAim()) break; const was = pic(), r = w.debug.simulate(a, p); ok(pic() === was, 'the world changed'); ok(JSON.stringify(w.debug.simulate(a, p)) === JSON.stringify(r), 'two tries differ'); const s = w.state.score[0]; shoot(w, a, p); ok(w.state.score[0] - s === r.score, L.id + ': ' + (w.state.score[0] - s) + ' for ' + r.score); } }
});
test('V2 camera: follows the story to the bowl; a hand on it wins for two seconds', (ok, note) => {
  for (const [vw, vh] of SHEETS) sheet(vw, vh, () => {
    const w = createWorld({ level: DEVLEVELS[4], seed: 1 }); w.debug.skip(); const f = find(w, (r) => r.steps.includes('snip') && r.things.includes(2), { a0: -1.1, da: 0.02 }); w.debug.fire(f.a, f.p); let out = 0, n = 0, jump = 0, px = w.cam.x; const seen = {};
    while (w.state.phase === 'flight' || w.state.phase === 'settle') { w.step(1 / 60); const b = box(w), inside = (x, y) => x > b.l && x < b.r && y > b.t && y < b.b; jump = Math.max(jump, Math.abs(w.cam.x - px)); px = w.cam.x; for (const e of w.events) if (['snip', 'domino', 'trigger', 'open', 'plop'].includes(e.type)) { const k = e.type === 'open' ? e.what : e.type; (seen[k] || (seen[k] = [])).push(inside(e.x, e.y)); } const m = w.sim.things[2]; if (m.b && m.b.x > 2440 && !m.gone) { n++; if (!inside(m.b.x, m.b.y) || !inside(2695, 880)) out++; } }
    note(vw + 'x' + vh + ': in view ' + Object.entries(seen).map(([k, l]) => k + ' ' + l.filter((v) => v).length + '/' + l.length).join(', ') + '; the marble and the bowl out of view ' + out + ' of ' + n + ' frames; fastest pan ' + jump.toFixed(0) + ' a frame'); for (const k of ['snip', 'domino', 'trigger', 'plop']) ok(seen[k] && seen[k].filter((v) => v).length >= seen[k].length * 0.6, k + ' out of view'); ok(out <= n * 0.1, 'the marble');
  });
  const w = createWorld({ level: DEVLEVELS[4], seed: 1 }); w.debug.skip(); w.debug.fire(-1.2, 0.5); wait(w, 1); w.pan(900, 0); const x = w.cam.x; wait(w, 1.8); ok(near(w.cam.x, x, 1), 'it slid away'); wait(w, 1); ok(!w.user && Math.abs(w.cam.x - x) > 50, 'the story does not go on');
});
test('V2 camera: wide, the subject away from the edges, every landing in view, nothing snaps', (ok, note) => {
  for (const [vw, vh] of [[1600, 900], [900, 2000], [900, 1035]]) for (const [n, a, p] of [[4, -1.25, 0.5], [4, -1.2, 0.5], [3, -0.04, 0.8], [3, 0.04, 0.9]]) sheet(vw, vh, () => {
    const w = createWorld({ level: DEVLEVELS[n], seed: 1 }); w.debug.skip(); w.zoomBy(3); w.debug.fire(a, p); let q = { ...w.cam }, move = 0, zoom = 0, most = 0, edge = 0, all = 0; const at = (x, y) => [(x - w.cam.x) * w.cam.zoom / vw + 0.5, (y - w.cam.y) * w.cam.zoom / vh + 0.5];
    for (let i = 0; i < 1500; i++) {
      w.step(1 / 60); const c = w.cam, playing = w.state.phase === 'flight' || w.state.phase === 'settle'; zoom = Math.max(zoom, Math.abs(c.zoom / q.zoom - 1)); if (w.wide) move = Math.max(move, Math.hypot(c.x - q.x, c.y - q.y) * c.zoom / vw); q = { ...c };
      const S = w.tale; if (playing && S && S.on && S.t > 0.6 && !S.hold) { most = Math.max(most, c.zoom); const b = S.e && !S.e.gone && (S.e === S ? S.heap : S.e.b); if (b && b.x > 0 && b.x < w.W - 200 && (S.e === S || !b.asleep)) { const [x, y] = at(b.x, b.y); all++; if (x < 0.14 || x > 0.86 || y < 0.14 || y > 0.8) edge++; } }
      for (const e of w.events) if (e.type === 'plop') { const T = w.sim.toilets[e.toilet], [x0, y0] = at(T.x - 60, T.y - 110), [x1, y1] = at(T.x + 60, T.y + 95); ok(x0 > 0.02 && x1 < 0.98 && y0 > 0.1 && y1 < 0.9, vw + 'x' + vh + ' level ' + n + ': the bowl is at ' + [x0, x1, y0, y1].map((v) => v.toFixed(2))); }
    }
    note(vw + 'x' + vh + ' level ' + n + ' shot ' + a + ': closest zoom ' + most.toFixed(2) + ', near an edge ' + edge + ' of ' + all + ' frames, fastest ' + (move * 100).toFixed(1) + '% of the width and ' + (zoom * 100).toFixed(1) + '% of the zoom a frame'); ok(all > 60 && edge <= all * 0.08, 'at the edge ' + edge + ' of ' + all); ok(most < 0.9, 'too close: ' + most); ok(zoom < 0.04 && move < 0.07, 'a jump'); ok(!w.wide, 'it never came back');
  });
});
test('V2 Take Turns on a machine level, and a draw list that stays sane', (ok) => {
  for (const L of [DEVLEVELS[3], DEVLEVELS[4]]) { const w = createWorld({ level: L, mode: 'turns', seed: 2, players: [{ animal: null }, { animal: null }] }); for (let k = 0; k < 8 && w.toAim(); k++) { w.debug.fire([-0.05, -1.02, -0.2, -0.7][k % 4], 0.5 + 0.1 * (k % 3)); for (let i = 0; i < 2500 && (w.state.phase === 'flight' || w.state.phase === 'settle'); i++) { w.step(1 / 60); for (let j = 0; j < w.itemN; j++) { const t = w.items[j]; if (!SPRITES.includes(t.s) && !t.s.startsWith('fig.') || !isFinite(t.x + t.y + t.a + t.k)) { ok(false, 'bad item ' + JSON.stringify(t)); return; } } for (const b of w.fx.bands) if (!isFinite(b.x0 + b.y0 + b.x1 + b.y1)) { ok(false, 'bad band'); return; } } } ok(w.state.phase === 'over' || w.state.phase === 'walk' || w.state.phase === 'aim', w.state.phase); }
});

/* ---- speed */
test('speed: a full level', (ok, note) => {
  const bl = []; for (let i = 0; i < 9; i++) bl.push(...tower(['wood', 'card', 'soap'][i % 3], 1000 + i * 130, 6)); for (let i = 0; i < 8; i++) bl.push(B('wood', 'plank', 1065 + i * 130, G - 336)); const crit = [0, 1, 2, 3].map((i) => ({ t: 'roach', x: 2400 + i * 60, y: G - 12, x2: 2700 }));
  const w = world({ blocks: bl, critters: crit, toilets: [T('toilet', 2250), T('toilet', 2850)], queue: new Array(8).fill('wombat') }); wait(w, 5); let t0 = performance.now(); for (let i = 0; i < 300; i++) w.step(1 / 60); note(`${bl.length} blocks at rest: ${((performance.now() - t0) / 300).toFixed(3)} ms a frame`);
  t0 = performance.now(); let n = 0, worst = 0; w.debug.fire(0, 1); while ((w.state.phase === 'flight' || w.state.phase === 'settle') && n < 900) { const a = performance.now(); w.step(1 / 60); worst = Math.max(worst, performance.now() - a); n++; } note(`while they all come down: ${((performance.now() - t0) / n).toFixed(3)} ms a frame, worst ${worst.toFixed(2)}, score ${w.state.score[0]}`);
  w.debug.skip(); const ms = []; for (let a = -1.3; a < 0; a += 0.1) for (const p of [0.4, 0.6, 0.8]) { const a0 = performance.now(); w.debug.simulate(a, p); ms.push(performance.now() - a0); } ms.sort((a, b) => a - b); note(`simulate: median ${ms[ms.length >> 1].toFixed(1)} ms, worst ${ms[ms.length - 1].toFixed(1)}`);
  const v = createWorld({ level: DEVLEVELS[0] }); v.debug.skip(); const m2 = []; for (let a = -1.3; a < 0; a += 0.05) { const a0 = performance.now(); v.debug.simulate(a, 0.6); m2.push(performance.now() - a0); } m2.sort((a, b) => a - b); note(`simulate on a small level: median ${m2[m2.length >> 1].toFixed(1)} ms, worst ${m2[m2.length - 1].toFixed(1)}`);
});
console.log(`${ran - bad} of ${ran} passed`); process.exit(bad ? 1 : 0);
