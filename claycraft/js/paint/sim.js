// Paint simulation: lays blobs and lets them run. Pure (no DOM, no store), deterministic, fixed substeps.
// Blobs live in the sets of core/particles.js, in the item's local space. All distances and speeds below are
// canvas pixels unless a name ends in L (local). A blob that runs shrinks with the distance it covers and leaves
// trail marks behind; `life` is the time it has left, and when that is over it never moves again.
// A set never fills up: past its limit the oldest set blobs are folded into set.baked (core/field.js), a slice at a time.
import { growPaint, bakeBlobs, F32_FIELDS, U8_FIELDS } from '../core/particles.js';
import { newField, cloneField, writeTile, fieldKey, fieldSample, fieldEmpty, fieldBounds, eraseField, pruneField, chooseRes, REACH as KERNEL } from '../core/field.js';
import { DEFAULT_VARY, DEFAULT_VARY_START, DEFAULT_PRESSURE, DEFAULT_LAY, DEFAULT_SPLAT } from '../core/doc.js';

export const DT = 1 / 120;

// ---- how the drip settings act ----
const REACH = 34;          // a blob loses 1 px of radius per REACH * length px it runs
const PACE = 27;           // running speed = PACE * speed * sqrt(r) px/s, times how freely it runs
const HOLD = 4;            // drive a blob needs before it lets go at runny 0
const KEEP = 0.12;         // once running, this share of that is enough to keep going
const AGAIN = 0.3;         // and this share is enough for rewetted paint: what ran easily is already gone
const PICKUP = 0.14;       // seconds to reach running speed
const EASE = 0.2;          // the last fifth of its time a blob slows to rest
const LANE = 1.55;         // distance between streams, in brush diameters
const PULL = 2.4;          // how fast streams gather, per lane width run
const END = 0.1;           // a run is over when its blob is this small, in brush diameters

// ---- spare flag bits (bits 0 and 1 are documented in core/particles.js) ----
export const TRAIL = 1, SPLASH = 2;
// bits 2..4: size class of the brush that laid it (sets the spacing of streams, survives undo and saving)
// bits 5..7: 0 = laid paint, 1..6 = rewetted (which window it eases over), 7 = droplet still in the air
const AIR = 7, WINDOWS = [0, 0.05, 0.1, 0.2, 0.4, 0.8, 1.6];
const sizeClass = dL => Math.max(0, Math.min(7, Math.round(Math.log2(Math.max(dL, 1) / 4))));
const DIAM = Float64Array.from({ length: 8 }, (_, k) => 4 * 2 ** k);

const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;

/** Small seeded generator (mulberry32). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash3 = (a, b, c) => { let h = Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca6b) ^ Math.imul(c | 0, 0xc2b2ae35); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); return (h ^ (h >>> 13)) | 0; };

// The surface is not even: some lanes are slicker than others. One long irregular row of lanes, repeated:
// for each position the way to the nearest lane centre how freely paint runs there (about 1 on average)
// and how far (some streams get much further than others).
const LANES = 64, FINE = 64, LMASK = LANES * FINE - 1;
const laneOff = new Float32Array(LANES * FINE), laneGain = new Float32Array(LANES * FINE), laneFar = new Float32Array(LANES * FINE);
{
  const r = rng(20177), at = [], pow = [];
  for (let k = 0; k < LANES; k++) { at.push(k + 0.5 + (r() - 0.5) * 0.75); pow.push(r()); }
  for (let i = 0; i < LANES * FINE; i++) {
    const u = (i + 0.5) / FINE; let best = 9, bk = 0;
    for (let k = -1; k <= LANES; k++) { const j = (k + LANES) % LANES, c = at[j] + (k < 0 ? -LANES : k >= LANES ? LANES : 0), d = u - c; if (Math.abs(d) < Math.abs(best)) { best = d; bk = j; } }
    laneOff[i] = best; laneGain[i] = 0.12 + (0.35 + 1.75 * pow[bk]) * 1.7 * Math.exp(-(best * best) / 0.05); laneFar[i] = 0.45 + 1.5 * pow[bk] * pow[bk];
  }
}

/** The numbers of an item's transform and drip settings the inner loop needs. */
function frameOf(item) {
  const d = item.drip, a = item.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), g = d.angle * Math.PI / 180, gx = Math.cos(g), gy = Math.sin(g), k = item.scale;
  return {
    k, d,
    ax: gx * c + gy * s, ay: -gx * s + gy * c,                             // unit vector "along the run", in local axes
    // canvas position along and across the run = linear in local x, y
    lx: (gx * c + gy * s) * k, ly: (-gx * s + gy * c) * k, l0: item.x * gx + item.y * gy,
    cx: (gy * c - gx * s) * k, cy: (-gy * s - gx * c) * k, c0: item.x * gy - item.y * gx,
  };
}

const GRID = 1 << 14, grid = new Float32Array(GRID);
const MARKS = 1 << 16, MOST_MARKS = 1 << 21;   // the table of trail marks starts with this many places and doubles up to that many

export function createState() {
  return { set: null, version: -1, wet: new Int32Array(1024), thick: new Float32Array(1024), nw: 0, tick: 0, dirty: true, fresh: true, marks: new Int32Array(MARKS), nm: 0, time: 0, moved: false, owe: false };
}

