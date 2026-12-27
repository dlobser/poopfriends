// node poogolf/dev/game-test.mjs [word ...]: plays real strokes and checks every rule of CONTRACT.md section 1 and the interface of section 5.
import { createWorld } from '../js/game/index.js';
import { DEVHOLES } from '../js/game/devholes.js';
import { ANIMALS, ANIMAL_IDS, TOILETS, SHAPES, GOLF, FOOD_IDS, VIEW, SPRITES, scoreName } from '../js/core/catalog.js';
import { Terrain } from '../js/game/terrain.js';

const hole = await import('../js/course/index.js').then((m) => m.hole, () => null);
const words = process.argv.slice(2); let bad = 0, ran = 0;
function test(name, fn) {
  if (words.length && !words.some((w) => name.toLowerCase().includes(w))) return;
  ran++; const notes = [], fails = [], t0 = performance.now(), ok = (c, m) => { if (!c) fails.push(m); }, note = (m) => notes.push(m);
  try { fn(ok, note); } catch (e) { fails.push(e.stack); }
  if (fails.length) bad++; console.log(`${fails.length ? 'FAIL' : ' ok '} ${name}  (${Math.round(performance.now() - t0)} ms)${notes.length ? '\n        ' + notes.join('\n        ') : ''}${fails.map((f) => '\n     !! ' + f).join('')}`);
}
const G = 1000;
const lev = (o = {}) => ({ id: 't', n: 7, seed: 1, name: 't', theme: 'garden', W: 4000, H: 1250, par: 3, ground: [[0, G], [4000, G]], lumps: [], holes: [], tee: { x: 300, y: G }, toilets: [T('toilet', 3500)], cup: 0, far: 3920, ponds: [], blocks: [], statics: [], critters: [], food: [], gadgets: [], ...o });
function T(t, x, o = {}) { return { t, x, y: G - TOILETS[t].h / 2, face: -1, a: 0, goal: true, lid: false, on: null, hang: null, ...o }; }
const B = (m, s, x, bottom = G, up = false) => { const d = SHAPES[s], h = up ? d.w : d.h || d.r * 2; return { m, s, x, y: bottom - h / 2, a: up ? Math.PI / 2 : 0 }; };
const world = (l, o = {}) => createWorld({ level: lev(l), animal: 'rabbit', seed: 3, arrive: 'pop', ...o });
const POND = { ground: [[0, G], [1200, G], [1300, G + 130], [1900, G + 130], [2000, G], [4000, G]], ponds: [{ x0: 1220, x1: 1980, y: G + 25 }] };
const sunk = (r) => r.holed && !r.gimme;      // the poo itself is in the cup
const steps = (w, n) => { const l = []; for (let i = 0; i < n; i++) { w.step(1 / 60); for (const e of w.events) l.push({ ...e, at: i }); } return l; };
const has = (w, t) => w.debug.log.some((e) => e.type === t), at = (w) => [w.state.lie.x, w.state.lie.y].map((v) => Math.round(v)).join(',');
const shoot = (w, a, p, o) => { w.debug.fire(a, p, o); return w.debug.run(30); };
/** The first stroke of a sweep that does what is wanted. */
function find(w, want, { a0 = -1.45, a1 = -0.1, da = 0.05, p0 = 0, p1 = 1, dp = 0.05, opt = {} } = {}) { for (let a = a0; a <= a1; a += da) for (let p = p0; p <= p1 + 1e-9; p += dp) { const r = w.debug.simulate(a, p, opt); if (want(r)) return { a, p, r }; } return null; }
/** Everything that may change, as text. */
const whole = (w) => JSON.stringify([w.sim.save(), { ...w.sim.save(), terrain: 0 }, w.sim.phys.bodies.map((b) => [b.id, b.x, b.y, b.a, b.vx, b.vy, b.av, b.asleep, b._still]), w.state, w.lie, w.cam, w.figures, w.events, w.fxs.late, w.fx.partN, w.fx.parts.slice(0, w.fx.partN), w.fxs.R.s, w.items.slice(0, w.itemN), w.snapshot(), w.terrain.version, w.terrain.dirty], (k, v) => (k === 'terrain' || k === 'b' || k === 'parts' && !Array.isArray(v) || k === 'joint' || k === 'lidB' || k === 'b2' ? undefined : v));

