// Proof of round 7, the Sump in the world: caps that throw him, slime he slides on, oil, bubbles he can ride, the new enemies, what falls, the Big Mushroom, the friend.
// node dev/world-sump-test.mjs [word in a group's name]      WORLD=../world.next.js tries another world
globalThis.ImageData = class { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } };
const { createWorld } = await import(globalThis.process?.env.WORLD || '../world.js'), C = await import('../consts.js'), { stageOf } = await import('../stages.js');
const { CELL, GW, HEARTS, GUT, MOVE, MAT } = C, DT = 1 / 60, SUMP = stageOf('sump'), clay = { skin: [.6, .5, .3], flesh: [.8, .7, .5], flesh2: [.7, .6, .4] }; let bad = 0;
const MATS = [null, { name: 'soft', ...clay, tough: 1 }, { name: 'slate', ...clay, tough: 6, fixed: true }, { name: 'Slime green', ...clay, tough: .5, art: true, slick: true }, { name: 'Mushroom cap red', ...clay, tough: 4, bounce: true }, { name: 'Mushroom stalk', ...clay, tough: 2 }, { name: 'Food mushroom', ...clay, tough: 1, rich: 3 }, { name: 'Food peas', ...clay, tough: 1, rich: 3 }, ...C.BOSS_FOODS.filter(n => !['peas', 'mushroom'].includes(n)).map(n => ({ name: 'Food ' + n, ...clay, tough: 1, rich: 3 }))];
const SOFT = 1, SLATE = 2, SLIME = 3, CAP = 4, STALK = 5;
const ok = (name, pass, info = '') => { if (!pass) bad++; console.log((pass ? 'ok   ' : 'FAIL ') + name + (info !== '' ? '   ' + info : '')); }, f1 = v => (+v).toFixed(1), f2 = v => (+v).toFixed(2), has = (l, t) => l.filter(e => e.type === t).length;
const run = (w, n, inp = {}, each) => { const evs = []; for (let i = 0; i < n; i++) { w.step(DT, typeof inp === 'function' ? inp(i) || {} : inp); evs.push(...w.events); const go = each ? each(i) : true; w.events.length = 0; if (go === false) break; } return evs; };
const gut = w => w.hero.gut.filter(Boolean).length;
const box = (cells, H) => (x0, y0, x1, y1, v) => { for (let r = Math.max(0, y0 / CELL | 0); r < Math.min(H, y1) / CELL; r++) for (let c = x0 / CELL | 0; c < x1 / CELL; c++) cells[r * GW + c] = v; };
/** a plain room, 1200 high, floor at 1100. build(put) adds to it */
export function room(build, o = {}, sprites = null) {
  const H = o.H || 1200, cells = new Uint8Array(GW * H / CELL), put = box(cells, H); put(0, 0, 40, H, SLATE); put(1240, 0, 1280, H, SLATE); put(0, 0, 1280, 40, SLATE); put(0, H - 100, 1280, H, SLATE); build && build(put);
  const w = createWorld({ W: 1280, H, name: 'room', seed: 5, stage: SUMP, materials: MATS.map(m => m && { ...m }), cells, enemies: [], pools: [], lamps: [], pickups: [], streams: [], hints: [], food: [], stamps: [], spawn: { x: 200, y: H - 100 }, checkpoints: [{ x: 200, y: H - 100 }], exit: { x: 1190, y: 90, r: 30 }, sprites, ...o });
  w.tune.drops = 0; run(w, 5); return w;
}
/** the boss's room as level.js builds it (R7.2): a ladder of ledges up each side, the way in by the left wall, the rest under it */
export function den(seed = 1, o = {}) {
  const S = 1040, H = S + 440, cells = new Uint8Array(GW * H / CELL), put = box(cells, H); put(0, 0, 40, H, SLATE); put(1240, 0, 1280, H, SLATE); put(0, 0, 1280, 80, SLATE); put(0, S, 1280, S + 40, SLATE); put(100, S, 240, S + 40, 0); put(0, H - 80, 1280, H, SLATE); put(40, S + 76, 136, H - 80, SLATE); put(136, S + 180, 192, H - 80, SLATE); put(192, S + 270, 250, H - 80, SLATE);
  for (const [w, x, h] of [[84, 298, 76], [164, 124, 156], [112, 304, 238], [164, 124, 320], [164, 304, 402], [164, 124, 484], [164, 1160, 84], [112, 992, 168], [164, 1160, 252], [112, 992, 336], [164, 1160, 420], [164, 966, 502]]) put(x - w / 2, S - h, x + w / 2, S - h + (h === 76 ? 76 : 20), SLATE);
  for (const x of [440, 850]) put(x - 24, S - 16, x + 24, S, 7); for (const x of [392, 880]) put(x - 40, S - 8, x + 40, S, SOFT); put(500, H - 100, 620, H - 80, SOFT);
  const w = createWorld({ W: 1280, H, name: 'den', seed, stage: SUMP, materials: MATS.map(m => m && { ...m }), cells, enemies: [], pools: [], lamps: [], pickups: [], streams: [], hints: [], food: [], stamps: [], spawn: { x: 560, y: H - 100 }, checkpoints: [{ x: 312, y: H - 80 }], exit: { x: 1156, y: S - 550, r: 60, locked: true },
    boss: { kind: 'mushroom', x: 640, y: S }, friend: { kind: 'junji', x: 968, y: S - 502 }, arena: { x0: 40, x1: 1240, y0: 80, y1: S, floor: S, door: { x0: 100, x1: 240 }, flag: { x: 312, y: H - 80 }, lid: SLATE, ledges: [] }, ...o });
  Object.assign(w.tune, o.tune || {}); w.restart(); return w;
}
const pics = w => w.sprites.frame.slice(0, w.sprites.n);
const put = (w, x, y) => { w.debug.teleport(x, y); run(w, 1); };