/** Look at the set again after someone else changed it. Returns the number of wet blobs. */
export function attach(st, set, item) {
  if (st.set !== set || st.version !== set.version) { st.set = set; st.version = set.version; st.time = item.drip.time; st.owe = false; scan(st); readMarks(st); }
  return st.nw;
}
function scan(st) {
  const s = st.set; let m = 0;
  for (let i = 0; i < s.n; i++) if (s.life[i] > 0) { if (m === st.wet.length) { const w = new Int32Array(m * 2); w.set(st.wet); st.wet = w; st.thick = new Float32Array(m * 2); } st.wet[m++] = i; }
  st.nw = m; st.dirty = false; st.fresh = true;
}
/** Bring the list of wet blobs up to date after blobs were laid or removed. */
export function tidy(st) { if (st.dirty) scan(st); }

// A stream is many blobs one behind the other; each would leave its own copy of the same trail. One mark per
// small cell, size and colour is enough, and none where a bigger one already lies.
const octave = r => Math.floor(Math.log2(Math.max(r, 1e-3)));
const markKey = (s, i, o) => {
  const q = 1 / (0.7 * 2 ** o);
  return hash3(Math.floor(s.x[i] * q) + (o << 20), Math.floor(s.y[i] * q), (s.cr[i] >> 3) << 10 | (s.cg[i] >> 3) << 5 | s.cb[i] >> 3) || 1;
};
const hasMark = (st, key) => { const t = st.marks, top = t.length - 1; let h = key & top; while (t[h] !== 0) { if (t[h] === key) return true; h = (h + 1) & top; } return false; };
function putMark(t, key) { const top = t.length - 1; let h = key & top; while (t[h] !== 0) h = (h + 1) & top; t[h] = key; }
/** Books a mark of radius r at blob i. False = there is enough paint there already. */
function addMark(st, i, r) {
  const s = st.set, o = octave(r), key = markKey(s, i, o); if (hasMark(st, key) || hasMark(st, markKey(s, i, o + 1))) return false;
  if (st.nm > st.marks.length * 0.6) {   // a full table would let every blob of a stream leave its own copy
    const old = st.marks; st.nm = 0;
    if (old.length < MOST_MARKS) { st.marks = new Int32Array(old.length * 2); for (const m of old) if (m !== 0) { putMark(st.marks, m); st.nm++; } } else old.fill(0);
  }
  putMark(st.marks, key); st.nm++; return true;
}
function readMarks(st) { const s = st.set; st.marks.fill(0); st.nm = 0; for (let i = 0; i < s.n; i++) if (s.flag[i] & TRAIL) addMark(st, i, s.r[i]); }

/** How thick the listed blobs lie: their area over the area they share, smoothed. About 1 in a normal stroke. */
function thickness(s, list, m, out) {
  const { x, y, r, flag } = s; grid.fill(0);
  for (let pass = 0; pass < 2; pass++) for (let k = 0; k < m; k++) {
    const i = list[k], o = (flag[i] >> 2) & 7, q = 2 / DIAM[o], u = x[i] * q - 0.5, v = y[i] * q - 0.5, iu = Math.floor(u), iv = Math.floor(v), fu = u - iu, fv = v - iv;
    const a = hash3(iu, iv, o) & (GRID - 1), b = hash3(iu + 1, iv, o) & (GRID - 1), c = hash3(iu, iv + 1, o) & (GRID - 1), d = hash3(iu + 1, iv + 1, o) & (GRID - 1);
    const wa = (1 - fu) * (1 - fv), wb = fu * (1 - fv), wc = (1 - fu) * fv, wd = fu * fv;
    if (!pass) { const w = 3.1416 * r[i] * r[i] * q * q * 0.36; grid[a] += w * wa; grid[b] += w * wb; grid[c] += w * wc; grid[d] += w * wd; }
    else out[k] = grid[a] * wa + grid[b] * wb + grid[c] * wc + grid[d] * wd;
  }
}

function compact(s, kill) {
  let m = 0; const all = [...F32_FIELDS, ...U8_FIELDS].map(k => s[k]);
  for (let i = 0; i < s.n; i++) if (!kill[i]) { if (m !== i) for (const a of all) a[m] = a[i]; m++; }
  s.n = m;
}

// ---- baking ----
// A bake starts when a set holds more than its limit and goes on down to BAKE_TO of it, so that it is not needed again at once.
const BAKE_TO = 0.75, FREEZE_TO = 0.95;
const KEYS = [...F32_FIELDS, ...U8_FIELDS];
const FIXED = 3, PER_BLOB = 60;   // what going through one blob of the set, and baking one, cost besides the kernel, in texels
let perTexel = 1e-5, perRest = 5e-6;   // ms on this machine for a texel, and for each blob of the set to close the gap; corrected by every slice
export const bakeClock = { ms: 0, end: -1e9 };   // how long the last slice took, and when it was over

