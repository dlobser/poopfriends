// node sketches/flushed/climb/dev/level-play.mjs [seeds = 20] [--from=1] [--limit=900] [-v]
// A bot climbs whole generated levels from the spawn to the flag of the rest (the boss above it is not its business) in the real world.js: enemies, water, falling things and pools as
// the player gets them, easy mode, no god mode, no teleports. It knows the way (level.info.pads) and plays like a careful person:
//   on foot  it plans its jumps on the terrain as it is now (level.js's own `climber`) and flies them with held keys only;
//   stuck    it picks the cheapest column to rise in, eats what is overhead, and poops itself up (first cannon, straight down);
//   hungry   it walks to the nearest food or soft clay and eats;
//   enemies  it stops and shoots short bursts of the second cannon at what comes near, or waits.
// STAGE=sump (in the environment) plays another stage; CLASSIC=1 its layout before round 11; NEXT=1 uses level.next.js, WORLD=../world.next.js another world.
// Power-ups go in the second cannon's free slots or stay in the library: the first cannon is kept for building.
import { readFileSync } from 'node:fs';
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { CELL, GW, GUT, HEARTS, POOLS } from '../consts.js';
import { stageOf } from '../stages.js';
import { parse } from '../../../../claycraft/js/io/project.js';
import { itemPolygons, itemCanvasBounds, pointInPolys } from '../../../../claycraft/js/geom/path.js';
import { toLocal } from '../../../../claycraft/js/core/doc.js';
const { burrow } = await import('../layout-goo.js'), { readKit, pieceOf, generate, climber } = await import(process.env.NEXT ? '../level.next.js' : '../level.js');

const STAGE = stageOf(process.env.STAGE || 'wall'), hurts0 = k => !!(POOLS[k] && POOLS[k].hurt), floats = (D, f) => D.KINDS ? !!(D.KINDS[f.kind] || {}).fly : f.kind === 'bubble';
const DT = 1 / 60;
function readyKit() {   // the kit without its pictures, as in level-test.mjs
  const { doc } = parse(readFileSync(new URL('.' + STAGE.kit, import.meta.url), 'utf8')), K = readKit(doc), items = K.of('pieces').flatMap(r => r.layer.items).filter(i => i.visible && i.type !== 'paint').map(i => ({ i, b: itemCanvasBounds(i), g: itemPolygons(i, .25) }));
  const pieces = K.boxes.filter(b => b.kind !== 'wall' && b.kind !== 'far').map(b => { const own = items.filter(q => q.b.x1 > b.x0 && q.b.x0 < b.x1 && q.b.y1 > b.y0 && q.b.y0 < b.y1); const c = (x, y) => own.some(q => pointInPolys(q.g, ...toLocal(q.i, b.x0 + x, b.y0 + y))); return pieceOf(b, (x, y) => c(x - .7, y) && c(x + .7, y) && c(x, y - .7) && c(x, y + .7) ? 1 : 0); });   // .7: the baked pictures' soft edges make a piece that much slimmer than its outline, and a level can hang on one cell
  return { ...K, name: doc.name, pieces, panels: [], far: [], front: [] };
}

