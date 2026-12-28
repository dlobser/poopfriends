// Proof of the Disposal (contract R9.2): each thing it does, the mouth, the three rows of teeth, the toothache, the friend, and whole fights by scripts.
// node dev/world-shark-test.mjs [word in a group's name]      WORLD=../world.next.js tries another world. SECS= the limit of a fight, SEEDS= how many of each
// ITS OWN TEST ROOM, not a generated one. Stand-ins: the sea is an ordinary pool of water from wall to wall; until world.js has `shark` in BOSSES it is put there as the file is read (nothing is written).
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
globalThis.ImageData ??= class { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } };
/** a boss that world.js does not know yet is added to its table in memory */
registerHooks({ load(url, ctx, next) { const r = next(url, ctx); if (!/\/world(\.next)?\.js(\?|$)/.test(url)) return r; let s = String(r.source); for (const k of ['shark', 'hand']) if (existsSync(new URL(`../boss-${k}.js`, import.meta.url)) && !new RegExp(`BOSSES = \\{[^}]*\\b${k}\\b`).test(s)) s = `import { ${k} } from './boss-${k}.js';\n` + s.replace('const BOSSES = {', `const BOSSES = { ${k},`); return { ...r, source: s }; } });
const ENV = globalThis.process?.env || {}, { createWorld } = await import(ENV.WORLD || '../world.js'), C = await import('../consts.js'), { stageOf } = await import('../stages.js');
export { createWorld, C, stageOf };
export const { CELL, GW, HEARTS, GUT } = C, DT = 1 / 60, clay = { skin: [.6, .5, .3], flesh: [.8, .7, .5], flesh2: [.7, .6, .4] };
export const tally = { bad: 0 }, SLATE = 2;
export const MATS = [null, { name: 'Scraps', ...clay, tough: .7 }, { name: 'slate', ...clay, tough: 6, fixed: true }, { name: 'Lid', ...clay, tough: 99, fixed: true, inedible: true }, { name: 'Tooth', skin: [.9, .9, .85], flesh: [.9, .9, .85], flesh2: [.8, .8, .75], tough: 3 }, { name: 'Food noodle', ...clay, tough: 1, rich: 3 }, ...C.BOSS_FOODS.map(n => ({ name: 'Food ' + n, ...clay, tough: 1, rich: 3 })), ...C.FEASTS.map(n => ({ name: 'Food ' + n, ...clay, tough: 1, rich: 5 }))];
export const ok = (name, pass, info = '') => { if (!pass) tally.bad++; console.log((pass ? 'ok   ' : 'FAIL ') + name + (info !== '' ? '   ' + info : '')); }, f1 = v => (+v).toFixed(1), f2 = v => (+v).toFixed(2), has = (l, t) => l.filter(e => e.type === t).length;
export const run = (w, n, inp = {}, each) => { const evs = []; for (let i = 0; i < n; i++) { w.step(DT, typeof inp === 'function' ? inp(i) || {} : inp); evs.push(...w.events); const go = each ? each(i) : true; w.events.length = 0; if (go === false) break; } return evs; };
export const gut = w => w.hero.gut.filter(Boolean).length, pics = w => w.sprites.frame.slice(0, w.sprites.n), put = (w, x, y) => { w.debug.teleport(x, y); run(w, 1); };
export const box = (cells, H) => (x0, y0, x1, y1, v) => { for (let r = Math.max(0, y0 / CELL | 0); r < Math.min(H, y1) / CELL; r++) for (let c = x0 / CELL | 0; c < x1 / CELL; c++) cells[r * GW + c] = v; };
const S = 1040, W = S - 172;                      // the floor under water, and the surface
// width, middle, height over the water. The lowest is as high as he gets out of the water with today's jump from it (see the group `room`)
const LEDGES = [[150, 120, 48], [120, 306, 124], [120, 104, 204], [120, 306, 284], [132, 110, 364], [120, 310, 444]];
/** the trap: water from wall to wall, ledges up both sides, the rest under it */
export function trap(seed = 1, o = {}) {
  const H = S + 440, cells = new Uint8Array(GW * H / CELL), p = box(cells, H); p(0, 0, 40, H, SLATE); p(1240, 0, 1280, H, SLATE); p(0, 0, 1280, 80, SLATE); p(0, S, 1280, S + 40, SLATE); p(100, S, 240, S + 40, 0); p(0, H - 80, 1280, H, SLATE); p(40, S + 76, 136, H - 80, SLATE); p(136, S + 180, 192, H - 80, SLATE); p(192, S + 270, 250, H - 80, SLATE);
  const ledges = []; for (const [w, x, h] of LEDGES) for (const q of [x, 1280 - x]) { p(q - w / 2, W - h, q + w / 2, W - h + 16, SLATE); ledges.push({ x0: q - w / 2, x1: q + w / 2, y: W - h }); }
  for (const [x, h] of [[306, 124], [974, 124], [104, 204], [1176, 204]]) p(x - 24, W - h - 16, x + 24, W - h, 6); p(500, H - 100, 620, H - 80, 1);
  const w = createWorld({ W: 1280, H, name: 'trap', seed, stage: stageOf('drain'), materials: MATS.map(m => m && { ...m }), cells, enemies: [], pools: [{ kind: 'water', x0: 40, x1: 1240, y0: W, y1: S }], lamps: [], pickups: [], streams: [], hints: [], food: [], stamps: [], spawn: { x: 560, y: H - 100 }, checkpoints: [{ x: 312, y: H - 80 }], exit: { x: 1156, y: W - 550, r: 60, locked: true }, sprites: null,
    boss: { kind: 'shark', x: 640, y: S }, sea: { x0: 40, x1: 1240, y: W, depth: S - W }, perches: [{ x: 110, y: W - 364 }, { x: 1170, y: W - 364 }], friend: { kind: 'cow', x: 970, y: W - 444 }, arena: { x0: 40, x1: 1240, y0: 80, y1: S, floor: S, door: { x0: 100, x1: 240 }, flag: { x: 312, y: H - 80 }, lid: 3, ledges }, ...o });
  Object.assign(w.tune, o.tune || {}); w.restart(); return w;
}
export const enter = (w, x, y) => { w.debug.toBoss(); w.debug.teleport(x, y); };