/** Does this set still have blobs to bake? */
export function owes(st, limit) {
  tidy(st); const n = st.set.n;
  if (n > limit) st.owe = true; else if (st.owe && (n <= limit * BAKE_TO || n === st.nw)) st.owe = false;
  return st.owe;
}
/** Bake what is owed for at most about `ms` milliseconds. Returns how many blobs were baked. */
export function bakeSlice(st, limit, ms) {
  if (!owes(st, limit)) return 0;
  const s = st.set, t0 = performance.now(), aim = Math.floor(limit * BAKE_TO); let left = ms, done = 0;
  // Nearly everything wet: the oldest wet blobs set where they are. No more of them than it takes, since that stops their run.
  const short = s.n - Math.floor(limit * FREEZE_TO) - (s.n - st.nw);
  if (s.n > limit && short > 0) { for (let k = 0; k < short; k++) { const i = st.wet[k]; s.life[i] = 0; s.vx[i] = s.vy[i] = 0; } scan(st); }
  if (!s.baked) s.baked = newField(chooseRes(s));
  while (owes(st, limit)) {
    // As many of the oldest set blobs as fit in the time, by what their kernels cost; at least one, whatever it costs.
    const res = s.baked.res * KERNEL, most = s.n - aim; let cost = 0, m = 0, i = 0; const rest = s.n * perRest, room = (rest < ms * 0.05 ? Math.min(ms * 0.25, left) : Math.max(left * 0.85 - rest, ms * 0.4)) / perTexel;   // a small set: in several goes, looking at the clock in between
    for (; i < s.n && m < most; i++) {
      cost += FIXED; if (s.life[i] > 0) continue; const R = s.r[i] * res, c = PER_BLOB + 3.1416 * R * R;
      if (m && cost + c > room) break; cost += c; m++;
    }
    // bakeBlobs sees only the part it works on; the rest moves down in one block, so a slice of a big set costs little more than it bakes
    const head = { n: i, baked: s.baked }, all = s.n; for (const key of KEYS) head[key] = s[key].subarray(0, i);
    const t1 = performance.now(), n = bakeBlobs(head, m), t2 = performance.now(); if (!n) { st.owe = false; break; }
    for (const key of KEYS) s[key].copyWithin(head.n, i, all); s.n -= n; done += n; if (st.nw) scan(st); else st.fresh = true;
    const t3 = performance.now(); left = ms - (t3 - t0);
    perTexel = clamp((t2 - t1) / cost, perTexel * 0.6, perTexel * 1.6); perRest = clamp((t3 - t2) / all, perRest * 0.6, perRest * 1.6);
    if (left < ms * (rest < ms * 0.05 ? 0.2 : 0.4)) break;
  }
  // The table of trail marks stays as it is: it knows marks by place, not by index, and baked marks still lie there. Forgetting
  // them would let every stream leave its trail once more after each bake, which has to be baked again, and so on.
  if (done) st.moved = true;
  bakeClock.end = performance.now(); bakeClock.ms = bakeClock.end - t0; return done;
}
/** Bake every set blob now. Returns how many. */
export function bakeAll(st) {
  tidy(st); const n = bakeBlobs(st.set); if (n) { st.owe = false; st.moved = true; scan(st); } return n;
}

/** Everything wet in this set sets now. */
export function setAll(st) { const s = st.set; for (let k = 0; k < st.nw; k++) { const i = st.wet[k]; s.life[i] = 0; s.vx[i] = s.vy[i] = 0; } const n = st.nw; st.nw = 0; return n; }

/** Follow a change of the item's settings: paint already on the canvas obeys the new time as if it had been laid with it. */
export function follow(st, item) {
  const s = st.set, d = item.drip, off = !d.on, by = d.time - st.time; st.time = d.time;
  if (!off && by === 0) return;
  let m = 0;
  for (let k = 0; k < st.nw; k++) {
    const i = st.wet[k];
    if (s.flag[i] >> 5 !== AIR) { const L = off ? 0 : s.life[i] + by; s.life[i] = L > 0 ? L : 0; if (L <= 0) { s.vx[i] = s.vy[i] = 0; continue; } }
    st.wet[m++] = i;
  }
  if (m !== st.nw) st.moved = st.fresh = true; st.nw = m;
}

