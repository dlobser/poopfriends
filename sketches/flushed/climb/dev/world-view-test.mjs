// Proof of round 6 in the world: the live view, the camera's x, and the dirty duck. node dev/world-view-test.mjs   (WORLD=../world.next.js: a side copy; OLD=<file url>: compare the lying-down camera with an older world.js)
globalThis.ImageData = class { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } };
const { loadLevel } = await import('../mocklevel.js'), { createWorld } = await import(process.env.WORLD || '../world.js'), C = await import('../consts.js');
const base = await loadLevel(), DT = 1 / 60, { CELL, GW, VW, VH, VIEW, HEARTS } = C, IDS = Object.keys(C.POWERUPS); let bad = 0;
base.materials.push({ name: 'shaft', skin: [.6, .5, .3], flesh: [.8, .7, .5], flesh2: [.7, .6, .4], tough: 6, fixed: true });       // 5: a platform
const ok = (name, pass, info = '') => { if (!pass) bad++; console.log((pass ? 'ok   ' : 'FAIL ') + name + (info !== '' ? '   ' + info : '')); }, f1 = v => (+v).toFixed(1);
const lie = () => Object.assign(VIEW, { w: VW, h: VH, upright: false }), stand = (h = 1385) => Object.assign(VIEW, { w: 640, h, upright: true });
const run = (w, n, inp = {}, each) => { const evs = []; for (let i = 0; i < n; i++) { w.step(DT, typeof inp === 'function' ? inp(i) : inp); evs.push(...w.events); w.events.length = 0; if (each && each(i) === false) break; } return evs; };
const has = (evs, t) => evs.filter(e => e.type === t).length;
/** walls, a floor at 3480 (material 3) and boxes [x0, y0, x1, y1, material] */
const room = (boxes = [], o = {}, tune = {}, make = createWorld) => {
  const cells = new Uint8Array(GW * 900), put = (x0, y0, x1, y1, v) => { for (let r = y0 / CELL | 0; r < y1 / CELL; r++) for (let c = x0 / CELL | 0; c < x1 / CELL; c++) cells[r * GW + c] = v; };
  put(0, 3480, 1280, 3600, 3); put(0, 0, 40, 3600, 3); put(1240, 0, 1280, 3600, 3); for (const b of boxes) put(...b);
  const w = make({ ...base, cells, enemies: [], pools: [], lamps: [], pickups: [], checkpoints: [], streams: [], spawn: { x: 640, y: 3480 }, ...o }); Object.assign(w.tune, { drops: 0, armoured: 0, proof: 0, throwers: 0, ...tune }); w.restart(); return w;
};
/** the same made-up player every time: walks, jumps, eats, shoots, looks down */
const script = i => { const a = Math.floor(i / 47), h = Math.imul(a + 3, 2654435761) >>> 0; return { x: [1, 1, -1, 0, 1, -1, 0, 1][h >>> 5 & 7], y: (h >>> 9 & 7) === 0 ? 1 : (h >>> 9 & 7) === 1 ? -1 : 0, jump: (h >>> 13 & 3) > 0 && i % 47 < 24, eat: (h >>> 17 & 3) === 0, fire1: (h >>> 20 & 7) === 0, fire2: (h >>> 24 & 7) === 0, aim: h >>> 28 & 1 ? { x: h % 1280, y: 3000 + h % 400 } : null }; };

// ---- lying down
if (process.env.OLD) {
  const old = (await import(process.env.OLD)).createWorld; let n = 0, off = 0, cx = 0, low = 1e9;
  for (const seed of [1, 2, 3]) {
    const go = (make) => { const w = make({ ...base, cells: base.cells.slice(), seed }), out = []; w.tune.poopers = 0; w.restart(); w.debug.teleport(...[[200, 3480], [640, 2400], [640, 1200]][seed - 1]); for (let i = 0; i < 60 * 60; i++) { w.step(DT, script(i + seed * 5000)); w.events.length = 0; out.push([w.cam.y, w.hero.x, w.hero.y, w.sprites.n, w.water.n, w.parts.n]); cx = Math.max(cx, Math.abs(w.cam.x || 0)); low = Math.min(low, w.cam.y); } return out; };
    const a = go(old), b = go(createWorld); for (let i = 0; i < a.length; i++) { n++; if (a[i].some((v, k) => v !== b[i][k])) off++; }
  }
  ok('lying down: the same camera, hero, sprites, water and chunks as the old world.js, bit for bit', off === 0 && cx === 0, `${n} steps of three scripted minutes, ${off} different, largest cam.x ${cx}`);
}
{ const w = room(); run(w, 200, { x: 1 }); ok('lying down: cam.x is 0', w.cam.x === 0 && w.under === 0 && w.flex === true); }