/* ---------------------------------------------------------------- strokes and lies */
test('a stroke counts, the poo stops, he goes there', (ok, note) => {
  const w = world(); w.debug.run(2); ok(w.state.phase === 'aim' && w.state.from === 'tee' && w.state.strokes === 0, 'start ' + w.state.phase);
  const r = shoot(w, -0.6, 0.5), st = w.state, order = w.debug.log.map((e) => e.type).filter((t) => ['stroke', 'rest', 'poof', 'pop'].includes(t)).join(' ');
  ok(r.settled && st.phase === 'aim' && st.strokes === 1 && st.from === 'lie' && st.last === null, JSON.stringify(st)); ok(order === 'stroke rest poof pop', order); ok(Math.abs(st.lie.y - G) < 1.5, 'feet at ' + st.lie.y); ok(st.lie.x > 1200, 'x ' + st.lie.x);
  const f = w.figures[0]; ok(w.figures.length === 1 && f.pop === 1 && Math.abs(f.x - st.lie.x) < 0.01 && f.pose === 'idle' && f.face === 1, 'figure ' + JSON.stringify(f)); ok(Math.abs(st.dist - Math.hypot(st.cup.x - st.lie.x, st.cup.y - st.lie.y)) < 1e-6, 'dist'); ok(w.old.length === 1, 'the old poo'); note(`lie ${at(w)}, ${r.time.toFixed(1)} s until he may play again`);
  const x = st.lie.x; shoot(w, Math.PI + 0.6, 0.2); ok(w.state.lie.x < x - 100 && w.state.strokes === 2, 'backwards: ' + at(w));
});
test('phases: arrive, aim, pull, flight, poof', (ok) => {
  const w = createWorld({ level: lev() }), seen = [], ev = []; let look = null; for (let i = 0; i < 400 && w.state.phase !== 'aim'; i++) { if (seen.at(-1) !== w.state.phase) seen.push(w.state.phase); if (i === 30) look = { ...w.cam }; w.step(1 / 60); ev.push(...w.events.map((e) => e.type)); }
  ok(ev.join(' ') === 'arrive land', ev.join(' ')); ok(Math.abs(look.x - w.state.cup.x) < 900, 'it does not open on the cup: ' + look.x); ok(Math.abs(w.figures[0].y - G) < 1, 'landed at ' + w.figures[0].y); ok(w.items.slice(0, w.itemN).some((o) => o.s === 'golf.pipe') , 'no pipe');
  w.pointer('down', 1000, 500, { sx: 800, sy: 400, id: 1, px: 0.8 }); seen.push(w.state.phase); w.pointer('move', 0, 0, { sx: 700, sy: 480, id: 1, px: 0.8 }); w.step(); ok(w.figures[0].pose === 'bend' && w.figures[0].face === -1 && w.figures[0].aim < 0 && w.figures[0].pull > 0.3, 'bend ' + JSON.stringify(w.figures[0])); ok(w.fx.dots.n > 5, 'dots'); ok(w.pull.len > 14, 'pull.len'); ok(w.events.some((e) => e.type === 'stretch'), 'stretch');
  w.pointer('up', 0, 0, { sx: 700, sy: 480, id: 1, px: 0.8 }); seen.push(w.state.phase); w.step(); ok(w.figures[0].pose === 'poop', 'poop'); for (let i = 0; i < 1500 && w.state.phase !== 'aim'; i++) { if (seen.at(-1) !== w.state.phase) seen.push(w.state.phase); w.step(); } ok(seen.join(' ') === 'arrive pull flight poof', seen.join(' ')); ok(w.state.strokes === 1, 'strokes');
});
test('the pull: from anywhere, a short one costs nothing, a tap in the air does nothing', (ok) => {
  const ends = [[200, 200], [900, 700], [1500, 100]].map(([sx, sy]) => { const w = world(); w.debug.skip(); w.pointer('down', sx, sy, { sx, sy, id: 0, px: 1 }); for (let i = 1; i <= 8; i++) { w.pointer('move', 0, 0, { sx: sx - 15 * i, sy: sy + 10 * i, id: 0, px: 1 }); w.step(); } w.pointer('up', 0, 0, { sx: sx - 120, sy: sy + 80, id: 0, px: 1 }); w.debug.run(30); return at(w); }); ok(ends[0] === ends[1] && ends[1] === ends[2], ends.join(' '));
  const w = world(); w.debug.skip(); const pull = (dx, up = 'up') => { w.pointer('down', 0, 0, { sx: 500, sy: 500, id: 0, px: 1 }); w.pointer('move', 0, 0, { sx: 500 + dx, sy: 500, id: 0, px: 1 }); w.step(); w.pointer(up, 0, 0, { sx: 500 + dx, sy: 500, id: 0, px: 1 }); }; pull(-20); ok(w.state.phase === 'aim' && w.state.strokes === 0, 'short'); pull(-200, 'cancel'); ok(w.state.phase === 'aim' && w.state.strokes === 0, 'cancel');
  const a = world(), b = world(); for (const q of [a, b]) { q.debug.skip(); q.debug.fire(-0.8, 0.7); } steps(a, 30); steps(b, 30); a.pointer('down', 900, 300, { id: 0 }); a.pointer('up', 900, 300, { id: 0 }); a.key('Space', true); a.debug.run(30); b.debug.run(30); ok(at(a) === at(b) && a.state.strokes === 1, 'a tap changed the flight');
  a.pointer('down', NaN, 3, {}); a.wheel(NaN, 0, 0); a.pointer('up', 1, 1); a.key('Nope', true); ok(true, '');
});
test('the mark: kept for the spot, back after a hazard', (ok) => {
  const w = world(POND), pull = (dx, dy) => { w.pointer('down', 0, 0, { sx: 500, sy: 500, id: 0, px: 1 }); w.pointer('move', 0, 0, { sx: 500 + dx, sy: 500 + dy, id: 0, px: 1 }); w.step(); w.pointer('up', 0, 0, { sx: 500 + dx, sy: 500 + dy, id: 0, px: 1 }); w.debug.run(30); }; w.debug.skip(); ok(w.mark === null, 'a mark too soon');
  let hit = null; for (let d = 60; d <= 240 && !hit; d += 10) { const L = d * 190 / 240, p = (L - 20) / 170, r = w.debug.simulate(Math.atan2(-0.6, 1), p); if (r.out === 'water') hit = d; } ok(hit, 'nothing goes in the water'); const u = Math.hypot(1, 0.6); pull(-hit / u, hit * 0.6 / u); ok(w.state.last === 'water' && w.mark && Math.abs(w.mark.x - (w.state.lie.x - hit / u * 190 / 240)) < 0.01, 'mark ' + JSON.stringify([w.state.last, w.mark])); w.step(); ok(w.fx.bands.filter((b) => b.under).length === 4, 'not drawn');
  pull(-240, 170); if (w.state.from === 'lie') ok(w.mark === null, 'the mark followed him');
});
test('gentle slopes hold it, steep ones do not', (ok) => {
  for (const id of ANIMAL_IDS) { const go = (deg) => { const k = Math.tan(deg * Math.PI / 180); return createWorld({ level: lev({ H: 2600, ground: [[0, 400], [800, 400], [4000, 400 + 3200 * k]], tee: { x: 900, y: 400 + 100 * k }, toilets: [T('toilet', 300, { y: 305 })], far: 9999 }), animal: id, arrive: 'pop' }).debug.simulate(-1.2, 0.05); }; ok(go(8).end.x < 1500 && !go(8).out, `${id} rolls away on 8 degrees: ${go(8).end.x}`); if (id !== 'cow' && id !== 'wombat') ok(go(28).end.x > 2500 || go(28).out, `${id} sticks to 28 degrees: ${go(28).end.x}`); }
});

