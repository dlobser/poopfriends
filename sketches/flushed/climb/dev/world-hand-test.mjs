// Proof of the Hand (contract R9.3): each thing it does, its fingers, the lever and the flush, three spells of disgust, the friend, and whole fights by scripts.
// node dev/world-hand-test.mjs [word in a group's name]      WORLD= SECS= SEEDS= and the helpers: see world-shark-test.mjs
// ITS OWN TEST ROOM, not a generated one. Until world.js has `hand` in BOSSES it is put there as the file is read (nothing is written). The flush is the boss module's own stand-in.
import { createWorld, stageOf, C, CELL, GW, MATS, SLATE, tally, ok, f1, f2, has, run, gut, pics, put, box, enter, legs, lob, larderOf, brawl, fights, group, finish } from './world-shark-test.mjs';
const ENV = globalThis.process?.env || {}, S = 1000, ROWS = [S, S - 156, S - 312, S - 468];
/** the bathroom: a floor, three rows of ledges at the walls one over the other (each is the roof of the one below), steps between them, the middle open */
export function bathroom(seed = 1, o = {}) {
  const H = S + 440, cells = new Uint8Array(GW * H / CELL), p = box(cells, H); p(0, 0, 40, H, SLATE); p(1240, 0, 1280, H, SLATE); p(0, 0, 1280, 80, SLATE); p(0, S, 1280, S + 40, SLATE); p(100, S, 240, S + 40, 0); p(0, H - 80, 1280, H, SLATE); p(40, S + 76, 136, H - 80, SLATE); p(136, S + 180, 192, H - 80, SLATE); p(192, S + 270, 250, H - 80, SLATE);
  const ledges = [], add = (x0, x1, y) => { p(x0, y, x1, y + 16, SLATE); ledges.push({ x0, x1, y }); };
  for (const m of [0, 1]) { const q = (a, b, y) => m ? add(1280 - b, 1280 - a, y) : add(a, b, y); q(40, 300, ROWS[1]); q(40, 260, ROWS[2]); q(40, 260, ROWS[3]); for (const y of [S - 78, S - 234, S - 390]) q(330, 440, y); q(150, 270, S - 600); } add(550, 730, ROWS[1]);
  if (!o.bare) for (const [x, y] of [[600, S], [760, S], [660, ROWS[1]], [140, ROWS[1]], [1140, ROWS[1]]]) p(x - 24, y - 16, x + 24, y, 6); p(500, H - 100, 620, H - 80, 1);
  const w = createWorld({ W: 1280, H, name: 'bathroom', seed, stage: stageOf('bath'), materials: MATS.map(m => m && { ...m }), cells, enemies: [], pools: [], lamps: [], pickups: [], streams: [], hints: [], food: [], stamps: [], spawn: { x: 560, y: H - 100 }, checkpoints: [{ x: 312, y: H - 80 }], exit: { x: 640, y: 170, r: 60, locked: true }, sprites: null,
    boss: { kind: 'hand', x: 640, y: 80 }, rows: ROWS, lever: { x: 1200, y: S - 560 }, perches: [], friend: { kind: 'wombat', x: 1060, y: S - 600 }, arena: { x0: 40, x1: 1240, y0: 80, y1: S, floor: S, door: { x0: 100, x1: 240 }, flag: { x: 312, y: H - 80 }, lid: 3, ledges }, ...o });
  Object.assign(w.tune, o.tune || {}); w.restart(); return w;
}
/** somebody who has read the sign, `late` steps behind what he sees. fingers = false: he shoots at the middle of the glove, never at the lever, and does not bite */
export function fighter(w, late = 12, { fingers = true, clumsy = 0 } = {}) {
  const b = w.boss, h = w.hero, D = w.debug, boss = D.boss0, L = legs(w, S), past = [], LV = boss.lever; let mode = 'shoot', was = '', slow = false, chewT = 0, gutWas = 0, dice = (w.level.seed || 1) * 7919 + 13; const roll = () => (dice = dice * 16807 % 2147483647) / 2147483647, bad = [];
  const near = (s, a, b2, x) => { const u = Math.max(s.x0, a), v = Math.min(s.x1, b2); return u <= v ? Math.max(u, Math.min(v, x)) : null; }, off = (at, d) => (s, x) => { const l = near(s, -9, at - d, x), r = near(s, at + d, 9999, x); return l == null ? r : r == null ? l : Math.abs(l - x) < Math.abs(r - x) ? l : r; };
  const roof = (s, x) => { let v = null; for (let q = s.x0; q <= s.x1; q += 8) if (boss.covered(q, s.y) && (v == null || Math.abs(q - x) < Math.abs(v - x))) v = q; return v; };
  /** away from x = at by any way there is; when the map has none he runs and jumps */
  const flee = (o, at, d, key) => { if (!L.go(o, off(at, d), key + Math.round(at / 60))) L.hop(o, (h.x < at ? h.x > 160 : h.x > 1120) ? -110 : 110); return o; };
  const think = () => {
    const k = L.tick(), x = h.x, y = h.y, g = gut(w), o = { x: 0, y: 0, jump: false, eat: false, fire1: false, fire2: false, wait: false, aim: { x: b.x, y: b.y } };
    past.push({ state: b.state, x: b.x, tx: D.M.tx, flood: b.flood, shocks: boss.shocks.map(q => ({ ...q })), shots: D.shots.filter(s => !s.spent).map(s => ({ ...s })) }); if (past.length > late) past.shift(); const p = past[0]; if (p.state !== was) { was = p.state; slow = roll() < clumsy; }
    if (L.flying(o)) return o; const here = L.map.at(x, y), fire = (tx, ty, r) => { const a = g && lob(D.occ, x, y, tx, ty, r); if (a) { o.fire1 = true; o.aim = a; } return !!a; };
    if (!slow) for (const q of p.shocks) { const d = (x - q.x) * q.dir - q.r - late * 370 / 60; if (Math.abs(q.y - y) < 12 && !q.end && d > -10 && d < 370 * .17) { L.hop(o, 0); return o; } }
    if (!slow && p.state === 'shadow' && Math.abs(x - p.tx) < 150) return flee(o, p.tx, 150, 'shadow');
    if (!slow && (p.state === 'claw' || p.state === 'grab') && Math.abs(x - p.x) < 130) return flee(o, p.x, 140, 'claw');
    if (!slow && (p.state === 'reach' || p.state === 'pull')) { if (fingers && p.state === 'reach' && b.lever < 1 && b.lever > .5 && fire(LV.x, LV.y, 40)) return o; if (b.lever < 1 && !boss.covered(x, y)) { if (L.go(o, roof, 'roof')) return o; } }
    if (!slow) for (const s of p.shots) { const T = (-s.vy + Math.sqrt(Math.max(0, s.vy * s.vy + 2 * s.g * (y - 25 - s.y)))) / s.g, lx = s.x + s.vx * T; if (!s.hits && T < .75 && Math.abs(lx - x) < 46 && s.y < y) { o.x = Math.sign(x - lx) || 1; if (here && (o.x > 0 ? here.x1 - x : x - here.x0) < 10) o.x = -o.x; return o; } }
    if (fingers && (p.state === 'eww' || p.state === 'wipe') && (b.state === 'eww' || b.state === 'wipe')) {
      const t = [0, 1, 2, 3, 4].filter(q => !boss.eaten[q]).map(q => boss.tip(q, 'wipe')).sort((a, c) => Math.abs(a[0] - x) - Math.abs(c[0] - x))[0];
      if (t && y > S - 8) { const d = t[0] - x; if (Math.abs(d) < 60) { o.eat = true; o.aim = { x: x + (Math.sign(d) || 1) * 80, y: y - 34 }; if (Math.abs(d) > 30) o.x = Math.sign(d); return o; } } if (t && L.go(o, s => s.y > S - 8 ? near(s, t[0] - 40, t[0] + 40, t[0]) : null, 'bite')) return o; if (fire(b.x, b.y + 60, 70)) return o;
    }
    if (g < 2) mode = 'eat'; else if (g >= 7) mode = 'shoot';
    const up = !['sleep', 'wake', 'out'].includes(b.state);
    if (up && g && (mode === 'shoot' || g > 3)) {
      if (!fingers) { if (['slap', 'shut', 'wait', 'point'].includes(b.state) && fire(b.x, b.y, 60)) return o; }
      else { const l = [0, 1, 2, 3, 4].filter(q => boss.dirty[q] !== 0 && b.dirt[q] < 1).map(q => boss.tip(q)).sort((a, c) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(c[0] - x, c[1] - y)); for (const t of l) if (fire(t[0], t[1], 22)) return o; if (D.M.spells && b.lever < 1 && b.state !== 'pull' && fire(LV.x, LV.y, 40)) return o; }
    }
    if (mode === 'eat' || g < 6) {
      const food = larderOf(w, S + 2).filter(f => !bad.some(q => k < q[2] && Math.abs(q[0] - f[0]) < 12 && Math.abs(q[1] - f[1]) < 16)), n = food.filter(f => Math.abs(f[0] - x) < 56 && f[1] > y - 60 && f[1] < y + 24).sort((a, c) => Math.abs(a[0] - x) - Math.abs(c[0] - x))[0];
      if (n) { if (g !== gutWas) { gutWas = g; chewT = 0; } if (++chewT > 80) { bad.push([n[0], n[1], k + 900]); chewT = 40; } const d = n[0] - x; o.eat = true; o.aim = { x: x + (Math.sign(d) || 1) * (Math.abs(d) > 14 ? 60 : 8), y: n[1] - 6 }; if (Math.abs(d) > 26) o.x = Math.sign(d); return o; }
      if (L.go(o, (s, xx) => { let z = null; for (const f of food) if (f[1] > s.y - 40 && f[1] < s.y + 24 && f[0] > s.x0 - 40 && f[0] < s.x1 + 40 && (z == null || Math.abs(f[0] - xx) < Math.abs(z - xx))) z = Math.max(s.x0, Math.min(s.x1, f[0])); return z; }, 'food')) return o;
    }
    if (g < 8 && k % 240 < 150 && !(here && here.x1 - here.x0 > 60)) { const s = x < 640 ? 1 : -1; o.eat = true; o.x = s; o.aim = { x: x + s * 60, y: y - (k & 32 ? 40 : 14) }; return o; }       // no way to any food: he bites his way out
    if (x < 300 || x > 980) { if (L.go(o, (s, xx) => near(s, 330, 950, xx), 'mid')) return o; } if (g > 6 && here && here.x1 - here.x0 < 60 && k % 60 < 20) { L.hop(o, x < 640 ? 100 : -100); return o; } o.wait = true; return o;
  };
  return () => L.keys(think());
}
const home = w => enter(w, 700, S);
export const fight = (seed, late, opt, w = bathroom(seed), secs) => { home(w); return brawl(w, fighter(w, late, opt), home, q => q.boss.flood > 0 ? 'flush' : ['slap', 'grab', 'hold', 'flick'].includes(q.boss.state) ? q.boss.state === 'slap' && q.debug.M.t < .9 ? 'shock' : q.boss.state : 'toy', secs); };