// ---- upright
stand();
{ const w = room([[40, 2000, 600, 2020, 3]]); run(w, 60); const at = () => (w.hero.x - w.cam.x) / VIEW.w, down = () => (w.debug.feet - w.cam.y) / VIEW.h;
  ok('upright: he starts in the middle, clear of the thumbs', Math.abs(at() - .5) < .1 && down() < .66, `at ${f1(at() * 100)}% across, feet ${f1(down() * 100)}% down on the lowest floor, ${w.under} px allowed under the level`);
  let lo = 1e9, hi = -1e9, ylo = 1e9, yhi = -1e9; const see = () => { lo = Math.min(lo, w.cam.x); hi = Math.max(hi, w.cam.x); ylo = Math.min(ylo, w.cam.y); yhi = Math.max(yhi, w.cam.y); };
  let lead = 0; w.debug.teleport(330, 3480); run(w, 100, { x: 1 }, i => { see(); if (i === 90) lead = w.cam.x + 320 - w.hero.x; }); ok('walking he sees about 60 px further ahead', lead > 35 && lead < 70, f1(lead) + ' px');
  run(w, 300, { x: 1 }, see); const right = at(); run(w, 600, { x: -1 }, see); const left = at(); w.debug.teleport(300, 2000); run(w, 30, {}, see); w.debug.teleport(300, 60); see(); run(w, 20, {}, see);
  ok('it stops at the sides and at the ends', lo === 0 && hi === VW - 640 && ylo >= 0 && yhi <= 3600 - VIEW.h + w.under, `cam.x ${lo} to ${hi}, cam.y ${f1(ylo)} to ${f1(yhi)}, he is ${f1(right * 100)}% across at the right wall, ${f1(left * 100)}% at the left`); }
{ const w = room([[300, 2400, 980, 2420, 3]]); w.debug.teleport(640, 2400); run(w, 60, i => ({ x: i < 30 ? 1 : 0 })); run(w, 120); ok('higher up his feet are 55% down', Math.abs((w.debug.feet - w.cam.y) / VIEW.h - .55) < .01, f1((w.debug.feet - w.cam.y) / VIEW.h * 100) + '%');
  const x0 = w.cam.x, y0 = w.cam.y; let sx = 0, sy = 0; run(w, 240, i => ({ x: i % 16 < 2 ? 1 : i % 16 > 7 && i % 16 < 10 ? -1 : 0 }), () => { sx = Math.max(sx, Math.abs(w.cam.x - x0)); }); ok('turning on the spot does not swing it', sx < 14, f1(sx) + ' px at most in four seconds of it');
  const y1 = w.cam.y; run(w, 60, i => ({ jump: i < 20 }), () => { sy = Math.max(sy, Math.abs(w.cam.y - y1)); }); ok('it holds still through a jump (but for the look down in a fall, as always)', sy < 25, f1(sy) + ' px'); }
{ const w = room([[300, 2400, 980, 2420, 3]]); w.debug.teleport(900, 2400); run(w, 30); lie(); w.resize(); const a = [w.cam.x, w.cam.y]; stand(1200); w.resize(); const b = [w.cam.x, w.cam.y]; ok('resize() snaps', a[0] === 0 && Math.abs(2400 - a[1] - VH * .62) < 1 && Math.abs(2400 - b[1] - 660) < 1 && Math.abs(b[0] - 580) <= 60, JSON.stringify([a, b])); stand(); }
{ // the warnings are at the top edge, and what falls starts there
  const w = room([], {}, { drops: 6, goo: 1 }); let n = 0, odd = 0, far = 0; run(w, 60 * 40, i => ({ x: i % 400 < 200 ? 1 : -1 }), () => { for (let k = 0; k < w.sprites.n; k++) if (w.sprites.frame[k] === 'warn') { n++; const d = w.sprites.y[k] - w.cam.y; if (d < 15 || d > 30) odd++; } for (const f of w.debug.falls) if (f.warn > .58 && (f.x < w.cam.x - 60 || f.x > w.cam.x + VIEW.w + 60)) far++; }); ok('warnings stand at the top edge of the view', n > 100 && !odd, `${n} looks, ${odd} elsewhere, ${far} beyond the sides`); }