/* ---------------------------------------------------------------- trouble */
test('water sends him back to where he played from', (ok) => {
  const w = world(POND); shoot(w, -0.7, 0.15); const from = at(w), n = w.old.length, f = find(w, (r) => r.out === 'water'); ok(w.state.from === 'lie' && f, 'setup ' + from); shoot(w, f.a, f.p); const e = w.debug.log.find((q) => q.type === 'splash');
  ok(at(w) === from && w.state.last === 'water' && w.state.strokes === 2 && w.state.phase === 'aim', JSON.stringify(w.state)); ok(e && Math.abs(e.y - (G + 25)) < 1, 'splash at ' + (e && e.y)); ok(!has(w, 'rest') && !has(w, 'poof'), 'he moved'); ok(w.old.length === n, 'a poo on the water'); ok(w.debug.log.length && w.fx.ponds.length === 1 && Math.abs(w.fx.ponds[0].depth - 105) < 2, 'pond ' + JSON.stringify(w.fx.ponds)); shoot(w, -0.7, 0.1); ok(w.state.last !== 'water', 'last stays');
});
test('too far sends him to the tee, stopped or flown off', (ok) => {
  const w = world({ far: 3000, W: 4000 }); shoot(w, -0.6, 0.3); const x = w.state.lie.x, f = find(w, (r) => r.out === 'far' && r.end.x < 3900); ok(f, 'no such stroke'); shoot(w, f.a, f.p); ok(w.state.from === 'tee' && w.state.lie.x === 300 && w.state.last === 'far' && has(w, 'far') && has(w, 'poof') && has(w, 'pop'), 'stopped: ' + JSON.stringify(w.state)); ok(w.snapshot().lie === null && w.snapshot().strokes === 2, 'snapshot');
  shoot(w, -0.6, 0.3); ok(Math.abs(w.state.lie.x - x) < 0.01, 'the same stroke from the tee ends elsewhere'); w.debug.place(3000 - 10, G); shoot(w, -0.7, 0.9); ok(w.state.last === 'far' && w.state.from === 'tee', 'off the right end: ' + w.state.last);
  const t = world({ far: 700 }); t.debug.fire(-0.5, 0.3); t.debug.run(30); ok(t.state.phase === 'aim' && t.state.from === 'tee' && !has(t, 'poof'), 'at the tee already');
});
test('lost: off the left end, or out of the bottom', (ok) => {
  const w = world(); shoot(w, -0.6, 0.2); const from = at(w); shoot(w, Math.PI + 0.7, 1); ok(w.state.last === 'lost' && at(w) === from && has(w, 'lost') && w.state.strokes === 2, JSON.stringify(w.state));
  const h = world({ holes: [[[900, 900], [1500, 900], [1500, 1400], [900, 1400]]] }), f = find(h, (r) => r.out === 'lost'); ok(f, 'nothing falls out'); if (f) { shoot(h, f.a, f.p); ok(h.state.last === 'lost' && h.state.from === 'tee', 'bottom ' + h.state.last); }
});
test('still moving after flightMax: it stops where it is', (ok, note) => {
  const w = world({ gadgets: [{ t: 'fan', x: 700, y: 962, a: -Math.PI / 2 }], statics: [{ s: 'post', x: 610, y: 700, a: 0 }, { s: 'post', x: 610, y: 500, a: 0 }, { s: 'post', x: 790, y: 700, a: 0 }, { s: 'post', x: 790, y: 500, a: 0 }, { s: 'post', x: 610, y: 300, a: 0 }, { s: 'post', x: 790, y: 300, a: 0 }] });
  const f = find(w, (r) => r.out === 'stuck', { da: 0.04, dp: 0.04 }); ok(f, 'nothing hovers'); if (!f) return; const r = shoot(w, f.a, f.p); note(`${r.time.toFixed(1)} s`); ok(w.state.last === 'stuck' && w.state.from === 'lie' && w.state.phase === 'aim', JSON.stringify(w.state)); steps(w, 60); ok(Math.abs(w.state.lie.y - w.sim.under(w.state.lie.x, w.state.lie.y - 5)) < 2, 'in the air: ' + at(w));
});

/* ---------------------------------------------------------------- the cup */
test('the cup ends the hole: result, flush, dive, done', (ok, note) => {
  const w = world({ par: 2 }); shoot(w, -0.6, 0.4); const f = find(w, (r) => r.holed && !r.gimme); ok(f, 'no way in'); if (!f) return; w.debug.fire(f.a, f.p); const l = steps(w, 1200).map((e) => [e.type, e.at]), t = (n) => { const e = l.find((q) => q[0] === n); return e ? e[1] / 60 : null; }, st = w.state;
  ok(st.phase === 'done' && st.done && st.strokes === 2 && st.result && st.result.strokes === 2 && st.result.par === 2 && st.result.diff === 0 && st.result.name === scoreName(2, 2) && !st.result.gaveUp, JSON.stringify(st.result)); for (const n of ['plop', 'flag', 'holed', 'flush', 'cheer', 'dive']) ok(t(n) !== null, 'no ' + n); ok(l.filter((e) => e[0] === 'flush').length === 2, 'flushes'); note(`plop ${t('plop')}, dive +${(t('dive') - t('plop')).toFixed(2)} s`);
  ok(!w.debug.fire(-1, 1) && w.state.strokes === 2, 'played on'); ok(w.giveUp() === false, 'gave up a finished hole'); ok(!w.items.slice(0, w.itemN).some((o) => o.s.startsWith('golf.flag')), 'the flag is still there'); ok(w.snapshot().result.strokes === 2, 'snapshot');
  const v = world(); const g = find(v, (r) => r.holed && !r.gimme); shoot(v, g.a, g.p); ok(v.state.result.name === 'Hole in one', v.state.result.name);
});
for (const t in TOILETS) test(`cup ${t}: every animal gets in, and nobody gets stuck in it`, (ok, note) => {
  const Q = TOILETS[t].sensor, inBowl = (x, y) => { x *= w.debug.toilets()[0].face; return x > Q[0] && x < Q[2] && y > Q[1] + 1 && y < Q[3] + 12; };
  const out = [], w = world({ toilets: [T(t, 1700, { face: t === 'urinal' ? -1 : 1 })] }), m = w.state.cup; for (const animal of ANIMAL_IDS) { let n = 0, k = 0, s = 0; for (let a = -1.42; a <= -0.5; a += 0.04) for (let p = 0.1; p <= 1; p += 0.03) { const r = w.debug.simulate(a, p, { animal }); k++; if (r.holed && !r.gimme) n++; else if (!r.out && r.end.y < G - 5 && inBowl(r.end.x - 1700, r.end.y - w.debug.toilets()[0].y)) s++; } ok(n, animal + ' never'); ok(!s, `${animal} lay in the bowl ${s} times`); out.push(`${animal} ${(100 * n / k).toFixed(1)}`); } note('% of lobs: ' + out.join(', '));
});
test('giving up', (ok) => {
  const w = world({ par: 2 }, { resume: { lie: null, strokes: 7, held: [] } }); w.debug.skip(); w.step(); ok(!w.state.canGiveUp, 'too soon'); shoot(w, -1.3, 0.1); w.step(); ok(w.state.strokes === 8 && w.state.canGiveUp, 'not offered at par + 6'); ok(w.giveUp() === true && w.state.done && w.state.phase === 'done' && w.state.result.gaveUp && w.state.result.strokes === 2 + GOLF.giveUp + 1 && w.state.result.diff === 7, JSON.stringify(w.state.result)); w.step();
});