if ((globalThis.process?.argv || [])[1]?.endsWith('world-hand-test.mjs')) {
const up = (seed, x = 490, y = S, lvl) => { const w = bathroom(seed, lvl); enter(w, x, y); w.debug.boss('wait'); w.debug.M.t = 99; run(w, 2); return w; }, hold = w => { w.debug.M.t = 99; }, hurtBy = e => e.filter(q => q.type === 'hurt').reduce((a, q) => a + q.v, 0);
/** he does what inp says until the move is over */
const drive = (s, x, y, inp, n = 260, set, lvl) => { const w = up(3, x, y, lvl); if (set) set(w); w.debug.boss(s); const e = run(w, n, inp ? i => inp(w, i) : {}, () => w.boss.state !== 'wait' || w.boss.flood > 0 || w.debug.boss0.shocks.length > 0 || w.debug.shots.length > 0); return { v: hurtBy(e), e, w }; };
group('moves', () => {
  const q = bathroom(2); q.debug.toBoss(); run(q, 60); ok('it is away while he is under the room', q.boss.state === 'sleep' && !q.boss.awake); q.debug.teleport(400, S); const e0 = run(q, 260); ok('he comes in: it comes down, the door shuts', has(e0, 'boss') === 1 && has(e0, 'lock') === 1 && q.boss.awake && q.boss.y > 100, f1(q.boss.y));
  const names = new Set(), T = { wake: '', wait: 'point', point: '', slap: 'slap', grab: 'grab', flick: 'toy', reach: 'flushwarn', pull: 'flush', slip: '', shut: '', eww: 'bosseat', wipe: 'bossroar', hurt: 'bossroar', fist: '', sleep: '', out: 'bossdown' };
  for (const s in T) { const w = bathroom(2); enter(w, 640, S); w.debug.god = true; run(w, 2); w.debug.boss(s); if (s === 'reach') w.boss.lever = .5; const e = run(w, 300, {}, () => { for (const n of pics(w)) names.add(n); }), t = [...new Set(e.map(k => k.type))]; ok(s, !T[s] || t.includes(T[s]), w.boss.state + ' ' + t.join(' ')); }
  const want = C.FRAMES_BATH.filter(n => /^(hand|lever|shadow|shock|smear|torrent|toy)/.test(n)); ok('every picture of it, its toys, the lever and the water is used', want.every(n => names.has(n)), 'missing: ' + want.filter(n => !names.has(n)).join(' ')); let most = 0; const w = up(3); w.debug.god = true; w.debug.boss('pull'); run(w, 120, {}, () => { most = Math.max(most, w.sprites.n); }); ok('it does not use up the pictures there may be', most < 200, most);
  const a = drive('slap', 490, S), b = drive('slap', 600, S, (w, i) => ({ x: i > 12 && !w.debug.boss0.shocks.length ? 1 : 0, jump: w.debug.boss0.shocks.some(k => k.dir > 0 && w.hero.x - k.x - k.r < 95 && w.hero.x - k.x - k.r > -30) }), 260, null, { bare: true }), c = drive('slap', 490, S, (w, i) => ({ x: i > 12 ? -1 : 0 })), d = drive('slap', 400, S - 78);
  ok('the flat hand: one heart', a.v === 1, a.v); ok('out of the shadow and over the shock: nothing', b.v === 0, b.v); ok('the shock alone: half', c.v === .5, c.v); ok('it finds him on a ledge too', d.v === 1 && Math.abs(d.e.find(k => k.type === 'slap').y - S + 78) < 4, d.v); const gapped = drive('slap', 490, S, null, 260, w => { w.boss.dirt[2] = 1; }); ok('a soiled finger leaves a gap', gapped.v < 1, gapped.v + ' (the shock)');
  const g = drive('grab', 490, S), r = drive('grab', 490, S, (w, i) => ({ x: i > 12 ? -1 : 0 })), l = drive('grab', 200, ROWS[2]); ok('the claw: half a heart, and he is thrown', g.v === .5 && has(g.e, 'squeeze') === 1 && has(g.e, 'thrown') === 1, g.v); ok('who runs is not caught, the fist closes on air', r.v === 0 && has(r.e, 'clench') === 1, r.v); ok('from a ledge he ends lower down', l.v === .5 && l.w.hero.y > ROWS[2] + 100, `${ROWS[2]} > ${f1(l.w.hero.y)}`);
  const t = drive('flick', 490, S), u = drive('flick', 140, S); ok('three toys, half a heart each', has(t.e, 'toy') === 3 && t.v >= .5 && t.v <= 1.5, t.v); ok('under a ledge they do not reach him', u.v === 0, u.v);
});
group('flush', () => {
  const o = drive('reach', 490, S), c = drive('reach', 140, S), l = drive('reach', 400, S - 390), k = drive('reach', 200, S - 312); ok('in the open: a heart', o.v === 1 && has(o.e, 'washed') === 1 && has(o.e, 'flushend') === 1, o.v); ok('under cover: nothing', c.v === 0 && k.v === 0); ok('from a ledge he is washed to the floor', l.v === 1 && l.w.hero.y > S - 90, f1(l.w.hero.y));
  const warn = o.e.find(q => q.type === 'flushwarn'), fl = o.e.find(q => q.type === 'flush'); ok('its events carry dur', warn.dur > 1 && fl.dur > 2);
  const w = up(4, 1060, ROWS[3]); w.debug.god = true; let n = 0; const e = []; for (; n < 400 && w.boss.lever < 1; n++) { w.debug.fill(8); hold(w); const a = lob(w.debug.occ, w.hero.x, w.hero.y, 1200, S - 560, 40); w.step(1 / 60, { fire1: !!a, aim: a || null }); e.push(...w.events); w.events.length = 0; } ok('poop reaches the lever and sticks', w.boss.lever === 1 && has(e, 'smear') === 1, f2(n / 60) + ' s of it');
  w.debug.boss('reach'); const s = run(w, 200); ok('its grip slips: no flush', has(s, 'slippery') === 1 && !has(s, 'flush') && w.boss.lever === 0);
  const pile = up(5, 480, S); pile.debug.god = true; for (let i = 0; i < 240; i++) { pile.debug.fill(8); hold(pile); pile.step(1 / 60, { fire1: true, aim: { x: 560, y: S } }); pile.events.length = 0; } const heap = () => { let c = 0; for (let i = 0; i < S / 4 * GW; i++) if (pile.grid.mat[i] >= 128 && pile.grid.amt[i]) c++; return c; }, h0 = heap(); pile.debug.boss('pull'); run(pile, 260); ok('it washes his piles away', h0 > 20 && heap() < h0 * .2, `${h0} > ${heap()} cells`);
  const x = up(6); x.torrents = []; x.debug.boss('pull'); x.debug.god = true; let top = 0, tiles = 0; run(x, 230, {}, () => { top = Math.max(top, x.torrents.length); if (pics(x).some(q => q.startsWith('torrent'))) tiles++; }); ok('with world.torrents: one sheet, no tiles, gone after', top === 1 && !tiles && !x.torrents.length);
});
group('fingers', () => {
  const w = up(7); w.debug.god = true; const b = w.boss, B0 = w.debug.boss0, all = []; const h0 = b.hp; for (let k = 0; k < 5; k++) { const t = B0.tip(k); B0.harm(.1 * 20, t[0], t[1]); ok(`finger ${k + 1}`, B0.dirty() === k + 1); } const e = run(w, 2); ok('five notes, then disgust', has(e, 'finger') === 5 && e.filter(q => q.type === 'finger').map(q => q.n).join('') === '01234' && has(e, 'eww') === 1 && has(e, 'bosseat') === 1 && b.state === 'eww', `cost it ${f1(h0 - b.hp)}`);
  const g = up(8), G = g.debug.boss0, t = G.tip(2), p0 = g.boss.hp; G.harm(1, t[0], t[1]); const full = p0 - g.boss.hp; G.harm(1, g.boss.x, g.boss.y - 40); ok('the glove counts a quarter', Math.abs(full / (p0 - full - g.boss.hp) - 4) < .01);
  const s = bathroom(9), se = []; enter(s, 700, S); s.debug.god = true; const play = fighter(s, 12); let i = 0; for (; i < 60 * 90 && has(se, 'finger') < 5; i++) { s.step(1 / 60, play()); se.push(...s.events); s.events.length = 0; } ok('a plain cannon soils all five while it fights', has(se, 'finger') === 5, `${f1(i / 60)} s from when it wakes`);
  const m = up(10); m.debug.god = true; m.debug.M.dir = 1; for (let i = 0; i < 260; i++) { m.debug.fill(8); hold(m); m.boss.dirt.fill(1); m.debug.M.eww = false; m.boss.y = S - 210; m.boss.x = 600; m.step(1 / 60, { fire1: true, aim: { x: 600, y: S - 300 } }); all.push(...m.events); m.events.length = 0; } ok('main is told once, with words', has(all, 'bosshint') === 1 && !!all.find(q => q.type === 'bosshint')?.text, `${has(all, 'bosshit')} hits`);
});
group('disgust', () => {
  const w = up(11); w.debug.god = true; const b = w.boss, B0 = w.debug.boss0; for (let q = 0; q < 3; q++) {
    if (b.state !== 'wait') { run(w, 900, {}, () => b.state !== 'wait'); } for (let k = 0; k < 5; k++) { const t = B0.tip(k); B0.harm(2, t[0], t[1]); } let e = run(w, 70); ok(`spell ${q + 1}: low over the floor`, b.state === 'eww' && Math.max(...[0, 1, 2, 3, 4].map(k => B0.tip(k, 'eww0')[1])) > S - 60); const h0 = b.hp;
    e = run(w, 400, () => { const t = [0, 1, 2, 3, 4].filter(k => !B0.eaten[k]).map(k => B0.tip(k, 'wipe')).sort((a, c) => Math.abs(a[0] - w.hero.x) - Math.abs(c[0] - w.hero.x))[0], d = t ? t[0] - w.hero.x : 0; return { eat: true, x: Math.abs(d) > 36 ? Math.sign(d) : 0, aim: { x: w.hero.x + (Math.sign(d) || 1) * 80, y: S - 34 } }; }, () => b.state === 'eww' || b.state === 'wipe');
    ok('he bites its fingers', has(e, 'finbite') >= 3, `${has(e, 'finbite')} bites, ${f1(h0 - b.hp)} of 100, ${f1(b.hp)} left`); if (q < 2) ok('clean again, a fist, quicker', b.state === 'fist' && B0.dirty() === 0 && w.debug.M.spells === q + 1 && has(e, 'bossroar') === 1); if (q < 2) { e = run(w, 400, {}, () => !(b.flood > 0)); ok('and it goes for the lever', b.flood > 0); run(w, 220, {}, () => b.state !== 'wait'); }
  } run(w, 10); ok('three spells and it is done', b.state === 'out', f1(b.hp));
  const k = up(12); k.debug.boss('wipe'); const h = k.boss.hp; k.debug.boss0.harm(.1, k.boss.x, k.boss.y); const three = h - k.boss.hp, z = up(12), h1 = z.boss.hp; z.debug.boss0.harm(.1, ...z.debug.boss0.tip(2)); ok('everything counts three times', Math.abs(three / (h1 - z.boss.hp) - 3) < .01);
  const m = up(13); m.boss.hp = 50; m.boss.dirt[1] = 1; m.hero.hearts = .5; m.debug.safe = 0; m.debug.boss('slap'); run(m, 300, {}, () => m.state === 'play'); const dead = m.state; run(m, 100); ok('flushed on easy: some health is back, it is away, its finger is still dirty', dead === 'dead' && m.boss.hp === 62 && m.boss.state === 'sleep' && m.boss.dirt[1] === 1); m.restart(); ok('a new game: all of it', m.boss.hp === 100 && m.debug.boss0.dirty() === 0);
});
group('friend', () => {
  const w = up(5, 1100, S - 600); w.debug.god = true; const names = new Set(), see = () => { for (const s of pics(w)) names.add(s); }; run(w, 60, {}, see); ok('sad in the jar', names.has('friend.wombat.sad') && names.has('jar')); w.debug.boss('out'); const e = run(w, 60 * 34, {}, see); ok('the Hand is pulled up out of sight, he is out, cheers and is gone', w.boss.y < -200 && has(e, 'friendfree') === 1 && w.friend.state === 'gone' && names.has('friend.wombat.cheer') && names.has('hand.out')); ok('the lid is open', has(e, 'unlock') === 1 && has(e, 'lidopen') === 1);
});
const N = +(ENV.SEEDS || 6); group('fight', () => fights([['a careful player', N, N - 1, s => fight(s, 12, {})], ['a first timer', N, N - 1, s => fight(s, 20, { clumsy: .4 })], ['one who only shoots at the glove', 2, 2, s => fight(s, 12, { fingers: false }, bathroom(s), 1800)]]));
finish();
}