/** One substep of everything wet in one set. f = frameOf(item). */
export function substep(st, f) {
  const s = st.set; tidy(st); if (!st.nw) return;
  if (st.fresh) { st.fresh = false; st.tick = 0; }
  if ((st.tick & 3) === 0) thickness(s, st.wet, st.nw, st.thick);
  st.tick++; st.moved = true;
  const d = f.d, k1 = 1 / f.k, still = d.length <= 0 || d.speed <= 0;
  const win = d.time * EASE, thr = HOLD * Math.pow(1 - d.runny, 1.75), pick = 1 - Math.exp(-DT / PICKUP), air = Math.exp(-DT / 0.1);
  const wear = still ? 0 : 1 / (REACH * d.length), pace = PACE * d.speed, F = d.fingers, markR = d.trail > 0 ? 0.24 + 0.62 * d.trail : 0;
  const { wet, thick } = st; let { x, y, r, vx, vy, life, seed, run, flag } = s, m = 0;
  for (let q = 0, nw = st.nw; q < nw; q++) {
    const i = wet[q], fl = flag[i], cls = fl >> 5; let L = life[i] - DT;
    if (cls === AIR) {
      x[i] += vx[i] * DT; y[i] += vy[i] * DT; vx[i] *= air; vy[i] *= air;
      if (L <= DT * 0.5) { flag[i] = fl & 31; vx[i] = vy[i] = 0; L = d.on ? d.time : 0; }   // landed: from now on it is ordinary paint
      life[i] = L; if (L > 0) { wet[m] = i; thick[m++] = thick[q]; } continue;
    }
    if (L <= DT * 0.5) { life[i] = 0; vx[i] = vy[i] = 0; continue; }
    life[i] = L;
    const D = DIAM[(fl >> 2) & 7] * f.k, lane = D * LANE, X = x[i], Y = y[i];
    const al = (X * f.lx + Y * f.ly + f.l0) / lane, ac = (X * f.cx + Y * f.cy + f.c0) / lane;
    const li = Math.floor((ac + 0.09 * Math.sin(al * 2.1 + ac * 0.7)) * FINE) & LMASK;
    const th = thick[q], free = 1 + F * (laneGain[li] - 1), drive = free * (0.25 + 0.75 * th) * (0.85 + 0.3 * seed[i]);
    let v = vx[i] || vy[i] ? (vx[i] * f.ax + vy[i] * f.ay) * f.k : 0;
    const go = still ? 0 : clamp((drive - thr * (v > 1 ? KEEP : cls ? AGAIN : 1)) * 2, 0, 1);
    const rc = r[i] * f.k;
    v += (pace * Math.sqrt(rc) * go * (0.4 + 0.45 * Math.min(free, 2.5) + 0.15 * Math.min(th, 3)) - v) * pick;
    if (v > 0.05) {
      const w = cls ? WINDOWS[cls] : win; let e = 1; if (L < w) { e = L / w; e = e * e * (3 - 2 * e); }
      const dist = v * e * DT, off = laneOff[li], side = clamp(-off * clamp(1.6 - 2 * Math.abs(off), 0.25, 1) * F * PULL, -0.7, 0.7) * dist * k1, go1 = dist * k1;
      x[i] = X + f.ax * go1 + f.ay * side; y[i] = Y + f.ay * go1 - f.ax * side;
      vx[i] = f.ax * v * k1; vy[i] = f.ay * v * k1;
      r[i] -= dist * wear * k1 / (1 + F * (laneFar[li] - 1)); run[i] += go1;
      if (markR && run[i] >= r[i] * 0.3) {
        run[i] = 0; const mr = r[i] * markR * (0.92 + 0.16 * seed[i]);
        if (addMark(st, i, mr)) {
          if (s.n === s.cap) { growPaint(s, 1); ({ x, y, r, vx, vy, life, seed, run, flag } = s); }
          const j = s.n++; x[j] = X; y[j] = Y; r[j] = mr; vx[j] = vy[j] = life[j] = run[j] = 0; seed[j] = seed[i]; s.cr[j] = s.cr[i]; s.cg[j] = s.cg[i]; s.cb[j] = s.cb[i]; flag[j] = (fl & 28) | TRAIL;
        }
      }
      if (r[i] * f.k < D * END) { life[i] = 0; vx[i] = vy[i] = 0; continue; }
    } else vx[i] = vy[i] = 0;
    wet[m] = i; thick[m++] = th;
  }
  st.nw = m;
}
export { frameOf };

/** Make paint run again. Returns how many blobs. fraction: this share of the blobs, the thickest places first. */
export function rewet(st, seconds, fraction = 1) {
  const s = st.set, n = s.n; if (!n || !(seconds > 0) || !(fraction > 0)) return 0;
  const all = new Int32Array(n), t = new Float32Array(n); for (let i = 0; i < n; i++) all[i] = i;
  let list = all;
  if (fraction < 1) { thickness(s, all, n, t); for (let i = 0; i < n; i++) t[i] *= s.flag[i] & TRAIL ? 0.5 : 1; list = Array.from(all).sort((a, b) => t[b] - t[a] || a - b).slice(0, Math.ceil(n * fraction)); }
  let c = 1; while (c < 6 && WINDOWS[c + 1] <= seconds * EASE * 1.001) c++;
  for (const i of list) { s.life[i] = seconds; s.vx[i] = s.vy[i] = 0; s.run[i] = 1e3; s.flag[i] = (s.flag[i] & 30) | c << 5; }
  scan(st); readMarks(st); return list.length;
}

// ---- strokes ----
const amount = (a, or) => isFinite(a) ? clamp(+a, 0, 1) : or;
const numbers = (def, set) => { const o = {}; for (const f in def) o[f] = amount(set?.[f] ?? def[f], def[f]); return o; };
/** What a 0..1 setting multiplies by: 0 at 0, exactly 1 at its default 0.5 (so the default changes no bit), `top` at 1. */
const around = (a, top) => a <= 0.5 ? 2 * a : 1 + (2 * a - 1) * (top - 1);
/** One stroke of the brush. The caller passes the set and item each time, since undo may replace them.
 *  `rnd` places the blobs. Whatever came later (varyStart, jitter) draws from `own`, so that it never shifts the numbers of `rnd`. */