/* ---------------------------------------------------------------- close enough */
test('a gimme: beside the cup he just sits down, for one stroke', (ok, note) => {
  const w = world(), f = find(w, (r) => r.gimme); ok(f && f.r.holed && f.r.strokes === 2 && f.r.next === null, 'simulate ' + JSON.stringify(f)); if (!f) return; w.debug.fire(f.a, f.p); while (w.state.phase === 'flight') w.step();
  const s = w.snapshot(); ok(w.state.strokes === 2 && s.strokes === 2 && s.result && s.result.gimme === true && w.state.phase === 'poof', 'at once: ' + JSON.stringify(s)); ok(!w.giveUp() && !w.state.done, 'gave up on it');
  const l = steps(w, 420), t = (n) => { const e = l.find((q) => q.type === n); return e ? e.at / 60 : -1; }, order = l.map((e) => e.type).filter((n) => ['gimme', 'plop', 'flag', 'holed', 'cheer', 'dive'].includes(n)).join(' '), g = l.find((e) => e.type === 'gimme'), r = w.state.result;
  ok(order === 'gimme plop flag holed cheer dive', order); ok(l.filter((e) => e.type === 'flush').length === 2, 'flushes'); ok(g && Math.abs(g.x - f.r.end.x) < 1, 'where'); ok(w.state.done && w.state.strokes === 2 && r.strokes === 2 && r.gimme && r.name === scoreName(2, 3), JSON.stringify(r)); note(`stopped +${t('gimme').toFixed(2)} gimme +${(t('holed') - t('gimme')).toFixed(2)} holed`);
  const v = world(); v.debug.fire(f.a, f.p); while (v.state.phase === 'flight') v.step(); let n = 0; while (v.state.phase !== 'holed' && n++ < 400) { v.skip(); v.step(); } ok(n < 60, 'not hurried: ' + n / 60);
  const z = world(); z.debug.fire(f.a, f.p, { food: ['nugget'] }); z.debug.run(30); ok(z.state.done && z.state.result.strokes === 1 && z.state.result.name !== 'Hole in one', 'with a nugget ' + JSON.stringify(z.state.result));
  const b = world({}, { resume: { lie: f.r.end, strokes: 4, held: [] } }); b.debug.skip(); b.debug.run(30); ok(b.state.done && b.state.result.gimme && b.state.strokes === 5, 'an old save beside the cup ' + JSON.stringify(b.state));
});
test('a gimme: where, and where not', (ok) => {
  const near = (l, x, y, o) => { const w = world(l, o); w.debug.skip(); return w.sim.close(x, y); }, at = (t, x = 1500, o = {}) => ({ toilets: [T(t, x, o)] });
  for (const t in TOILETS) { const e = TOILETS[t].w / 2; for (const s of [-1, 1]) { ok(near(at(t), 1500 + s * (e + 28), G), `${t} ${s}: right beside it`); ok(!near(at(t), 1500 + s * 300, G), `${t} ${s}: 300 away`); } ok(near(at(t), 1500 + e * 0.8, G - TOILETS[t].h), t + ': on top of it'); }
  ok(near(at('toilet'), 1500 - 85 - 60, G, { animal: 'elephant' }), 'an elephant beside a toilet');
  const high = { ground: [[0, G], [1400, G], [1405, G - 260], [1600, G - 260], [1605, G], [4000, G]], toilets: [T('toilet', 1500, { y: G - 355 })] }; ok(!near(high, 1370, G), 'under a high ledge'); ok(near(high, 1500 - 60, G - 450), 'up on it');
  const shelf = { toilets: [T('toilet', 1500, { y: G - 355 })], statics: [{ s: 'shelf320', x: 1500, y: G - 246, a: 0 }] }; ok(!near(shelf, 1500, G) && !near(shelf, 1400, G), 'under a high shelf'); ok(near(shelf, 1500 - 120, G - 260), 'on the shelf');
  const pit = { ground: [[0, G], [1410, G], [1412, G + 117], [1588, G + 117], [1590, G], [4000, G]], toilets: [T('toilet', 1500, { y: G + 22, face: 1 })] }; ok(!near(pit, 1640, G), 'a bowl level with the ground is a putt');
  ok(!near({ ...at('toilet'), blocks: [B('tile', 'big', 1375), B('tile', 'big', 1375, G - 96), B('tile', 'big', 1375, G - 192)] }, 1318, G), 'through a wall of blocks');
  ok(!near({ ...at('toilet'), ...{ ground: [[0, G], [1380, G], [1385, G - 400], [1395, G - 400], [1400, G], [4000, G]] } }, 1350, G), 'through a wall of dirt');
});
test('a gimme: wherever no stroke goes in, it is one', (ok, note) => {
  const miss = []; let jams = 0, n = 0, open = 0; for (const t in TOILETS) for (const low of [-80, 0, 45]) for (const face of [-1, 1]) for (const animal of ['rabbit', 'cow', 'elephant']) { if (t === 'urinal' && face === 1) continue;      // (its back: from there nothing ever goes in, however far away)
    const e = TOILETS[t].w / 2, g = low ? [[0, G + low], [1500 - e - 6, G + low], [1500 - e - 5, G], [1500 + e + 5, G], [1500 + e + 6, G + low], [4000, G + low]] : [[0, G], [4000, G]], w = world({ H: 1400, ground: g, tee: { x: 300, y: G + low }, toilets: [T(t, 1500, { face })] }, { animal }); w.debug.skip();
    for (let gap = 25; gap <= (t === 'urinal' ? 105 : 125); gap += 20) { const from = { x: 1500 - e - gap, y: G + low }; n++; const c = w.sim.close(from.x, from.y); let k = 0; for (let i = 0; i < 22 && !k; i++) for (let p = 0; p <= 0.7 && !k; p += 0.05) if (sunk(w.debug.simulate(-0.35 - i * 0.055, p, { from }))) k++; if (!k) { jams++; if (!c) miss.push(`${t} ${face} ${animal} feet ${low} gap ${gap}`); } else if (c) open++; } }
  note(`${n} places, ${jams} hopeless, ${open} more count although something goes in`); ok(!miss.length, miss.length + ' hopeless and not a gimme: ' + miss.slice(0, 12).join('; '));
});
if (hole) test('hole 31 of course 1234, the cow', (ok, note) => {
  const w = createWorld({ level: hole(1234, 31), animal: 'cow', seed: 1, arrive: 'pop' }); w.debug.skip(); const r = w.debug.simulate(-Math.PI / 4, 1); note(JSON.stringify(r)); ok(r.gimme && r.holed && r.strokes === 2 && Math.abs(r.end.x - 3911) < 3, 'the tee shot'); ok(!w.sim.close(r.end.x - 300, r.end.y), '300 further left'); let n = 0; for (let a = -178; a <= -2; a += 8) for (let p = 0.04; p <= 1; p += 0.08) if (sunk(w.debug.simulate(a * Math.PI / 180, p, { from: r.end }))) n++; ok(n === 0, 'it was no trap: ' + n);
  shoot(w, -Math.PI / 4, 1); ok(w.state.done && w.state.result.strokes === 2 && w.state.result.gimme, JSON.stringify(w.state.result));
});