// ---- the dirty duck
const duckOf = (w, id, o) => w.debug.dirtyDuck(id, o), slicks = w => w.debug.patches.filter(p => p.k === 8).length;
/** one duck of the kind, he stands still at x; until its first poop is done with */
function meet(id, { x = 640, o = {}, inp = {}, boxes = [], secs = 8, tune = {} } = {}) {
  const w = room(boxes, {}, tune); w.debug.teleport(x, 3480); w.restart && run(w, 5); const e = duckOf(w, id, o), m0 = w.debug.matter(), r = { w, e, evs: [], fired: 0, tell: 0, landed: 0, fly: 0, far: 0, hit: false, glue: 0, hearts: HEARTS, slick: 0, tacky: 0, air: 0, frames: new Set }; let t0 = -1, seen = new Set, x0 = w.hero.x;
  r.evs = run(w, secs * 60, inp, i => {
    if (e.load > 0 && t0 < 0) t0 = i; for (const s of w.debug.shots) if (s.kind === 'dpoop' && !seen.has(s)) { seen.add(s); if (!r.fired++) r.tell = (i - t0) / 60; if (r.fired === (w.debug.DUMP[id].n || 1)) { const q = w.debug.foes.indexOf(e); if (q >= 0) w.debug.foes.splice(q, 1); } }
    for (let k = 0; k < w.sprites.n; k++) if (/pu\.|duck|dung|dpoop/.test(w.sprites.frame[k])) r.frames.add(w.sprites.frame[k] + '@' + w.sprites.scale[k].toFixed(2)); r.far = Math.max(r.far, Math.abs(w.hero.x - x0)); r.glue = Math.max(r.glue, w.hero.glue); r.hearts = Math.min(r.hearts, w.hero.hearts); r.slick = Math.max(r.slick, slicks(w)); r.tacky = Math.max(r.tacky, w.debug.patches.filter(p => p.k === 9).length); if (r.fired && !w.debug.shots.length && !r.fly) r.fly = i / 60; });
  r.drift = Math.abs(w.debug.matter() - m0); r.left = w.debug.shots.length; return r;
}
for (const view of ['lying', 'upright']) {
  view === 'lying' ? lie() : stand(); console.log('     ---- ' + view);
  for (const id of IDS) {
    const hit = meet(id), P = hit.w.debug.DUMP[id];
    // a miss: he walks off as it leaves
    const miss = (() => { const w = room([], {}, {}); w.debug.teleport(640, 3480); run(w, 5); const e = duckOf(w, id); let n = 0, poo = 0; const c0 = w.grid.mat.reduce((s, m) => s + (m >= 128), 0), away = e.x > 640 ? -1 : 1; let boom = 0, sizz = 0; const evs = run(w, 60 * 5, () => ({ x: n || e.load > 0 && e.load < .5 ? away : 0 }), () => { if (w.debug.shots.length && !n) { n = 1; e.lobT = 99; } poo = Math.max(poo, w.grid.mat.reduce((s, m) => s + (m >= 128), 0) - c0); }); return { n, poo, hearts: w.hero.hearts, boom: has(evs, 'boom'), sizz: has(evs, 'sizzle'), patches: w.debug.patches.length }; })();
    const want = id === 'chili' ? hit.hearts === 3.5 && has(hit.evs, 'boom') : id === 'lemon' ? hit.hearts === 3.5 : id === 'gum' || id === 'marshmallow' ? hit.hearts === 4 && hit.glue > 1.9 : hit.hearts === 4 && hit.far > 75 && has(hit.evs, 'thwack') === 1;
    ok(`${id}: fires, lands and works`, hit.fired === (P.n || 1) && hit.tell > .6 && !hit.left && want && hit.drift < 1 && miss.n === 1 && (miss.poo > 10 || id === 'chili' && miss.boom), `warning ${hit.tell.toFixed(2)} s, ${hit.fired} poop, hearts ${hit.hearts}, thrown ${f1(hit.far)} px, stuck ${hit.glue.toFixed(1)} s, slippery ${hit.slick}; dodged: hearts ${miss.hearts}, ${miss.poo} cells left lying, booms ${miss.boom}, sizzles ${miss.sizz}`);
  }
}
lie();
{ const r = meet('nut'); ok('it shows what it carries, small, and the poop too', [...r.frames].some(f => f === 'pu.nut@0.50') && [...r.frames].some(f => f === 'pu.nut@0.40'), [...r.frames].join(' ')); }
{ // off a platform
  const w = room([[560, 3300, 736, 3316, 5], [800, 3300, 1000, 3316, 5]]); w.debug.teleport(648, 3300); run(w, 5); const e = duckOf(w, 'nugget', { x: 900, y: 3300 }); let off = false; run(w, 240, {}, () => { if (w.debug.feet > 3330) off = true; }); ok('a plain one knocks him off a 176 px platform', off && w.hero.hearts === HEARTS); }
{ // grip
  const slide = k => { const w = room(); w.debug.teleport(300, 3480); run(w, 5); if (k) { const s = w.debug.hurl('dpoop', 'dpoop.0', 560, 3440, 0, 100, { r: 11, m: 130, pu: 'prune', hp: 2, life: 6, spent: true }); run(w, 30); } let x = 0; const evs = run(w, 200, () => ({ x: w.hero.x < 540 && !x ? 1 : 0 }), () => { if (w.hero.x >= 540 && !x) x = w.hero.x; }); return [w.hero.x - x, has(evs, 'slip')]; }, a = slide(0), b = slide(1); ok('he slides on a smear', b[0] > a[0] * 3 && b[1] > 0, `lets go at a run: ${f1(a[0])} px on clay, ${f1(b[0])} px on the smear`);
  const w = room(); w.debug.teleport(600, 3480); run(w, 5); w.debug.hurl('dpoop', 'dpoop.0', 640, 3440, 0, 100, { r: 11, m: 130, pu: 'prune', hp: 2, life: 6, spent: true }); run(w, 60 * 9); ok('and it dries', !w.debug.patches.length && !w.grid.kind.includes(8));
  const g = room(), y0 = 3480; g.debug.teleport(600, 3480); run(g, 5); const top = gl => { let t = 1e9; g.hero.glue = gl; run(g, 50, i => ({ jump: i < 30 }), () => { t = Math.min(t, g.debug.feet); }); run(g, 60); return y0 - t; }, j0 = top(0), j1 = top(2); let v = 0; g.hero.glue = 1; run(g, 40, { x: 1 }, () => { v = Math.max(v, g.hero.vx); }); ok('stuck up he is slow and jumps low', j1 < j0 * .55 && v < 110, `jump ${f1(j0)} -> ${f1(j1)} px, run ${f1(v)} px/s`); }
{ // the gut, from one landed nugget
  const w = room(); w.debug.teleport(560, 3480); run(w, 5); for (const x of [620, 660, 700, 740]) w.debug.hurl('dpoop', 'dpoop.0', x, 3440, 0, 100, { r: 18, m: 130, pu: 'nugget', hp: 2, life: 6, spent: true }); run(w, 60); run(w, 240, { x: 1, eat: true }); ok('landed poop fills the gut', w.hero.gut.filter(Boolean).length >= 1, w.hero.gut.filter(Boolean).length + ' slots from four'); }
{ // the lemon eats a ledge, the chili bites soft ground
  const hole = (id, m) => { const w = room([id === 'lemon' ? [40, 3300, 800, 3324, m] : [500, 3300, 800, 3480, m]]); w.debug.teleport(1100, 3480); const c = () => { let n = 0; for (let i = 0; i < w.grid.mat.length; i++) if (w.grid.mat[i] === m && (i / GW | 0) * 4 < 3330) n++; return n; }, a = c(); w.debug.hurl('dpoop', 'dpoop.0', 650, 3260, 0, 100, { r: 14, m: 130, pu: id, hp: 2, life: 6 }); run(w, 120); return a - c(); }, a = hole('lemon', 5), b = hole('chili', 2); ok('a lemon one eats the ledge, a chili one bites', a > 30 && b > 60, `${a} and ${b} cells`); }
{ // stopped by a shot, a stomp; the drop
  const w = room(); w.debug.teleport(640, 3480); run(w, 5); const e = duckOf(w, 'chili'); run(w, 200, {}, () => !(e.load > 0 && e.load < .8)); const was = e.load; w.debug.hit(e, { size: .2 }); let n = 0; run(w, 90, {}, () => { n += w.debug.shots.length; }); ok('a shot in the warning stops it', was > 0 && e.load <= 0 && n === 0 && e.dead < 0);
  w.debug.stomp(e); e.inv = 0; const evs = run(w, 60); const p = w.debug.picks.find(q => q.id === 'chili' && !q.gone); ok('beaten it drops what it carried', e.dead >= 0 && !!p && Math.abs(p.x - e.x) < 80, p ? `at ${f1(p.x)}, ${f1(p.y)}` : ''); const had = w.library.includes('chili'); run(w, 200, () => ({ x: Math.sign(p.x - w.hero.x) })); ok('and he can take it', !had && p.gone && w.library.includes('chili')); }
{ // held back: the first twenty seconds, off screen, two at once
  const w = room(); w.debug.teleport(640, 3480); w.debug.god = true; duckOf(w, 'nugget', { bold: false }); let first = 0; run(w, 60 * 40, {}, () => { if (!first && w.debug.shots.length) first = w.time; }); ok('nothing in the first 20 s of a climb', first > 20 && first < 40, f1(first) + ' s');
  stand(); const v = room(); v.debug.teleport(200, 3480); run(v, 5); const e = duckOf(v, 'nugget', { x: 660, y: 3480 }); v.tune.enemySpeed = 1; let shots = 0, out = 0, seen = 0; run(v, 60 * 12, () => ({ x: v.hero.x > 120 ? -1 : 0 }), () => { e.x = 700; seen += Math.hypot(e.x - v.hero.x, 0) < 520 ? 0 : 1; for (const s of v.debug.shots) if (s.kind === 'dpoop') shots++; if (e.x > v.cam.x + VIEW.w) out++; }); ok('nothing from outside the view (upright)', shots === 0 && out > 600, `${out} steps out of view`);
  const q = room([[40, 3480, 1240, 3500, 5]]); q.debug.teleport(640, 3480); q.debug.god = true; for (const x of [300, 380, 900, 980]) duckOf(q, 'chili', { x, y: 3480 }); const times = []; let old = new Set; run(q, 60 * 30, {}, () => { for (const s of q.debug.shots) if (!old.has(s)) { old.add(s); times.push(q.time); } }); const gap = Math.min(...times.slice(1).map((t, k) => t - times[k])); ok('never two in the same half second', times.length > 8 && gap >= .5, `${times.length} poops of four ducks in half a minute, closest ${gap.toFixed(2)} s`); lie(); }
{ // the long run: hearts lost to poop only by halves, nothing left hanging, the share
  let worst = 0, n = 0, d = 0, all = 0; for (const seed of [1, 2, 3, 4]) { const w = room([], { seed }, { drops: 8, goo: 0, poopers: .35 }); w.debug.god = true; const met = new Set; run(w, 60 * 150, i => ({ x: i % 300 < 150 ? 1 : -1 }), () => { for (const e of w.debug.foes) if (!met.has(e)) { met.add(e); all++; if (e.dirty) d++; } }); }
  ok('about a third of the ducks are dirty', d / all > .2 && d / all < .6, `${d} of ${all}`);
  const w = room([], {}, { drops: 8, goo: 0, poopers: 0 }); let k = 0; run(w, 60 * 60, {}, () => { k += w.debug.foes.filter(e => e.dirty).length; }); ok('none at 0', k === 0); }
{ // a level without sprites, one with the plain duck only, one with the new frames: what is drawn
  const F = n => ({ x: 0, y: 0, w: 66, h: 48, ax: 30, ay: 46 }), plain = { 'duck.0': F(), 'duck.1': F(), 'duck.flat': F() }, full = { ...plain, 'dduck.0': F(), 'dduck.1': F(), 'dduck.flat': F(), 'dduck.aim': F(), 'dduck.push': { ...F(), bx: -16, by: -25 }, 'dpoop.0': F(), 'dpoop.1': F() };
  const names = frames => { const w = room([], { sprites: { frames } }), s = new Set; w.debug.teleport(640, 3480); run(w, 5); const e = duckOf(w, 'gum'); let turned = true; run(w, 240, {}, i => { for (let k = 0; k < w.sprites.n; k++) { const n = w.sprites.frame[k]; if (/duck|dpoop|dung/.test(n)) s.add(n); if (n === 'dduck.push' && (w.hero.x - w.sprites.x[k]) * w.sprites.flip[k] > 0) turned = false; } }); w.debug.stomp(e); run(w, 5, {}, () => { for (let k = 0; k < w.sprites.n; k++) if (/flat/.test(w.sprites.frame[k])) s.add(w.sprites.frame[k]); }); return [[...s].sort().join(' '), turned]; };
  const a = names(plain), b = names(full); ok('the plain duck stands in until the new frames are there', a[0] === 'duck.0 duck.1 duck.flat dung', a[0]); ok('then it is itself, with its back to him', b[0] === 'dduck.0 dduck.1 dduck.aim dduck.flat dduck.push dpoop.0 dpoop.1' && b[1], b[0]); }
console.log(bad ? `\n${bad} FAILED` : '\nall passed'); process.exitCode = bad ? 1 : 0;