export function createStroke(brush, x, y, pressure, seedN) {
  const c = parseInt(brush.color.slice(1), 16), v = numbers(DEFAULT_VARY, brush.vary), vs = numbers(DEFAULT_VARY_START, brush.varyStart), pr = numbers(DEFAULT_PRESSURE, brush.pressure);
  const flings = brush.mode === 'splatter', how = flings ? numbers(DEFAULT_SPLAT, brush.splat) : numbers(DEFAULT_LAY, brush.lay), lays = flings || brush.mode === 'paint';
  const seed = n => hash3(Math.round(x * 16), Math.round(y * 16), hash3(seedN, Math.round(brush.size * 16), n)), own = rng(seed(11));
  const h = 2 * own() - 1, s = 2 * own() - 1, l = 2 * own() - 1, z = 2 * own() - 1;   // this stroke's picks; always four, so that each stays the same when another slider moves
  let cr = c >> 16 & 255, cg = c >> 8 & 255, cb = c & 255, hsv = toHSV(cr, cg, cb);
  if (vs.hue || vs.sat || vs.val) {
    hsv = [hsv[0] + 0.5 * vs.hue * h, clamp(hsv[1] + vs.sat * s, 0, 1), clamp(hsv[2] + vs.val * l, 0, 1)];
    cr = channel(5, ...hsv); cg = channel(3, ...hsv); cb = channel(1, ...hsv);
  }
  const k = {
    b: brush, x, y, p: clampP(pressure), vx: 0, vy: 0, gap: 0, idle: 0, held: 0, feed: 0, count: 0, every: Math.max(2, Math.floor(perLength(clamp(brush.flow, 0, 1)) / 3)), spin: 0,
    rnd: rng(seed(7)), own, cr, cg, cb,
    vary: v.hue || v.sat || v.val ? { hue: v.hue, sat: v.sat, val: v.val, q: Math.pow(200, v.freq) / 400, hsv } : null,
    size: lays ? brush.size * (1 + 0.5 * vs.size * z) : brush.size,   // erase and smear lay nothing: they keep to the size shown
    bySize: pr.size, byFlow: pr.flow,
    how, many: Math.pow(16, how.rate - 0.5), uneven: 7 * how.jitter, next: 1,
    big: flings ? Math.pow(9, how.size - 0.5) : 1, tails: flings ? 0.4 * around(how.tails, 2.5) : 0, carry: flings ? around(how.carry, 3) : 0,
    px: x, py: y,   // smear: baked paint has been pushed as far as here
  };
  k.next = spacing(k); return k;
}
/** The way to the next blob, in mean steps: 1, or with jitter many short ones and a few long ones (up to 8). The mean stays 1, so jitter does not change how much is laid. */
const spacing = k => k.uneven ? (1 + k.uneven) * Math.pow(k.own(), k.uneven) : 1;
const clampP = p => typeof p === 'number' && isFinite(p) ? clamp(p, 0, 1) : 1;
const sizeAt = (k, p) => Math.max(0.5, k.size * (1 - k.bySize + k.bySize * p)), flowAt = (k, p) => clamp(k.b.flow, 0, 1) * (1 - k.byFlow + k.byFlow * p);

// ---- colour scatter ----
function toHSV(r, g, b) {   // bytes in; h in turns, s and v 0..1
  const v = Math.max(r, g, b), d = v - Math.min(r, g, b); if (!d) return [0, 0, v / 255];
  const h = v === r ? (g - b) / d : v === g ? 2 + (b - r) / d : 4 + (r - g) / d; return [h / 6, d / v, v / 255];
}
const lattice = (i, j, ch) => hash3(i, j, ch) / 2147483648;
const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
function valueNoise(x, y, ch) {
  const i = Math.floor(x), j = Math.floor(y), u = fade(x - i), v = fade(y - j);
  return lerp(lerp(lattice(i, j, ch), lattice(i + 1, j, ch), u), lerp(lattice(i, j + 1, ch), lattice(i + 1, j + 1, ch), u), v);
}
/** Smooth noise, -1..1, patches about one unit wide. Two octaves on turned grids, so that no grid shows; the ends are stretched so that they are reached. */
export function noise(x, y, ch) {
  const a = valueNoise(x * 0.8 - y * 0.6 + ch * 17.3, x * 0.6 + y * 0.8 + 9.1, ch * 2 + 11), b = valueNoise(x * 0.77 + y * 1.85 + 5.7, y * 0.77 - x * 1.85 + ch * 7.9, ch * 2 + 12);
  const v = (a + 0.4 * b) / 1.4; return v * (1.5 - 0.5 * v * v);
}
/** One byte of the colour h, S, V (n: 5 red, 3 green, 1 blue). */
function channel(n, h, S, V) { const t = (n + (h - Math.floor(h)) * 6) % 6; return Math.round(255 * (V - V * S * clamp(Math.min(t, 4 - t), 0, 1))); }
/** Colour blob i for its place on the canvas: the stroke's colour, moved in HSV by the noise there. */
function tint(k, s, i, X, Y) {
  const { hue, sat, val, q, hsv } = k.vary, x = X * q, y = Y * q;
  const h = hsv[0] + (hue && 0.5 * hue * noise(x, y, 1)), S = clamp(hsv[1] + (sat && sat * noise(x, y, 2)), 0, 1), V = clamp(hsv[2] + (val && val * noise(x, y, 3)), 0, 1);
  s.cr[i] = channel(5, h, S, V); s.cg[i] = channel(3, h, S, V); s.cb[i] = channel(1, h, S, V);
}

function lay(k, st, item, X, Y, rc, D, VX = 0, VY = 0, fly = 0) {
  const s = st.set, a = -item.rot * Math.PI / 180, c = Math.cos(a) / item.scale, q = Math.sin(a) / item.scale, dx = X - item.x, dy = Y - item.y;
  if (s.n === s.cap) growPaint(s, 1);
  const i = s.n++, T = item.drip.on ? item.drip.time : 0;
  s.x[i] = dx * c - dy * q; s.y[i] = dx * q + dy * c; s.r[i] = rc / item.scale; s.vx[i] = VX * c - VY * q; s.vy[i] = VX * q + VY * c;
  s.life[i] = fly > 0 ? fly : T; s.seed[i] = k.rnd(); s.run[i] = 1e3;   // 1e3: the first thing it does when it lets go is leave a mark where it was
  if (k.vary) { const t = fly > 0 ? 0.1 * (1 - Math.exp(-fly / 0.1)) : 0; tint(k, s, i, X + VX * t, Y + VY * t); }   // a droplet takes the colour of the place it lands on
  else { s.cr[i] = k.cr; s.cg[i] = k.cg; s.cb[i] = k.cb; }
  s.flag[i] = sizeClass(D / item.scale) << 2 | (fly > 0 ? SPLASH | AIR << 5 : 0);
  st.dirty = st.moved = true; k.count++;
}