/* ---------------------------------------------------------------- food */
test('food: eaten by touch, tray of three, two a stroke', (ok) => {
  const w = world({ food: [{ id: 'gum', x: 1000, y: G - 24 }, { id: 'nut', x: 1050, y: G - 24 }, { id: 'lemon', x: 1100, y: G - 24 }, { id: 'coffee', x: 1150, y: G - 24 }], critters: [{ t: 'bubble', x: 600, y: 700, food: 'chili' }] }); w.debug.skip(); const f = find(w, (r) => w.ghost.held.length === 3); ok(f, 'cannot eat three'); if (!f) return; shoot(w, f.a, f.p); ok(w.state.held.length === 3 && has(w, 'food'), JSON.stringify(w.state.held)); const left = w.debug.foods().filter((q) => !q.gone).length, bub = w.debug.critters().filter((c) => !c.gone && c.food).length; ok(left + bub === 2, `the fourth is gone: ${left} ${bub}`);
  const h = w.state.held.slice(); ok(w.useFood(0) && w.useFood(1) && !w.useFood(0), 'two a stroke'); ok(w.state.fed.join() === [h[0], h[2]].join() && w.state.held.join() === h[1], 'tray ' + JSON.stringify(w.state)); ok(w.snapshot().held.length === 3, 'eaten and not played: the save must keep it'); ok(w.fig.pose === 'eat', 'eat'); w.step(); ok(w.events.filter((e) => e.type === 'gulp').length === 2, 'gulp'); w.step(); ok(!w.events.some((e) => e.type === 'gulp'), 'gulp twice'); w.debug.fire(-0.6, 0.3); ok(w.sim.shot.fed.length === 2 && w.snapshot().held.length === 1, 'not fed'); w.debug.run(30); ok(w.state.fed.length === 0, 'fed stays');
});
test('each supercharge does something', (ok, note) => {
  const w = world({ W: 9000, far: 8900, ground: [[0, G], [9000, G]], toilets: [T('toilet', 8000)] }), base = w.debug.simulate(-0.6, 0.6), out = [`none ${Math.round(base.end.x)}`]; for (const f of FOOD_IDS) { const r = w.debug.simulate(-0.6, 0.6, { food: [f] }); out.push(`${f} ${Math.round(r.end.x)}${r.out || ''}`); if (!['lemon', 'magnet'].includes(f)) ok(Math.abs(r.end.x - base.end.x) > 8 || ['nut', 'nugget'].includes(f), `${f} is the same as nothing`); if (f === 'nugget') ok(r.end.x === base.end.x, 'the nugget changes the flight'); ok(!r.out, `${f} ${r.out}`); } note('where the same stroke ends: ' + out.join(', '));
  const c = world({ toilets: [T('toilet', 1500)] }); let n = 0, m = 0; for (let a = -1.3; a < -0.4; a += 0.05) for (let p = 0.1; p < 0.9; p += 0.05) { if (sunk(c.debug.simulate(a, p))) n++; if (sunk(c.debug.simulate(a, p, { food: ['magnet'] }))) m++; } note(`strokes that go in: ${n}, with a magnet ${m}`); ok(m > n * 2, 'the magnet hardly helps');
  const l = world({ blocks: [B('tile', 'big', 900), B('tile', 'big', 900, G - 96), B('tile', 'big', 900, G - 192)] }), a = l.debug.simulate(-0.15, 0.8).end.x, b = l.debug.simulate(-0.15, 0.8, { food: ['lemon'] }).end.x; ok(b > a + 200, `lemon ${a} ${b}`);
  shoot(w, -0.7, 0.5, { food: ['chili'] }); ok(has(w, 'explode') && w.state.from === 'lie' && Math.abs(w.state.lie.y - G) < 2, 'chili ' + at(w)); shoot(w, -0.7, 0.3, { food: ['sprinkles'] }); ok(w.old.length === 3, 'three poos: ' + w.old.length); shoot(w, -0.7, 0.3, { food: ['prune'] }); ok(w.state.phase === 'aim', 'prune');
});

