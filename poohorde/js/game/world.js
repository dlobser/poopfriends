// The things every part of the rules needs: pooled lists, the events of a step, the grid that finds cleaners near a point.
import { T, X } from './tune.js';

export const CELL = 100, PAD = 200, MAXR = 56;       // the search grid: its cell, how far it reaches past the floor, the largest ordinary cleaner
const NEVER = 1e6;
export const FOREVER = NEVER;

const makeEnemy = () => ({
  uid: 0, type: '', boss: false, x: 0, y: 0, vx: 0, vy: 0, r: 0, face: 1, hp: 1, hpMax: 1, state: 'go', stateT: 0, aim: 0, hitT: 9, slowed: false, k: 1, rage: false, vis: null,
  dur: 0, tx: 0, ty: 0, reach: 0,                                       // extras a picture may like: how long this state lasts, where a leap lands, how long a dash is
  dead: false, kx: 0, ky: 0, wx: 0, wy: 0, side: 1, ph: 0, cd: 0, cleanD: 0, belly: 0, soak: 0, think: 0, gx: 0, gy: 0, sx: 0, sy: 0, by: 0, haste: false, offT: 0, pat: '', n: 0, turn: 0, callT: 0, zone: null, mini: false,
  bite: new Float64Array(10),
});
const makeShot = () => ({
  uid: 0, kind: '', sprite: '', owner: -1, x: 0, y: 0, z: 0, vx: 0, vy: 0, a: 0, r: 0, k: 1, t: 0, life: 1, tx: 0, ty: 0, color: 0, vis: null,
  dead: false, sx: 0, sy: 0, high: 0, dmg: 0, pierce: 0, splat: 0, blast: 0, cleans: 0, back: false, go: 0, hits: new Int32Array(32), hitN: 0, w: 0,
});
const makeZone = () => ({ uid: 0, kind: '', owner: -1, x: 0, y: 0, r: 0, a: 0, t: 0, life: 1, armed: false, color: 0, vis: null, cone: 0, dead: false, dps: 0, dmg: 0, blast: 0, slow: false, armAt: 0, cleanT: 0, lv: 0 });
const makeDrop = () => ({ uid: 0, kind: '', x: 0, y: 0, t: 0, to: -1, vis: null, dead: false, vx: 0, vy: 0, sp: 0, v: 0 });
const makeEvent = () => ({ type: '', x: 0, y: 0, p: undefined, weapon: undefined, dmg: undefined, crit: undefined, kind: undefined, enemy: undefined, boss: undefined, off: undefined, r: undefined, n: undefined, level: undefined, on: undefined, id: undefined, room: undefined });