export function play(createWorld, level, { limit = 900, loud = false, wall = 600, miss = false, wait = 0 } = {}) {
  const w = createWorld({ ...level, cells: level.cells.slice(), sprites: null, far: [], front: [] }), h = w.hero, D = w.debug, occ = D.occ, GH = level.H / CELL, P = level.info.pads, solid = new Uint8Array(occ.length), springs = level.materials.map(m => m && m.bounce ? 1 : 0), C = climber(solid), TW = 7, ROOF = level.arena ? level.arena.floor + 80 : level.H - 3600;
  const look = C.look; C.look = (...a) => { const m = w.grid.mat; for (let i = 0; i < occ.length; i++) solid[i] = occ[i] ? springs[m[i]] ? 2 : 1 : 0; return look(...a); }; C.bounce = springs.includes(1) ? [0, 0, 1] : null; C.hot = level.pipes || level.blades || null;      // caps are no place to stand
  w.hard = false; const log = [], hurts = [], bans = new Map(), secs = {}, mins = { bottom: 0, middle: 0, top: 0 }, tally = { jumps: 0, missed: 0, bored: 0, piled: 0, meals: 0, shots: 0, boosts: 0 };
  let steps = 0, deaths = 0, best = 0, bestAt = 0, task = 'walk', lastHurt = '';
  const say = s => { log.push(`${(steps / 60).toFixed(1)}s ${s}`); if (loud) console.log('   ', log[log.length - 1]); };
  const gut = () => { let n = 0; for (const g of h.gut) if (g) n++; return n; }, full = (x, y) => { const a = x >> 2, b = y >> 2; return a < 0 || b < 0 || a >= GW || b >= GH ? 1 : occ[b * GW + a]; }, mat = i => w.grid.mat[i], tough = i => { const m = mat(i); return m & 128 ? 1 : level.materials[m]?.tough || 1; };
  const zone = () => { const t = 1 - (h.y - ROOF - 284) / (level.H - ROOF - 404); return t < 1 / 3 ? 'bottom' : t < 2 / 3 ? 'middle' : 'top'; };

  // ---- one step, and what it did to him
  function step(k = {}) {
    const inp = { x: 0, y: 0, jump: false, eat: false, fire1: false, fire2: false, aim: null, ...k }; w.step(DT, inp); steps++; secs[task] = (secs[task] || 0) + DT; mins[zone()] += DT / 60;
    for (const e of w.events) {
      if (e.type === 'hurt') {
        let why = '?', d = 90; if (e.v >= 1) { for (const f of D.foes) if (f.dead < 0) { const q = Math.hypot(f.x - h.x, f.y - 22 - (h.y - 27)); if (q < d) { d = q; why = f.kind; } } for (const f of D.falls) if ((f.kind === 'brush' || f.kind === 'pod') && Math.abs(f.x - h.x) < 60 && Math.abs(f.y - h.y) < 130) why = 'falling ' + f.kind; if (why === '?') { const f = D.falls.find(f => Math.abs(f.x - h.x) < 60 && f.y > h.y - 130 && f.y < h.y + 60); why = f ? 'falling ' + f.kind : 'thrown or far'; } }
        else if (w.pools.some(p => hurts0(p.kind) && h.x > p.x0 && h.x < p.x1 && h.y > p.y0 && h.y < p.y1 + 20)) why = STAGE.gen.steam ? 'boiling pool' : 'bleach pool'; else why = (level.pipes || []).some(p => h.x > p.x0 - 30 && h.x < p.x1 + 30 && h.y > p.y0 - 12 && h.y < p.y1 + 70) ? 'hot pipe' : STAGE.falls && STAGE.falls.mix.scald ? 'falling scald' : D.taps.some(q => Math.abs(q.x - h.x) < 24 && q.y < h.y && h.y - q.y < 700) ? 'tap' : STAGE.falls && STAGE.falls.mix.bleach ? 'falling bleach' : 'falling goo';
        lastHurt = why; if (miss) say(`hurt by ${why} while he does '${task}' at ${h.x | 0}, ${h.y | 0}, gut ${gut()}`); hurts.push({ t: steps / 60, x: h.x | 0, y: h.y | 0, v: e.v, why, zone: zone(), task, pad: best });
      } else if (e.type === 'die') { deaths++; say(`flushed at ${h.x | 0}, ${h.y | 0} by ${lastHurt}, gut ${gut()}`); }
      else if (e.type === 'powerup') { for (let c = 0; c < 2; c++) for (let s = 0; s < 3; s++) { const want = c === 0 ? (s === 2 ? 'nugget' : null) : s === 0 ? 'coffee' : null; w.equip(c, s, want); } }   // the first cannon stays the building one
    }
    w.events.length = 0; return w.state === 'play';
  }
  // ---- enemies
  const sees = (x, y) => { const x0 = h.x, y0 = h.y - 30, n = Math.ceil(Math.hypot(x - x0, y - y0) / 10); for (let k = 1; k < n - 2; k++) if (full(x0 + (x - x0) * k / n, y0 + (y - y0) * k / n)) return false; return true; };
  let idle = 0, idleAt = 0; const foe = (r, any) => { if (idleAt !== steps) { idleAt = steps; idle = 0; } else if (++idle > 1e5) throw new Error('the bot hangs while it does ' + task); let b = null, d = r; for (const f of D.foes) { if (f.dead >= 0 || (!any && f.proof)) continue; const q = Math.hypot(f.x - h.x, f.y - 20 - (h.y - 28)); if (q < d && sees(f.x, f.y - (floats(D, f) ? 0 : 16))) { d = q; b = f; } } return b; };
  /** on the ground: deal with what is near and with what is about to fall on him. False = he was flushed */
  function guard() {
    for (let k = 0; k < 150 && w.state === 'play' && h.onGround; k++) {
      const s = D.falls.find(f => f.kind !== 'food' && (f.warn > 0 || f.y < h.y) && f.stuck <= 0 && Math.abs(f.x - h.x) < 34); if (s) { const d = h.x >= s.x ? 1 : -1, ok = q => { for (let j = -8; j < 14; j += 4) if (full(h.x + q * 26, h.y + j)) return !full(h.x + q * 26, h.y - 30); return false; }; step({ x: ok(d) ? d : ok(-d) ? -d : 0 }); continue; }
      const f = foe(170); if (!f || !gut()) break; if (k % 30 < 9) { tally.shots++; step({ fire2: true, aim: { x: f.x, y: f.y - (floats(D, f) ? 0 : 16) } }); } else step();
    }
    if (w.state === 'play' && h.onGround && w.pools.length >= 0) { const f = foe(120, true); if (f && !floats(D, f) && Math.abs(f.y - h.y) < 30 && (f.proof || !gut())) { tally.stomps = (tally.stomps || 0) + 1; for (let k = 0; k < 70; k++) { step({ jump: k < 16, x: Math.abs(f.x - h.x) > 6 ? Math.sign(f.x - h.x) : 0 }); if (k > 12 && h.onGround) break; } } }
    return w.state === 'play';
  }
  const settle = (n = 90) => { for (let k = 0; k < n && w.state === 'play' && !h.onGround && !h.swim; k++) step(); };

  // ---- planning
  const wetCells = () => { const R = []; for (let i = 0; i < w.water.n; i++) if (w.water.dir[i] === 0) R.push([w.water.x0[i] / 4 - 3, w.water.x1[i] / 4 + 3, w.water.y0[i] / 4, w.water.y1[i] / 4]); return R.length ? (x, y) => { for (const r of R) if (x > r[0] && x < r[1] && y > r[2] && y < r[3]) return true; return false; } : null; };
  const here = () => { const gx = Math.round(h.x / 4), gy = Math.round(h.y / 4), l = []; for (const dx of [0, -1, 1, -2, 2]) for (const dy of [0, -1, 1, 2, -2]) if (C.stands(gx + dx, gy + dy)) { l.push((gy + dy) * GW + gx + dx); return l; } for (const dy of [0, -1, -2, 1]) if (C.free(gx, gy + dy)) return [(gy + dy) * GW + gx]; return l; };
  const isOn = (p, n) => { const x = (n % GW) * 4, y = (n / GW | 0) * 4; return x > p.x0 - 8 && x < p.x1 + 8 && y >= p.y - 24 && y <= p.low + 8 && C.stands(n % GW, n / GW | 0); };
  const padAt = n => { for (let k = P.length - 1; k > 0; k--) if (isOn(P[k], n)) return k; return 0; };
  /** everything he can reach from here on foot, by jumping, swimming; returns { k: the furthest platform, n: a node on it } */
  function explore(dry) {
    C.heavy = dry ? null : wetCells(); C.ban = (n, k) => (bans.get(n * 16 + k) || 0) > 1; C.look((h.y >> 2) - 170, (h.y >> 2) + 90, w.pools); const s = here(); if (!s.length) return null; const top = Math.max(padAt(s[0]) + 3, best); let k = 0, n = -1;
    C.go(s, m => { const y = (m / GW | 0) * 4; if (n >= 0 && y > P[k].low + 10) return false; for (let q = P.length - 1; q > k; q--) if (isOn(P[q], m)) { k = q; n = m; break; } return k >= top; }); return { k, n, from: s[0] };
  }
  const C0 = climber(level.cells), why = {};   // the level as it was made: when he finds no way on, was there one, and what took it away?
  function blame(c, r) {
    if (!c || P[c + 1]?.gate) return 'gate'; const d = explore(true); if (d && d.k > c) return 'water'; C0.look((P[c].y >> 2) - 60, (P[c].low >> 2) + 60, level.pools); const s = []; for (let y = (P[c].y >> 2) - 4; y <= (P[c].low >> 2) + 2; y++) for (let x = Math.max(4, P[c].x0 >> 2); x < Math.min(GW - 4, P[c].x1 >> 2); x++) if (C0.stands(x, y)) s.push(y * GW + x);
    let hit = -1; C0.go(s, m => isIn(P[c + 1], m) && (hit = m, true)); return hit >= 0 ? 'terrain changed' : 'never was one';
  }
  const isIn = (p, n) => { const x = (n % GW) * 4, y = (n / GW | 0) * 4; return x > p.x0 - 8 && x < p.x1 + 8 && y >= p.y - 24 && y <= p.low + 8; };
  /** walk along the ground to px x; true when he stands there */
  let heldAt = -99; function walk(x, secs = 3) { let held = 0, was = 1e9; for (let k = 0; k < secs * 60 && w.state === 'play'; k++) { const d = x - h.x; if (Math.abs(d) < 3 && Math.abs(h.vx) < 40) return true; if (!h.onGround && !h.swim && k > 8) { settle(); return false; } if (h.onGround && k % 12 === 0 && (foe(150) && gut() || D.falls.some(f => Math.abs(f.x - h.x) < 34 && f.warn > 0))) { const y = h.y; if (!guard() || Math.abs(h.y - y) > 20) return false; } const lip = h.onGround && k > 20 && Math.abs(h.x - was) < .5 ? ++held : (held = 0); was = h.x; if (lip > 12) { held = 0; const hard = Math.abs(h.x - heldAt) < 3; heldAt = h.x; for (let j = 0; j < (hard ? 26 : 14) && w.state === 'play'; j++) step({ x: Math.sign(d), jump: j < (hard ? 18 : 5) }); settle(); continue; }      // held up by a lip a step high: a tap of jump, as anybody would, and a real one if that is not enough (the round shoulder of a tank)
    step({ x: Math.abs(d) > 11 || Math.abs(h.vx) < 90 ? Math.sign(d) : 0, jump: h.swim && k % 40 < 3 }); } return false; }
  /** he could not walk to where a jump begins: after a few times, plan without that jump */
  const blocked = (way, i) => { if (i < way.length && w.state === 'play') { const b = way[i - 1][0] * 16 + way[i][1]; bans.set(b, (bans.get(b) || 0) + .4); } return false; };
  const short = new Set(), flagged = new Map();
  /** go along a planned way; stops (false) when something goes otherwise than planned, for a new plan */
  function follow(way) {
    let i = 1; const X = n => (n % GW) * 4, Y = n => (n / GW | 0) * 4;
    while (i < way.length) {
      if (w.state !== 'play') return false;
      if (h.swim || C.pool(way[i - 1][0] % GW, way[i - 1][0] / GW | 0)) {   // in a pond: to the bank and out, jumping as he goes
        let j = i; while (j < way.length - 1 && C.pool(way[j][0] % GW, way[j][0] / GW | 0)) j++; const x = X(way[j][0]); for (let k = 0; k < 300 && w.state === 'play'; k++) { step({ x: Math.abs(x - h.x) > 4 ? Math.sign(x - h.x) : 0, jump: k % 36 < 24 }); if (k > 5 && h.onGround && !C.pool(h.x >> 2, h.y >> 2)) return false; } const b = way[j - 1][0] * 16 + way[j][1]; bans.set(b, 9); return false;
      }
      let j = i; while (j < way.length && way[j][1] === 40) j++; if (j > i) { if (!walk(X(way[j - 1][0]))) return blocked(way, j); i = j; if (Math.abs(h.y - Y(way[j - 1][0])) > 16 && !h.swim) return blocked(way, j); continue; }
      const [n, k] = way[i], a = way[i - 1][0], pathX = []; if (!guard()) return false; if (!walk(X(a), 1)) return blocked(way, i);
      // wait for a tap on the way to have dripped, and for an enemy to be gone from where he will come down
      for (let t = 0; t < 130 && w.state === 'play'; t++) { const lo = Math.min(h.x, X(n)) - 22, hi = Math.max(h.x, X(n)) + 22; if (!(D.taps.some(q => !q.gone && !q.shut && q.x > lo && q.x < hi && q.y < h.y && h.y - q.y < 420 && q.wait < .7) || w.debug.drops.n && [...Array(D.drops.n).keys()].some(q => D.drops.splat[q] < 0 && D.drops.x[q] > lo && D.drops.x[q] < hi && D.drops.y[q] < h.y && D.drops.y[q] > h.y - 260) || D.foes.some(f => f.dead < 0 && Math.abs(f.x - X(n)) < 60 && Math.abs(f.y - Y(n)) < 60))) break; if (t % 20 === 19 && !guard()) return false; const f = foe(260); if (f && gut() > 1 && t % 34 < 9) { tally.shots++; step({ fire2: true, aim: { x: f.x, y: f.y - (floats(D, f) ? 0 : 16) } }); } else step(); }
      if (Math.abs(h.x - X(a)) > 5 && !walk(X(a), 1)) return blocked(way, i); if (w.state !== 'play') return false;
      C.fly(a % GW, a / GW | 0, k, x => pathX.push(x * 4));
      if (k >= 0 && Math.abs(X(n) - X(a)) > 76 && short.has(a * 16 + k)) {      // a long one that fell short from standing: he takes a run at it, where there is room for that
        const s = Math.sign(X(n) - X(a)), gx = a % GW, gy = a / GW | 0; let r = 0, y = gy; while (r < 11) { const d = [0, -1, 1].find(d => C.stands(gx - s * (r + 1), y + d)); if (d == null) break; y += d; r++; }
        if (r > 4 && walk(X(a) - s * r * 4, 1)) { for (let t = 0; t < 40 && w.state === 'play' && (X(a) - h.x) * s > 3 && h.onGround; t++) step({ x: s }); if (!h.onGround || Math.abs(h.x - X(a)) > 12) { settle(); return false; } } else if (r > 4) return false;
      }
      const y0 = h.y; tally.jumps++; if (Math.abs(h.vx) < 100) step(); let c = 0, landed = false, inw = 0; { const gx = n % GW, gy = n / GW | 0, s = Math.sign(X(n) - X(a)); if (s && Math.abs(X(n) - X(a)) > 40) while (inw < 5 && [0, -1, 1].some(d => C.stands(gx + s * (inw + 1), gy + d))) inw++; inw *= s * 4; }      // he aims a little in from the edge, as anybody would
      for (; c < 130 && w.state === 'play'; c++) { const x = (pathX[Math.min(pathX.length - 1, c + 1)] ?? X(n)) + inw * Math.min(1, c / 20), d = x - h.x; step({ jump: k >= 0, x: Math.abs(d) > 2.5 ? Math.sign(d) : 0 }); if (D.ride && D.ride.q.way) return false; if (c > 3 && (h.onGround || h.swim)) { landed = true; break; } }
      if (w.state !== 'play') return false;
      if (!landed || Math.abs(h.y - Y(n)) > 24 || Math.abs(h.x - X(n)) > 60) { tally.missed++; if (loud > 1 || miss) say(`missed: from ${X(a)}, ${Y(a)} by ${k} to ${X(n)}, ${Y(n)}, came to ${h.x | 0}, ${h.y | 0}${lastHurt && hurts.length && steps / 60 - hurts[hurts.length - 1].t < 1 ? ' (hit)' : ''}`); if (h.y > Y(n) + 24 && !short.has(a * 16 + k)) { short.add(a * 16 + k); settle(); return false; } if (h.y > Y(n) + 24 || Math.abs(h.x - X(a)) + Math.abs(h.y - y0) < 24) bans.set(a * 16 + k, (bans.get(a * 16 + k) || 0) + 1); else bans.set(a * 16 + k, (bans.get(a * 16 + k) || 0) + .4); settle(); return false; } i++;
    }
    return true;
  }

  // ---- rising where there is no way on foot
  /** is what is over him solid within d px? */
  const over = d => { for (let y = h.y - 56; y >= h.y - d; y -= 4) for (let x = h.x - 24; x <= h.x + 24; x += 8) if (full(x, y)) return h.y - y; return 0; };
  /** the cheapest column, among the places he can stand now, that brings him within a jump of platform k. cost ~ seconds */
  function column(k, wide) {
    const p = P[k], up = p.gate === 'build' || p.kind !== 'mass'; let b = null, bc = 1e9;
    for (let gx = 12; gx < GW - 12; gx += 2) for (let gy = Math.min(GH - 2, (h.y >> 2) + 40); gy > Math.max(20, p.y >> 2); gy--) {
      const n = gy * GW + gx; if (!C.been(n) || !C.stands(gx, gy)) continue; if (C.pool(gx, gy)) continue; const x = gx * 4, px = Math.max(p.x0, Math.min(p.x1, x)), out = Math.abs(x - px), inside = x > p.x0 - 20 && x < p.x1 + 20, goal = up && !inside ? p.y + 70 : p.y; if (up && !inside && out > (wide ? 900 : 110)) continue; if (failed.has(gx >> 2)) continue;
      let c = out * .02 + Math.abs(x - h.x) * .006; const rise = Math.max(0, gy * 4 - goal); let sum = 0; for (let y = gy - 14; y > goal / 4 - 2; y--) for (let q = -TW; q <= TW; q++) { const i = y * GW + gx + q; if (occ[i]) sum += tough(i); }
      c += rise * .03 + sum / (2 * TW + 1) * .06; for (const q of w.pools) if (hurts0(q.kind) && x > q.x0 - 30 && x < q.x1 + 30 && gy * 4 > q.y0 - 70) c += 9; if (w.water.n) for (let i = 0; i < w.water.n; i++) if (w.water.dir[i] === 0 && x > w.water.x0[i] - 30 && x < w.water.x1[i] + 30 && w.water.y0[i] < gy * 4) c += 5; for (const q of D.taps) if (!q.gone && Math.abs(q.x - x) < 30 && q.y < gy * 4 && q.y > gy * 4 - 600) c += 6; if (c < bc) { bc = c; b = { n, x, k, goal: up && !inside ? p.y - 20 : goal, c }; }
    }
    return b;
  }
  const failed = new Set(), tries = new Map();
  /** go to node n (already explored) */
  const goTo = n => { task = 'walk'; const way = C.path(n); return way.length < 2 || follow(way); };
  /** up from where he stands to height goal: eats what is overhead, poops himself up. Ends when there is a way on, or it gets nowhere */
  const steel = d => { for (let y = (h.y - 54) / 4 | 0; y > Math.max(0, (h.y - 54 - d) / 4); y--) for (let x = (h.x >> 2) - 4; x <= (h.x >> 2) + 4; x++) { const i = y * GW + x; if (occ[i] && level.materials[mat(i)]?.inedible) return true; } return false; };      // something nobody can eat just over his head
  function rise(goal, k) {
    let t0 = steps, y0 = h.y, look = steps + 40, x = h.x; failed.delete(-1);
    while (w.state === 'play' && steps - t0 < 60 * 60) {
      if (h.y < y0 - 10) { y0 = h.y; t0 = Math.max(t0, steps - 45 * 60); } if (h.y <= goal + 2 && h.onGround) return true; if (h.y > y0 + 60) return false;
      const g = gut(), o = over(80);
      if (steps > look && h.onGround) { look = steps + 50; const r = explore(); if (r && r.k >= k) return true; }
      if (h.onGround && foe(150) && g) { task = 'fight'; const n = steps; if (!guard()) return false; if (steps > n) continue; }
      if (o && goo && steel(o + 14)) return false; if (o && g < GUT) { task = 'eat up'; tally.bored++; step({ eat: true, aim: { x: h.x, y: h.y - 300 }, x: Math.abs(h.x - x) > 5 ? Math.sign(x - h.x) : 0 }); continue; }
      if (g && (!o || o > 62)) { task = 'pile'; tally.piled++; step({ fire1: true, aim: { x: h.x, y: h.y + 200 }, x: Math.abs(h.x - x) > 5 ? Math.sign(x - h.x) : 0 }); continue; }
      if (g) { task = 'empty'; for (let q = 0; q < 50; q++) step({ fire1: true, aim: { x: h.x - 200, y: h.y - 30 } }); continue; }   // full, and his head at the ceiling: some of it goes sideways
      const far = over(180); if (far) { task = 'eat up'; const e = steps; for (let q = 0; q < 50 && w.state === 'play'; q++) { step({ jump: q < 24, eat: true, aim: { x: h.x, y: h.y - 300 }, x: Math.abs(h.x - x) > 5 ? Math.sign(x - h.x) : 0 }); if (q > 20 && h.onGround) break; } if (gut() || over(80)) continue; void e; }
      return false;   // nothing left in him and nothing overhead
    }
    return false;
  }
  /** fill the gut: at the nearest place from which something soft can be eaten */
  const barren = new Map(), keep = new Uint8Array(occ.length); let hungry = 0;   // keep: what he will have to stand on again if he falls
  for (const p of P.slice(2)) for (let y = p.y >> 2; y < (p.low >> 2) + 8; y++) for (let x = Math.max(0, p.x0 >> 2); x < Math.min(GW, p.x1 >> 2); x++) keep[y * GW + x] = 1;
  function eat(want, reach = 1e9, deep = 80) {
    if (gut() >= want) return true; const r = explore(); if (!r) return false; task = 'eat'; tally.meals++; const FX = h.x, FY = h.y, opts = [];
    for (let gy = Math.max(20, (h.y >> 2) - 90); gy < Math.min(GH - 2, (h.y >> 2) + deep); gy += 1) for (let gx = 14; gx < GW - 14; gx += 3) { const n = gy * GW + gx; if (!C.been(n) || !C.stands(gx, gy)) continue; const wet = w.pools.some(q => gx * 4 > q.x0 - 20 && gx * 4 < q.x1 + 20 && gy * 4 > q.y0 - 40 && gy * 4 < q.y1 + 20); if (wet) continue;
      for (const d of [-1, 1, 0]) { if (barren.get((gx >> 2) * 1000 + (gy >> 2) * 4 + d) > 1) continue; let s = 0; if (!d) for (let y = gy; y < gy + 7; y += 2) for (let q = -6; q < 7; q += 2) { const i = y * GW + gx + q; if (occ[i] && !keep[i] && tough(i) <= 1.5) s += 3; } else for (let y = gy - 15; y < gy - 1; y += 2) for (let q = 4; q < 22; q += 2) { const i = y * GW + gx + q * d; if (gx + q * d > 8 && gx + q * d < GW - 8 && occ[i] && !(keep[i] && level.materials[mat(i)]?.name.startsWith('Soft'))) { const t = tough(i); s += t <= 1.5 ? 4 : t <= 3 ? 1 : 0; } } if (s > 24) opts.push({ n, d, c: Math.hypot(gx * 4 - FX, (gy * 4 - FY) * 1.6) - Math.min(s, 200) * .9, key: (gx >> 2) * 1000 + (gy >> 2) * 4 + d }); } }
    opts.sort((a, b) => a.c - b.c); if (!opts.length) { if (deep < 200 && reach > 1e8) return eat(want, reach, 220); hungry++; return false; }      // nothing near: down a storey or two, to the ash he came over
    const o = opts[0]; if (o.c > reach) return false; barren.set(o.key, (barren.get(o.key) || 0) + 1); if (!goTo(o.n)) return false; const g0 = gut(); task = 'eat'; let idle = 0, was = D.matter && w.stats.eaten;
    for (let k = 0; k < 60 * 9 && w.state === 'play' && gut() < want; k++) { if (k % 15 === 0) { if (foe(150) && gut() && !guard()) return false; if (w.stats.eaten === was) { if (++idle > 6) break; } else idle = 0; was = w.stats.eaten; const e = h.x + o.d * 24; let floor = !o.d; for (let y = h.y - 8; y < h.y + 40; y += 4) if (full(e, y)) floor = true; if (!floor) break; } step({ eat: true, x: o.d, aim: o.d ? { x: h.x + o.d * 150, y: h.y - 34 } : { x: h.x, y: h.y + 200 } }); }
    if (gut() > g0) barren.delete(o.key); return gut() > g0;
  }

  /** no plan at all (in a pond with steep banks, say): eat his way toward the next platform for two seconds, slanting up; what fills him goes out behind */
  let side = 0; function wander(p) {
    task = 'wander'; tally.lost = (tally.lost || 0) + 1; const x0 = h.x, y0 = h.y, d = side || (p.x0 + p.x1 > 2 * h.x ? 1 : -1);
    for (let k = 0; k < 120 && w.state === 'play'; k++) { const f = gut() >= GUT || (k % 60 > 40 && gut() > 5); step(f ? { fire1: true, jump: k % 50 < 25, aim: { x: h.x - d * 40, y: h.y + 120 }, x: d } : { x: d, jump: k % 50 < 25, eat: true, aim: { x: h.x + d * 100, y: h.y - 90 } }); }
    side = Math.abs(h.x - x0) < 12 && Math.abs(h.y - y0) < 12 ? -d : tally.lost % 6 === 5 ? -d : side;
  }

  /** a washing line has caught him: along it toward the next platform, and off with a jump when that is near; if that leads nowhere, Down lets him through */
  let hung = 0; function ride() {
    task = 'line'; const q = P[Math.min(P.length - 1, best + 1)], y0 = h.y; hung++; if (hung % 3) for (let k = 0; k < 300 && w.state === 'play'; k++) { const near = Math.max(q.x0 + 14, Math.min(q.x1 - 14, h.x)), d = near - h.x, L = h.line, end = L && (d > 0 ? L.x1 - h.x : h.x - L.x0) < 46; step({ x: Math.abs(d) > 6 ? Math.sign(d) : 0, jump: k > 14 && (Math.abs(d) < 90 || end || !L) && k % 44 < 28 }); if (k > 20 && h.onGround && !h.line) return; if (foe(120) && h.line) guard(); }
    for (let k = 0; k < 30 && h.line; k++) step({ y: 1 }); settle();
  }

  /** a storey where only steam goes up: beside the vent he waits for it to blow, steps in, and at the top steers out onto the floor. True when he stands up there */
  function lift(p) {
    task = 'lift'; const i = level.steam.findIndex(v => v.must && v.y > p.low && v.y - v.h < p.y && v.x > p.x0 - 90 && v.x < p.x1 + 90 && v.y - p.y < 280), v = level.steam[i]; if (!v) return false; tally.lifts = (tally.lifts || 0) + 1; let b = -1, d = 1e9;
    for (const s of [-1, 1]) for (let q = 13; q < 20; q++) for (let e = -3; e < 4; e++) { const x = (v.x >> 2) + s * q, n = ((v.y >> 2) + e) * GW + x; if (C.been(n) && C.stands(x, (v.y >> 2) + e) && Math.abs(x * 4 - h.x) < d) { d = Math.abs(x * 4 - h.x); b = n; } } if (b < 0 || !goTo(b) || w.state !== 'play') return false; task = 'lift';
    let was = true; for (let k = 0; k < 600 && w.state === 'play'; k++) { const on = w.steam[i].on; if (on && !was) break; was = on && !w.steam[i].always; if (k % 20 === 19 && !guard()) return false; step(); if (Math.abs(h.x - v.x) > 110 || Math.abs(h.y - v.y) > 30) return false; }
    const out = p.x0 > v.x ? 1 : -1; for (let k = 0; k < 200 && w.state === 'play'; k++) { const up = h.y < p.y - 6, x = up ? v.x + out * 110 : v.x, e = x - h.x; step({ x: Math.abs(e) > 5 ? Math.sign(e) : 0 }); if (k > 30 && h.onGround) break; } if (h.y > p.low + 20) tally.dropped = (tally.dropped || 0) + 1; return w.state === 'play' && h.y < p.low + 20;
  }

  /** a pan that blows bubbles: at its rim he waits for one to come up, hops into it, steers it the way the level proved and gets off at the top. Shoots what is near on the way. True when he stands up there */
  /** in the water of a pool that blows bubbles, or beside it: he wades in to where they come up, and one takes him along */
  function float(q) {
    if (hurts0(q.kind) || h.y < q.y0 - 60 || h.y > q.y0 + 90 || h.x < q.x0 - 160 || h.x > q.x1 + 160) return false; task = 'bubble'; let was = h.x, still = 0;
    for (let k = 0; k < 1300 && w.state === 'play' && !D.ride; k++) { const e = q.liftX - h.x; if (k % 20 === 19) { still = Math.abs(h.x - was) < 4 && Math.abs(e) > 20 ? still + 1 : 0; was = h.x; if (still > 8) return false; const f = foe(170); if (f && gut()) { step({ fire2: true, aim: { x: f.x, y: f.y - (floats(D, f) ? 0 : 16) } }); continue; } } step({ x: Math.abs(e) > 8 ? Math.sign(e) : 0, jump: still > 0 && k % 36 < 22 }); } return !!D.ride;
  }
  /** in a bubble that goes far: he steers it along the proven way (q.way), shoots what is near, and gets off onto the landing p */
  function aboard(q, p) {
    for (let k = 0; k < 1100 && w.state === 'play' && D.ride; k++) { const u = Math.max(0, Math.min(q.way.length - 1, (q.y0 - 40 - D.ride.y) / 24)), x = q.way[Math.min(q.way.length - 1, Math.ceil(u + .5))], e = x - h.x, f = k % 30 < 9 && gut() ? foe(170) : null; step({ x: Math.abs(e) > 5 ? Math.sign(e) : 0, ...(f && { fire2: true, aim: { x: f.x, y: f.y - (floats(D, f) ? 0 : 16) } }) }); }
    for (let k = 0; k < 120 && w.state === 'play' && !h.onGround; k++) { const t = Math.max(p.x0 + 14, Math.min(p.x1 - 14, h.x)) - h.x; step({ x: Math.abs(t) > 4 ? Math.sign(t) : 0 }); } return w.state === 'play' && h.y < p.low + 20;
  }
  let soaked = 0, soakT = -1e9; function bubble(p) {
    task = 'bubble'; const q = w.pools.filter(q => q.lifts > 1 && q.y0 > p.low).sort((a, b) => Math.abs(a.y0 - a.lifts - p.y) - Math.abs(b.y0 - b.lifts - p.y))[0]; if (!q || soaked > 40) return false; tally.bubbles = (tally.bubbles || 0) + 1; let n = -1, d = 1e9;
    const poor = () => { if (steps - soakT > 90) { soakT = steps; if (++soaked % 5 === 4) wander(P[best]); } step(); return false; };
    const rim = P[P.indexOf(p) - 1]; for (const s of [-1, 1]) for (let c = 15; c < 48; c++) for (let r = -34; r < 6; r++) { const x = (q.liftX >> 2) + s * c, y = (q.y0 >> 2) + r, e = c + Math.abs(r + 4) * .8 + (x * 4 > rim.x0 - 6 && x * 4 < rim.x1 + 6 ? 0 : 60) + (x * 4 > q.x0 - 6 && x * 4 < q.x1 + 6 ? 30 : 0); if (C.been(y * GW + x) && C.stands(x, y) && e < d) { d = e; n = y * GW + x; } } if ((n < 0 || Math.abs((n % GW) * 4 - q.liftX) > 150 || !goTo(n)) && !float(q) || w.state !== 'play') return poor(); task = 'bubble'; if (!D.ride) {
    let b = null; for (let k = 0; k < 1500 && w.state === 'play'; k++) { if (k % 20 === 19 && !guard()) return false; b = D.lifts.find(b => b.q === q && !b.pop && b.r > 36 && b.y < h.y - 10 && b.y > h.y - 56); if (b) break; step(); if (Math.abs(h.x - (n % GW) * 4) > 40 || Math.abs(h.y - (n / GW | 0) * 4) > 30) return false; } if (!b) return false;
    for (let k = 0; k < 90 && w.state === 'play' && !D.ride; k++) { const e = b.x - h.x; step({ x: Math.abs(e) > 5 ? Math.sign(e) : 0, jump: k < 14 }); if (k > 5 && (h.onGround || h.swim)) break; } if (!D.ride) { tally.missedRide = (tally.missedRide || 0) + 1; if (!h.swim || !float(q)) return false; } }
    const ok = aboard(q, p); if (!ok) tally.dropped = (tally.dropped || 0) + 1; else soaked = 0; return ok;
  }

  /** a soft wall across the way, on the floor he stands on: he eats through it, level, and what fills him goes out behind him. True when he got anywhere */
  function through(p) {
    if (Math.abs(h.y - p.low) > 90 && Math.abs(h.y - p.y) > 90) return false; task = 'door'; tally.doors = (tally.doors || 0) + 1; const x0 = h.x, d = p.x0 > h.x ? 1 : p.x1 < h.x ? -1 : Math.sign((p.x0 + p.x1) / 2 - h.x) || 1; let was = h.x, still = 0;
    for (let k = 0; k < 480 && w.state === 'play' && (d > 0 ? h.x < p.x0 + 30 : h.x > p.x1 - 30); k++) {
      if (k % 20 === 19) { if (!guard()) return false; still = Math.abs(h.x - was) < 6 ? still + 1 : 0; was = h.x; if (still > 5) break; }
      if (gut() >= GUT) { for (let q = 0; q < 24; q++) step({ fire1: true, aim: { x: h.x - d * 200, y: h.y - 30 } }); continue; } step({ x: d, jump: still > 1 && k % 40 < 20, eat: true, aim: { x: h.x + d * 100, y: h.y - (k % 40 < 20 ? 34 : 8) } });
    }
    settle(); return w.state === 'play' && Math.abs(h.x - x0) > 24;
  }

  /** a mass of goo with cutlery in it: from where he can get to now he looks for a tunnel round everything he cannot eat (the same search that proved the level, on the clay as it is now), and eats along it: sideways level, upward with
   *  what he has eaten under his feet. True when he got anywhere */
  const goo = P.some(p => p.dig); let vain2 = 0, vain = 0, lost2 = false; const duds = new Map(), dud = (n, by = 0) => { const q = (n % GW >> 2) + (n / GW >> 2) * 1000, v = (duds.get(q) || 0) + by; if (by) duds.set(q, v); return v; }; function tunnel(p) {      // duds: places he tried to begin from and did not get to, or got nowhere from
    const x0 = h.x, y0 = h.y, k = P.indexOf(p), m = level.materials, bad = i => { const v = mat(i); return occ[i] && !(v & 128) && (m[v].inedible || m[v].art || m[v].tough > 4); }; if (h.y < p.y - 20 || vain > 12) return false; explore(); tally.tunnels = (tally.tunnels || 0) + 1; const from = [], end = Math.min(GH - 2, (h.y >> 2) + 110);
    for (let y = Math.max(20, (p.y >> 2) - 8); y < end; y++) for (let x = 12; x < GW - 12; x++) { const n = y * GW + x; if (C.been(n) && C.stands(x, y) && !C.pool(x, y) && dud(n) < 2) from.push([n, Math.abs(x * 4 - h.x) / 8 + Math.abs(y * 4 - h.y) / 5 | 0]); } if (!from.length) from.push([(h.y / 4 | 0) * GW + (h.x / 4 | 0), 0]);
    const seek = down => burrow({ down, GW, top: Math.max(1, (p.y >> 2) - 26), end, bad, blades: level.blades || [], from, done: p.kind === 'mass' ? (x, y) => x * 4 > p.x0 && x * 4 < p.x1 && y * 4 <= p.y + 6 : (x, y) => { const d = Math.max(p.x0 - x * 4, x * 4 - p.x1); if (C.been(y * GW + x)) return false; return d > 24 && d < 76 && y * 4 <= p.y + 60 || d < -8 && y * 4 <= p.y + 4; }, side: (x, y) => { for (let u = x - 5; u <= x + 5; u += 2) for (let v = y; v < y + 4; v++) if (occ[v * GW + u]) return true; return false; }, tight: true }); let way = seek(false); if (!way) { way = seek(true); if (way) tally.back = (tally.back || 0) + 1; } say(`tunnel ${JSON.stringify(way)} he ${h.x | 0},${h.y | 0}`); if (!way) { vain++; return false; } const n0 = (way[0][1] / 4) * GW + way[0][0] / 4; if (Math.abs(way[0][0] - way[way.length - 1][0]) + Math.abs(way[0][1] - way[way.length - 1][1]) < 20 && way.length < 3) { dud(n0, 2); vain++; return false; }
    { const [x, y] = way[0], n = (y / 4) * GW + x / 4; if (C.been(n) && C.stands(x / 4, y / 4) && Math.hypot(x - h.x, y - h.y) > 9 && !goTo(n) || w.state !== 'play') { dud(n0, 1); vain++; return true; } }
    for (let i = 1; i < way.length && w.state === 'play'; i++) { const [bx, by] = way[i], flat = way[i - 1][1] === by; let was = h.x, still = 0; task = 'tunnel';
      for (let q = 0; q < (flat ? 900 : 90) && w.state === 'play' && Math.abs(bx - h.x) > 4; q++) { const d = Math.sign(bx - h.x); task = 'tunnel'; if (q % 20 === 19) { if (foe(150) && !guard()) return false; still = Math.abs(h.x - was) < 5 ? still + 1 : 0; was = h.x; if (still > 6) break; } if (h.y > way[i - 1][1] + 80) break;
        if (gut() >= GUT) { for (let z = 0; z < 20; z++) step({ fire1: true, aim: { x: h.x - d * 200, y: h.y - 30 } }); continue; } step({ x: d, jump: still > 1 && q % 40 < 20, eat: true, aim: { x: h.x + d * 100, y: h.y > way[i - 1][1] + 14 ? h.y - 90 : h.y - (q % 40 < 20 ? 34 : 8) } }); }
      if (still > 6 || h.y > way[i - 1][1] + 80) break; if (!flat && by > way[i - 1][1]) { for (let q = 0; q < 600 && w.state === 'play' && h.y < by - 8; q++) step({ eat: gut() < GUT, fire1: gut() >= GUT, x: Math.abs(h.x - bx) > 5 ? Math.sign(bx - h.x) : 0, aim: gut() >= GUT ? { x: h.x + (q & 64 ? 200 : -200), y: h.y - 30 } : { x: h.x, y: h.y + 200 } }); if (h.y < by - 24) break; } else if (!flat && h.y > by + 10 && !rise(by + 8, k + 1)) break; }
    settle(); const far = Math.hypot(h.x - x0, h.y - y0) > 24; if (far) vain = Math.max(0, vain - 1); else { vain++; dud(n0, 1); } return w.state === 'play' && far;
  }

  // ---- the climb
  for (let k = 0; k < wait; k++) step(); let burnt = () => { const q = hurts[hurts.length - 1]; return q && q.why === 'hot pipe' && steps / 60 - q.t < 2.5; }, spot = { x: h.x, y: h.y, t: steps }, aloft = -1e9, held = 0;      // held: how often in a row steam held him; when the way he wants is walled off, he tries both sides and eats
  let home = false, trouble = '', atStep = -9, numb = 0, forgiven = -1e9, bank = 0, sunk = 0, snack = -1e9; const end = P[P.length - 1], F = level.arena.flag, T0 = performance.now(); while (!home && w.state !== 'won' && steps < limit * 60) {
    if (steps < atStep + 3) { step({ x: steps % 90 < 45 ? 1 : -1 }); if (++numb > 12) { numb = 0; wander(P[Math.min(P.length - 1, best + 1)]); } } else numb = 0; atStep = steps;   // a plan that leads to nothing, again and again: do something else if (performance.now() - T0 > wall * 1000) { trouble = 'the test ran out of real time; ' + trouble; break; }
    if (Math.hypot(h.x - spot.x, h.y - spot.y) > 40) spot = { x: h.x, y: h.y, t: steps }; else if (steps - spot.t > 900 && w.state === 'play') { spot.t = steps; bans.clear(); failed.clear(); tally.shaken = (tally.shaken || 0) + 1; vain = 0; duds.clear(); for (let k = 0; k < 3; k++) wander(P[Math.min(P.length - 1, best + 1)]); }      // a quarter of a minute on one spot: whatever he is doing there, shake loose
    if (w.state !== 'play') { task = 'dead'; step(); if (w.state === 'play') { failed.clear(); bans.clear(); } continue; }
    if (D.ride && D.ride.q.way) { const q = D.ride.q, top = q.y0 - q.lifts; task = 'bubble'; aboard(q, P.filter(p => p.gate === 'bubble').sort((a, b) => Math.abs(a.y - top) - Math.abs(b.y - top))[0]); continue; }      /* one that he came into by chance: he makes use of it */
    if (!h.onGround && !h.swim) { settle(); if (!h.onGround && !h.swim && !h.line && w.state === 'play') { const q = P[Math.min(P.length - 1, best + 1)], d = Math.max(q.x0 + 20, Math.min(q.x1 - 20, h.x)) - h.x || 1; task = 'steam'; if (steps - aloft > 400) held = 0; aloft = steps; held++; const s = held > 6 ? (held >> 2) & 1 ? 1 : -1 : Math.sign(d); for (let k = 0; k < 80 && w.state === 'play' && !(k > 4 && h.onGround); k++) step({ x: s, jump: burnt() && k % 30 < 15, ...(burnt() && gut() && k % 30 > 20 && { fire1: true, aim: { x: h.x, y: h.y + 200 } }), ...(held > 6 && gut() < GUT && { eat: true, aim: { x: h.x + s * 100, y: h.y - 8 } }) }); } continue; }      /* steam that a valve has left on holds him up: off it, toward the next platform */ if (h.line) { ride(); continue; } task = 'walk';
    if (h.swim) { const q = P[Math.min(P.length - 1, best + 1)]; bank = -bank || ((q.x0 + q.x1) / 2 > h.x ? 1 : -1); for (let k = 0; k < 420 && w.state === 'play'; k++) { step({ x: bank, jump: k % 36 < 24 }); if (k > 5 && h.onGround && !w.pools.some(p => h.x > p.x0 && h.x < p.x1 && h.y > p.y0)) break; } if (h.swim) { if (++sunk > 2) for (let k = 0; k < 4; k++) wander(P[best]); continue; } bank = sunk = 0; }   // out of the pond first if (!guard()) continue;
    const r = explore(); if (!r) { if (h.y > level.H - 8) { say('at the very bottom'); if (gut()) for (let k = 0; k < 60; k++) step({ fire1: true, aim: { x: h.x, y: h.y + 200 } }); else wander(P[2]); } step({ x: steps & 32 ? 1 : -1, jump: steps % 40 < 20 }); continue; }
    const c = padAt(r.from); if (Math.max(c, r.k) > best) { vain = 0; duds.clear(); best = Math.max(c, r.k); bestAt = steps; failed.clear(); hungry = 0; barren.clear(); }
    if ((steps - bestAt) / 60 > 420) { trouble = `no further than platform ${best} of ${P.length - 1} (${P[best].kind} at ${P[best].y}) for 420 s, next is the ${P[best + 1]?.kind} at ${P[best + 1]?.y}${P[best + 1]?.gate ? ' behind a ' + P[best + 1].gate : ''}; gut ${gut()}, ${trouble}`; break; }
    if (h.onGround && h.y <= level.arena.floor + 4) { home = true; break; }      // past the flag and up in the boss's room already
    if (h.y <= end.low + 10 && h.x > end.x0 - 10 && h.x < end.x1 + 10) { if (walk(F.x, 2)) { home = true; break; } if (w.state === 'won') break; }
    if (gut() < 3 && steps - snack > 600) { snack = steps; if (eat(6, 170)) continue; if (w.state !== 'play') continue; const q = explore(); if (!q) continue; Object.assign(r, q); }   // never on with an empty gut when there is something at hand
    { const k = level.checkpoints.findIndex((f, i) => i > w.checkpoint && Math.abs(f.x - h.x) < 440 && Math.abs(f.y - h.y) < 160 && (flagged.get(i) || 0) < 12);      // a flag near by that he has not touched yet: there first
      if (k >= 0) { flagged.set(k, (flagged.get(k) || 0) + 1); const f = level.checkpoints[k]; let n = -1; for (let e = 0; e < 60 && n < 0; e++) { const x = (f.x >> 2) + (e % 10 >> 1) * (e & 1 ? 1 : -1), y = (f.y >> 2) + [0, -1, 1, 2, -2, 3][e / 10 | 0]; if (C.stands(x, y)) n = y * GW + x; } if (n >= 0 && C.go([r.from], m => m === n) >= 0) { const s = steps; goTo(n); if (steps > s) continue; } explore(); } }
    if (r.k > c || (r.n >= 0 && r.k === P.length - 1 && c < r.k)) { const y = steps; follow(C.path(r.n)); if (steps === y) step({ x: steps & 1 ? 1 : -1 }); continue; }
    // no way on by jumping: rise somewhere
    let k0 = Math.max(c, r.k); if (!k0) while (k0 < P.length - 2 && P[k0 + 1].y > h.y - 8) k0++; let next = Math.min(P.length - 1, k0 + 1); if (goo && h.y < P[next].y - 90) while (next < P.length - 2 && P[next].y > h.y - 8) next++; if (goo && P[next].gate === 'door' && r.k === next - 1 && c !== r.k && (vain2 = (vain2 + 1) % 9) < 5) { const s = steps; goTo(r.n); if (steps > s) continue; } const pan = P[next].gate === 'bubble' ? P[next] : P[next].kind === 'bank' ? P[next + 1] : null; if (pan && (bubble(pan) || soaked < 40 && w.state === 'play') || P[next].gate === 'steam' && lift(P[next]) || P[next].gate === 'door' && through(P[next]) || goo && tunnel(P[next])) continue; if (w.state !== 'play') continue; if (gut() < 4 && hungry < 3) { if (eat(6)) continue; trouble = 'nothing to eat in reach'; if (w.state !== 'play') continue; explore(); }
    if (bans.size && steps - forgiven > 1500) { bans.clear(); forgiven = steps; continue; }   // what failed may work now, but not at once again { const b = blame(c, r); if (b !== 'gate' && !why[c]) { why[c] = b; say(`no way from platform ${c} (${P[c].kind} at ${P[c].y}) to the next: ${b}; he is at ${h.x | 0}, ${h.y | 0}`); } explore(); }
    let col = null; for (const wide of [0, 1]) for (let k = next; k < Math.min(P.length, next + 3) && !(wide && col); k++) { const q = column(k, wide); if (q && (!col || q.c < col.c - 1)) col = q; } if (col) next = col.k; if (!col) { trouble = 'no place to rise from'; say(`no place to rise from at ${h.x | 0}, ${h.y | 0}: platform ${c}, reach ${r.k}, next ${next}`); failed.clear(); hungry = 0; if (goo) { duds.clear(); vain = 6; const d = (lost2 = !lost2) ? 1 : -1; task = 'tunnel'; for (let q = 0; q < 200 && w.state === 'play'; q++) { if (gut() >= GUT) { for (let z = 0; z < 25; z++) step({ fire1: true, aim: { x: h.x - d * 200, y: h.y - 30 } }); } step({ x: d, eat: true, jump: q % 60 > 50, aim: { x: h.x + d * 100, y: h.y - (q % 40 < 20 ? 34 : 8) } }); } } wander(P[next]); continue; }
    const s0 = steps; if (!goTo(col.n)) { if (miss) say(`did not get from ${h.x | 0}, ${h.y | 0} to the column at ${col.x}, ${(col.n / GW | 0) * 4} for platform ${next}`); const q = -1 - (col.x >> 4); tries.set(q, (tries.get(q) || 0) + 1); if (tries.get(q) > 2) { failed.add(col.x >> 4); tries.delete(q); } if (steps === s0) step(); continue; } say(`rising at ${col.x} from ${h.y | 0} to ${col.goal} for platform ${next} (${P[next].gate || P[next].kind}), gut ${gut()}`);
    const y0 = h.y; if (!rise(col.goal, next) && h.y > y0 - 30) { trouble = `rising at ${col.x}, ${h.y | 0} got nowhere`; if (gut()) failed.add(col.x >> 4); hungry = 0; }
  }
  const lost = hurts.reduce((s, q) => s + q.v, 0);
  // what it looks like where he gave up: # terrain, : soft, + where he can stand, X he, digits the last figure of the platform there
  const map = []; if (!home) { explore(); for (let y = (h.y >> 2) - 62; y < (h.y >> 2) + 26; y += 2) { let s = ''; for (let x = 6; x < GW - 6; x += 2) { const n = y * GW + x, k = [0, 1, GW, GW + 1].map(d => C.stands((n + d) % GW, (n + d) / GW | 0) && C.been(n + d) ? n + d : -1).find(v => v >= 0) ?? -1; s += Math.abs(x * 4 - h.x) < 5 && Math.abs(y * 4 - h.y) < 5 ? 'X' : occ[n] ? tough(n) > 1.5 ? '#' : ':' : k >= 0 ? (padAt(k) ? String(padAt(k) % 10) : '+') : w.pools.some(p => x * 4 > p.x0 && x * 4 < p.x1 && y * 4 > p.y0 && y * 4 < p.y1) ? '~' : ' '; } map.push(String(y * 4).padStart(5) + ' ' + s); } }
  return { map, why, mins, seed: level.seed, won: home, time: steps / 60, deaths, lost, hurts, pad: best, pads: P.length - 1, trouble: home ? '' : trouble || 'out of time', secs, tally, at: [h.x | 0, h.y | 0], log, booms: w.stats.booms, kills: w.stats.kills, eaten: w.stats.eaten };
}