/* ---------------------------------------------------------------- places to stand */
test('tight spots: by a wall, under a shelf, in a pit, on a slope, in a block', (ok) => {
  const far = (w, a, p, m) => { const r = w.debug.simulate(a, p); ok(!r.out && Math.hypot(r.end.x - w.state.lie.x, r.end.y - w.state.lie.y) > 150, `${m}: ${JSON.stringify(r)}`); };
  for (const animal of ANIMAL_IDS) {
    const d = ANIMALS[animal].poo, r = d.r || d.w / 2, o = { animal }, wall = { ground: [[0, G], [1000, G], [1003, 700], [4000, 700]], toilets: [T('toilet', 3500, { y: 605 })] }; let w = world(wall, o); w.debug.place(1000 - r - 2, G); far(w, -1.75, 0.7, animal + ' by a wall, up and back');
    w = world({ statics: [{ s: 'shelf320', x: 1000, y: G - 2 * r - 20, a: 0 }] }, o); w.debug.place(1000, G); far(w, -0.05, 0.8, animal + ' under a shelf'); w = world({ ground: [[0, G - 150], [900, G - 150], [960, G + 150], [1040 + 2 * r, G + 150], [1100 + 2 * r, G - 150], [4000, G - 150]], tee: { x: 300, y: G - 150 }, toilets: [T('toilet', 3500, { y: G - 245 })] }, o); w.debug.place(1000 + r, G + 150); far(w, -1.45, 0.8, animal + ' in a pit');
    w = world({ blocks: [B('tile', 'big', 1000)] }, o); w.debug.place(1000, G); far(w, -0.8, 0.6, animal + ' in a block'); ok(w.debug.blocks()[0].hp > 0, 'it broke');
  }
});
test('he goes along with a lift, and drops when his perch goes', (ok) => {
  const w = world({ gadgets: [{ t: 'mover', x: 900, y: 800, x2: 1300, y2: 800 }] }); w.debug.skip(); const f = find(w, (r) => !r.out && Math.abs(r.end.y - 786) < 3, { da: 0.03, dp: 0.03 }); ok(f, 'nothing stays on it'); if (f) { shoot(w, f.a, f.p); ok(w.lie.on && w.lie.on.mover === 0, 'on ' + JSON.stringify(w.lie)); const d = w.state.lie.x - w.sim.gadgets[0].x, x = w.state.lie.x; steps(w, 90); ok(Math.abs(w.state.lie.x - w.sim.gadgets[0].x - d) < 0.01 && Math.abs(w.state.lie.x - x) > 20 && w.figures[0].x === w.lie.x, 'left behind'); const r = w.debug.simulate(-0.8, 0.5); shoot(w, -0.8, 0.5); ok(Math.abs(w.state.lie.x - r.end.x) < 0.01, 'the tried stroke from it was another'); }
  const b = world({ blocks: [B('wood', 'big', 1000), B('wood', 'big', 1000, G - 96)] }); b.debug.place(1000, G - 192); steps(b, 20); ok(Math.abs(b.state.lie.y - (G - 192)) < 1.5, 'not on the tower ' + at(b)); for (const e of b.debug.blocks()) { b.sim.phys.removeBody(e.b); e.gone = true; e.b = null; } steps(b, 60); ok(Math.abs(b.state.lie.y - G) < 1.5 && b.figures[0].y === b.lie.y, 'hangs in the air ' + at(b));
});
test('what happens between two steps comes with the next one, once', (ok) => {
  const w = world(); w.debug.skip(); w.step(); w.step(); w.debug.give('gum'); w.useFood(0); w.pointer('down', 0, 0, { sx: 500, sy: 500, id: 0, px: 1 }); w.pointer('move', 0, 0, { sx: 400, sy: 580, id: 0, px: 1 }); w.pointer('up', 0, 0, { sx: 400, sy: 580, id: 0, px: 1 }); ok(!w.events.some((e) => e.type === 'stroke'), 'before the step'); const l = steps(w, 5).filter((e) => e.type === 'gulp' || e.type === 'stroke'); ok(l.map((e) => e.type + e.at).join() === 'gulp0,stroke0', JSON.stringify(l));
});
test('state.poo: the poo in the air, else null', (ok) => {
  const w = world(); w.debug.skip(); w.step(); ok(w.state.poo === null, 'aim'); w.debug.fire(-0.7, 0.6); ok(w.state.poo && w.state.poo.x === w.sim.shot.main.b.x, 'at once'); let n = 0; while (w.state.phase === 'flight') { const b = w.sim.shot.main.b; ok(w.state.poo && w.state.poo.x === b.x && w.state.poo.y === b.y, 'not where it is'); w.step(); n++; } ok(n > 60 && w.state.poo === null, 'afterwards');
  const p = world({ gadgets: [{ t: 'pipe', x: 900, y: 800, a: Math.PI, x2: 2800, y2: 700, a2: 0 }] }), f = find(p, (r) => r.end.x > 2850, { da: 0.04, dp: 0.04, p1: 0.5 }); p.debug.fire(f.a, f.p); let gap = false; while (p.state.phase === 'flight') { p.step(); if (p.state.phase === 'flight' && !p.state.poo) gap = true; if (p.state.poo && !isFinite(p.state.poo.x)) ok(false, 'pipe'); } ok(gap, 'seen inside the pipe');
});
test('the gold nugget: a free stroke', (ok) => {
  const w = world(); shoot(w, -0.6, 0.3); w.debug.give('nugget'); w.useFood(0); ok(w.snapshot().held.join() === 'nugget', 'eaten, not played'); w.debug.fire(-0.6, 0.3); steps(w, 1); const e = w.events.find((q) => q.type === 'stroke'), m = w.snapshot(); ok(e && e.free === true && e.n === 1, 'event ' + JSON.stringify(e)); ok(w.state.strokes === 1 && m.strokes === 1 && m.held.length === 0, 'in the air ' + JSON.stringify(m)); const x = w.state.lie.x; w.debug.run(30); ok(w.state.strokes === 1 && w.state.lie.x > x + 200, 'he does not go there'); shoot(w, -0.6, 0.3); ok(w.state.strokes === 2, 'the next one counts');
  const h = world(POND); h.debug.skip(); const f = find(h, (r) => r.out === 'water'); shoot(h, f.a, f.p, { food: ['nugget'] }); ok(h.state.last === 'water' && h.state.strokes === 0 && !h.setAnimal('cow'), 'in the water'); const c = world(), g = find(c, (r) => r.holed && !r.gimme); shoot(c, -0.6, 0.02); const k = find(c, (r) => r.holed && !r.gimme); shoot(c, k.a, k.p, { food: ['nugget'] }); ok(c.state.result.strokes === 1 && c.state.result.diff === -2, JSON.stringify(c.state.result));
  const z = world(); shoot(z, g.a, g.p, { food: ['nugget'] }); ok(z.state.done && z.state.result.strokes === 0 && typeof z.state.result.name === 'string', 'straight in for nothing: ' + JSON.stringify(z.state.result));
});
test('the save: any moment, and back on the same spot', (ok) => {
  const l = { ...POND, food: [{ id: 'gum', x: 900, y: G - 24 }] }, w = world(l); w.debug.skip(); shoot(w, -0.4, 0.05); const s = JSON.parse(JSON.stringify(w.snapshot())), b = createWorld({ level: lev(l), resume: s, arrive: 'pop' }); ok(at(b) === at(w) && b.state.lie.x === w.state.lie.x && b.state.strokes === 1 && b.state.from === 'lie' && b.state.held.join() === w.state.held.join(), JSON.stringify([s, b.state])); ok(b.state.phase === 'arrive', b.state.phase); steps(b, 25); ok(b.state.phase === 'aim' && b.state.lie.y === w.state.lie.y, 'straight away: ' + b.state.phase); ok(JSON.stringify(b.snapshot()) === JSON.stringify(s), 'the save of a resumed game');
  const before = w.snapshot(); w.debug.fire(-0.8, 0.9); steps(w, 20); const m = w.snapshot(); ok(w.state.phase === 'flight' && m.strokes === before.strokes + 1 && m.lie.x === before.lie.x && m.from === 'lie', 'in the air: ' + JSON.stringify(m)); while (w.state.phase === 'flight') w.step(); const p = w.snapshot(); w.debug.run(9); ok(JSON.stringify(p) === JSON.stringify(w.snapshot()), 'known when it stops');
  for (const r of [null, {}, { lie: { x: NaN, y: 1 }, strokes: 'x', held: ['nope', 'gum'] }, { lie: { x: 99999, y: -50 }, strokes: 2, held: null }]) { const q = createWorld({ level: lev(), resume: r, arrive: 'pop' }); q.debug.run(3); steps(q, 120); ok(q.state.phase === 'aim' && isFinite(q.state.lie.x), 'resume ' + JSON.stringify(r)); }
});
test('another golfer: only at the tee before the first stroke', (ok) => { const w = world(); ok(w.setAnimal('cow') && w.animal === 'cow' && !w.setAnimal('dragon'), 'at the tee'); w.debug.skip(); w.step(); ok(w.figures[0].id === 'cow' && w.setAnimal('goose'), 'aim'); shoot(w, -0.6, 0.3); ok(!w.setAnimal('cow') && w.old[0].animal === 'goose', 'later'); });

