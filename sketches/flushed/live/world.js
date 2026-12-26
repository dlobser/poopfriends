// The live layer: sleeping clay grid + loose chunks + poo cubes + the hero + the hanging bulb. See CONTRACT.md.
//
// Footing rule: the hero only ever stands on things that cannot move by themselves: the fixed set, grid cells that
// are at least half full, and cubes. Loose chunks push against him softly but never carry him. Hero and cubes are
// moved by exact sweeps (no penetration, no correction afterwards), so resting contact is exactly still.
import { W, H, CELL, GW, GH, CUBE, HERO, GUT, MAT } from './consts.js';

const N = GW * GH, HALF = CUBE / 2, HW = HERO.w / 2, HH = HERO.h, EPS = 0.02;
const FULL = 128;                 // a cell is solid from here
const SLOT = 250;                 // one gut slot, one cube, or about 40 sprayed chunks, in cells of clay
const VOL = Math.PI / (CELL * CELL);              // chunk volume in cells = VOL * r * r
const RMAX = 6.5, MAXP = 3000, MAXC = 64;

// hero tuning (px, s)
const RUN = 190, ACC = 1900, DEC = 2600, TURN = 3400, AIR = 1500;
const JUMP_V = 568, G_UP = 1560, G_CUT = 4200, G_FALL = 2150, VMAX = 720, VMAX_FAST = 900;
const COYOTE = 0.1, BUFFER = 0.12, STEP = 8;
const BITE_R = 22, BITE_DT = 0.2, RIM = 16;
const PUSH_V = 70, PUSH_WAIT = 0.16;
// cubes, chunks
const G_CUBE = 1700, G_PART = 1250, SETTLE_T = 0.4, HC = 16, HX = W / HC, HY = H / HC;

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const toward = (v, t, d) => v < t ? Math.min(t, v + d) : Math.max(t, v - d);
const rOf = (vol) => Math.sqrt(vol / VOL);