export function makeWorld(run, rng) {
  const A = run.arena, cols = Math.ceil((A.w + PAD * 2) / CELL), rows = Math.ceil((A.h + PAD * 2) / CELL);
  const evPool = [], hitX = new Float64Array(12), hitY = new Float64Array(12), hitD = new Float64Array(12), hitC = new Uint8Array(12), hitK = new Array(12).fill('');
  let evN = 0, evEnd = 0, hitN = 0;
  const g = { run, rng, uid: 0, cols, rows, head: new Int32Array(cols * rows).fill(-1), next: new Int32Array(1024), bosses: [], list: [], list2: [], two: false, dmgMul: 1, speedMul: 1, hpMul: 1, messDps: 0, slow: 0, burnBy: 0 };

  const take = (arr, key, make) => { const i = run[key]; const o = arr[i] || (arr[i] = make()); run[key] = i + 1; o.uid = ++g.uid; o.vis = null; o.dead = false; return o; };
  /** Drop the dead from a packed list. */
  g.compact = (arr, key) => { let n = run[key]; for (let i = n - 1; i >= 0; i--) if (arr[i].dead) { n--; const o = arr[i]; arr[i] = arr[n]; arr[n] = o; } run[key] = n; };
  g.clear = (key) => { run[key] = 0; };

  g.enemy = () => { const e = take(run.enemies, 'enemyN', makeEnemy); e.boss = false; e.vx = e.vy = e.kx = e.ky = e.wx = e.wy = 0; e.face = 1; e.state = 'go'; e.stateT = 0; e.aim = 0; e.hitT = 9; e.slowed = e.haste = e.rage = e.mini = false; e.k = 1; e.dur = e.tx = e.ty = e.reach = 0; e.ph = rng() * 6.283; e.side = rng() < 0.5 ? -1 : 1; e.cd = e.cleanD = e.belly = e.soak = e.think = e.offT = e.n = e.turn = e.callT = 0; e.sx = e.sy = e.gx = e.gy = 0; e.by = -1; e.pat = ''; e.zone = null; e.bite.fill(0); return e; };
  g.shot = (kind, sprite, owner, x, y) => { const s = take(run.shots, 'shotN', makeShot); s.kind = kind; s.sprite = sprite; s.owner = owner; s.x = s.sx = s.tx = x; s.y = s.sy = s.ty = y; s.z = 26; s.vx = s.vy = s.a = 0; s.r = 10; s.k = 1; s.t = 0; s.life = 1; s.color = owner >= 0 ? run.players[owner].color : 0; s.high = s.dmg = s.pierce = s.splat = s.blast = s.cleans = s.go = s.w = 0; s.back = false; s.hitN = 0; s.hits.fill(0); return s; };
  g.zone = (kind, owner, x, y, r, life) => { const z = take(run.zones, 'zoneN', makeZone); z.kind = kind; z.owner = owner; z.x = x; z.y = y; z.r = r; z.life = life; z.a = z.t = 0; z.armed = false; z.color = owner >= 0 ? run.players[owner].color : 0; z.cone = z.dps = z.dmg = z.blast = z.armAt = z.cleanT = z.lv = 0; z.slow = false; return z; };
  g.drop = (kind, x, y, v) => { const d = take(run.drops, 'dropN', makeDrop); d.kind = kind; d.x = x; d.y = y; d.v = v; d.t = 0; d.to = -1; d.sp = 0; const a = rng() * 6.283, s = 60 + rng() * 120; d.vx = Math.cos(a) * s; d.vy = Math.sin(a) * s; return d; };

  /* ---- events: pooled. What is said between two steps (a card taken) is kept for the next one ---- */
  g.flushEvents = () => { run.events.length = 0; evN = evEnd = hitN = 0; };
  g.emit = (type, x, y) => {
    const e = evPool[evN] || (evPool[evN] = makeEvent()); evN++;
    e.type = type; e.x = x; e.y = y; e.p = e.weapon = e.dmg = e.crit = e.kind = e.enemy = e.boss = e.off = e.r = e.n = e.level = e.on = e.id = e.room = undefined;
    run.events.push(e); return e;
  };
  g.beginEvents = () => {
    const keep = evN - evEnd; run.events.length = 0;
    for (let i = 0; i < keep; i++) { const a = evPool[i]; evPool[i] = evPool[evEnd + i]; evPool[evEnd + i] = a; run.events.push(evPool[i]); }
    evN = keep; hitN = 0;
  };
  g.endEvents = () => { for (let i = 0; i < hitN; i++) { const e = g.emit('hit', hitX[i], hitY[i]); e.dmg = Math.round(hitD[i] * 10) / 10; e.crit = hitC[i] === 1; e.kind = hitK[i]; } hitN = 0; evEnd = evN; };
  /** A hit to tell of: only the twelve biggest of a step are. */
  g.noteHit = (x, y, dmg, crit, kind) => {
    let i = hitN; if (hitN < 12) hitN++; else { i = 0; for (let j = 1; j < 12; j++) if (hitD[j] < hitD[i]) i = j; if (hitD[i] >= dmg) return; }
    hitX[i] = x; hitY[i] = y; hitD[i] = dmg; hitC[i] = crit ? 1 : 0; hitK[i] = kind;
  };

  /* ---- the grid ---- */
  g.buildGrid = () => {
    const { head } = g, E = run.enemies, n = run.enemyN; head.fill(-1); g.bosses.length = 0;
    if (g.next.length < n + 64) g.next = new Int32Array(n * 2 + 64);
    for (let i = 0; i < n; i++) {
      const e = E[i]; if (e.dead) continue; if (e.boss) { g.bosses.push(e); continue; }
      let cx = ((e.x + PAD) / CELL) | 0, cy = ((e.y + PAD) / CELL) | 0; cx = cx < 0 ? 0 : cx >= cols ? cols - 1 : cx; cy = cy < 0 ? 0 : cy >= rows ? rows - 1 : cy;
      const c = cy * cols + cx; g.next[i] = head[c]; head[c] = i;
    }
  };
  /** Every cleaner that a circle touches, into `out` (which only ever grows); returns how many. */
  g.near = (x, y, r, out) => {
    const E = run.enemies, q = r + MAXR; let n = 0;
    let x0 = ((x - q + PAD) / CELL) | 0, x1 = ((x + q + PAD) / CELL) | 0, y0 = ((y - q + PAD) / CELL) | 0, y1 = ((y + q + PAD) / CELL) | 0;
    if (x0 < 0) x0 = 0; if (y0 < 0) y0 = 0; if (x1 >= cols) x1 = cols - 1; if (y1 >= rows) y1 = rows - 1;
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) for (let i = g.head[cy * cols + cx]; i >= 0; i = g.next[i]) {
      const e = E[i]; if (e.dead || e.state === 'off') continue; const dx = e.x - x, dy = e.y - y, rr = r + e.r; if (dx * dx + dy * dy < rr * rr) out[n++] = e;
    }
    for (let i = 0; i < g.bosses.length; i++) { const e = g.bosses[i]; if (e.dead || e.state === 'in') continue; const dx = e.x - x, dy = e.y - y, rr = r + e.r; if (dx * dx + dy * dy < rr * rr) out[n++] = e; }
    return n;
  };

  /** Corn on the floor in the fewest pieces; past 300 pieces it goes straight to a friend. */
  g.spill = (v, x, y) => {
    v = Math.round(v);
    while (v > 0) {
      const big = v >= 25 ? 25 : v >= 5 ? 5 : 1; v -= big;
      const d = g.drop(big === 25 ? 'corn25' : big === 5 ? 'corn5' : 'corn1', x, y, big);
      if (run.dropN > 300) d.to = g.nearestFriend(x, y);
    }
  };
  g.nearestFriend = (x, y) => { let b = -1, bd = 1e18; const P = run.players; for (let i = 0; i < P.length; i++) { if (P[i].down) continue; const d = (P[i].x - x) ** 2 + (P[i].y - y) ** 2; if (d < bd) { bd = d; b = i; } } return b; };
  /** Push a circle out of the furniture; true if it touched any. The way round is the side it already leans to. */
  g.block = (o, r, nudge) => {
    let hit = false; const P = run.props;
    for (let i = 0; i < P.length; i++) {
      const q = P[i], dx = o.x - q.x, dy = o.y - q.y, rr = q.r + r, d2 = dx * dx + dy * dy; if (d2 >= rr * rr) continue;
      const d = Math.sqrt(d2) || 1, nx = d2 ? dx / d : 1, ny = d2 ? dy / d : 0; o.x = q.x + nx * rr; o.y = q.y + ny * rr; hit = true;
      if (nudge) { const cr = nx * o.vy - ny * o.vx, s = Math.abs(cr) > 8 ? Math.sign(cr) : (o.uid & 1 ? 1 : -1); o.x += -ny * s * nudge; o.y += nx * s * nudge; }
    }
    return hit;
  };
  g.waveNumbers = () => {
    const W = T.WAVES[run.wave]; g.two = run.players.length > 1; g.dmgMul = 1 + X.dmgGrow * run.wave; g.speedMul = 1 + X.speedGrow * run.wave; g.hpMul = W.hp * (g.two ? T.TWO.hp : 1);
    let st = 1, bu = 1; g.burnBy = 0; for (let i = 0; i < run.players.length; i++) { const s = run.players[i].stats; if (s.sticky > st) st = s.sticky; if (s.burn > bu) { bu = s.burn; g.burnBy = i; } }
    g.slow = Math.min(X.slowMost, T.MESS.slow * st); g.messDps = T.MESS.dps * bu * Math.pow(W.hp, X.messGrow);
  };
  return g;
}