/** somebody who meets it for the first time: sees things a quarter of a second late, stands off, jumps the wave, runs in when it lies there */
export function fighter(w, LATE = 15, clumsy = 0) {
  const b = w.boss, h = w.hero, D = w.debug, A = w.level.arena, F = A.floor, past = []; let up = 0, k = 0, mode = 'shoot', hold = 0, dir = 0, stuck = 0, wasX = 0, dice = w.level.seed * 7919 + 13; const roll = () => (dice = dice * 16807 % 2147483647) / 2147483647; let miss = false, leanSeen = false;
  return () => {
    k++; const M = D.M; past.push({ state: b.state, ring: M.ring, rx: M.rx, on: M.on, foes: D.foes.filter(e => e.dead < 0).map(e => ({ x: e.x, y: e.y, dir: e.dir })), clouds: D.boss0.clouds.filter(c => !c.pop && !c.fade).map(c => ({ x: c.x, y: c.y })) }); if (past.length > LATE) past.shift(); const p = past[0];
    const x = h.x, y = h.y, side = x < b.x ? -1 : 1, gap = Math.abs(x - b.x), g = gut(w), o = { x: 0, y: 0, jump: false, eat: false, fire1: false, fire2: false, aim: { x: b.x, y: F - 200 } };
    if (hold > 0) { hold--; o.jump = true; o.x = dir; return o; }
    if (y > F + 1) { if (h.onGround) { if (y > F + 100) up = 0; else if (x < 122) up = 2; else if (!up) up = 1; } o.x = up === 2 ? 1 : -1; o.jump = h.onGround ? (up === 2 ? x > 134 : !up && x < 285 && k % 5 > 0) : true; return o; }       // up the steps, and a run at the last jump
    if (A.door.x0 > 640 ? x > A.door.x0 - 40 : x < A.door.x1 + 40) { o.x = A.door.x0 > 640 ? -1 : 1; o.jump = k % 24 < 14; return o; }
    // the wave
    if (p.state === 'lean' && !leanSeen) { leanSeen = true; miss = roll() < clumsy; } if (p.state !== 'lean' && p.state !== 'slam') leanSeen = false;
    if (p.ring >= 0 && h.onGround && !miss) { const d = Math.abs(x - p.rx) - p.ring - 400 * LATE / 60; if (d < 110 && d > -40) { hold = 16; dir = 0; o.jump = true; return o; } }
    if (p.state === 'lean' || p.state === 'slam') { if (gap < 400) { o.x = side; if (Math.abs(h.vx) < 40) o.jump = k % 30 < 15; } return o; }
    // clouds: burst what is near, else out from under it
    const c = p.clouds.map(q => ({ ...q, d: Math.hypot(q.x - x, q.y - y + 30) })).sort((a, b) => a.d - b.d)[0]; if (c && c.d < 190 && p.state !== 'dazed') { if (g) { o.fire1 = true; o.aim = { x: c.x, y: c.y }; if (c.d < 100) o.x = Math.sign(x - c.x); return o; } o.x = gap > 520 ? -side : Math.sign(x - c.x) || side; if (x + o.x * 60 < 300 || x + o.x * 60 > 1200) o.x = -o.x; o.jump = c.d < 90 && k % 40 < 20; return o; }
    // it lies there: run in and eat the stalk
    if (p.state === 'dazed') { o.aim = { x: b.x, y: y - 30 }; if (gap > 118) { o.x = -side; if (h.onGround && Math.abs(h.vx) < 20) o.jump = k % 30 < 15; } if (gap < 175) { o.eat = true; o.fire1 = false; o.x = -side; if (gut(w) >= GUT - 1) { o.eat = k % 50 > 20; o.fire1 = !o.eat; if (o.fire1) o.aim = { x: b.x, y: F - 200 }; } } return o; }
    // its young: on their heads
    const f = p.foes.sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]; if (f && Math.abs(f.y - y) < 60 && Math.abs(f.x - x) < 130) { if (g > 0) { o.fire1 = true; o.aim = { x: f.x, y: f.y - 18 }; o.x = Math.abs(f.x - x) < 70 ? Math.sign(x - f.x) : 0; } else { o.jump = h.onGround ? k % 12 < 8 : h.vy < 0; o.x = Math.sign(f.x - x); } return o; }
    let food = null, fd = 1e9; if (g < 6) for (let q = 64; q < 308; q++) { const px = q * 4 + 2; if (Math.abs(px - b.x) < 130 || (px - b.x) * side < 0) continue; let n = 0; for (let r = F / 4 - 5; r < F / 4; r++) { const m = w.grid.mat[r * GW + q]; if (w.grid.amt[r * GW + q] > 60 && !(MATS[m & 127] && MATS[m & 127].fixed)) n++; } if (n && Math.abs(px - x) < fd) { fd = Math.abs(px - x); food = px; } }
    if (mode === 'shoot' && g < 1) mode = 'eat'; if (mode === 'eat' && (g >= 7 || !food && g)) mode = 'shoot';
    if (Math.abs(x - wasX) > 25) { wasX = x; stuck = 0; } else if (++stuck > 200 && mode === 'eat') { stuck = 0; hold = 14; dir = -side; }
    if (mode === 'eat' && food) { const d = food - x; o.eat = true; o.aim = { x: x + Math.sign(d) * (Math.abs(d) > 24 ? 60 : 4), y: y + 10 }; if (Math.abs(d) > 14) o.x = Math.sign(d); if (Math.abs(h.vx) < 10 && h.onGround && o.x && k % 60 > 40) o.jump = true; return o; }
    if (gap > 420) o.x = -side; else if (gap < 270) o.x = side; if (o.x && Math.abs(h.vx) < 10 && h.onGround) o.jump = k % 30 < 15;
    if (g > 0 && gap < 440 && b.awake) { o.fire1 = true; o.aim = { x: b.x, y: F - 215 - Math.max(0, gap - 200) * .3 }; } return o;
  };
}
/** o.inside: he starts in the room, not at the flag under it */
export function fight(seed, late, clumsy, w = den(seed), o = {}) {
  const A = w.level.arena, up = () => w.debug.teleport(A.door.x0 > 640 ? A.door.x0 - 60 : A.door.x1 + 60, A.floor); w.debug.toBoss(); if (o.inside) up(); const think = fighter(w, late, clumsy), n = {}, hurt = []; let t0 = 0, s = 0, tries = 1, lost = 0, st = ''; const states = {};
  for (; s < 60 * 420 && w.boss.state !== 'out'; s++) { w.step(DT, think()); if (w.boss.state !== st) { st = w.boss.state; states[st] = (states[st] || 0) + 1; } for (const e of w.events) { n[e.type] = (n[e.type] || 0) + 1; if (e.type === 'boss' && !t0) t0 = s; if (e.type === 'hurt') { lost += e.v; hurt.push(st + ':' + e.v); } if (e.type === 'die') tries++; if (e.type === 'respawn' && o.inside) up(); } w.events.length = 0; }
  return { w, won: w.boss.state === 'out', time: (s - t0) / 60, lost, tries, n, states, hurt };
}