/** A dab at one point of the line: every so often a fat one on the line itself (so the line never breaks), the
 *  others fill the width around it. wide > 1 for a pool that grows while the brush is held. */
function dab(k, st, item, X, Y, D, wide = 1) {
  const { grain, spread, stray } = k.how, far = spread + 0.6 * Math.max(0, 2 * stray - 1), rnd = k.rnd, core = wide === 1 && k.count % k.every === 0;
  const g = 1 + grain * (Math.pow(rnd(), 1.4) * 1.05 - 0.5);
  let r = D * (core ? 0.36 * lerp(1, g, 0.35) : 0.25 * g), off = Math.sqrt(rnd()) * (D * 0.5 * wide - r * 0.9), a = (k.spin += 2.39996 + rnd() * 0.5);
  if (core) off *= 0.25;
  else if (far > 0) {   // stray below 0.5: strays are rarer; above: more of them and further, also where spread is 0
    off *= 1 + spread * 0.4; if (rnd() < far * 0.4 * Math.min(1, 2 * stray)) { off += D * far * 1.1 * Math.pow(rnd(), 1.6); r *= 1 - 0.55 * Math.min(1, far) * rnd(); }
  }
  if (off < 0) off = 0;
  lay(k, st, item, X + Math.cos(a) * off, Y + Math.sin(a) * off, r, D);
}
const perLength = flow => lerp(6, 21, flow);   // blobs per brush diameter travelled

/** One flung clot: a droplet, sometimes followed by smaller ones on the same line. */
function fling(k, st, item, X, Y, D) {
  const rnd = k.rnd, { grain, reach: wide } = k.how, a = rnd() * TAU, ca = Math.cos(a), sa = Math.sin(a), u = rnd(), near = rnd() < 0.22;
  const r0 = D * lerp(0.07, 0.03 + 0.2 * u * u * u, 0.35 + 0.65 * grain) * (near ? 1.5 : 1), r = Math.max(Math.min(r0, 0.31), r0 * k.big);   // made smaller, a droplet stays just big enough to be laid
  const reach = D * (near ? 0.35 * rnd() : 0.35 + (0.7 + 2.4 * wide) * Math.pow(rnd(), 1.7)) * (1.15 - 1.6 * r0 / D);
  const c = 0.17 * Math.pow(rnd(), 0.8) * (near ? 0.4 : 1), speed = Math.hypot(k.vx, k.vy), lim = speed * c > 420 ? 420 / (speed * c) : 1;   // the gesture carries it on
  const gx = ca * reach + k.vx * c * lim * k.carry, gy = sa * reach + k.vy * c * lim * k.carry, far = Math.hypot(gx, gy), fly = clamp(0.08 + far / 1400, 0.08, 0.35), v = 1 / (0.1 * (1 - Math.exp(-fly / 0.1)));
  const x0 = X + ca * D * 0.12, y0 = Y + sa * D * 0.12; let q = r, back = 0;
  const tail = far > D * 0.8 && rnd() < k.tails ? 2 + Math.floor(rnd() * 3) : 0;
  for (let j = 0; j <= tail && q > 0.3; j++) { const t = Math.max(0.1, 1 - back / Math.max(far, 1)); lay(k, st, item, x0, y0, q, q * 4, gx * v * t, gy * v * t, fly); back += q * 1.1; q *= 0.72; back += q * 0.5; }
}
const flingRate = flow => lerp(3, 16, flow);

const segDist = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l > 0 ? clamp(((px - ax) * dx + (py - ay) * dy) / l, 0, 1) : 0; return Math.hypot(px - ax - dx * t, py - ay - dy * t); };

function erase(k, st, item, x0, y0, x1, y1, D) {
  const s = st.set, a = item.rot * Math.PI / 180, c = Math.cos(a) * item.scale, q = Math.sin(a) * item.scale, R = D / 2; let kill = null, cut = false;
  for (let i = 0; i < s.n; i++) {
    const d = segDist(item.x + s.x[i] * c - s.y[i] * q, item.y + s.x[i] * q + s.y[i] * c, x0, y0, x1, y1), r = s.r[i] * item.scale;
    if (d >= R + r * 0.98) continue;
    if (d - R > r * 0.45) { s.r[i] = (d - R) / item.scale; cut = true; } else (kill || (kill = new Uint8Array(s.n)))[i] = 1;   // under the brush: gone; at its edge: cut back to the edge
  }
  if (kill) { compact(s, kill); scan(st); readMarks(st); }
  if (kill || cut) st.moved = true;
  if (!fieldEmpty(s.baked)) {
    const [ax, ay] = localOf(item, x0, y0), [bx, by] = localOf(item, x1, y1);
    if (eraseField(s.baked, ax, ay, bx, by, D / item.scale)) { st.moved = true; if (fieldEmpty(s.baked)) s.baked = null; }
  }
}
function localOf(item, X, Y) { const a = -item.rot * Math.PI / 180, c = Math.cos(a) / item.scale, q = Math.sin(a) / item.scale, dx = X - item.x, dy = Y - item.y; return [dx * c - dy * q, dx * q + dy * c]; }