// ---- a script that plays: he can only do what the buttons do
/** the places he can stand in a boss room over height `low`, and the jumps between them, read off the grid (as in world-boiler-test.mjs) */
export function map(w, low) {
  const occ = w.debug.occ, A = w.level.arena, free = (x, y) => { const c0 = (x - 17) >> 2, c1 = (x + 16) >> 2, r0 = (y - 54) >> 2, r1 = (y - 1) >> 2; for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r += r === r1 ? 1 : Math.min(3, r1 - r)) if (c < 0 || c >= GW || occ[r * GW + c]) return false; return true; };
  const segs = []; for (let y = A.y0 + 60; y <= low; y += 4) { let run = null; for (let x = A.x0 + 18; x <= A.x1 - 18; x += 4) if (free(x, y) && !free(x, y + 4)) { if (run && run.x1 === x - 4) run.x1 = x; else segs.push(run = { x0: x, x1: x, y, to: [] }); } }
  const at = (x, y) => segs.find(s => Math.abs(s.y - y) < 5 && x >= s.x0 - 5 && x <= s.x1 + 5);
  const leap = (x, y, xb, vy) => { const y0 = y; let t = 0; for (; t < 1.6; t += DT) { const d = xb - x, nx = Math.abs(d) < 4 ? x : x + Math.sign(d) * 240 * DT; if (free(nx, y)) x = nx; vy += (vy < 0 ? 1560 : 2150) * DT; const ny = y + Math.min(720, vy) * DT; if (free(x, ny)) y = ny; else if (vy > 0) { const s = at(x, Math.round(y / 4) * 4) || at(x, Math.ceil(y / 4) * 4) || at(x, Math.floor(y / 4) * 4); return s && { s, x, t }; } else vy = 0; if (y > low + 8 || y > y0 + 500) return null; } return null; };
  for (const a of segs) { const seen = new Map(), add = (xa, xb, vy) => { const r = leap(xa, a.y, xb, vy); if (r && r.s !== a && (vy === 0 || r.s.x1 - r.s.x0 >= 8) && (Math.abs(r.x - xa) > 14 || Math.abs(r.s.y - a.y) > 8)) { const o = seen.get(r.s); if (!o || o.t > r.t) seen.set(r.s, { s: r.s, xa, xb, jump: vy < 0, t: r.t, x: r.x }); } };
    const n = Math.max(1, Math.min(8, (a.x1 - a.x0) / 24 | 0)); for (let q = 0; q <= n; q++) { const xa = a.x0 + (a.x1 - a.x0) * q / n; for (const d of [-190, -150, -100, -50, 0, 50, 100, 150, 190]) add(xa, xa + d, -568); } for (const d of [22, 40]) { add(a.x0, a.x0 - d, 0); add(a.x1, a.x1 + d, 0); }
    for (const c of segs) if (c !== a && Math.abs(c.y - a.y) <= 8) for (const [xa, x] of [[a.x1, c.x0], [a.x0, c.x1]]) if (Math.abs(x - xa) <= 8 && (xa === a.x1) === (x > xa)) seen.set(c, { s: c, xa, xb: x + Math.sign(x - xa) * 6, jump: false, t: .03, x });
    a.to = [...seen.values()]; }
  return { segs, at, free };
}
/** the way from (x, y) to the place that good(seg, x) gives an x for (or null): { t, step, x } */
export function way(m, x, y, good) {
  const s0 = m.at(x, y) || m.segs.map(s => [Math.max(0, s.x0 - x, x - s.x1) + Math.abs(s.y - y), s]).filter(q => q[0] < 60).sort((a, b) => a[0] - b[0]).map(q => q[1])[0]; if (!s0) return null;       // on something loose: the nearest place that is on the map
  const best = new Map([[s0, { t: 0, x, step: null }]]), open = [s0]; let win = null;
  while (open.length) { open.sort((a, b) => best.get(a).t - best.get(b).t); const s = open.shift(), b = best.get(s); if (win && b.t >= win.t) break; const g = good(s, b.x); if (g != null) { const t = b.t + Math.abs(g - b.x) / 240; if (!win || t < win.t) win = { t, x: g, step: b.step, s }; }
    for (const e of s.to) { const t = b.t + Math.abs(e.xa - b.x) / 240 + e.t, o = best.get(e.s); if (!o || t < o.t - 1e-6) { best.set(e.s, { t, x: e.x, step: b.step || e }); if (!open.includes(e.s)) open.push(e.s); } } }
  return win;
}
/** which way to point so that the stream from (x, y) comes to (tx, ty) within r: a point to aim at, or null */
export function lob(occ, x, y, tx, ty, r = 26) {
  for (let q = 0; q < 34; q++) { const base = Math.atan2(ty - y + 26, tx - x), a = base + (tx > x ? -1 : 1) * (q * 3 - 3) * Math.PI / 180; let px = x, py = y - 26, vx = Math.cos(a) * 560, vy = Math.sin(a) * 560; px += Math.cos(a) * 20; for (let k = 0; k < 75; k++) { vy += 812 * DT; px += vx * DT; py += vy * DT; if (Math.hypot(px - tx, py - ty) < r) return { x: x + Math.cos(a) * 300, y: y - 26 + Math.sin(a) * 300 }; const c = px >> 2, w = py >> 2; if (c < 2 || c >= GW - 2 || w < 2 || occ[w * GW + c] || (k > 2 && (occ[w * GW + c - 2] || occ[w * GW + c + 2] || occ[(w - 2) * GW + c] || occ[(w + 2) * GW + c]))) break; } } return null;
}
/** the food in the room over height `low`: [x, y] of cells with nothing over them */
export function larderOf(w, low) { const l = [], A = w.level.arena, G = w.grid, M = w.level.materials; for (let q = 12; q < 308; q += 2) for (let r = (A.y0 + 80) >> 2; r < low >> 2; r++) { const i = r * GW + q; if (G.amt[i] > 100 && !G.amt[i - GW] && G.mat[i] < 128 && !(M[G.mat[i]] || { fixed: true }).fixed) l.push([q * 4 + 2, r * 4 + 4]); } return l; }
/** legs: walks and jumps along a plan, holds keys like a player. go(o, good, key) steers toward what good() likes; true while there is somewhere to go */
export function legs(w, low) {
  const h = w.hero; let m = null, mAt = -999, leap = null, plan = null, planAt = -99, jam = 0, k = 0, held = false, lastX = 0, sx = 0, still = 0;
  const L = {
    get map() { return m; }, tick() { k++; if (!m || (k - mAt > 150 && h.onGround)) { m = map(w, low); mAt = k; plan = null; } return k; },
    /** in the air on the way to somewhere: true */
    flying(o) { if (leap) { leap.k++; const d = leap.xb - h.x; o.x = Math.abs(d) > 5 ? Math.sign(d) : 0; o.jump = leap.jump; if ((leap.k > 4 && h.onGround) || leap.k > 100) { leap = null; plan = null; return false; } return true; } if (!h.onGround) { o.x = lastX; o.jump = held; return true; } return false; },
    hop(o, dx) { leap = { xb: h.x + dx, jump: true, k: 0 }; o.jump = true; o.x = Math.sign(dx); },
    go(o, good, key = '') {
      if (!plan || plan.key !== key || k - planAt > 25) { plan = way(m, h.x, h.y, good); if (plan) plan.key = key; planAt = k; } if (!plan) return false; const e = plan.step, xa = e ? e.xa : plan.x, d = xa - h.x;
      if (Math.abs(d) > 5) { o.x = Math.sign(d); if (h.onGround && Math.abs(h.vx) < 8) { if (++jam > 8) { jam = 0; L.hop(o, o.x * 90); } } else jam = 0; return true; } if (!e) return false; const f = Math.min(14, (e.s.x1 - e.s.x0) / 2), xb = e.jump ? Math.max(e.s.x0 + f, Math.min(e.s.x1 - f, e.xb)) : e.xb; leap = { xb, jump: e.jump, k: 0 };       /* onto it, not onto its lip */ o.x = Math.sign(xb - h.x); o.jump = e.jump; return true;
    },
    /** what the keys do in the end: a jump wants a fresh press; stuck for a second he hops off */
    keys(o) { if (Math.abs(h.x - sx) > 10 || o.fire1 || o.eat || o.wait) { sx = h.x; still = 0; } else if (++still > 90 && h.onGround) { still = 0; mAt = -999; L.hop(o, k & 1 ? 120 : -120); } if (o.jump && held && h.onGround) { o.jump = false; if (leap) leap.k = 0; } held = o.jump; lastX = o.x; return o; },
  };
  return L;
}
/** somebody who has read the sign, `late` steps behind what he sees: away from the fin, over the waves, shoots into the mouth, bites the fin. mouth = false: he never thinks of the mouth and never goes for the fin, he shoots at whatever shows. clumsy: how often he takes no notice of a warning */
export function fighter(w, late = 12, { mouth = true, clumsy = 0 } = {}) {
  const b = w.boss, h = w.hero, D = w.debug, boss = D.boss0, Y = boss.sea.y, L = legs(w, Y - 8), past = []; let mode = 'shoot', was = '', slow = false, chewT = 0, gutWas = 0, dice = (w.level.seed || 1) * 7919 + 13; const roll = () => (dice = dice * 16807 % 2147483647) / 2147483647, bad = [];
  const think = () => {
    const k = L.tick(), x = h.x, y = h.y, g = gut(w), o = { x: 0, y: 0, jump: false, eat: false, fire1: false, fire2: false, wait: false, aim: { x: b.x, y: Y - 80 } };
    past.push({ state: b.state, leg: b.state === 'lunge' ? boss.leg() : -1, x: b.x, maw: boss.maw(), waves: b.waves.map(q => ({ ...q })), shots: D.shots.filter(s => !s.spent).concat(boss.bits.filter(s => s.vy > -250)).map(s => ({ ...s })) }); if (past.length > late) past.shift(); const p = past[0]; if (p.state !== was) { was = p.state; slow = roll() < clumsy; }
    if (y > Y + 2) {                              // in the water: to the nearest lowest ledge, and up beside it
      const l = w.level.arena.ledges.filter(q => q.y > Y - 110).sort((a, c) => Math.abs((a.x0 + a.x1) / 2 - x) - Math.abs((c.x0 + c.x1) / 2 - x))[0], s = l.x0 < 640 ? 1 : -1, e = s > 0 ? l.x1 + 22 : l.x0 - 22; if (Math.abs(x - e) > 8 && h.vy > -60) { o.x = Math.sign(e - x); return o; } if (h.vy < -60) o.x = -s; o.jump = h.vy < -40 || k % 12 < 6; return o; }
    if (!h.onGround && h.vy < 0 && y > Y - 90 && b.state !== 'ache') { const l = w.level.arena.ledges.find(q => q.y > Y - 110 && x > q.x0 - 40 && x < q.x1 + 40); if (l && y > l.y - 6 && y < Y) { o.jump = true; o.x = (l.x0 + l.x1) / 2 > x ? 1 : -1; return o; } }
    if (L.flying(o)) return o; const here = L.map.at(x, y);
    const post = (tx, ty, r) => (s) => { let v = null; for (let q = s.x0 + 6; q <= s.x1 - 6; q += 12) if (Math.abs(q - tx) < 420 && Math.abs(q - tx) > 60 && lob(D.occ, q, s.y, tx, ty, r) && (v == null || Math.abs(q - x) < Math.abs(v - x))) v = q; return v; };
    // waves: over them
    if (!slow) for (const q of p.waves) { const d = (x - q.x) * q.dir - q.r - late * 400 / 60; if (y > Y - boss.lowest - 40 && d > 0 && d < 400 * .2) { L.hop(o, 0); return o; } }
    // rubbish about to come down on him
    if (!slow) for (const s of p.shots) { const T = (-s.vy + Math.sqrt(Math.max(0, s.vy * s.vy + 2 * s.g * (y - 25 - s.y)))) / s.g, lx = s.x + s.vx * T; if (!s.hits && T < .75 && Math.abs(lx - x) < 46 && s.y < y) { o.x = Math.sign(x - lx) || 1; if (here && (o.x > 0 ? here.x1 - x : x - here.x0) < 10) o.x = -o.x; return o; } }
    // the fin under him: away from it
    if (!slow && p.state === 'lunge' && p.leg < 4 && b.state === 'lunge' && y > Y - 372 && Math.abs(x - p.x) < 116) { if (L.go(o, (s, xx) => s.y < Y - 372 ? Math.max(s.x0, Math.min(s.x1, xx)) : p.x + 118 < s.x1 && xx > p.x ? Math.max(s.x0, p.x + 118, Math.min(s.x1, xx)) : p.x - 118 > s.x0 ? Math.min(s.x1, p.x - 118, Math.max(s.x0, xx)) : p.x + 118 < s.x1 ? Math.max(s.x0, p.x + 118) : null, 'fin')) return o; }
    const m = p.maw && boss.maw();
    if (m && p.state === 'gulp') { const s = here, d = Math.sign(m.x - x); if (s && (d > 0 ? s.x1 - x : x - s.x0) < 30) o.x = -d; }       // he leans against the pull
    if (mouth && m && g) { const a = lob(D.occ, x, y, m.x, m.y, Math.min(m.w, m.h) * .8); if (a) { o.fire1 = true; o.aim = a; return o; } if (p.state === 'gulp' && L.go(o, post(m.x, m.y, m.h * .8), 'maw')) return o; }
    if (mouth && b.state === 'ache' && p.state === 'ache') {
      const fx = b.x + boss.at('tx'), fy = Y + boss.at('ty'), l = w.level.arena.ledges.find(q => q.y > Y - 110 && Math.abs((q.x0 + q.x1) / 2 - fx) < 160);
      if (D.M.bites < 6 && l) { if (Math.abs(y - l.y) < 6 && Math.abs(x - fx) < 74) { o.eat = true; o.aim = { x: x + (Math.sign(fx - x) || 1) * 80, y: y - 26 }; return o; } if (L.go(o, s => Math.abs(s.y - l.y) < 9 && s.x1 > fx - 60 && s.x0 < fx + 60 ? Math.max(s.x0, Math.min(s.x1, fx)) : null, 'fin' + Math.round(fx))) return o; }
      if (g) { const a = lob(D.occ, x, y, b.x, Y - 50, 44); if (a) { o.fire1 = true; o.aim = a; return o; } }
    }
    if (!mouth && g && !m && ['spit', 'thrash', 'snap', 'ache', 'lunge', 'gulp'].includes(b.state) && !(b.state === 'lunge' && boss.leg() < 4)) { const a = b.state !== 'ache' && lob(D.occ, x, y, b.x, Y - 60, 60); if (a) { o.fire1 = true; o.aim = a; return o; } }
    if (g < 2) mode = 'eat'; else if (g >= 7) mode = 'shoot';
    if (mode === 'eat' || g < 6) {
      const food = larderOf(w, Y - 10).concat(boss.teeth.filter(c => c.down && !c.wet).map(c => [c.x, c.y + 13])).filter(f => !bad.some(q => k < q[2] && Math.abs(q[0] - f[0]) < 12 && Math.abs(q[1] - f[1]) < 16));
      const near = food.filter(f => Math.abs(f[0] - x) < 56 && f[1] > y - 60 && f[1] < y + 24).sort((a, c) => Math.abs(a[0] - x) - Math.abs(c[0] - x))[0]; if (near) { if (g !== gutWas) { gutWas = g; chewT = 0; } if (++chewT > 80) { bad.push([near[0], near[1], k + 900]); chewT = 40; } const d = near[0] - x; o.eat = true; o.aim = { x: x + (Math.sign(d) || 1) * (Math.abs(d) > 14 ? 60 : 8), y: near[1] - 6 }; if (Math.abs(d) > 26) o.x = Math.sign(d); return o; }
      if (L.go(o, (s, xx) => { let z = null; for (const f of food) if (f[1] > s.y - 40 && f[1] < s.y + 24 && f[0] > s.x0 - 40 && f[0] < s.x1 + 40 && (z == null || Math.abs(f[0] - xx) < Math.abs(z - xx))) z = Math.max(s.x0, Math.min(s.x1, f[0])); return z; }, 'food')) return o;
    }
    if ((y > Y - 180 || y < Y - 310) && L.go(o, (s, xx) => s.y < Y - 190 && s.y > Y - 300 ? Math.max(s.x0 + 20, Math.min(s.x1 - 20, xx)) : null, 'up')) return o;
    if (y > Y - 180 && h.onGround) { const s = x < 640 ? 1 : -1; o.x = s; o.eat = true; o.jump = k % 50 < 14; o.aim = { x: x + s * 60, y: y - 22 }; return o; }       // walled in by food or poop down here, where it can get at him: he bites his way out
    o.wait = true; return o;
  };
  return () => L.keys(think());
}
/** a whole fight, and what came of it. `think`: the player; `blame(w)`: what hurt him, in a word */
export function brawl(w, think, back, blame, secs = +(ENV.SECS || 420)) {
  const n = {}, hurt = {}, states = {}, marks = []; let t0 = -1, s = 0, tries = 1, lost = 0, first = '', st = ''; for (; s < 60 * secs && w.boss.state !== 'out'; s++) {
    if (w.hero.y > w.level.arena.floor + 30 && w.state === 'play') back(w); const why = blame(w); w.step(DT, think()); if (w.boss.state !== st) { st = w.boss.state; states[st] = (states[st] || 0) + 1; }
    for (const e of w.events) { n[e.type] = (n[e.type] || 0) + 1; if (e.type === 'boss' && t0 < 0) t0 = s; if (e.type === 'bosseat') marks.push(Math.round((s - t0) / 60)); if (e.type === 'hurt') { lost += e.v; hurt[why] = (hurt[why] || 0) + 1; } if (e.type === 'die') { tries++; first ||= `first life ${f1((s - t0) / 60)} s, it at ${f1(w.boss.hp)}`; } if (e.type === 'respawn') back(w); } w.events.length = 0; }
  return { w, won: w.boss.state === 'out', time: (s - t0) / 60, lost, tries, n, states, hurt, first, marks, left: w.boss.hp };
}
const home = w => enter(w, 306, W - 124);
export const fight = (seed, late, opt, w = trap(seed), secs) => { home(w); return brawl(w, fighter(w, late, opt), home, q => q.boss.state === 'lunge' || q.boss.state === 'gulp' ? q.boss.state : q.boss.waves.some(v => v.hurt) ? 'wave' : 'rubbish', secs); };
export function fights(list) {
  for (const [who, N, need, f] of list) { let won = 0; const l = []; for (let s = 1; s <= N; s++) { const r = f(s); if (r.won) won++; l.push(r); console.log(`     ${who} ${s}: ${r.won ? 'won' : 'LOST at ' + f1(r.left)} ${f1(r.time)} s, ${r.lost} hearts, try ${r.tries} (${r.first}), openings at ${r.marks.join(' ')} s, ${JSON.stringify(r.states)} ${JSON.stringify(r.hurt)}`); } ok(who + ' beats it', won >= need, `${won} of ${N}, ${f1(l.reduce((a, r) => a + r.time, 0) / N)} s, ${f1(l.reduce((a, r) => a + r.lost, 0) / N)} hearts, ${f1(l.reduce((a, r) => a + r.tries, 0) / N)} tries`); }
}
const argv = globalThis.process?.argv || [], only = argv[2] || ''; export const group = (name, f) => { if (name.includes(only)) { console.log('-- ' + name); f(); } };
export const finish = () => { console.log(tally.bad ? `\n${tally.bad} FAILED` : '\nall passed'); if (globalThis.process) process.exitCode = tally.bad ? 1 : 0; };