// ---------------------------------------------------------------- many seeds at once, one process each
if (process.send && process.argv[2] === '--child') {
  globalThis.ImageData ??= class { constructor(a, b) { this.width = a; this.height = b; this.data = new Uint8ClampedArray(a * b * 4); } }; const { createWorld } = await import(process.env.WORLD || '../world.js'), kit = readyKit(); process.send({ ready: 1 });
  process.on('disconnect', () => process.exit()); process.on('message', m => { let r; try { const l = generate(kit, { seed: m.seed, stage: STAGE, tune: process.env.CLASSIC ? { gen: { classic: true } } : null, look: false }); r = play(createWorld, l, m); for (let k = 1; k <= m.again && !r.won; k++) { const q = play(createWorld, l, { ...m, wait: 47 * k }); if (q.won) { r.later = k + 1; r.laterTime = q.time; break; } } } catch (e) { r = { seed: m.seed, error: e.stack }; } process.send(r); });
} else if (/level-play\.mjs$/.test(process.argv[1] || '')) {
  const A = process.argv.slice(2), num = (k, d) => +(A.find(a => a.startsWith(`--${k}=`))?.split('=')[1] ?? d), count = +(A.find(a => /^\d+$/.test(a)) || 20), from = num('from', 1), limit = num('limit', 900), loud = A.includes('-v'), todo = Array.from({ length: count }, (_, i) => from + i), out = [];
  await new Promise(done => { let live = Math.min(count, num('jobs', Math.min(12, Math.max(1, availableParallelism() >> 1)))); for (let k = live; k--;) { const c = fork(new URL(import.meta.url), ['--child']); let at = 0; if (loud) setInterval(() => at && console.error('playing', at), 60000).unref(); c.on('message', m => { if (!m.ready) out.push(m); at = 0; if (todo.length) c.send({ seed: at = todo.shift(), limit, wall: num('wall', 600), miss: A.includes('-m'), again: num('again', 0) }); else { c.disconnect(); if (!--live) done(); } }); } });
  out.sort((a, b) => a.seed - b.seed); const by = {}, zone = { bottom: 0, middle: 0, top: 0 }, wins = out.filter(r => r.won);
  for (const r of out) {
    if (r.error) { console.log(`seed ${r.seed}: ERROR ${r.error}`); continue; } const why = {}; for (const q of r.hurts) { why[q.why] = (why[q.why] || 0) + q.v; by[q.why] = (by[q.why] || 0) + q.v; zone[q.zone] += q.v; }
    console.log(`seed ${String(r.seed).padStart(3)}: ${r.won ? 'finished' : r.later ? `finished on try ${r.later} (${r.laterTime.toFixed(0)} s); first try stuck` : 'STUCK   '} ${r.time.toFixed(0).padStart(4)} s, platform ${r.pad}/${r.pads}, ${r.deaths} deaths, ${r.lost} hearts (${Object.entries(why).map(([k, v]) => k + ' ' + v).join(', ')}), ${r.tally.jumps} jumps ${r.tally.missed} missed${Object.keys(r.why).length ? ', no way on foot: ' + Object.entries(r.why).map(([k, v]) => k + ' ' + v).join(', ') : ''}${r.won ? '' : `\n          at ${r.at}: ${r.trouble}`}`); if (A.includes('-w') && r.map) for (const l of r.map) console.log(l); if (loud) { console.log('         ', Object.entries(r.secs).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', '), 's;', JSON.stringify(r.tally)); for (const l of r.log.slice(-40)) console.log('            ' + l); }
  }
  const bz = {}; let mz = { bottom: 0, middle: 0, top: 0 }; for (const r of out) if (r.mins) { for (const k in mz) mz[k] += r.mins[k]; for (const q of r.hurts) ((bz[q.zone] ||= {})[q.why] = (bz[q.zone][q.why] || 0) + q.v); } console.log('\nhearts lost per minute: ' + Object.keys(mz).map(z => `${z} ${(Object.values(bz[z] || {}).reduce((a, b) => a + b, 0) / mz[z]).toFixed(2)} (${mz[z].toFixed(0)} min: ${Object.entries(bz[z] || {}).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + (v / mz[z]).toFixed(2)).join(', ')})`).join('\n                        '));
  const t = wins.map(r => r.time).sort((a, b) => a - b), sum = k => out.reduce((s, r) => s + (r[k] || 0), 0); console.log(`\n${wins.length} of ${out.length} finished at the first try, ${wins.length + out.filter(r => r.later).length} within ${num('again', 0) + 1}${t.length ? `, median ${t[t.length >> 1].toFixed(0)} s (${t[0].toFixed(0)} to ${t[t.length - 1].toFixed(0)})` : ''}; ${sum('deaths')} deaths, ${sum('lost')} hearts lost: ${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}; by third: bottom ${zone.bottom}, middle ${zone.middle}, top ${zone.top}`);
}