/* ---------------------------------------------------------------- trying strokes */
test('simulate: the world is unchanged, and the real stroke is the same', (ok, note) => {
  let n = 0, k = 0; for (const [i, l] of DEVHOLES.entries()) for (const animal of ANIMAL_IDS) {
    const w = createWorld({ level: l, animal, seed: 5 + i, arrive: 'pop' }); steps(w, 40 + 13 * i); for (let s = 0; s < 3 && !w.state.result; s++) { const a = -0.35 - 0.3 * ((s + i + n) % 4), p = 0.35 + 0.2 * ((n + s) % 4), was = whole(w), r = w.debug.simulate(a, p, { food: s === 1 ? [FOOD_IDS[n % 10]] : [] }); w.debug.simulate(-2, 0.4, { from: { x: 700, y: 600 }, food: ['chili'], animal: 'elephant' }); if (whole(w) !== was) ok(false, `${l.name} ${animal}: it changed`); const again = w.debug.simulate(a, p, { food: s === 1 ? [FOOD_IDS[n % 10]] : [] }); ok(JSON.stringify(again) === JSON.stringify(r), 'twice, two answers');
      w.debug.fire(a, p, { food: s === 1 ? [FOOD_IDS[n % 10]] : [] }); while (w.state.phase === 'flight') w.step(); k++; const e = w.sim.outcome; ok(e.end.x === r.end.x && e.end.y === r.end.y && e.holed === (r.holed && !r.gimme) && !!(w.state.result && w.state.result.gimme) === r.gimme && e.out === r.out, `${l.name} ${animal} ${s}: ${JSON.stringify([r, e.end, e.out])}`); if (r.next && !w.lie.on) ok(Math.abs(w.state.lie.x - r.next.x) < 1e-9 && Math.abs(w.state.lie.y - r.next.y) < 1e-9, 'next'); w.debug.run(20); } n++; } note(`${k} strokes compared to the last bit`);
});
test('the same strokes twice give the same hole', (ok) => { const run = () => { const w = createWorld({ level: DEVHOLES[3], animal: 'hippo', seed: 9 }); const o = []; for (const [a, p] of [[-0.2, 0.7], [-0.7, 0.8], [-1.1, 0.6], [-0.5, 0.5]]) { shoot(w, a, p); o.push(w.state.lie.x, w.state.lie.y, w.cam.x, w.sim.rng.s); } return JSON.stringify([o, w.sim.save().blocks]); }; ok(run() === run(), 'different'); });
test('a long random walk: always a valid state', (ok, note) => {
  let n = 0, seed = 1; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, S = new Set(SPRITES), odd = new Set(); for (const l of DEVHOLES) for (let g = 0; g < 6; g++) { const w = createWorld({ level: l, animal: ANIMAL_IDS[(g * 3) % 8], seed: g }); for (let s = 0; s < 14 && !w.state.done; s++) { if (R() < 0.3) { w.debug.give(FOOD_IDS[Math.floor(R() * 10)]); w.useFood(0); } if (!w.debug.fire(-R() * Math.PI, R())) break; for (let i = 0; i < 1500 && !['aim', 'done'].includes(w.state.phase); i++) { w.step(); const L = w.state.lie, c = w.cam; if (!isFinite(L.x + L.y + c.x + c.y + c.zoom) || w.figures.some((f) => !isFinite(f.x + f.y + f.pop))) { ok(false, 'not a number'); return; } if (i % 9 === 0) for (let k = 0; k < w.itemN; k++) if (!S.has(w.items[k].s)) odd.add(w.items[k].s); } n++; if (!['aim', 'done'].includes(w.state.phase)) ok(false, `${l.name}: hangs in ${w.state.phase}`); if (w.state.phase === 'aim' && !w.lie.on && !w.terrain.solid(w.lie.x, w.lie.y + 14) && !w.sim.phys.raycast(w.lie.x, w.lie.y - 8, w.lie.x, w.lie.y + 25)) ok(false, `${l.name}: he stands on nothing at ${at(w)}`); } } note(`${n} strokes`); ok(!odd.size, 'unknown sprites: ' + [...odd]);
});