export function createWorld(bake) {
  let seed = 0x9e3779b9 | 0;
  const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // ------------------------------------------------------------------ state
  const solid = bake.solid, water = bake.water || { x0: 0, x1: 0, y0: 1e9, y1: 1e9 };
  const grid = { w: GW, h: GH, cell: CELL, mat: new Uint8Array(N), amt: new Uint8Array(N), cut: new Uint8Array(N), version: 1, dirty: { x0: 0, y0: 0, x1: GW, y1: GH } };
  const { mat, amt, cut } = grid;
  const occ = new Uint8Array(N);                  // fixed solid, or clay full enough to stand on
  for (let i = 0; i < N; i++) { if (bake.clay[i] && !solid[i]) { mat[i] = bake.clay[i]; amt[i] = 255; } occ[i] = solid[i] || amt[i] >= FULL ? 1 : 0; }

  const loose = new Uint8Array(N);                // 1 = came from settled chunks (may still slump), 0 = original clay
  const coarse = new Uint8Array(HX * HY), cubeCoarse = new Uint8Array(HX * HY);     // solid cells / any cube per 16 px block
  for (let i = 0; i < N; i++) if (occ[i]) coarse[(i / GW >> 2) * HX + (i % GW >> 2)]++;

  const F = (n) => new Float32Array(n);
  const parts = { n: 0, max: MAXP, x: F(MAXP), y: F(MAXP), vx: F(MAXP), vy: F(MAXP), r: F(MAXP), mat: new Uint8Array(MAXP), seed: F(MAXP) };
  const { x: X, y: Y, vx: VX, vy: VY, r: R } = parts;
  const PX = F(MAXP), PY = F(MAXP), still = F(MAXP), ghost = F(MAXP), sup = new Uint8Array(MAXP);

  const cubes = { n: 0, max: MAXC, size: CUBE, x: F(MAXC), y: F(MAXC), vx: F(MAXC), vy: F(MAXC), rot: F(MAXC), sleep: new Uint8Array(MAXC), variant: new Uint8Array(MAXC) };
  const { x: CX, y: CY, vx: CVX, vy: CVY } = cubes;
  const hp = new Uint8Array(MAXC), rest = F(MAXC), air = F(MAXC), snap = F(MAXC);    // snap: x to ease to after landing on a cube, or NaN
  const order = new Int32Array(MAXC), cubeAt = new Uint8Array(N);                    // cubeAt: cube index + 1 per cell
  let variantNext = 0;

  const hero = { x: bake.spawn.x, y: bake.spawn.y, vx: 0, vy: 0, face: 1, pose: 'stand', frame: 'kengo.stand', onGround: false, gut: new Uint8Array(GUT), hearts: 3, t: 0 };
  hero.gut.set([MAT.CLAY, MAT.CLAY, MAT.POO]);
  // py is the true feet height; hero.y is py plus a short-lived offset that smooths steps and lifts for the eye
  let py = hero.y, lift = 0, shownY = hero.y, gutN = 3, acc = 0;
  const accMat = new Float64Array(3);
  let coyote = 0, buffer = 0, jumping = false, swim = false, squat = 0, under = 0, biteT = 0, biteShow = 0, poopWait = 0, sprayLeft = 0, spraying = false, pushT = 0, onCube = -1, blockCube = -1;
  let pJump = false, pPoop = false, pEat = false, t = 0;
  const bite = { mode: 0, x0: 0, y0: 0, x1: 0, y1: 0, rx0: 0, rx1: 0, ry0: 0, ry1: 0 };

  const lights = bake.lights.map(l => ({ ...l, color: [...l.color] })), bulb = lights[0];
  const cord = bulb && bulb.anchor ? { x: bulb.anchor.x, y: bulb.anchor.y, L: Math.hypot(bulb.x - bulb.anchor.x, bulb.y - bulb.anchor.y), vx: 0, vy: 0 } : null;
  const ptr = { x: 0, y: 0, down: false, drag: false };
  const stats = { live: 0, awake: 0, simMs: 0 };
  let debtV = 0, debtX = 0, debtY = 0, debtMat = MAT.CLAY;       // small left-over volume, given back as a chunk

  // ------------------------------------------------------------------ grid writes
  const rect = { x0: 0, y0: 0, x1: 0, y1: 0 };
  let changed = false;
  function touch(gx, gy) {
    changed = true;
    const d = grid.dirty;
    if (!d) { rect.x0 = gx; rect.y0 = gy; rect.x1 = gx + 1; rect.y1 = gy + 1; grid.dirty = rect; return; }
    if (gx < d.x0) d.x0 = gx; if (gy < d.y0) d.y0 = gy; if (gx >= d.x1) d.x1 = gx + 1; if (gy >= d.y1) d.y1 = gy + 1;
  }
  function setAmt(i, a) {
    amt[i] = a; if (!a) { mat[i] = 0; cut[i] = 0; loose[i] = 0; }
    const gx = i % GW, gy = i / GW | 0;
    if (!solid[i]) { const o = a >= FULL ? 1 : 0; if (o !== occ[i]) { occ[i] = o; coarse[(gy >> 2) * HX + (gx >> 2)] += o ? 1 : -1; } }
    touch(gx, gy);
  }
  function owe(v, x, y, m) { if (v > 0) { debtV += v; debtX = x; debtY = y; debtMat = m || debtMat; } }

  // ------------------------------------------------------------------ boxes against the world
  // Sweeps return how far the box may travel along one axis. self = cube index to ignore, withHero = the hero blocks too.
  // Things already overlapping do not block, so a box can always leave.
  let hit = -1;                                   // -1 nothing / cells, >= 0 a cube, -2 the hero
  function sweepX(x0, y0, x1, y1, d, self, withHero) {
    hit = -1; if (!d) return 0;
    const ra = Math.max(0, Math.floor((y0 + EPS) / CELL)), rb = Math.min(GH, Math.ceil((y1 - EPS) / CELL));
    let a = d;
    if (d > 0) {
      if (x1 + a > W) a = Math.max(0, W - x1);
      const ca = Math.max(0, Math.ceil((x1 - EPS) / CELL)), cb = Math.min(GW, Math.ceil((x1 + a - 1e-6) / CELL));
      scan: for (let c = ca; c < cb; c++) for (let r = ra; r < rb; r++) if (occ[r * GW + c]) { a = Math.max(0, Math.min(a, c * CELL - x1)); break scan; }
      for (let i = 0; i < cubes.n; i++) if (i !== self && CY[i] - HALF < y1 - EPS && CY[i] + HALF > y0 + EPS) { const g = CX[i] - HALF - x1; if (g > -EPS && g < a) { a = Math.max(0, g); hit = i; } }
      if (withHero && py - HH < y1 - EPS && py > y0 + EPS) { const g = hero.x - HW - x1; if (g > -EPS && g < a) { a = Math.max(0, g); hit = -2; } }
    } else {
      if (x0 + a < 0) a = Math.min(0, -x0);
      const ca = Math.min(GW - 1, Math.floor((x0 + EPS) / CELL) - 1), cb = Math.max(0, Math.floor((x0 + a + 1e-6) / CELL));
      scan: for (let c = ca; c >= cb; c--) for (let r = ra; r < rb; r++) if (occ[r * GW + c]) { a = Math.min(0, Math.max(a, (c + 1) * CELL - x0)); break scan; }
      for (let i = 0; i < cubes.n; i++) if (i !== self && CY[i] - HALF < y1 - EPS && CY[i] + HALF > y0 + EPS) { const g = CX[i] + HALF - x0; if (g < EPS && g > a) { a = Math.min(0, g); hit = i; } }
      if (withHero && py - HH < y1 - EPS && py > y0 + EPS) { const g = hero.x + HW - x0; if (g < EPS && g > a) { a = Math.min(0, g); hit = -2; } }
    }
    return a;
  }
  function sweepY(x0, y0, x1, y1, d, self, withHero) {
    hit = -1; if (!d) return 0;
    const ca = Math.max(0, Math.floor((x0 + EPS) / CELL)), cb = Math.min(GW, Math.ceil((x1 - EPS) / CELL));
    let a = d;
    if (d > 0) {
      const ra = Math.max(0, Math.ceil((y1 - EPS) / CELL)), rb = Math.min(GH, Math.ceil((y1 + a - 1e-6) / CELL));
      scan: for (let r = ra; r < rb; r++) for (let c = ca; c < cb; c++) if (occ[r * GW + c]) { a = Math.max(0, Math.min(a, r * CELL - y1)); break scan; }
      for (let i = 0; i < cubes.n; i++) if (i !== self && CX[i] - HALF < x1 - EPS && CX[i] + HALF > x0 + EPS) { const g = CY[i] - HALF - y1; if (g > -EPS && g < a) { a = Math.max(0, g); hit = i; } }
      if (withHero && hero.x - HW < x1 - EPS && hero.x + HW > x0 + EPS) { const g = py - HH - y1; if (g > -EPS && g < a) { a = Math.max(0, g); hit = -2; } }
    } else {
      const ra = Math.min(GH - 1, Math.floor((y0 + EPS) / CELL) - 1), rb = Math.max(0, Math.floor((y0 + a + 1e-6) / CELL));
      scan: for (let r = ra; r >= rb; r--) for (let c = ca; c < cb; c++) if (occ[r * GW + c]) { a = Math.min(0, Math.max(a, (r + 1) * CELL - y0)); break scan; }
      for (let i = 0; i < cubes.n; i++) if (i !== self && CX[i] - HALF < x1 - EPS && CX[i] + HALF > x0 + EPS) { const g = CY[i] + HALF - y0; if (g < EPS && g > a) { a = Math.min(0, g); hit = i; } }
      if (withHero && hero.x - HW < x1 - EPS && hero.x + HW > x0 + EPS) { const g = py - y0; if (g < EPS && g > a) { a = Math.min(0, g); hit = -2; } }
    }
    return a;
  }
  function boxFree(x0, y0, x1, y1, self) {
    if (x0 < -EPS || x1 > W + EPS) return false;
    const ca = Math.max(0, Math.floor((x0 + EPS) / CELL)), cb = Math.min(GW, Math.ceil((x1 - EPS) / CELL)), ra = Math.max(0, Math.floor((y0 + EPS) / CELL)), rb = Math.min(GH, Math.ceil((y1 - EPS) / CELL));
    for (let r = ra; r < rb; r++) for (let c = ca; c < cb; c++) if (occ[r * GW + c]) return false;
    for (let i = 0; i < cubes.n; i++) if (i !== self && CX[i] - HALF < x1 - EPS && CX[i] + HALF > x0 + EPS && CY[i] - HALF < y1 - EPS && CY[i] + HALF > y0 + EPS) return false;
    return true;
  }
  const heroFree = (x, y) => boxFree(x - HW, y - HH, x + HW, y, -1);

  // ------------------------------------------------------------------ cubes
  function addCube(x, y, vx, vy, asleep) {
    if (cubes.n >= MAXC) return -1;
    const i = cubes.n++;
    CX[i] = x; CY[i] = y; CVX[i] = vx; CVY[i] = vy; cubes.rot[i] = asleep ? 0 : (rnd() - .5) * .16; cubes.sleep[i] = asleep ? 1 : 0; cubes.variant[i] = variantNext; variantNext = (variantNext + 1) % 3;
    hp[i] = 3; rest[i] = 0; air[i] = 0; snap[i] = NaN;
    return i;
  }
  const wake = (i) => { if (cubes.sleep[i]) { cubes.sleep[i] = 0; rest[i] = 0; air[i] = 0; CVX[i] = 0; CVY[i] = 0; } };
  /** wake whatever rests on the span x0..x1 at height y */
  function wakeOn(x0, x1, y, self) { for (let j = 0; j < cubes.n; j++) if (j !== self && cubes.sleep[j] && Math.abs(CY[j] + HALF - y) < 1 && CX[j] - HALF < x1 && CX[j] + HALF > x0) wake(j); }
  function wakeRect(x0, y0, x1, y1) { for (let j = 0; j < cubes.n; j++) if (cubes.sleep[j] && CX[j] - HALF < x1 && CX[j] + HALF > x0 && CY[j] + HALF >= y0 - 1 && CY[j] + HALF <= y1 + 1) wake(j); }
  const loaded = (i) => { for (let j = 0; j < cubes.n; j++) if (j !== i && Math.abs(CY[j] + HALF - (CY[i] - HALF)) < 1 && Math.abs(CX[j] - CX[i]) < CUBE - EPS) return true; return false; };
  function removeCube(i) {
    const x = CX[i], y = CY[i];
    addCheck(x - HALF, y - HALF, x + HALF, y + HALF);
    const j = --cubes.n;
    if (i !== j) { for (const a of [CX, CY, CVX, CVY, cubes.rot, cubes.sleep, cubes.variant, hp, rest, air, snap]) a[i] = a[j]; }
    if (onCube === i) onCube = -1; else if (onCube === j) onCube = i;
    wakeOn(x - HALF, x + HALF, y - HALF, -1);
  }
  // the span of ground under a cube-sized box
  let supLo = 0, supHi = 0, supCube = -1;
  function support(x, bottom, self) {
    supLo = 1e9; supHi = -1e9; supCube = -1;
    const r = Math.round(bottom / CELL);
    if (Math.abs(r * CELL - bottom) < .1 && r < GH) {
      const ca = Math.max(0, Math.floor((x - HALF + EPS) / CELL)), cb = Math.min(GW, Math.ceil((x + HALF - EPS) / CELL));
      for (let c = ca; c < cb; c++) if (occ[r * GW + c]) { supLo = Math.min(supLo, c * CELL); supHi = Math.max(supHi, c * CELL + CELL); }
    } else if (bottom >= H - .1) { supLo = x - HALF; supHi = x + HALF; }
    let best = 1e9;
    for (let j = 0; j < cubes.n; j++) if (j !== self && Math.abs(CY[j] - HALF - bottom) < .1) { const dx = Math.abs(CX[j] - x); if (dx < CUBE - EPS) { supLo = Math.min(supLo, CX[j] - HALF); supHi = Math.max(supHi, CX[j] + HALF); if (dx < best) { best = dx; supCube = j; } } }
    return supHi > supLo;
  }
  function moveCubeX(i, d) {
    const a = sweepX(CX[i] - HALF, CY[i] - HALF, CX[i] + HALF, CY[i] + HALF, d, i, true), h = hit;
    if (a) { const ox = CX[i], top = CY[i] - HALF; CX[i] = ox + a; addCheck(ox - HALF, CY[i] - HALF, ox + HALF, CY[i] + HALF); wakeOn(ox - HALF, ox + HALF, top, i); if (onCube === i) hero.x += sweepX(hero.x - HW, py - HH, hero.x + HW, py, a, i, false); }
    hit = h; return a;
  }
  function stepCubes(dt) {
    let awake = 0; const n = cubes.n;
    for (let i = 0; i < n; i++) { let k = i; const y = CY[i]; while (k > 0 && CY[order[k - 1]] < y) { order[k] = order[k - 1]; k--; } order[k] = i; }   // lowest first
    for (let k = 0; k < n; k++) {
      const i = order[k]; if (cubes.sleep[i]) { if (cubes.rot[i]) { cubes.rot[i] *= .8; if (Math.abs(cubes.rot[i]) < .002) cubes.rot[i] = 0; } continue; }
      awake++;
      const wet = CX[i] > water.x0 && CX[i] < water.x1 && CY[i] + HALF > water.y0 + 8;
      CVY[i] += (wet ? 500 : G_CUBE) * dt; CVY[i] = Math.min(CVY[i], wet ? 130 : 800); if (wet) CVX[i] *= .9;
      const want = CVY[i] * dt, x = CX[i], y0 = CY[i];
      const a = sweepY(x - HALF, y0 - HALF, x + HALF, y0 + HALF, want, i, true), h = hit;
      if (a) { CY[i] = y0 + a; addCheck(x - HALF, y0 - HALF, x + HALF, y0 + HALF); if (a > 0) wakeOn(x - HALF, x + HALF, y0 - HALF, i); }
      let ground = false;
      if (want > 0 && a < want - 1e-6) {
        if (h === -2) { const s = CX[i] >= hero.x ? 1 : -1; CVX[i] = s * 110; CVY[i] = 0; cubes.rot[i] = s * .1; }     // rolls off his head
        else {
          ground = true; CVY[i] = 0;
          if (support(CX[i], CY[i] + HALF, i)) {
            if (air[i] > .05 && supCube >= 0 && Math.abs(CX[supCube] - CX[i]) <= 12) snap[i] = CX[supCube];
            const c = CX[i]; let off = c < supLo ? -1 : c > supHi ? 1 : 0;
            if (off && !sweepX(c - HALF, CY[i] - HALF, c + HALF, CY[i] + HALF, off, i, true) && hit !== -2) off = 0;      // hangs over, but wedged: it stays
            if (off && snap[i] !== snap[i]) { CVX[i] = toward(CVX[i], off * 70, 500 * dt); cubes.rot[i] = toward(cubes.rot[i], off * .14, dt); rest[i] = 0; }
            else CVX[i] = toward(CVX[i] * .86, 0, 300 * dt);
          }
          air[i] = 0;
        }
      } else if (want < 0 && a > want + 1e-6) CVY[i] = 0;
      if (!ground) { air[i] += dt; rest[i] = 0; }
      if (ground && snap[i] === snap[i]) {
        const d = clamp(snap[i] - CX[i], -1.5, 1.5); CVX[i] = 0;
        if (Math.abs(d) < .001 || moveCubeX(i, d) === 0) snap[i] = NaN; else rest[i] = 0;
      } else if (CVX[i]) {
        const d = CVX[i] * dt, m = moveCubeX(i, d);
        if (Math.abs(m) < Math.abs(d) - 1e-6) { if (hit >= 0 && Math.abs(CVX[i]) > 120 && !loaded(hit)) { wake(hit); CVX[hit] = CVX[i] * .35; } CVX[i] *= -.1; }
      }
      if (ground) {
        cubes.rot[i] *= .82;
        if (Math.abs(CVX[i]) < 1.5 && snap[i] !== snap[i]) { rest[i] += dt; if (rest[i] > .1 && (supCube < 0 || cubes.sleep[supCube])) { cubes.sleep[i] = 1; CVX[i] = 0; CVY[i] = 0; } }
      }
      if (cord) { const dx = bulb.x - CX[i], dy = bulb.y - CY[i]; if (Math.abs(dx) < HALF + bulb.radius && Math.abs(dy) < HALF + bulb.radius) { cord.vx += (CVX[i] - cord.vx) * .3 + Math.sign(dx) * 12; cord.vy += (CVY[i] - cord.vy) * .1; } }
      if (CY[i] > H + 200) { removeCube(i); break; }
    }
    stats.awake = awake;
  }
  function stampCubes() {
    cubeAt.fill(0); cubeCoarse.fill(0);
    for (let i = 0; i < cubes.n; i++) {
      const ca = Math.max(0, Math.floor((CX[i] - HALF + EPS) / CELL)), cb = Math.min(GW, Math.ceil((CX[i] + HALF - EPS) / CELL)), ra = Math.max(0, Math.floor((CY[i] - HALF + EPS) / CELL)), rb = Math.min(GH, Math.ceil((CY[i] + HALF - EPS) / CELL));
      for (let r = ra; r < rb; r++) { cubeAt.fill(i + 1, r * GW + ca, r * GW + cb); cubeCoarse.fill(1, (r >> 2) * HX + (ca >> 2), (r >> 2) * HX + (cb - 1 >> 2) + 1); }
    }
  }

  // ------------------------------------------------------------------ gut
  function swallow(v, m) {                        // returns what did not fit
    const room = (GUT - gutN) * SLOT - acc, take = clamp(v, 0, Math.max(0, room));
    if (take <= 0) return v;
    acc += take; accMat[m] += take;
    while (acc >= SLOT - 1e-6 && gutN < GUT) { hero.gut[gutN++] = accMat[MAT.POO] > accMat[MAT.CLAY] ? MAT.POO : MAT.CLAY; const k = Math.max(0, acc - SLOT) / acc; acc = Math.max(0, acc - SLOT); accMat[1] *= k; accMat[2] *= k; }
    return v - take;
  }
  const popGut = () => { if (!gutN) return 0; const m = hero.gut[--gutN]; hero.gut[gutN] = 0; return m; };

  // ------------------------------------------------------------------ loose chunks: life and death
  function spawn(x, y, vx, vy, vol, m, gh) {
    if (parts.n >= MAXP) { owe(vol, x, y, m); return false; }
    const i = parts.n++;
    X[i] = x; Y[i] = y; VX[i] = vx; VY[i] = vy; R[i] = rOf(vol); parts.mat[i] = m; parts.seed[i] = rnd(); still[i] = 0; ghost[i] = gh || 0; sup[i] = 0;
    return true;
  }
  function kill(i) {
    const j = --parts.n; if (i === j) return;
    X[i] = X[j]; Y[i] = Y[j]; VX[i] = VX[j]; VY[i] = VY[j]; R[i] = R[j]; parts.mat[i] = parts.mat[j]; parts.seed[i] = parts.seed[j]; still[i] = still[j]; ghost[i] = ghost[j]; sup[i] = sup[j];
  }
  // cells no chunk may be pressed into: solid, falling, under a cube, or where the hero stands
  let hc0 = 0, hc1 = 0, hr0 = 0, hr1 = 0;
  const zone = () => { hc0 = Math.floor((hero.x - HW - 1) / CELL); hc1 = Math.ceil((hero.x + HW + 1) / CELL); hr0 = Math.floor((py - HH - 2) / CELL); hr1 = Math.ceil((py - EPS) / CELL); };
  const open = (gx, gy) => { const i = gy * GW + gx; return !(solid[i] || inFall[i] || cubeAt[i] || (gx >= hc0 && gx < hc1 && gy >= hr0 && gy < hr1)); };
  function pour(i, want, m) {                     // units of 1/255 cell; returns what was taken
    const a = Math.min(255 - amt[i], want); if (a <= 0) return 0;
    if (!amt[i] || a > amt[i]) { mat[i] = m; cut[i] = 0; loose[i] = 1; }
    setAmt(i, amt[i] + a); return a;
  }
  /** press one chunk into the grid as a flattened blob; the volume is conserved */
  function settle(k) {
    const r = R[k], m = parts.mat[k], total = Math.round(VOL * r * r * 255); let left = total;
    const ry = r * .66, rx = r * 1.4, x = X[k], y = Y[k] + (r - ry) * .8;
    const ca = Math.max(0, Math.floor((x - rx - 2) / CELL)), cb = Math.min(GW, Math.ceil((x + rx + 2) / CELL)), ra = Math.max(0, Math.floor((y - ry - 2) / CELL)), rb = Math.min(GH, Math.ceil((y + ry + 2) / CELL));
    for (let gy = rb - 1; gy >= ra && left > 0; gy--) for (let gx = ca; gx < cb && left > 0; gx++) {
      if (!open(gx, gy)) continue;
      const d = (1 - Math.hypot((gx * CELL + 2 - x) / rx, (gy * CELL + 2 - y) / ry)) * ry, c = clamp(d / CELL + .5, 0, 1);
      if (c > 0) left -= pour(gy * GW + gx, Math.min(left, Math.round(c * 255)), m);
    }
    for (let gy = rb - 1; gy >= ra && left > 0; gy--) for (let gx = ca; gx < cb && left > 0; gx++) if (open(gx, gy)) left -= pour(gy * GW + gx, left, m);
    const gx0 = clamp(x / CELL | 0, 0, GW - 1), gy0 = clamp(Y[k] / CELL | 0, 0, GH - 1);
    for (let q = 2; q < 12 && left > 0; q++) for (let gy = Math.min(GH - 1, gy0 + q); gy >= Math.max(0, gy0 - q) && left > 0; gy--) for (let gx = Math.max(0, gx0 - q); gx <= Math.min(GW - 1, gx0 + q) && left > 0; gx++) {
      if (Math.max(Math.abs(gx - gx0), Math.abs(gy - gy0)) !== q || !open(gx, gy)) continue;
      const i = gy * GW + gx; if (amt[i] || (gy < GH - 1 && occ[i + GW]) || (gx && occ[i - 1]) || (gx < GW - 1 && occ[i + 1])) left -= pour(i, left, m);
    }
    if (left > 0) owe(left / 255, X[k], Y[k] - 8, m);
    kill(k); slump(ca - 2, cb + 2, gy0);
  }
  /** settled matter keeps no ledge higher than the hero can walk up: tall loose columns shed onto lower neighbours */
  function slump(ca, cb, gy0, up = 6) {
    ca = Math.max(1, ca); cb = Math.min(GW - 1, cb); const from = Math.max(1, gy0 - up), to = Math.min(GH - 1, gy0 + 6);
    for (let q = 0; q < 8; q++) {
      let moved = false;
      for (let gx = ca; gx < cb; gx++) {
        let top = from; if (occ[top * GW + gx]) continue; while (top < to && !occ[top * GW + gx]) top++;
        const i = top * GW + gx; if (!occ[i] || !loose[i] || solid[i] || inFall[i] || cubeAt[i - GW] || (gx >= hc0 && gx < hc1 && top >= hr1 - 1)) continue;
        for (let s = -1; s <= 1; s += 2) {
          const c = gx + s; let b = top; if (occ[(top - 1) * GW + c]) continue; while (b < GH && !occ[b * GW + c] && b - top < 11) b++;
          if (b - top <= 2) continue;
          const m = mat[i], a = amt[i];
          if (b - top > 10) { const h = (top >> 2) * HX + (c >> 2); if (parts.n < MAXP - 100 && (!parts.n || cellStart[h + 2] - cellStart[h + 1] < 2) && !cubeAt[top * GW + c]) { setAmt(i, 0); spawn(c * CELL + 2, top * CELL, s * 20, 0, a / 255, m, 0); moved = true; } }
          else if (open(c, b - 1)) { const got = pour((b - 1) * GW + c, a, m); if (got) { setAmt(i, a - got); moved = true; } }
          break;
        }
      }
      if (!moved) return;
    }
  }

  // ------------------------------------------------------------------ unsupported clay
  const inFall = new Uint8Array(N), fall = new Int32Array(N), stack = new Int32Array(N), mark = new Int32Array(N);
  let fallN = 0, floodId = 1, chkN = 0;
  const MAXCHK = 48, chk = new Int32Array(MAXCHK * 4);
  function addCheck(x0, y0, x1, y1) {             // px rectangle whose surroundings must be looked at again
    const a = Math.max(0, Math.floor(x0 / CELL) - 1), b = Math.max(0, Math.floor(y0 / CELL) - 1), c = Math.min(GW, Math.ceil(x1 / CELL) + 1), d = Math.min(GH, Math.ceil(y1 / CELL) + 1);
    if (a >= c || b >= d) return;
    if (chkN < MAXCHK) { const o = chkN++ * 4; chk[o] = a; chk[o + 1] = b; chk[o + 2] = c; chk[o + 3] = d; }
    else { const o = (MAXCHK - 1) * 4; chk[o] = Math.min(chk[o], a); chk[o + 1] = Math.min(chk[o + 1], b); chk[o + 2] = Math.max(chk[o + 2], c); chk[o + 3] = Math.max(chk[o + 3], d); }
  }
  const clayAt = (i) => occ[i] && !solid[i] && !inFall[i];
  /** true if the clay holding cell s reaches something fixed; otherwise its cells are left in stack[0..floodN) */
  let floodN = 0;
  function anchored(s, base, id) {
    // stack doubles as the visited list: [0, floodN) visited, walked depth first through a second index
    let top = 0; floodN = 0; work[top++] = s; mark[s] = id;
    while (top) {
      const i = work[--top]; stack[floodN++] = i;
      const gx = i % GW, gy = i / GW | 0;
      if (gx === 0 || gx === GW - 1 || gy === GH - 1) return true;
      const dn = i + GW, lf = i - 1, rt = i + 1, up = i - GW;
      if (solid[dn] || solid[lf] || solid[rt] || cubeAt[dn] || (gy > 0 && solid[up])) return true;
      // down goes on last, so it is tried first: the usual answer is a few cells below
      if (gy > 0 && clayAt(up)) { if (mark[up] < base) { mark[up] = id; work[top++] = up; } else if (mark[up] !== id) return true; }
      if (clayAt(lf)) { if (mark[lf] < base) { mark[lf] = id; work[top++] = lf; } else if (mark[lf] !== id) return true; }
      if (clayAt(rt)) { if (mark[rt] < base) { mark[rt] = id; work[top++] = rt; } else if (mark[rt] !== id) return true; }
      if (clayAt(dn)) { if (mark[dn] < base) { mark[dn] = id; work[top++] = dn; } else if (mark[dn] !== id) return true; }
    }
    return false;
  }
  const work = new Int32Array(N);
  function checkSupport() {
    const base = floodId; let added = false;
    for (let q = 0; q < chkN; q++) {
      const x0 = chk[q * 4], y0 = chk[q * 4 + 1], x1 = chk[q * 4 + 2], y1 = chk[q * 4 + 3];
      for (let gy = y0; gy < y1; gy++) for (let gx = x0; gx < x1; gx++) {
        const i = gy * GW + gx;
        if (clayAt(i)) {
          if (mark[i] >= base) continue;
          if (!anchored(i, base, floodId++)) { for (let k = 0; k < floodN; k++) { inFall[stack[k]] = 1; fall[fallN++] = stack[k]; } added = true; }
        } else if (amt[i] && !solid[i] && !inFall[i]) {      // thin leftovers with nothing to cling to
          if (!((gy < GH - 1 && (occ[i + GW] || cubeAt[i + GW])) || (gx && occ[i - 1]) || (gx < GW - 1 && occ[i + 1]) || (gy && occ[i - GW]))) { owe(amt[i] / 255, gx * CELL + 2, gy * CELL + 2, mat[i]); setAmt(i, 0); }
        }
      }
    }
    chkN = 0;
    if (added) fall.subarray(0, fallN).sort();    // row by row; released from the end = from the bottom
    // let go of falling clay, a limited number of chunks per step
    let budget = Math.min(160, MAXP - parts.n);
    while (fallN && budget > 0) {
      const i = fall[--fallN]; if (!inFall[i]) continue;
      const gx = i % GW, gy = i / GW | 0; let v = 0, sx = 0, sy = 0, m = mat[i]; const wide = rnd() < .5 ? 2 : 3;
      for (let b = gy; b > gy - 2 && b >= 0; b--) for (let a = gx; a > gx - wide && a >= 0; a--) {
        const j = b * GW + a; if (!inFall[j] && (occ[j] || !amt[j])) continue;
        const u = amt[j] / 255; v += u; sx += u * (a * CELL + 2); sy += u * (b * CELL + 2); inFall[j] = 0; setAmt(j, 0);
      }
      if (v < .4) owe(v, gx * CELL + 2, gy * CELL + 2, m); else { spawn(sx / v, sy / v, (rnd() - .5) * 24, rnd() * 20, v, m, 0); budget--; }
      wakeRect(gx * CELL - 8, gy * CELL - 4, gx * CELL + 4, gy * CELL + 4);
    }
    while (debtV > 3 && parts.n < MAXP - 20) { const v = Math.min(debtV, 6); debtV -= v; if (!freeAt(debtX, debtY)) { debtX = hero.x; debtY = py - 30; } spawn(debtX, debtY, (rnd() - .5) * 60, -60 * rnd(), v, debtMat, .1); }
  }
  const freeAt = (x, y) => { const gx = x / CELL | 0, gy = y / CELL | 0; return x > 0 && gx < GW && gy < GH && (y < 0 || (!occ[gy * GW + gx] && !cubeAt[gy * GW + gx])); };

  // ------------------------------------------------------------------ loose chunks: motion
  const cellStart = new Int32Array(HX * HY + 2), cellOf = new Int32Array(MAXP), sorted = new Int32Array(MAXP), MAXPAIR = MAXP * 10, pa = new Int32Array(MAXPAIR), pb = new Int32Array(MAXPAIR);
  let pairN = 0;
  function buildPairs() {
    const n = parts.n; cellStart.fill(0); pairN = 0;
    for (let i = 0; i < n; i++) { const c = clamp(Y[i] / HC | 0, 0, HY - 1) * HX + clamp(X[i] / HC | 0, 0, HX - 1); cellOf[i] = c; cellStart[c + 1]++; }
    for (let c = 0; c < HX * HY; c++) cellStart[c + 1] += cellStart[c];
    for (let i = n - 1; i >= 0; i--) sorted[--cellStart[cellOf[i] + 1]] = i;
    // cellStart[c + 1] is now the start of cell c, cellStart[c + 2] its end
    cellStart[HX * HY + 1] = n;
    for (let hy = 0; hy < HY; hy++) for (let hx = 0; hx < HX; hx++) {
      const c = hy * HX + hx, s0 = cellStart[c + 1], s1 = cellStart[c + 2]; if (s0 === s1) continue;
      for (let s = s0; s < s1; s++) {
        const i = sorted[s], x = X[i], y = Y[i], r = R[i] + 2;
        for (let q = s + 1; q < s1; q++) near(i, sorted[q], x, y, r);
        if (hx < HX - 1) scanCell(c + 1, i, x, y, r);
        if (hy < HY - 1) { if (hx) scanCell(c + HX - 1, i, x, y, r); scanCell(c + HX, i, x, y, r); if (hx < HX - 1) scanCell(c + HX + 1, i, x, y, r); }
      }
    }
  }
  function near(i, j, x, y, r) { const dx = X[j] - x, dy = Y[j] - y, s = r + R[j]; if (dx * dx + dy * dy < s * s && pairN < MAXPAIR) { pa[pairN] = i; pb[pairN++] = j; } }
  function scanCell(c, i, x, y, r) { for (let q = cellStart[c + 1], e = cellStart[c + 2]; q < e; q++) near(i, sorted[q], x, y, r); }

  // shift chunk i by (nx, ny) * pen and hold back its sliding by friction
  function contact(i, nx, ny, pen, mu) {
    X[i] += nx * pen; Y[i] += ny * pen;
    const dx = X[i] - PX[i], dy = Y[i] - PY[i], dn = dx * nx + dy * ny, tx = dx - nx * dn, ty = dy - ny * dn, tl = Math.sqrt(tx * tx + ty * ty), f = mu * pen + .012;
    if (tl > 1e-6) { const k = tl <= f ? 1 : f / tl; X[i] -= tx * k; Y[i] -= ty * k; }
  }
  function againstWorld(i) {
    const r = R[i] * .88;
    for (let pass = 0; pass < 2; pass++) {
      const x = X[i], y = Y[i];
      if (x < r) contact(i, 1, 0, r - x, .5); else if (x > W - r) contact(i, -1, 0, x - W + r, .5);
      if (y > H - r) { contact(i, 0, -1, y - H + r, .8); sup[i] = 1; }
      const ca = Math.max(0, (X[i] - r) / CELL | 0), cb = Math.min(GW - 1, (X[i] + r) / CELL | 0), ra = Math.max(0, (Y[i] - r) / CELL | 0), rb = Math.min(GH - 1, (Y[i] + r) / CELL | 0);
      const h0 = (ra >> 2) * HX, h1 = (rb >> 2) * HX, w0 = ca >> 2, w1 = cb >> 2;
      if (!(coarse[h0 + w0] | coarse[h0 + w1] | coarse[h1 + w0] | coarse[h1 + w1] | cubeCoarse[h0 + w0] | cubeCoarse[h0 + w1] | cubeCoarse[h1 + w0] | cubeCoarse[h1 + w1])) return;
      let best = r * r, bx = 0, by = 0, cube = 0, found = false; const cx = X[i], cy = Y[i];
      for (let gy = ra; gy <= rb; gy++) for (let gx = ca, k = gy * GW + ca; gx <= cb; gx++, k++) {
        if (cubeAt[k]) cube = cubeAt[k];
        if (!occ[k]) continue;
        const x0 = gx * CELL, y0 = gy * CELL, qx = cx < x0 ? x0 : cx > x0 + CELL ? x0 + CELL : cx, qy = cy < y0 ? y0 : cy > y0 + CELL ? y0 + CELL : cy, d2 = (cx - qx) * (cx - qx) + (cy - qy) * (cy - qy);
        if (d2 < best) { best = d2; bx = qx; by = qy; found = true; }
      }
      if (found) {
        if (best > 1e-6) { const d = Math.sqrt(best), nx = (cx - bx) / d, ny = (cy - by) / d; contact(i, nx, ny, r - d, .9); if (ny < -.3) sup[i] = 1; }
        else if (!escape(i)) { sup[i] = 2; return; }
      }
      if (cube) {
        const c = cube - 1, dx = X[i] - CX[c], dy = Y[i] - CY[c], ox = HALF + r - Math.abs(dx), oy = HALF + r - Math.abs(dy);
        if (ox > 0 && oy > 0) {
          if (dy < 0 && oy < ox + 4) { contact(i, 0, -1, Math.min(oy, 3), .9); if (cubes.sleep[c]) sup[i] = 1; }
          else { const s = dx < 0 ? -1 : 1; contact(i, s, 0, Math.min(ox, 3), .3); }
        }
      }
      if (!found) break;
    }
  }
  // centre is inside solid matter: slip to the nearest open side without gaining speed
  function escape(i) {
    const gx = X[i] / CELL | 0, gy = clamp(Y[i] / CELL | 0, 0, GH - 1); let best = 99, dx = 0, dy = 0;
    for (let q = 1; q < 7; q++) {
      if (gy - q < 0 || !occ[(gy - q) * GW + gx]) { const d = Y[i] - (gy - q + 1) * CELL; if (d < best) { best = d; dx = 0; dy = -d - .5; } }
      if (gx - q >= 0 && !occ[gy * GW + gx - q]) { const d = X[i] - (gx - q + 1) * CELL; if (d < best) { best = d; dx = -d - .5; dy = 0; } }
      if (gx + q < GW && !occ[gy * GW + gx + q]) { const d = (gx + q) * CELL - X[i]; if (d < best) { best = d; dx = d + .5; dy = 0; } }
      if (gy + q < GH && !occ[(gy + q) * GW + gx]) { const d = (gy + q) * CELL - Y[i]; if (d < best) { best = d; dx = 0; dy = d + .5; } }
      if (best < 99) break;
    }
    if (best === 99) return false;
    X[i] += dx; Y[i] += dy; PX[i] += dx; PY[i] += dy; return true;
  }

  function stepParts(dt) {
    let n = parts.n; if (!n) return;
    const SUB = 2, h = dt / SUB, iters = n > 2000 ? 1 : 2, near0 = parts.n > MAXP - 300, hvx = hero.vx, top = py - HH + HW, bot = py - HW;
    buildPairs(); sup.fill(0, 0, n);
    for (let s = 0; s < SUB; s++) {
      for (let i = 0; i < n; i++) {
        const x = X[i], y = Y[i], wet = y > water.y0 && y < water.y1 && x > water.x0 && x < water.x1;
        let vx = VX[i], vy = VY[i];
        if (wet) { vy += 380 * h; const k = 1 - 5 * h; vx *= k; vy *= k; } else vy += G_PART * h;
        const sp = vx * vx + vy * vy; if (sp > 810000) { const k = 900 / Math.sqrt(sp); vx *= k; vy *= k; }
        VX[i] = vx; VY[i] = vy; PX[i] = x; PY[i] = y;
        let nx = x + vx * h, ny = y + vy * h;
        if (sp > 230000) { const mx = (x + nx) / 2, my = (y + ny) / 2, gx = mx / CELL | 0, gy = my / CELL | 0; if (mx > 0 && gx < GW && my > 0 && gy < GH && occ[gy * GW + gx]) { nx = mx; ny = my; } }
        X[i] = nx; Y[i] = ny;
      }
      for (let it = 0; it < iters; it++) {
        for (let p = 0; p < pairN; p++) {
          const i = pa[p], j = pb[p], dx = X[j] - X[i], dy = Y[j] - Y[i], rr = (R[i] + R[j]) * .92, d2 = dx * dx + dy * dy;
          if (d2 >= rr * rr || d2 < 1e-9) continue;
          const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, pen = rr - d, c = Math.min(pen * .4, 1.2);
          X[i] -= nx * c; Y[i] -= ny * c; X[j] += nx * c; Y[j] += ny * c;
          // friction between the two: cancel part of the sideways slip of this substep
          const ex = (X[j] - PX[j]) - (X[i] - PX[i]), ey = (Y[j] - PY[j]) - (Y[i] - PY[i]), en = ex * nx + ey * ny, tx = ex - nx * en, ty = ey - ny * en, tl = Math.sqrt(tx * tx + ty * ty), f = .75 * pen + .01;
          if (tl > 1e-6) { const k = (tl <= f ? 1 : f / tl) * .5; X[i] += tx * k; Y[i] += ty * k; X[j] -= tx * k; Y[j] -= ty * k; }
        }
        for (let i = 0; i < n; i++) {
          if (ghost[i] <= 0 && Math.abs(X[i] - hero.x) < HW + RMAX) {                    // the hero is a soft capsule to them
            const qy = Y[i] < top ? top : Y[i] > bot ? bot : Y[i], dx = X[i] - hero.x, dy = Y[i] - qy, rr = HW + R[i] * .8, d2 = dx * dx + dy * dy;
            if (d2 < rr * rr) { const d = Math.sqrt(d2) || 1, c = Math.min(rr - d, 2.5); X[i] += (d2 ? dx / d : 1) * c + hvx * h * .25; Y[i] += dy / d * c; }
          }
          againstWorld(i);
        }
      }
      for (let i = 0; i < n; i++) {
        let vx = (X[i] - PX[i]) / h, vy = (Y[i] - PY[i]) / h;
        // contacts may turn or stop a chunk but hardly speed it up: no popping when crowded matter comes loose
        const a = Math.sqrt(VX[i] * VX[i] + VY[i] * VY[i]) + 30, b = Math.sqrt(vx * vx + vy * vy); if (b > a) { vx *= a / b; vy *= a / b; }
        VX[i] = vx; VY[i] = vy;
      }
    }
    // stickiness: touching chunks share their motion, so clay flies and lands in clumps
    for (let p = 0; p < pairN; p++) {
      const i = pa[p], j = pb[p], dx = X[j] - X[i], dy = Y[j] - Y[i], rr = R[i] + R[j] + .5; if (dx * dx + dy * dy > rr * rr) continue;
      const ax = (VX[j] - VX[i]) * .07, ay = (VY[j] - VY[i]) * .07; VX[i] += ax; VY[i] += ay; VX[j] -= ax; VY[j] -= ay;
    }
    if (cord) for (let i = 0; i < n; i++) {
      const dx = X[i] - bulb.x, dy = Y[i] - bulb.y, rr = bulb.radius + R[i], d2 = dx * dx + dy * dy;
      if (d2 < rr * rr && d2 > 0) { const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, vn = (VX[i] - cord.vx) * nx + (VY[i] - cord.vy) * ny; X[i] = bulb.x + nx * rr; Y[i] = bulb.y + ny * rr; if (vn < 0) { VX[i] -= vn * nx * 1.2; VY[i] -= vn * ny * 1.2; cord.vx += vn * nx * .05; cord.vy += vn * ny * .05; } }
    }
    // still and resting on something fixed: press it into the ground
    zone();
    raise();
    const need = near0 ? .12 : SETTLE_T, slow = near0 ? 30 : 14; let quota = 60;
    for (let i = n - 1; i >= 0; i--) {
      if (ghost[i] > 0) ghost[i] -= dt;
      const sp = Math.abs(VX[i]) + Math.abs(VY[i]);
      still[i] = sp < slow ? still[i] + dt : sp < 45 ? still[i] + dt * .3 : Math.max(0, still[i] - dt * 2);
      if (quota > 0 && (still[i] > need || sup[i] === 2)) { const dx = Math.abs(X[i] - hero.x), inside = dx < HW + R[i] * .4 && Y[i] > py - HH - R[i] * 1.3 && Y[i] < py + 1; if (!inside || sup[i] === 2) { if (sup[i]) { settle(i); quota--; } } else if (hero.onGround && under < 40) { under += VOL * R[i] * R[i]; kill(i); } }
    }
  }

  // ------------------------------------------------------------------ the hero
  /** buried in loose matter with no room on either side: the row over his head changes places with him */
  function surface(ca, cb) {
    if (pEat || boxFree(hero.x - HW - 4, py - HH, hero.x + HW - 4, py, -1) || boxFree(hero.x - HW + 4, py - HH, hero.x + HW + 4, py, -1)) return false;
    const r = Math.floor((py - HH - CELL + EPS) / CELL); if (r < 0) return false;
    for (let c = ca; c < cb; c++) { const i = r * GW + c; if (occ[i] && (!loose[i] || !clayAt(i))) return false; }
    for (let c = ca; c < cb; c++) { const i = r * GW + c; if (occ[i]) { under += amt[i] / 255; setAmt(i, 0); } }
    return heroFree(hero.x, py - CELL);
  }
  /** matter that piles up against his legs goes under his feet, a cell at a time, so he rises with a heap instead of
      ending up in a pit with walls he cannot walk out of */
  function raise() {
    if (under < 1 || !hero.onGround) return;
    const row = Math.round(py / CELL) - 1, ca = Math.max(0, Math.floor((hero.x - HW + EPS) / CELL)), cb = Math.min(GW, Math.ceil((hero.x + HW - EPS) / CELL));
    if (Math.abs(row * CELL + CELL - py) > .1 || under < cb - ca || !(heroFree(hero.x, py - CELL) || surface(ca, cb))) { if (under > 60) { owe(under, hero.x, py - 40, MAT.POO); under = 0; } return; }
    for (let c = ca; c < cb; c++) { const i = row * GW + c; under -= (255 - amt[i]) / 255; mat[i] = mat[i] || MAT.POO; cut[i] = 0; loose[i] = 1; setAmt(i, 255); }
    liftTo(py - CELL);
  }
  function liftTo(y) { lift += py - y; py = y; }  // move the feet at once, let the picture follow
  function unstick() {
    if (heroFree(hero.x, py)) return;
    for (let d = 1; d < 120; d++) {
      if (heroFree(hero.x, py - d)) { liftTo(py - d); return; }
      if (d < 70 && heroFree(hero.x - d, py)) { hero.x -= d; return; }
      if (d < 70 && heroFree(hero.x + d, py)) { hero.x += d; return; }
      if (d > 8 && heroFree(hero.x, py + d)) { py += d; return; }
    }
    respawn();
  }
  function respawn() { hero.x = bake.spawn.x; py = bake.spawn.y; lift = 0; hero.vx = hero.vy = 0; hero.onGround = false; for (let d = 0; d < 400 && !heroFree(hero.x, py); d += 4) py -= 4; }

  /** walking into a heap of settled poo: its top runs under his feet, so he climbs any heap he made without jumping */
  function wade(dir) {
    if (under > 20 || !scrape(hero.x, py - CELL, false)) return;
    const c = dir > 0 ? Math.floor((hero.x + HW + EPS) / CELL) : Math.ceil((hero.x - HW - EPS) / CELL) - 1; if (c < 0 || c >= GW) return;
    const low = Math.round(py / CELL) - 1; let r = Math.max(0, low - 60); if (occ[r * GW + c]) return;
    while (r < low && !occ[r * GW + c]) r++;      // the top of the heap in the column just ahead (it may have hollows)
    for (let k = 0; k < 3 && r < low; r++) { const i = r * GW + c; if (!occ[i]) continue; if (!loose[i] || !clayAt(i)) break; under += amt[i] / 255; setAmt(i, 0); k++; }
    if (under >= HERO.w / CELL + 1) scrape(hero.x, py - CELL, true);
    slump(c - 5, c + 6, low - 3, 57); raise();
  }
  /** could he stand at (x, y) if clay within 12 px of the top of his head gave way? carve = make it so */
  function scrape(x, y, carve) {
    const x0 = x - HW, x1 = x + HW, y0 = y - HH; if (x0 < 0 || x1 > W) return false;
    for (let i = 0; i < cubes.n; i++) if (CX[i] - HALF < x1 - EPS && CX[i] + HALF > x0 + EPS && CY[i] - HALF < y - EPS && CY[i] + HALF > y0 + EPS) return false;
    const ca = Math.floor((x0 + EPS) / CELL), cb = Math.min(GW, Math.ceil((x1 - EPS) / CELL)), ra = Math.max(0, Math.floor((y0 + EPS) / CELL)), rb = Math.min(GH, Math.ceil((y - EPS) / CELL));
    for (let r = ra; r < rb; r++) for (let c = ca; c < cb; c++) {
      const i = r * GW + c; if (!occ[i]) continue;
      if (solid[i] || (r + 1) * CELL > y0 + 12 + EPS) return false;
      if (carve) { owe(amt[i] / 255, x - hero.face * 8, y - 40, mat[i]); inFall[i] = 0; setAmt(i, 0); addCheck(c * CELL, r * CELL, c * CELL + CELL, r * CELL + CELL); }
    }
    return true;
  }
  function moveHeroX(d, mayStep) {
    blockCube = -1; let left = d;
    for (let k = 0; k < 4 && Math.abs(left) > 1e-6; k++) {
      const a = sweepX(hero.x - HW, py - HH, hero.x + HW, py, left, -1, false), h = hit;
      hero.x += a; left -= a; if (Math.abs(left) < 1e-6) return true;
      if (mayStep) {
        // step over a low bump: try the heights at which something could end
        let ok = false, s = 0;
        const reach = Math.sign(left) * Math.max(Math.abs(left), .05);
        if (h >= 0) s = py - (CY[h] - HALF); else s = py - CELL * Math.floor((py - EPS) / CELL);
        for (; s <= STEP + EPS; s += CELL) if (s > 0 && heroFree(hero.x, py - s) && heroFree(hero.x + reach, py - s)) { ok = true; break; }
        if (ok) { liftTo(py - s); hero.vx *= 1 - .012 * s; continue; }
        // only the crown of his head is in the way, and it is soft clay: he scrapes through, so any tunnel he dug
        // stays open to him even when crumbs have raised its floor a little
        if (hero.onGround) {
          for (s = 0; s <= STEP + EPS; s = s ? s + CELL : py - CELL * Math.floor((py - EPS) / CELL)) if (scrape(hero.x, py - s, false) && scrape(hero.x + reach, py - s, false)) { ok = true; break; }
          if (ok) { scrape(hero.x, py - s, true); scrape(hero.x + reach, py - s, true); if (s) liftTo(py - s); hero.vx *= .9; continue; }
        }
      }
      if (h >= 0) blockCube = h;
      return false;
    }
    return true;
  }

  function stepHero(dt, inp) {
    const ix = Math.sign(inp.x || 0), iy = Math.sign(inp.y || 0);
    if (inp.jump && !pJump) buffer = BUFFER; else buffer -= dt;
    if (ix) hero.face = ix;
    unstick(); zone();
    const wx = hero.x > water.x0 - 4 && hero.x < water.x1 + 4, depth = wx && py > water.y0 && py < water.y1 + 60 ? py - water.y0 : 0, wet = depth > 6;

    // run
    let top = wet ? (hero.onGround && depth < 30 ? 110 : 85) : RUN; if (inp.eat) top = Math.min(top, 130); if (spraying) top = Math.min(top, 120);
    const goal = ix * top;
    const rate = !hero.onGround && !swim ? (ix ? AIR : AIR * .55) : !ix ? DEC : hero.vx * ix < 0 ? TURN : ACC;
    hero.vx = toward(hero.vx, goal, rate * dt);

    // jump
    if (hero.onGround || swim) coyote = COYOTE; else coyote -= dt;
    let jumped = false;
    if (buffer > 0 && coyote > 0) { hero.vy = -(wet ? 530 : JUMP_V); buffer = coyote = 0; jumped = jumping = true; hero.onGround = false; swim = false; }
    if (jumping && (hero.vy >= 0)) jumping = false;

    // along x, with small bumps climbed on foot
    const before = hero.vx;
    if (hero.vx) {
      // while he eats his way forward he does not climb what the next bite will remove: tunnels stay level
      const ok = moveHeroX(hero.vx * dt, (hero.onGround || swim || hero.vy >= 0) && !(inp.eat && iy >= 0));
      if (!ok) {
        const c = blockCube, dir = Math.sign(before);
        if (c >= 0 && ix === dir && hero.onGround && c !== onCube && !loaded(c) && CY[c] + HALF > py - HH / 2) {
          pushT += dt;
          if (pushT > PUSH_WAIT) {
            wake(c); snap[c] = NaN; let m = moveCubeX(c, dir * PUSH_V * dt);
            if (!m && boxFree(CX[c] - HALF + dir * 2, CY[c] - HALF - CELL, CX[c] + HALF + dir * 2, CY[c] + HALF - CELL, c) && boxFree(CX[c] - HALF, CY[c] - HALF - CELL, CX[c] + HALF, CY[c] + HALF - CELL, c)) { CY[c] -= CELL; m = moveCubeX(c, dir * 2); }    // over a one-cell bump
            if (m) moveHeroX(m, false);
          }
        } else pushT = 0;
        if (c < 0 && ix === dir && hero.onGround && !inp.eat) wade(dir);
        hero.vx = 0;
      } else pushT = 0;
    } else pushT = 0;

    // along y
    const x0 = hero.x - HW, x1 = hero.x + HW;
    const floats = wet && !(iy > 0) && depth > 30 && !jumping, stand = hero.onGround && !jumped && !floats;
    let ground = false; swim = false; onCube = -1;
    if (stand) {                                  // stay glued to ground that drops away by a step or less
      const a = sweepY(x0, py - HH, x1, py, STEP + .5, -1, false), h = hit;
      if (a < STEP + .5) { if (a > 0) { py += a; lift -= a; } hero.vy = 0; ground = true; onCube = h >= 0 ? h : -1; }
    }
    if (!ground) {
      if (wet && !jumping) {
        const target = iy > 0 ? 400 : 27;
        hero.vy = clamp(hero.vy + ((target - depth) * 26 - hero.vy * 8) * dt, -170, 220); swim = depth < 60;
      } else {
        if (jumping) hero.vy += (inp.jump ? G_UP : G_CUT) * dt; else hero.vy += (G_FALL + (iy > 0 ? 1200 : 0)) * dt;
        hero.vy = Math.min(hero.vy, iy > 0 ? VMAX_FAST : VMAX);
      }
      const want = hero.vy * dt; let a = sweepY(x0, py - HH, x1, py, want, -1, false); const h = hit;
      if (want < 0 && a > want + 1e-6) {
        // head clips a corner: slide round it instead of stopping
        let slid = false;
        for (let d = 2; d <= 8 && !slid; d += 2) for (let s = -1; s <= 1; s += 2) if (heroFree(hero.x + s * d, py) && heroFree(hero.x + s * d, py + want)) { hero.x += s * d; a = want; slid = true; break; }
        if (!slid) { if (h >= 0 && !cubes.sleep[h]) { CVY[h] = Math.min(CVY[h], -260); } hero.vy = 0; jumping = false; }
      }
      py += a;
      if (want > 0 && a < want - 1e-6) { ground = true; swim = false; hero.vy = 0; onCube = h >= 0 ? h : -1; }
    }
    hero.onGround = ground;
    if (py > H + 60 || !(hero.x > -100 && hero.x < W + 100) || py !== py) respawn();
    lift *= Math.exp(-dt * 22); if (Math.abs(lift) < .05) lift = 0;
  }

  // ------------------------------------------------------------------ eating
  // signed distance to the bite: a fat capsule at the mouth, plus the gap between it and his body, so that a tunnel
  // eaten while walking is always tall enough and level enough to walk through
  function biteDist(x, y) {
    const b = bite, vx = b.x1 - b.x0, vy = b.y1 - b.y0, l = vx * vx + vy * vy, k = l ? clamp(((x - b.x0) * vx + (y - b.y0) * vy) / l, 0, 1) : 0;
    const c = Math.hypot(x - b.x0 - vx * k, y - b.y0 - vy * k) - BITE_R; if (!b.mode) return c;
    const qx = Math.max(b.rx0 - x, x - b.rx1), qy = Math.max(b.ry0 - y, y - b.ry1), q = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0);
    return Math.min(c, q);
  }
  function takeBite(ix, iy) {
    const f = hero.face, x = hero.x, b = bite; biteShow = .12;
    if (iy && !ix) { b.mode = 0; b.x0 = b.x1 = x + f * (iy > 0 ? 0 : 3); b.y0 = b.y1 = iy > 0 ? py + 10 : py - HH - 8; }
    else {
      const s = iy * STEP;                        // walking + up / down: the tunnel climbs or sinks one step per bite
      b.mode = 1; b.x0 = b.x1 = x + f * (HW + 8); b.y0 = py - 46 + s; b.y1 = py - 22 + s;
      b.rx0 = Math.min(x, b.x0); b.rx1 = Math.max(x, b.x0); b.ry0 = py - 66 + s; b.ry1 = py + s;
    }
    const x0 = Math.min(b.x0, b.mode ? b.rx0 : b.x0) - BITE_R - RIM, x1 = Math.max(b.x0, b.mode ? b.rx1 : b.x0) + BITE_R + RIM, y0 = Math.min(b.y0, b.y1) - BITE_R - RIM, y1 = Math.max(b.y0, b.y1) + BITE_R + RIM;
    const ca = Math.max(0, x0 / CELL | 0), cb = Math.min(GW, Math.ceil(x1 / CELL)), ra = Math.max(0, y0 / CELL | 0), rb = Math.min(GH, Math.ceil(y1 / CELL));
    let got1 = 0, got2 = 0;
    for (let gy = ra; gy < rb; gy++) for (let gx = ca; gx < cb; gx++) {
      const i = gy * GW + gx; if (!amt[i] || solid[i]) continue;
      const d = biteDist(gx * CELL + 2, gy * CELL + 2); if (d > RIM) continue;
      const keep = Math.min(amt[i], Math.round(clamp(d / CELL + .5, 0, 1) * 255)), gone = amt[i] - keep;
      if (gone) { if (mat[i] === MAT.POO) got2 += gone; else got1 += gone; if (!keep) inFall[i] = 0; setAmt(i, keep); }
      if (keep) { const c = Math.round(255 * clamp(1 - d / RIM, 0, 1)); if (c > cut[i]) { cut[i] = c; touch(gx, gy); } }
    }
    got1 /= 255; got2 /= 255;
    // loose chunks near the mouth go straight down
    for (let k = parts.n - 1; k >= 0; k--) if (ghost[k] <= 0 && biteDist(X[k], Y[k]) < 6) { const v = VOL * R[k] * R[k], back = swallow(v, parts.mat[k]); if (back <= 1e-6) kill(k); else if (back < v) R[k] = rOf(back); }
    // one cube: the nearest to the mouth, three bites each
    let c = -1, best = BITE_R - 3;
    for (let i = 0; i < cubes.n; i++) { const mx = b.x0, my = (b.y0 + b.y1) / 2, dx = Math.max(0, Math.abs(CX[i] - mx) - HALF), dy = Math.max(0, Math.abs(CY[i] - my) - HALF), d = Math.hypot(dx, dy) + Math.hypot(CX[i] - mx, CY[i] - my) * .05; if (d < best) { best = d; c = i; } }
    if (c >= 0) {
      cubes.rot[c] = (hp[c] & 1 ? 1 : -1) * .06;
      if (--hp[c] === 0) { const cx = CX[c], cy = CY[c]; removeCube(c); stampCubes(); const back = swallow(SLOT, MAT.POO); if (back > .5) crumble(back, MAT.POO, cx, cy, 14, 6); }
    }
    if (got1 + got2 > 0) {
      addCheck(x0 + RIM, y0 + RIM, x1 - RIM, y1 - RIM); wakeRect(x0 + RIM, y0 + RIM, x1 - RIM, y1 - RIM);
      const my = (b.y0 + b.y1) / 2;
      if (got1) { const back = swallow(got1 * .88, MAT.CLAY); crumble(got1 * .12 + back, MAT.CLAY, b.x0, my, 13, back ? 6 : 3); }
      if (got2) { const back = swallow(got2 * .88, MAT.POO); crumble(got2 * .12 + back, MAT.POO, b.x0, my, 13, back ? 6 : 3); }
    }
  }
  function crumble(v, m, x, y, spread, size) {
    while (v > 0) {
      let q = Math.min(v, size * (.6 + rnd() * .7)); if (v - q < .8) q = v;
      v -= q; if (q < .3) { owe(q, x, y, m); continue; }
      const a = rnd() * 6.283, d = spread * Math.sqrt(rnd()); let cx = x + Math.cos(a) * d, cy = y + Math.sin(a) * d;
      if (!freeAt(cx, cy)) { cx = hero.x + (rnd() - .5) * 16; cy = py - 26 - rnd() * 16; }
      spawn(cx, cy, -hero.face * (30 + rnd() * 190), -60 - rnd() * 230, q, m, .25);
    }
  }

  // ------------------------------------------------------------------ pooping
  function poop(ix, iy) {
    if (!gutN || cubes.n >= MAXC || poopWait > 0) return;
    if (iy < 0) {                                 // lob: from in front of him, or from above his head if there is no room
      const f = hero.face;
      for (let k = 0; k < 3; k++) {
        const cx = k < 2 ? hero.x + f * (HW + HALF + 1) : hero.x, cy = k === 0 ? py - HALF - 8 : k === 1 ? py - HH + 4 : py - HH - HALF - 1;
        if (!boxFree(cx - HALF, cy - HALF, cx + HALF, cy + HALF, -1)) continue;
        popGut(); addCube(cx, cy, f * 230 + hero.vx * .5, -470, false); squat = .25; poopWait = .16; return;
      }
      return;
    }
    // room below his feet for a whole cube? then it simply drops
    const drop = hero.onGround ? 0 : sweepY(hero.x - HALF + 5, py - 1, hero.x + HALF - 5, py, CUBE + 1, -1, false);
    if (drop >= CUBE) {
      for (let q = 0; q <= 12; q += 3) for (let s = -1; s <= 1; s += 2) {
        const cx = hero.x + q * s;
        if (boxFree(cx - HALF, py, cx + HALF, py + CUBE, -1)) { popGut(); addCube(cx, py + HALF, hero.vx * .3, Math.max(hero.vy, 0) + 170, false); hero.vy = Math.min(hero.vy, 40); squat = .25; poopWait = .16; return; }
      }
      return;
    }
    // otherwise it stands on the ground and he stands on it. Lined up with the cube below whenever there is one.
    const feet = py + drop; support(hero.x, feet, -1);
    let base = -1, bd = 34;
    for (let j = 0; j < cubes.n; j++) if (Math.abs(CY[j] - HALF - feet) < .1) { const d = Math.abs(CX[j] - hero.x); if (d < bd) { bd = d; base = j; } }
    const want = base >= 0 ? CX[base] : supHi > supLo ? clamp(hero.x, supLo + 2, supHi - 2) : hero.x;
    for (let up = 0; up <= STEP; up += CELL) for (let q = 0; q <= 14; q += 2) for (let s = -1; s <= 1; s += 2) {
      const cx = want + q * s, bottom = feet - up;
      if (Math.abs(cx - hero.x) > HW + HALF - 4) continue;
      if (!boxFree(cx - HALF, bottom - CUBE, cx + HALF, bottom, -1) || !heroFree(hero.x, bottom - CUBE) || !heroFree(hero.x, Math.min(py, bottom - CUBE / 2))) continue;
      // raised onto a bump: only where the bump really carries the middle of the cube
      const firm = support(cx, bottom, -1) && cx >= supLo && cx <= supHi;
      if (!firm) continue;
      const i = addCube(cx, bottom - HALF, 0, 0, supCube < 0 || !!cubes.sleep[supCube]); if (i < 0) return;
      popGut(); liftTo(bottom - CUBE); hero.vy = 0; hero.onGround = true; onCube = i; jumping = false; squat = .25; poopWait = .16; cubes.rot[i] = 0;
      return;
    }
  }

  function spray(dt, ix, iy) {
    if (parts.n > MAXP - 60) return false;
    if (sprayLeft <= 0) { if (!popGut()) return false; sprayLeft = SLOT; }
    const f = hero.face, up = iy < 0, dn = iy > 0, v = Math.min(sprayLeft, 6.25 * (.72 + rnd() * .56)); sprayLeft -= v; if (sprayLeft < 1.5) { owe(sprayLeft, hero.x, py - 20, MAT.POO); sprayLeft = 0; }
    let ax = f, ay = -.2;
    if (up) { ax = ix ? f * .72 : f * .12; ay = ix ? -.72 : -1; } else if (dn) { ax = ix || hero.onGround ? f * .75 : f * .1; ay = ix || hero.onGround ? .5 : 1; }
    let ox = hero.x + ax * (HW + 6), oy = py - 22 + ay * 20; if (!freeAt(ox, oy)) { ox = hero.x; oy = py - 22; }
    const sp = 500 + rnd() * 90, j = (rnd() - .5) * .16;
    spawn(ox, oy, (ax - ay * j) * sp + hero.vx * .4, (ay + ax * j) * sp, v, MAT.POO, .12);
    // recoil (on the ground never far, and never off an edge)
    if (!up) { if (hero.onGround) { const d = -ax * 14 * dt; if (sweepY(hero.x + d - 3, py - 4, hero.x + d + 3, py, 10, -1, false) < 10) moveHeroX(d, false); } else hero.vx -= ax * 420 * dt; }
    if (dn && !hero.onGround) hero.vy -= 1500 * dt;
    return true;
  }

  // ------------------------------------------------------------------ the bulb: a weight on a cord
  function stepBulb(dt) {
    if (!cord) return;
    const c = cord, b = bulb, ox = b.x, oy = b.y;
    if (ptr.drag) { b.x += (ptr.x - b.x) * .4; b.y += (ptr.y - b.y) * .4; }
    else { c.vy += 900 * dt; c.vx += Math.sin(t * 2.1) * 14 * dt + Math.sin(t * .83 + 1) * 8 * dt; const k = 1 - .75 * dt; c.vx *= k; c.vy *= k; b.x += c.vx * dt; b.y += c.vy * dt; }
    const dx = b.x - c.x, dy = b.y - c.y, d = Math.hypot(dx, dy);
    if (d > c.L || (!ptr.drag && d > c.L - 1)) { const k = c.L / d; b.x = c.x + dx * k; b.y = c.y + dy * k; }
    b.x = clamp(b.x, b.radius, W - b.radius);
    c.vx = clamp((b.x - ox) / dt, -900, 900); c.vy = clamp((b.y - oy) / dt, -900, 900);
  }

  // ------------------------------------------------------------------ one step
  function step(dt, input) {
    const T0 = performance.now();
    const inp = input || {}, ix = Math.sign(inp.x || 0), iy = Math.sign(inp.y || 0);
    t += dt; hero.t = t;
    if (hero.y !== shownY) { py = hero.y; lift = 0; hero.onGround = false; }       // moved from outside
    stepCubes(dt);
    stepHero(dt, inp); zone();
    squat -= dt; biteT -= dt; biteShow -= dt; poopWait -= dt;
    if (cubes.n || cubeStamped) { stampCubes(); cubeStamped = cubes.n > 0; }
    if (inp.poop && !pPoop) { poop(ix, iy); if (cubes.n) { stampCubes(); cubeStamped = true; } }
    if (inp.eat && biteT <= (pEat ? 0 : .08)) { takeBite(ix, iy); biteT = BITE_DT; }
    spraying = !!inp.spray && spray(dt, ix, iy);
    pJump = !!inp.jump; pPoop = !!inp.poop; pEat = !!inp.eat;
    if (chkN || fallN || debtV > 3) checkSupport();
    stepParts(dt);
    const col = hero.x / CELL | 0; if (col !== slumpCol && hero.onGround) { slumpCol = col; const g = (py / CELL | 0) - 3; slump(hc0 - 5, hc0 + 1, g, 24); slump(hc1 - 1, hc1 + 5, g, 24); }     // walls of loose matter he leaves behind fall in
    stepBulb(dt);
    hero.y = shownY = py + lift;
    const moving = Math.abs(hero.vx) > 20;
    hero.pose = squat > 0 ? 'squat' : inp.eat ? 'eat' : !hero.onGround && !swim ? 'jump' : moving ? 'run' : 'stand';
    hero.frame = hero.pose === 'run' ? 'kengo.run' + ((t * 10 | 0) & 1) : hero.pose === 'eat' && biteT < .07 ? (moving ? 'kengo.run' + ((t * 10 | 0) & 1) : 'kengo.stand') : 'kengo.' + hero.pose;
    if (changed) { grid.version++; changed = false; }
    stats.live = parts.n; stats.simMs = performance.now() - T0;
  }
  let cubeStamped = false, slumpCol = -1;

  function pointer(x, y, down) {
    if (down && !ptr.down && bulb && Math.hypot(x - bulb.x, y - bulb.y) < 60) ptr.drag = true;
    if (!down) ptr.drag = false;
    ptr.x = x; ptr.y = y; ptr.down = down;
  }

  // ------------------------------------------------------------------ flat picture of everything
  function debugDraw(ctx) {
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#e9e4da'; ctx.fillRect(0, 0, W, H);
    if (water.y0 < H) { ctx.fillStyle = 'rgba(40,140,170,.45)'; ctx.fillRect(water.x0, water.y0, water.x1 - water.x0, water.y1 - water.y0); }
    for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
      const i = gy * GW + gx;
      if (solid[i]) ctx.fillStyle = '#8d8778';
      else if (amt[i]) { const k = cut[i] / 255, p = mat[i] === MAT.POO, a = amt[i] >= FULL ? 1 : .35; ctx.fillStyle = p ? `rgba(${94 + 70 * k | 0},${54 + 50 * k | 0},${31 + 20 * k | 0},${a})` : `rgba(${110 + 130 * k | 0},${50 + 140 * k | 0},${122 + 60 * k | 0},${a})`; }
      else continue;
      ctx.fillRect(gx * CELL, gy * CELL, CELL, CELL);
    }
    for (let i = 0; i < parts.n; i++) { ctx.fillStyle = parts.mat[i] === MAT.POO ? '#a8662c' : '#d05ad0'; ctx.beginPath(); ctx.arc(X[i], Y[i], R[i], 0, 6.283); ctx.fill(); }
    ctx.lineWidth = 2; ctx.font = '12px sans-serif';
    for (let i = 0; i < cubes.n; i++) { ctx.save(); ctx.translate(CX[i], CY[i]); ctx.rotate(cubes.rot[i]); ctx.fillStyle = cubes.sleep[i] ? '#6b4226' : '#c98232'; ctx.strokeStyle = '#2a1608'; ctx.fillRect(-HALF, -HALF, CUBE, CUBE); ctx.strokeRect(-HALF + 1, -HALF + 1, CUBE - 2, CUBE - 2); ctx.fillStyle = '#fff'; ctx.fillText(hp[i] < 3 ? 'bites ' + hp[i] : '', -16, 4); ctx.restore(); }
    ctx.fillStyle = hero.onGround ? '#10a0a0' : '#20c8e0'; ctx.fillRect(hero.x - HW, hero.y - HH, HERO.w, HH);
    ctx.fillStyle = '#ff3d90'; ctx.beginPath(); ctx.moveTo(hero.x + hero.face * 22, hero.y - 34); ctx.lineTo(hero.x + hero.face * 8, hero.y - 42); ctx.lineTo(hero.x + hero.face * 8, hero.y - 26); ctx.fill();
    ctx.fillStyle = '#111'; ctx.fillText(hero.pose, hero.x - 14, hero.y - HH - 6);
    if (biteShow > 0) { ctx.strokeStyle = '#e02020'; ctx.beginPath(); ctx.arc(bite.x0, bite.y0, BITE_R, 0, 6.283); ctx.moveTo(bite.x1 + BITE_R, bite.y1); ctx.arc(bite.x1, bite.y1, BITE_R, 0, 6.283); ctx.stroke(); }
    if (cord) { ctx.strokeStyle = '#333'; ctx.beginPath(); ctx.moveTo(cord.x, cord.y); ctx.lineTo(bulb.x, bulb.y); ctx.stroke(); }
    for (const l of lights) { ctx.fillStyle = '#ffd040'; ctx.strokeStyle = '#b08000'; ctx.beginPath(); ctx.arc(l.x, l.y, l.radius, 0, 6.283); ctx.fill(); ctx.stroke(); }
    for (let k = 0; k < GUT; k++) { ctx.fillStyle = hero.gut[k] === MAT.CLAY ? '#6e3278' : hero.gut[k] === MAT.POO ? '#5e361f' : '#fff'; ctx.strokeStyle = '#333'; ctx.fillRect(16 + k * 24, 16, 20, 20); ctx.strokeRect(16 + k * 24, 16, 20, 20); }
    ctx.restore();
  }

  // for tests: total matter in cells, the true feet height, and whether the hero overlaps anything
  const debug = {
    matter() { let g = 0; for (let i = 0; i < N; i++) g += amt[i]; let p = 0; for (let i = 0; i < parts.n; i++) p += VOL * R[i] * R[i]; return g / 255 + p + gutN * SLOT + acc + cubes.n * SLOT + sprayLeft + debtV + under; },
    get feet() { return py; }, free: () => heroFree(hero.x, py), get falling() { return fallN; }, get under() { return under; }, loose, get pairs() { return pairN; }, spawn, occ,
    setGut(n) { gutN = clamp(n, 0, GUT); hero.gut.fill(0); hero.gut.fill(MAT.CLAY, 0, gutN); },
  };
  return { grid, parts, cubes, hero, lights, stats, step, pointer, debugDraw, debug };
}