function smear(k, st, item, x0, y0, x1, y1, D, flow) {
  const s = st.set, a = item.rot * Math.PI / 180, c = Math.cos(a) * item.scale, q = Math.sin(a) * item.scale, R = D / 2, len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(len / (R * 0.3)));
  const mx = (x1 - x0) / n, my = (y1 - y0) / n, hold = 0.45 + 0.55 * flow, i2 = 1 / (item.scale * item.scale), lx = (mx * c + my * q) * i2, ly = (-mx * q + my * c) * i2, reach = len + R; let any = false;
  for (let i = 0; i < s.n; i++) {
    let X = item.x + s.x[i] * c - s.y[i] * q, Y = item.y + s.x[i] * q + s.y[i] * c;
    if (Math.abs(X - x0) > reach || Math.abs(Y - y0) > reach) continue;
    let w = 0; for (let j = 0; j < n; j++) { const dx = X - x0 - mx * j, dy = Y - y0 - my * j, d = (dx * dx + dy * dy) / (R * R); if (d >= 1) continue; const g = hold * (1 - d * d) * (0.8 + 0.2 * s.seed[i]); w += g; X += mx * g; Y += my * g; }
    if (w) { s.x[i] += lx * w; s.y[i] += ly * w; any = true; }
  }
  if (any) { st.dirty = st.moved = true; readMarks(st); }
  // Baked paint follows in strides: each one resamples it, so many tiny ones would blur it, and a big brush would be slow.
  const far = Math.hypot(x1 - k.px, y1 - k.py) / item.scale, RL = R / item.scale, res = s.baked ? s.baked.res : 1;
  if (far >= Math.max(1 / res, RL * clamp(RL * res / 2500, 0.03, 0.15))) smearRest(k, st, item, x1, y1, D, flow);
}
/** Push the baked paint the rest of the way to where the brush is. */
export function smearRest(k, st, item, x = k.x, y = k.y, D = sizeAt(k, k.p), flow = flowAt(k, k.p)) {
  if (k.b.mode !== 'smear' || (x === k.px && y === k.py)) return;
  const f = st.set.baked, [ax, ay] = localOf(item, k.px, k.py), [bx, by] = localOf(item, x, y); k.px = x; k.py = y;
  if (!fieldEmpty(f) && smearField(f, ax, ay, bx, by, D / 2 / item.scale, 0.9 * (0.45 + 0.55 * flow))) { pruneField(f); st.moved = true; }   // 0.9: the mean of what `seed` does to live blobs
}

const OUT = new Float64Array(6);
/** Push the sums of a field along a drag of a brush of radius R (local px), by the displacement smear() gives blobs. Every texel
 *  is traced back through all sub-steps to where its paint comes from and read there once. W and M are densities: they are
 *  multiplied by how much the push squeezes them together there, so paint is neither made nor lost. Colour and cover only move. */
function smearField(f, x0, y0, x1, y1, R, hold) {
  const box = fieldBounds(f); if (!box) return false;
  const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(len / (R * 0.15))), res = f.res;   // short enough that nothing overtakes
  // all in texels from here on. Paint moves less than len, so texels further than that from any paint stay empty.
  const mx = (x1 - x0) / n * res, my = (y1 - y0) / n * res, ox = x0 * res - 0.5, oy = y0 * res - 0.5, Rt = R * res, q = 1 / (Rt * Rt), l = len + 2 / res;
  const i0 = Math.ceil(Math.max((Math.min(x0, x1) - R), box.x0 - l) * res), i1 = Math.floor(Math.min(Math.max(x0, x1) + R, box.x1 + l) * res);
  const j0 = Math.ceil(Math.max((Math.min(y0, y1) - R), box.y0 - l) * res), j1 = Math.floor(Math.min(Math.max(y0, y1) + R, box.y1 + l) * res);
  if (i1 < i0 || j1 < j0) return false;
  const src = cloneField(f), near = Math.ceil(len * res) + 1, L2 = (mx * mx + my * my) * n * n; let any = false;
  for (let ty = j0 >> 6; ty <= j1 >> 6; ty++) for (let tx = i0 >> 6; tx <= i1 >> 6; tx++) {
    let paint = false; const X0 = tx << 6, Y0 = ty << 6;   // is there a tile the paint of this one could come from?
    for (let b = (Y0 - near) >> 6; b <= (Y0 + 63 + near) >> 6 && !paint; b++) for (let a = (X0 - near) >> 6; a <= (X0 + 63 + near) >> 6; a++) if (src.tiles.has(fieldKey(a, b))) { paint = true; break; }
    if (!paint) continue;
    const a0 = Math.max(i0, X0), a1 = Math.min(i1, X0 + 63), b0 = Math.max(j0, Y0), b1 = Math.min(j1, Y0 + 63), old = src.tiles.get(fieldKey(tx, ty));
    let t = null, from = null, fx = NaN, fy = NaN;
    for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) {
      let u = i - ox, v = j - oy, squeeze = 1;
      const along = L2 > 0 ? clamp((u * mx + v * my) * n / L2, 0, 1) : 0, du = u - mx * n * along, dv = v - my * n * along; if (du * du + dv * dv >= Rt * Rt) continue;
      for (let h = n - 1; h >= 0; h--) {
        const dx = u - mx * h, dy = v - my * h, d = (dx * dx + dy * dy) * q; if (d >= 1) continue;
        const g = hold * (1 - d * d); squeeze *= 1 + hold * 4 * d * q * (dx * mx + dy * my); u -= mx * g; v -= my * g;
      }
      u += ox; v += oy; if (Math.abs(u - i) + Math.abs(v - j) < 0.01) continue;
      const I = Math.floor(u), J = Math.floor(v), o = ((j & 63) << 6) + (i & 63);
      if ((I & 63) < 63 && (J & 63) < 63) {   // all four neighbours in one tile, nearly always the same as last time
        if (I >> 6 !== fx || J >> 6 !== fy) { fx = I >> 6; fy = J >> 6; from = src.tiles.get(fieldKey(fx, fy)); }
        if (!from) OUT.fill(0);
        else {
          const fu = u - I, fv = v - J, A = (1 - fu) * (1 - fv), B = fu * (1 - fv), C = (1 - fu) * fv, E = fu * fv, p = ((J & 63) << 6) + (I & 63), p4 = p * 4, p2 = p * 2, c = from.c, w = from.w;
          for (let e = 0; e < 4; e++) OUT[e] = c[p4 + e] * A + c[p4 + 4 + e] * B + c[p4 + 256 + e] * C + c[p4 + 260 + e] * E;
          OUT[4] = w[p2] * A + w[p2 + 2] * B + w[p2 + 128] * C + w[p2 + 130] * E; OUT[5] = w[p2 + 1] * A + w[p2 + 3] * B + w[p2 + 129] * C + w[p2 + 131] * E;
        }
      } else fieldSample(src, (u + 0.5) / res, (v + 0.5) / res, OUT);
      if (!t) { if (OUT[4] === 0 && !(old && old.w[o * 2] > 0)) continue; t = writeTile(f, tx, ty); any = true; }
      const o4 = o * 4; t.c[o4] = OUT[0]; t.c[o4 + 1] = OUT[1]; t.c[o4 + 2] = OUT[2]; t.c[o4 + 3] = OUT[3]; t.w[o * 2] = OUT[4] * squeeze; t.w[o * 2 + 1] = OUT[5] * squeeze;
    }
  }
  return any;
}