if (argv[1]?.endsWith('world-shark-test.mjs')) {
const up = (seed, x = 306, y = W - 124) => { const w = trap(seed); enter(w, x, y); w.debug.boss('swim'); w.debug.M.t = 99; run(w, 2); return w; }, hold = w => { w.debug.M.t = 99; w.debug.M.next = ''; };
group('room', () => {
  const w = up(1); w.debug.god = true; put(w, 640, W + 20); let hi = 1e9; run(w, 200, i => ({ jump: i > 60 && i < 100 }), () => { hold(w); hi = Math.min(hi, w.hero.y); }); ok('out of the water he jumps', W - hi > 48, `${f1(W - hi)} px over the surface: the lowest ledges cannot be higher than that`);
  const q = trap(2); q.debug.toBoss(); run(q, 60); ok('it sleeps while he is under the room', q.boss.state === 'sleep' && !q.boss.awake); q.debug.teleport(300, W - 124); const e = run(q, 200); ok('he is out of the water: it wakes, the door shuts', has(e, 'boss') === 1 && has(e, 'lock') === 1 && q.boss.awake); ok('the water stays', q.pools[0].y0 === W);
});
group('moves', () => {
  const names = new Set(), T = { wake: '', swim: '', peek: '', lunge: 'lunge', gulp: 'suck', spit: 'spit', thrash: 'wave', snap: '', sore: 'row', ache: 'bosseat', hurt: '', dive: '', out: 'bossdown', sleep: '' };
  for (const s in T) { const w = trap(2); enter(w, 110, W - 364); w.debug.god = true; run(w, 2); w.debug.boss(s); const e = run(w, 260, {}, () => { for (const q of pics(w)) names.add(q); }), t = [...new Set(e.map(q => q.type))]; ok(s, !T[s] || t.includes(T[s]), w.boss.state + ' ' + t.join(' ')); }
  const f = up(2); f.debug.god = true; f.debug.boss0.harm(3.4 * 24 * .1 * 4, 640, W - 100); run(f, 30, {}, () => { for (const q of pics(f)) names.add(q); });
  for (const n of [0, 1]) { const o = up(4, 306, W - 124); o.debug.god = true; o.debug.M.moves += n; o.debug.boss('spit'); run(o, 90, {}, () => { for (const q of pics(o)) names.add(q); }); }
  const want = C.FRAMES_DRAIN.filter(n => /^(shark|tooth|trash|whirl|wave|splash)/.test(n)); ok('every picture of it, its teeth, rubbish, waves and water is used', want.every(n => names.has(n)), 'missing: ' + want.filter(n => !names.has(n)).join(' '));
  const drive = (s, x, y, inp, n = 260) => { const w = up(3, x, y); let tell = 0; w.debug.boss(s); const e = run(w, n, inp ? i => inp(w, i) : {}, i => { if (!tell && (w.debug.boss0.maw() || w.boss.waves.some(q => q.hurt))) tell = i / 60; return w.boss.state === s || w.boss.waves.length > 0; }); return { v: e.filter(q => q.type === 'hurt').reduce((a, q) => a + q.v, 0), tell, e, w }; };
  const l0 = drive('lunge', 120, W - 48), l1 = drive('lunge', 306, W - 124, (w, i) => ({ x: i > 34 && w.hero.x < 420 ? 1 : 0 }), 130), l2 = drive('lunge', 110, W - 364); ok('a lunge catches who stays where he is: one heart, and across the room', l0.v === 1 && has(l0.e, 'chomp') === 1, `tell ${f2(l0.tell)} s, he is at ${f1(l0.w.hero.x)}`); ok('who runs for it is not caught', l1.v === 0, f1(l1.w.hero.x)); ok('a perch is out of its reach', l2.v === 0 && has(l2.e, 'chomp') === 0);
  const g0 = drive('gulp', 306, W - 124), g1 = drive('gulp', 306, W - 124, w => ({ x: w.hero.x > 300 ? -1 : 0 })), g2 = drive('gulp', 440, W + 20, () => ({ x: -1 })); ok('a gulp pulls him in from a ledge if he lets it', g0.v === 1, `tell ${f2(g0.tell)} s, hurt ${g0.v}`); ok('he can stand against it', g1.v === 0 && g1.w.hero.x < 330, f1(g1.w.hero.x)); const g3 = drive('gulp', 440, W + 20); ok('in the water it swallows him if he lets it, and he gets off if he swims away at once', g3.v === 1 && g2.v === 0, `${g3.v} ${g2.v}`);
  const t0 = drive('thrash', 120, W - 48), t1 = drive('thrash', 120, W - 48, w => ({ jump: w.boss.waves.some(q => q.dir < 0 && q.x - q.r - w.hero.x < 80 && q.x - q.r - w.hero.x > -30) })), t2 = drive('thrash', 306, W - 124); ok('a wave runs along the lowest ledges: half a heart', t0.v === .5 || t0.v === 1, 'hurt ' + t0.v); ok('jumped', t1.v === 0); ok('one ledge up he is dry', t2.v === 0);
  const p = up(4, 306, W - 124); p.debug.god = true; let top = 0, kinds = new Set(); const spew = (p) => run(p, 70, {}, () => { const l = [...p.debug.boss0.bits, ...p.debug.shots].filter(q => q.f.startsWith('trash')); top = Math.max(top, l.length); for (const q of l) kinds.add(q.f); }); p.debug.boss('spit'); spew(p); const f0 = p.debug.larder(); run(p, 200, {}, () => hold(p)); const p2 = up(4, 306, W - 124); p2.debug.god = true; p2.debug.M.moves++; p2.debug.boss('spit'); spew(p2); ok('three bits of rubbish, one of them food where it lands: a fish or a core by turns', top === 3 && kinds.size === 4 && p.debug.larder() !== f0, `${[...kinds].join(' ')}, food ${f1(f0)} > ${f1(p.debug.larder())}`);
  const d = up(5); d.debug.god = true; d.tune.bossFood = 0; const fill = d.debug.larder(); d.debug.hurl('toss', 'toss.fish', 640, W + 60, 0, 0, { m: 8, spent: true }); run(d, 90, {}, () => hold(d)); const sunk = d.debug.larder(); d.boss.x = 640; run(d, 200, {}, () => { hold(d); d.hero.x = 640; }); ok('what sinks is eaten by it', sunk > fill && d.debug.larder() < sunk, `${f1(fill)} ${f1(sunk)} ${f1(d.debug.larder())}`);
});
const shoot = (w, secs, tx, ty) => run(w, secs * 60, () => { w.debug.fill(8); return { fire1: true, aim: typeof tx === 'function' ? tx() : { x: tx, y: ty } }; });
group('mouth', () => {
  const dmg = (state, secs, at) => { const w = up(6, 306, W - 204); w.debug.god = true; put(w, 306, W - 124); w.debug.boss(state); const h0 = w.boss.hp, t = w.boss.teeth.left; let n = 0; const e = []; for (let i = 0; i < 60 * secs; i++) { const m = w.debug.boss0.maw(), a = lob(w.debug.occ, w.hero.x, w.hero.y, m ? m.x : w.boss.x, m ? m.y : W - 70, 30); w.debug.fill(8); if (state !== 'gulp') w.debug.M.t = Math.max(w.debug.M.t, .5); w.step(DT, { fire1: !!a, aim: a || { x: 640, y: 0 }, x: w.hero.x > 306 ? -1 : 0 }); e.push(...w.events); w.events.length = 0; if (m) n++; } return { hp: h0 - w.boss.hp, t: t - w.boss.teeth.left, e, w, n }; };
  const g = dmg('gulp', 2.9), h = dmg('spit', 2.9); ok('poop in its mouth knocks teeth out', g.t >= 2 && has(g.e, 'tooth') === g.t, `${g.t} in one gulp, ${f1(g.hp)} of 100`); ok('its hide takes a quarter of that', h.hp > 0 && g.hp / h.hp > 2 && g.hp / h.hp < 9, `${f1(h.hp)} in the same time`); ok('main is told, once, with words', has(dmg('spit', 5).e, 'bosshint') === 1 && !!h.e.find(q => q.type === 'bosshint')?.text);
  const w = g.w; run(w, 200, {}, () => hold(w)); const c = w.debug.boss0.teeth.length; ok('teeth fly and come down', c > 0 || g.t > 0, c + ' about'); const v = up(7); v.debug.god = true; v.debug.fill(0); v.debug.boss0.teeth.push({ x: 290, y: W - 124 - 13, vx: 0, vy: 0, t: 0, rot: 0, down: true, wet: false, gone: 0 }); run(v, 20, { eat: true, aim: { x: 260, y: W - 150 } }, () => hold(v)); ok('a tooth can be eaten', !v.debug.boss0.teeth.length);
});
group('toothache', () => {
  const w = up(8, 124, W - 204); w.debug.god = true; const b = w.boss, all = []; let spells = 0;
  for (let q = 0; q < 3; q++) {
    const want = 16 - 8 * q; let e = []; for (let i = 0; i < 9 && b.state !== 'sore' && b.state !== 'ache'; i++) { w.debug.boss0.boomed(0, 0, 1); w.debug.boss('gulp'); run(w, 1); const m = w.debug.boss0.maw(); w.debug.boss0.boomed(m.x, m.y, 1.2); e.push(...run(w, 1)); }
    ok(`row ${q + 1} is gone: it stops there and it hurts`, (b.state === 'sore' || b.state === 'ache') && b.teeth.left === want && b.teeth.rows === 2 - q && has(e, 'row') === 1, `${b.teeth.left} teeth in ${b.teeth.rows} rows`);
    e = run(w, 130, {}, () => b.state !== 'ache'); ok('it lies at the wall on his side, its fin over the lowest ledge', has(e, 'bosseat') === 1 && b.x < 300 && b.x + w.debug.boss0.at('tx') < 215, `it at ${f1(b.x)}, fin at ${f1(b.x + w.debug.boss0.at('tx'))}`);
    put(w, 80, W - 48); const h0 = b.hp, t0 = b.teeth.left, x = b.x + w.debug.boss0.at('tx'); e = run(w, 330, () => ({ eat: true, x: w.hero.x < x - 50 ? 1 : 0, aim: { x: x + 40, y: W - 74 } }), () => b.state === 'ache'); all.push(...e); spells++;
    if (q < 2) ok('bites of fin', has(e, 'finbite') >= 3 && t0 - b.teeth.left === 4, `${has(e, 'finbite')} bites, ${t0 - b.teeth.left} teeth, ${f1(h0 - b.hp)} of 100`); else ok('its gums do not stand a bite', b.state === 'out' && has(e, 'bossdown') === 1, `${has(e, 'finbite')} bites`);
    if (q < 2) { put(w, 124, W - 204); e = run(w, 90, {}, () => b.state !== 'swim'); ok('it dives and is quicker', w.debug.M.spells === q + 1); }
  }
  const g = up(9); g.debug.god = true; g.boss.hp = 8.0001; g.debug.boss('ache'); ok('no teeth left', g.boss.teeth.left === 0 && g.boss.teeth.rows === 0); const e = run(g, 400, {}, () => g.boss.state !== 'swim'); ok('left alone, four grow', has(e, 'teethback') === 1 && g.boss.teeth.left === 4);
  const k = up(10); k.debug.god = true; k.debug.boss('ache'); const h0 = k.boss.hp; k.debug.boss0.harm(24 * .1, k.boss.x, W - 60); const three = h0 - k.boss.hp; k.debug.boss('spit'); k.boss.hp = k.debug.boss0.healthAt(12); k.debug.boss0.harm(24 * .1, k.boss.x, W - 60); ok('in an ache everything counts three times (twelve times its hide)', Math.abs(three / (k.debug.boss0.healthAt(12) - k.boss.hp) - 12) < .1, f1(three));
  const m = up(11); m.boss.hp = m.debug.boss0.healthAt(14); m.hero.hearts = .5; m.debug.safe = 0; put(m, 120, W - 48); m.debug.boss('lunge'); run(m, 300, {}, () => m.state === 'play'); const dead = m.state; run(m, 100); ok('flushed on easy: four teeth are back, it is asleep', dead === 'dead' && m.boss.teeth.left === 18 && m.boss.state === 'sleep', `${m.boss.teeth.left} teeth`);
  m.restart(); ok('a new game: all of them', m.boss.teeth.left === 24 && m.boss.teeth.rows === 3 && m.boss.hp === 100);
});
group('friend', () => {
  const w = up(5, 970, W - 444); w.debug.god = true; const names = new Set(), see = () => { for (const s of pics(w)) names.add(s); }; run(w, 60, {}, see); ok('sad in the jar', names.has('friend.cow.sad') && names.has('jar')); w.debug.boss('out'); const e = run(w, 60 * 34, {}, see); ok('the boss down, she is out, cheers and is gone', has(e, 'friendfree') === 1 && w.friend.state === 'gone' && names.has('friend.cow.cheer') && names.has('friend.cow.hop') && names.has('shark.out')); ok('the way out is open', has(e, 'unlock') === 1);
});
const N = +(ENV.SEEDS || 6); group('fight', () => fights([['a careful player', N, N - 1, s => fight(s, 12, {})], ['a first timer', N, N - 1, s => fight(s, 20, { clumsy: .4 })], ['one who never uses the mouth or the ache', 2, 2, s => fight(s, 12, { mouth: false }, trap(s), 1800)]]));
finish();
}