/* ---------------------------------------------------------------- the camera, the dirt, the engine's things */
test('camera: a third in, 68 % down, both shapes; look and back', (ok, note) => {
  for (const [vw, vh, wide] of [[1600, 900, 1900], [900, 1950, 1300]]) { VIEW.w = vw; VIEW.h = vh; const w = world({ W: 5000, far: 4900, toilets: [T('toilet', 4600)], H: 1600, ground: [[0, G], [5000, G]] }); w.debug.skip(); w.debug.place(2000, G); steps(w, 200); const sx = (2000 - w.cam.x) * w.cam.zoom / vw + 0.5, sy = (G - w.cam.y) * w.cam.zoom / vh + 0.5; note(`${vw} x ${vh}: he is at ${(100 * sx).toFixed(0)} %, ${(100 * sy).toFixed(0)} %, ${(vw / w.cam.zoom).toFixed(0)} units across`); ok(Math.abs(sx - 1 / 3) < 0.02 && Math.abs(sy - 0.68) < 0.02 && Math.abs(vw / w.cam.zoom - wide) < 10, 'framing'); ok(w.look() && w.state.look, 'look'); steps(w, 120); ok(vw / w.cam.zoom > 4900, 'overview ' + vw / w.cam.zoom); w.look(); ok(!w.state.look, 'back');
    w.debug.fire(-0.7, 0.7); let seen = true; while (w.state.phase === 'flight') { w.step(); const b = w.sim.shot.main.b; if (w.state.phase === 'flight' && (Math.abs(b.x - w.cam.x) > vw / 2 / w.cam.zoom || Math.abs(b.y - w.cam.y) > vh / 2 / w.cam.zoom)) seen = false; } ok(seen, 'it loses the poo'); w.resize(); w.debug.run(9); } VIEW.w = 1600; VIEW.h = 900;
});
test('dirt: outlines', (ok) => { const t = Terrain.fromLevel(lev({ holes: [[[1000, 1040], [1400, 1040], [1400, 1100], [1000, 1100]]], lumps: [[[600, 500], [900, 500], [900, 560], [600, 560]]] })); ok(Math.abs(t.floor(2000, 0) - G) < 0.3 && Math.abs(t.floor(700, 0) - 500) < 0.5 && t.outlines().length === 3, 'dirt'); });
test('bouncer, pipe, fan, lever and gate, beans, balloon still work', (ok) => {
  const tries = (l, o) => find(world(l), o, { da: 0.04, dp: 0.04 }), flat = world().debug.simulate(-0.8, 0.4).end.x; let w = world({ gadgets: [{ t: 'bouncer', x: 1000, y: G - 15, a: 0 }] }), f = find(w, (r) => r.end.x > 1650, { p1: 0.3, dp: 0.01 }); ok(f, 'bouncer'); w = world({ gadgets: [{ t: 'pipe', x: 900, y: 800, a: Math.PI, x2: 2800, y2: 700, a2: 0 }] }); f = find(w, (r) => r.end.x > 2850, { p1: 0.5 }); ok(f, 'pipe'); if (f) { shoot(w, f.a, f.p); ok(has(w, 'pipe'), 'pipe event'); }
  w = world({ gadgets: [{ t: 'fan', x: 900, y: 700, a: 0 }] }); f = find(w, () => w.ghost.gadgets[0].hitT > 0); ok(f, 'fan'); w = world({ gadgets: [{ t: 'lever', x: 1000, y: G - 38, gate: 1 }, { t: 'gate', x: 1400, y: G - 90, a: 0 }] }); f = find(w, () => w.ghost.gadgets[1].on, { a1: 0 }); ok(f, 'gate'); w = world({ gadgets: [{ t: 'beans', x: 1000, y: G - 31 }], blocks: [B('wood', 'big', 1120)] }); f = find(w, () => w.ghost.gadgets[0].gone, { a1: 0 }); ok(f, 'beans'); w = world({ gadgets: [{ t: 'balloon', x: 900, y: 600, holds: { kind: 'food', index: 0 } }], food: [{ id: 'gum', x: 900, y: 720 }] }); f = find(w, () => w.ghost.gadgets[0].gone); ok(f && flat, 'balloon');
});
console.log(`\n${ran - bad} of ${ran} passed`); process.exitCode = bad ? 1 : 0;