export function strokeBegin(k, st, item) {
  const m = k.b.mode, D = sizeAt(k, k.p), fl = flowAt(k, k.p);
  if (m === 'paint') { const n = Math.max(1, Math.round(perLength(fl) * k.many * 0.8)); for (let i = 0; i < n; i++) dab(k, st, item, k.x, k.y, D); }
  else if (m === 'splatter') { const n = Math.max(1, Math.round(flingRate(fl) * k.many * 1.6)); for (let i = 0; i < n; i++) fling(k, st, item, k.x, k.y, D); }
  else if (m === 'erase') erase(k, st, item, k.x, k.y, k.x, k.y, D);
}
/** Paint is laid by distance, so the speed of the hand does not matter. */
export function strokeMove(k, st, item, x, y, pressure, dt) {
  const p1 = clampP(pressure), dx = x - k.x, dy = y - k.y, len = Math.hypot(dx, dy), m = k.b.mode; if (!isFinite(len)) return;
  if (!(dt > 0)) dt = 1 / 60;
  const a = 1 - Math.exp(-dt / 0.045); k.vx += (dx / dt - k.vx) * a; k.vy += (dy / dt - k.vy) * a;
  if (len > 0) {
    k.idle = 0; k.held = 0;
    if (m === 'paint' || m === 'splatter') {
      let at = 0;
      for (;;) {
        const t0 = at / len, p = lerp(k.p, p1, t0), D = sizeAt(k, p), step = D / ((m === 'paint' ? perLength : flingRate)(flowAt(k, p)) * k.many);
        const need = (k.next - k.gap) * step;                  // both in steps: the way from the last blob to the next, and how much of it is covered
        if (at + need > len) { k.gap += (len - at) / step; break; }
        at += need; k.gap = 0; k.next = spacing(k); const t = at / len, q = lerp(k.p, p1, t);
        (m === 'paint' ? dab : fling)(k, st, item, k.x + dx * t, k.y + dy * t, sizeAt(k, q));
      }
    } else if (m === 'erase') erase(k, st, item, k.x, k.y, x, y, sizeAt(k, p1));
    else if (m === 'smear') smear(k, st, item, k.x, k.y, x, y, sizeAt(k, p1), flowAt(k, p1));
  }
  k.x = x; k.y = y; k.p = p1;
}
/** One substep of a stroke that is held: after a moment at rest it goes on feeding, and the pool slowly widens. */
export function strokeHold(k, st, item) {
  const m = k.b.mode; k.idle += DT; if (k.idle < 0.1) return;
  k.vx = k.vy = 0; if (m !== 'paint' && m !== 'splatter') return;
  k.held += DT; const D = sizeAt(k, k.p), fl = flowAt(k, k.p);
  k.feed += DT * k.many * (m === 'paint' ? lerp(8, 60, fl) : lerp(10, 50, fl));
  while (k.feed >= 1) { k.feed--; m === 'paint' ? dab(k, st, item, k.x, k.y, D, 1 + 0.45 * Math.log1p(k.held * (0.3 + fl))) : fling(k, st, item, k.x, k.y, D); }
}