const only = globalThis.process?.argv?.[2] || '', group = (name, f) => { if (name.includes(only)) { console.log('-- ' + name); f(); } };
if (globalThis.process?.argv?.[1]?.endsWith('world-sump-test.mjs')) {
group('bounce', () => {
  const mk = () => room(p => { p(400, 1020, 560, 1040, CAP); p(460, 1040, 500, 1100, STALK); }, { }), top = 1020, jumpH = MOVE.jumpV ** 2 / 2 / MOVE.gUp;
  const drop = (from, inp) => { const w = mk(); put(w, 480, from); let hi = 1e9, got = null, held = 0; const evs = run(w, 200, inp, i => { const e = w.events.find(e => e.type === 'bounce'); if (e && !got) got = e; if (w.debug.squash > 0) held++; if (got) hi = Math.min(hi, w.hero.y); return !(got && w.hero.vy > 0); }); return { w, h: top - hi, got, held, evs }; };
  const a = drop(900), b = drop(900, { jump: true }), c = drop(1000), d = drop(600); ok('a cap throws him up at 1.45 jumps', a.got && Math.abs(a.got.speed - 1.45 * MOVE.jumpV) < 1, `${f1(a.h)} px (a jump: ${f1(jumpH)}), pressed in ${a.held} steps`);
  ok('higher with jump held', b.got && b.h > a.h + 30, f1(b.h) + ' px'); ok('from a small drop as from a high one', Math.abs(c.h - a.h) < 4 && Math.abs(d.h - a.h) < 4, `${f1(c.h)} ${f1(d.h)}`);
  const w = mk(); put(w, 480, 900); const e2 = run(w, 600, {}); ok('he goes on bouncing on it', has(e2, 'bounce') > 5, has(e2, 'bounce') + ' in 10 s'); ok('nothing hurts', !has(e2, 'hurt') && w.hero.hearts === HEARTS);
  const v = mk(); put(v, 480, 900); run(v, 200, { }, () => !(v.hero.vy < -300)); run(v, 40, { x: 1 }); ok('he steers in the air', v.hero.x > 480 + 90, f1(v.hero.x - 480) + ' px in 40 steps'); const s = mk(); put(s, 480, 900); const es = run(s, 90, { y: 1 }); ok('holding down he stays', !has(es, 'bounce') && s.hero.onGround, `y ${f1(s.hero.y)}`);
  const j = mk(); put(j, 480, 900); run(j, 90, { y: 1 }); const ej = run(j, 10, { jump: true }); ok('a jump off it is the big one', has(ej, 'bounce') === 1);
  const q = mk(); q.debug.foes.length = 0; const f = q.debug.newFoe ? q.debug.newFoe('shroomling', 480, 900) : null; if (f) { q.debug.foes.push(f); let hi = 0; run(q, 200, {}, () => { if (f.vy < -300) hi = 1; }); ok('it throws the enemies too', hi === 1); }
  const z = mk(); put(z, 380, 1100); z.debug.god = true; z.debug.fill(0); const e = run(z, 700, i => ({ x: 1, eat: true, aim: { x: 480, y: 1070 } })); let cap = 0; for (let r = 1020 / 4; r < 1040 / 4; r++) for (let c = 100; c < 140; c++) if (z.grid.amt[r * GW + c] && z.grid.mat[r * GW + c] === CAP) cap++; ok('the stalk eaten, the cap comes down', cap < 200, `${cap} of 200 cells still up there`);
});
group('slime', () => {
  const slide = m => { const w = room(p => p(40, 1080, 1240, 1100, m)); put(w, 200, 1080); run(w, 60, { x: 1 }); const x = w.hero.x, v = w.hero.vx; let n = 0; const evs = run(w, 200, {}, i => { n = i; return Math.abs(w.hero.vx) > 8; }); return { d: w.hero.x - x, v, t: n / 60, evs, w }; }, a = slide(SOFT), b = slide(SLIME);
  ok('he slides on slime', b.d > a.d * 3 && b.d > 60, `${f1(b.d)} px in ${f2(b.t)} s, ${f1(a.d)} px on clay`); ok('and it ends', b.t < 1.6 && b.d < 260); ok('as fast as ever', Math.abs(b.v - a.v) < 12, `${f1(b.v)} px/s`);
  const w = room(p => p(40, 1080, 1240, 1100, SLIME)); put(w, 400, 1080); run(w, 90, { x: 1 }); let n = 0; run(w, 200, { x: -1 }, i => { n = i; return w.hero.vx > -100; }); ok('he turns slowly', n > 14 && n < 70, `${f2(n / 60)} s to go the other way`);
  const e = room(p => { p(40, 1000, 640, 1020, SLIME); }); put(e, 560, 1000); run(e, 8, { x: 1 }); run(e, 120, {}); ok('hands off and slow, he does not slide off an edge', e.hero.y < 1002, `x ${f1(e.hero.x)}`);
  const g = room(p => p(40, 1060, 1240, 1100, SLIME)); put(g, 400, 1060); g.debug.fill(0); run(g, 200, () => ({ eat: true, aim: { x: g.hero.x + 60, y: g.hero.y + 40 }, x: 1 })); ok('it is food', gut(g) > 0, gut(g) + ' in his belly'); const j = room(p => p(40, 1080, 1240, 1100, SLIME)); put(j, 400, 1080); let hi = 0; run(j, 40, { jump: true }, () => { hi = Math.max(hi, 1080 - j.hero.y); }); ok('he jumps off it as ever', hi > 90, f1(hi));
});
const POOL = { kind: 'oil', x0: 400, x1: 800, y0: 1020, y1: 1100 }, tub = (o = {}, q = {}) => room(p => { p(360, 1000, 400, 1100, SLATE); p(800, 1000, 840, 1100, SLATE); }, { pools: [{ ...POOL, ...q }], ...o });
group('oil', () => {
  const w = tub({}, { lifts: 0 }); w.debug.vents.length = 0; put(w, 600, 900); const e = run(w, 200); ok('no hurt in oil', w.hero.hearts === HEARTS && !has(e, 'hurt')); const x = w.hero.x; run(w, 60, { x: 1 }); const d = w.hero.x - x; ok('slow in it', d > 40 && d < MOVE.run * .55, `${f1(d)} px in a second (running: ${MOVE.run})`);
  let out = 0; run(w, 400, i => ({ x: 1, jump: i % 24 < 14 }), i => { if (w.hero.x > 850) { out = i; return false; } }); ok('he gets out by himself', out > 0, f1(out / 60) + ' s');
  const v = tub(); put(v, 600, 1100); v.debug.vents.length = 0; let hi = 1e9; run(v, 60); const y = v.hero.y; run(v, 40, { jump: true }, () => { hi = Math.min(hi, v.hero.y); }); ok('the jump is weak', y - hi < 100 && y - hi > 40, f1(y - hi) + ' px');
});
group('bubbles', () => {
  const w = tub(); put(w, 200, 1100); const L = w.debug.lifts; let n = 0; run(w, 600, {}, () => { n = Math.max(n, L.length); }); ok('oil blows bubbles', n > 0, n + ' at a time'); w.debug.vents.length = 0; L.length = 0;
  const v = tub(); put(v, 200, 1100); let b = null; run(v, 600, {}, () => { b = v.debug.lifts.find(b => b.r > 40 && !b.pop); return !b; }); const y0 = b.y; run(v, 30); ok('it rises 60 px a second', Math.abs((y0 - b.y) * 2 - 60) < 4, f1((y0 - b.y) * 2)); v.debug.teleport(b.x, b.y - 30); const e = run(v, 20); ok('he is in it', !!v.debug.ride && has(e, 'lift') === 1); const y1 = v.hero.y, e2 = run(v, 500, {}, () => !!v.debug.ride); let hi = v.hero.y; run(v, 60, {}, () => { hi = Math.min(hi, v.hero.y); return v.hero.vy < 0; });
  ok('it carries him up and pops', has(e2, 'liftpop') === 1 && 1020 - v.hero.y > 220, `feet ${f1(1020 - hi)} px over the oil at most`); ok('unhurt', v.hero.hearts === HEARTS);
  const s = tub(); let c = null; put(s, 200, 1100); run(s, 600, {}, () => { c = s.debug.lifts.find(b => b.r > 40 && !b.pop); return !c; }); put(s, c.x, c.y - 30); run(s, 20); const x0 = s.hero.x; run(s, 60, { x: 1 }); ok('he steers it', s.hero.x - x0 > 50 && s.debug.ride, f1(s.hero.x - x0) + ' px in a second'); const ej = run(s, 2, { jump: true }); ok('jump leaves it', !s.debug.ride && s.hero.vy < -400 && has(ej, 'liftpop') === 1); run(s, 20); ok('and it does not take him back', !s.debug.ride);
  const p = tub(); let q = null; put(p, 200, 1100); run(p, 600, {}, () => { q = p.debug.lifts.find(b => b.r > 40 && !b.pop); return !q; }); p.debug.lifts.splice(0, 9, q); p.debug.teleport(q.x < 520 ? 380 : 820, 1000); p.debug.fill(GUT); p.debug.vents.length = 0; const eq = run(p, 90, () => ({ fire1: true, aim: { x: q.x, y: q.y - 110 } })); ok('poop pops it', has(eq, 'liftpop') === 1 && !p.debug.ride, `${has(eq, 'liftpop')} pops, he at ${f1(p.hero.x)}, it at ${f1(q.x)} ${f1(q.y)} ${q.pop} ${[...new Set(eq.map(e => e.type))]} ${gut(p)}`);
  const u = tub({}, {}); u.level.pools; const r = room(p => { p(360, 1000, 400, 1100, SLATE); p(800, 1000, 840, 1100, SLATE); p(400, 880, 800, 900, SLATE); }, { pools: [{ ...POOL }] }); put(r, 200, 1100); const er = run(r, 900); ok('under a roof it pops', has(er, 'liftpop') > 0 && r.debug.lifts.every(b => b.y > 890));
});
group('enemies', () => {
  const mk = (kind, x = 700, y = 1100) => { const w = room(null, { enemies: [{ kind, x, y, x0: 500, x1: 900, dir: 1 }] }); return w; };
  for (const kind of ['shroomling', 'slimer', 'puff', 'nobody']) { const w = mk(kind, 700, kind === 'puff' ? 1000 : 1100), e = w.debug.foes[0]; if (!e) { ok(kind + ' is there', false); continue; } let x0 = e.x, x1 = e.x, air = 0; w.debug.god = true; const n0 = has(run(w, 400, {}, () => { x0 = Math.min(x0, e.x); x1 = Math.max(x1, e.x); if (e.y < 1090) air++; }), 'hurt'); w.debug.stomp(e); run(w, 90); ok(`${kind} moves and can be squashed`, x1 - x0 > 8 && e.dead >= 0, `${f1(x1 - x0)} px, in the air ${air} of 400 steps`); }
  const names = new Set(); const w = room(null, { enemies: [{ kind: 'shroomling', x: 700, y: 1100 }, { kind: 'slimer', x: 800, y: 1100 }, { kind: 'puff', x: 900, y: 1000 }] }); run(w, 60, {}, () => { for (const s of pics(w)) names.add(s); }); ok('drawn under their own names', ['shroomling', 'slimer', 'puff'].every(k => [...names].some(n => String(n).startsWith(k + '.'))), [...names].join(' '));
  const v = room(null, { enemies: [{ kind: 'shroomling', x: 700, y: 1100 }] }, { frames: Object.fromEntries(['soap.0', 'soap.1', 'soap.flat', 'hero.stand'].map(n => [n, { x: 0, y: 0, w: 10, h: 10, ax: 5, ay: 10 }])) }), nv = new Set(); run(v, 30, {}, () => { for (const s of pics(v)) nv.add(s); }); ok('and as the old ones till theirs are baked', [...nv].some(n => String(n).startsWith('soap')) && ![...nv].some(n => String(n).startsWith('shroomling')), [...nv].join(' '));
});
group('falls', () => {
  const w = room(null, { H: 3000 }); w.tune.drops = 1; w.debug.god = true; const seen = {}, all = new Set(); run(w, 60 * 120, {}, () => { for (const f of w.debug.falls) if (!all.has(f)) { all.add(f); seen[f.kind] = (seen[f.kind] || 0) + 1; } }); ok('goo and pods, no bleach, ducks or brushes', seen.food > 0 && seen.pod > 0 && !seen.bleach && !seen.duck && !seen.brush, JSON.stringify(seen));
});
group('mushroom moves', () => {
  const names = new Set(); for (const s of ['wake', 'puff', 'spawn', 'slam', 'dazed', 'hurt', 'idle', 'out', 'sleep']) { const w = den(2); w.debug.toBoss(); w.debug.god = true; put(w, 1100, 1040); w.debug.boss(s); const e = run(w, 240, {}, () => { for (const q of pics(w)) names.add(q); }); const t = [...new Set(e.map(q => q.type))]; ok(s, s === 'slam' ? t.includes('slam') && t.includes('bosseat') : s === 'puff' ? t.includes('puff') : s === 'spawn' ? w.debug.foes.length > 0 : s === 'out' ? t.includes('bossdown') && w.boss.state === 'out' : true, w.boss.state + ' ' + t.join(' ')); }
  const l = [...names].filter(n => String(n).startsWith('shroom.')); ok('every picture of it is used', ['sleep', 'idle0', 'idle1', 'puff0', 'puff1', 'spawn', 'lean', 'slam', 'dazed', 'hurt', 'out'].every(n => l.includes('shroom.' + n)), l.join(' '));
  const w = den(2); w.debug.toBoss(); w.debug.god = true; w.debug.boss('idle'); w.debug.M.t = 99; put(w, 640, 500); let n = 0, slam = 0, hi = 1e9; run(w, 400, {}, () => { n += has(w.events, 'bounce'); hi = Math.min(hi, w.hero.y); if (w.boss.state === 'slam') slam = 1; }); ok('three bounces on its cap make it slam', n >= 3 && slam === 1, `${n} bounces, up to ${f1(1040 - hi)} px over the floor`);
  const d = den(3); d.debug.toBoss(); d.debug.god = true; d.debug.boss('dazed'); put(d, 640 - 105, 1040); d.debug.fill(0); d.boss.hp = 100; const g0 = gut(d), h0 = d.boss.hp; let t = 0; const ed = run(d, 260, { x: 1, eat: true, aim: { x: 640, y: 1000 } }, i => { t = i; return d.boss.state === 'dazed'; }); ok('eating the stalk hurts it most', h0 - d.boss.hp > 20 && gut(d) > 3, `${f1(h0 - d.boss.hp)} of 100 in ${f1(t / 60)} s, belly ${g0} to ${gut(d)}`);
  const s = den(3); s.debug.toBoss(); s.debug.god = true; s.debug.boss('idle'); s.debug.M.t = 99; put(s, 380, 1040); s.boss.hp = 100; run(s, 300, () => { s.debug.fill(GUT); return { fire1: true, aim: { x: 640, y: 830 } }; }); const slow = (100 - s.boss.hp) / 5; const s2 = den(3); s2.debug.toBoss(); s2.debug.god = true; put(s2, 400, 1040); s2.debug.boss('dazed'); s2.debug.M.t = 9; run(s2, 60, () => { s2.debug.fill(GUT); return { fire1: true, aim: { x: 600, y: 960 } }; }); ok('poop hurts it, double while it is dazed', slow > .5 && slow < 6 && 100 - s2.boss.hp > slow * 1.4, `${f1(slow)} a second awake, ${f1(100 - s2.boss.hp)} dazed`);
  const q = den(4); q.debug.toBoss(); q.debug.god = true; put(q, 900, 1040); q.debug.boss('spawn'); run(q, 100); const e = q.debug.foes.find(f => f.meal); ok('its young are ' + (e && e.kind), !!e); if (e) { const a = q.parts.n; q.debug.stomp(e); ok('a squashed one leaves a meal', q.parts.n - a > 10, q.parts.n - a + ' lumps'); }
});
group('friend', () => {
  const w = den(5); w.debug.toBoss(); w.debug.god = true; put(w, 900, 1040); w.debug.boss('idle'); run(w, 30); const names = new Set(), see = () => { for (const s of pics(w)) names.add(s); }; run(w, 60, {}, see); ok('sad in his jar', names.has('friend.junji.sad') && names.has('jar')); const order = pics(w); ok('the glass in front of him', order.indexOf('jar') > order.indexOf('friend.junji.sad')); w.debug.boss('out'); const e = run(w, 60 * 12, {}, see);
  ok('the boss down, he is out, cheers and is gone', has(e, 'friendfree') === 1 && w.friend.state === 'gone' && names.has('jar.broken') && names.has('friend.junji.cheer') && names.has('friend.junji.hop')); ok('the way out is open', has(e, 'unlock') === 1); w.restart(); ok('a new game: he is back in it', w.friend.state === 'jar');
  const n = den(5, { friend: null }); n.debug.toBoss(); n.debug.boss('out'); const en = run(n, 300); ok('no friend, no jar', !has(en, 'friendfree'));
});
group('fight', () => {
  for (const [who, late, clumsy] of [['a careful player', 12, 0], ['a first timer', 20, .4]]) { let won = 0; const l = []; for (let s = 1; s <= 6; s++) { const r = fight(s, late, clumsy); if (r.won && r.tries <= 3) won++; l.push(r); console.log(`     ${who} ${s}: ${r.won ? 'won' : 'LOST'} ${f1(r.time)} s, ${r.lost} hearts, try ${r.tries}, bites ${r.n.bite || 0}, ${JSON.stringify(r.states)} ${r.hurt.join(' ')}`); } ok(who + ' beats it in three tries at most', won >= 5, `${won} of 6, ${f1(l.reduce((a, r) => a + r.time, 0) / 6)} s`); }
});
console.log(bad ? `\n${bad} FAILED` : '\nall passed'); if (globalThis.process) process.exitCode = bad ? 1 : 0;
}
