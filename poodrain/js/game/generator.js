// Round the Bend, the rules: digging a drain. The course is laid from the bowl down, one FEATURE at a time (a sweep, an elbow, a
// U-bend, a loop over itself, a fork, a squeeze, a chamber...). Each is tried a few ways; one that would run through or alongside pipe
// already laid is thrown away, and when nothing fits the last feature is dug up again. The heading never strays more than about a
// right angle from straight down, so a drain always goes somewhere.
import { TUNE, ZONES, SIZES } from './tune.js';
import { DS, RAD, straight, bend, walk, forkArm, reach, smooth } from './pieces.js';

const EXTRA = TUNE.first - 170;      // what the straight start adds to every drain (it was 170 units until 2026-12-30): the rest is laid out as before, further down
const DOWN = Math.PI / 2, CELL = 170, WALL = 28;      // WALL: ground left between two pipes that do not meet
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// How many of each big feature a drain has, by size: [loops, forks, squeezes, chambers, valve rooms]
const DECK = { short: [1, 2, 1, 1, 0], normal: [2, 3, 2, 1, 1], long: [4, 4, 3, 2, 2] };
const COST = { loop: 1900, fork: 1400, squeeze: 560, chamber: 640, valve: 420 };

/** Every point of pipe laid so far, by place. Points can be taken back out in the reverse order. */
function createGround() {
  const map = new Map(), x = [], y = [], w = [], s = [], cells = [], key = (cx, cy) => (cx + 4096) * 8192 + (cy + 4096);
  return {
    get n() { return x.length; },
    add(px, py, pw, ps) { const c = key(Math.floor(px / CELL), Math.floor(py / CELL)); let l = map.get(c); if (!l) map.set(c, l = []); l.push(x.length); x.push(px); y.push(py); w.push(pw); s.push(ps); cells.push(l); },
    undo(n) { while (x.length > n) { cells.pop().pop(); x.pop(); y.pop(); w.pop(); s.pop(); } },
    /** Would pipe of half width pw here touch pipe further than a little way along the course? `skip(j)` lets a bridge over. */
    hits(px, py, pw, ps, skip) {
      const cx = Math.floor(px / CELL), cy = Math.floor(py / CELL), R = pw > 100 ? 2 : pw > 70 ? 2 : 1;
      for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) {
        const l = map.get(key(cx + a, cy + b)); if (!l) continue;
        for (let q = l.length - 1; q >= 0; q--) {
          const j = l[q], need = pw + w[j] + WALL, dx = x[j] - px, dy = y[j] - py;
          if (dx * dx + dy * dy < need * need && Math.abs(ps - s[j]) > need * 1.7 && !(skip && skip(j))) return true;
        }
      }
      return false;
    },
    clearBelow(px, py) { for (let j = 0; j < x.length; j++) if (y[j] + w[j] > py - 60 && Math.abs(x[j] - px) < 560) return false; return true; },
  };
}

/** Lay out a drain's pipes. Returns { segs, zones, sites, length, end } or null when it would not fit together. */
export function layPipes(rng, size) {
  const total = SIZES[size].length * (size === 'long' ? 0.9 : size === 'short' ? 0.8 : 0.85), ground = createGround(), deck = DECK[size], N = ZONES.length;
  // the zones' ends along the course, and what big features each one gets (dealt out so that no zone is overfull)
  const ends = []; { let s = EXTRA; for (const z of ZONES) ends.push(s += z.share * total); }
  const plan = ZONES.map(() => []), room = ZONES.map((z, i) => z.share * total - (i ? 350 : 2100));
  const deal = (kind, n, zones) => { let list = []; for (let c = 0; c < n; c++) { if (!list.length) list = rng.shuffle(zones.slice()); list.sort((a, b) => plan[a].filter((k) => k === kind).length - plan[b].filter((k) => k === kind).length || room[b] - room[a]); const z = list.shift(); plan[z].push(kind); room[z] -= COST[kind]; } };
  deal('chamber', deck[3], [4, 3]); deal('valve', deck[4], [2, 3]); deal('loop', deck[0] + (size === 'long' ? 0 : rng.int(2)), [1, 3, 4, 2]); deal('fork', deck[1], [2, 1, 3, 4]); deal('squeeze', deck[2], [1, 2, 3]);
  for (const l of plan) rng.shuffle(l);

  let runs = [], st = { x: 0, y: 0, h: DOWN, s: 0, zone: 0, w: ZONES[0].w, flip: rng.sign() };
  const sites = [], marks = [];      // sites: places a feature keeps for a certain thing
  const newRun = (zone) => { const r = { type: 'run', zone, s0: st.s, zoneS: -1e9, zoneW: ZONES[zone].w, x: [st.x], y: [st.y], h: [st.h], k: [0], w: [st.w], bridges: [], unders: [] }; runs.push(r); return r; };
  newRun(0);

  const psi = () => Math.atan2(Math.sin(st.h - DOWN), Math.cos(st.h - DOWN));      // how far from straight down it is running (a loop adds a whole turn to st.h)
  /** Add a piece of plain course. `wide(u)`: how the width changes over it, 1 = the zone's own. */
  function lay(ks, wide, o = {}) {
    const run = runs[runs.length - 1], base = ZONES[st.zone].w, P = walk(ks, st.x, st.y, st.h), n = P.n, g0 = ground.n, mark = { run, len: run.x.length, g0, st: { ...st }, runs: runs.length, sites: sites.length, b: run.bridges.length, u: run.unders.length }, from = run.x.length - 1;
    for (let i = 0; i < n; i++) { const w = base * (wide ? wide(i / (n - 1), i) : 1), f = smooth((st.s + i * DS - run.zoneS) / 200); P.w[i] = lerp(run.zoneW, w, f); }
    let skip = null, br = null;
    if (o.loop) {      // where it crosses itself
      let best = 1e9, bi = 0, ui = 0; const mid = n >> 1;
      for (let i = mid; i < n; i++) for (let j = 0; j < mid; j++) { const d = (P.x[i] - P.x[j]) ** 2 + (P.y[i] - P.y[j]) ** 2; if (d < best) { best = d; bi = i; ui = j; } }
      if (best > 100) return false;
      const cut = Math.abs(Math.sin(P.h[bi] - P.h[ui])); if (cut < 0.66) return false;
      const hb = Math.ceil((P.w[ui] / cut + P.w[bi] * Math.sqrt(1 - cut * cut) / cut + 34) / DS), hu = Math.ceil((P.w[bi] / cut + P.w[ui] * Math.sqrt(1 - cut * cut) / cut + 24) / DS);
      if (bi + hb > n - 2 || ui - hu < 1) return false;
      for (let c = -hb; c <= hb; c++) if (Math.abs(P.k[bi + c]) > 1 / (2 * TUNE.bend)) return false;
      for (let c = -hu; c <= hu; c++) if (Math.abs(P.k[ui + c]) > 1 / (2 * TUNE.bend)) return false;
      br = { bi, ui, hb, hu }; const su = st.s + ui * DS, reachU = (hu + 6) * DS;
      const span = hb + Math.ceil(P.w[bi] / DS) + 4;
      skip = (i) => (Math.abs(i - bi) <= span ? (j) => j >= g0 && Math.abs(sOf(j) - su) <= reachU : null);
    }
    const S = []; const sOf = (j) => S[j - g0];
    for (let i = 2; i < n; i += 2) {
      const s = st.s + i * DS;
      if (ground.hits(P.x[i], P.y[i], P.w[i], s, skip ? skip(i) : null)) { ground.undo(g0); return false; }
      ground.add(P.x[i], P.y[i], P.w[i], s); S.push(s);
    }
    for (let i = 1; i < n; i++) { run.x.push(P.x[i]); run.y.push(P.y[i]); run.h.push(P.h[i]); run.k.push(P.k[i]); run.w.push(P.w[i]); }
    if (br) { run.bridges.push({ a: from + br.bi - br.hb, b: from + br.bi + br.hb, u: from + br.ui }); run.unders.push([from + br.ui - br.hu, from + br.ui + br.hu]); }
    if (o.sites) for (const q of o.sites) sites.push({ ...q, run, i: from + Math.round(q.at * (n - 1)) });
    st.x = P.x[n - 1]; st.y = P.y[n - 1]; st.h = P.h[n - 1]; st.s += (n - 1) * DS; st.w = P.w[n - 1];
    marks.push(mark); return true;
  }
  /** A fork: two arms from here that end at the same place. */
  function layFork(d) {
    const base = ZONES[st.zone].w, R = lerp(200, 160, d), a1 = rng.range(56, 66) * RAD, a2 = rng.range(68, 80) * RAD, tightSide = rng.sign();
    const zig = rng() < 0.45 ? rng.range(20, 30) * RAD : 0, ta = forkArm(tightSide, { angle: a1, R, mid: zig ? 40 : rng.range(120, 300), wiggle: -zig }), F = reach(ta); let mid = 60, tb = null;
    const wig = rng() < 0.5 ? rng.range(24, 34) * RAD : 0;
    for (const wg of [wig, 0]) { mid = 60; const f0 = reach(forkArm(-tightSide, { angle: a2, R, mid: 60, wiggle: wg })); if (f0 < F * 1.04) { mid = 60 + Math.max(0, F - f0); tb = forkArm(-tightSide, { angle: a2, R, mid, wiggle: wg }); break; } }
    if (!tb) { const f0 = reach(forkArm(-tightSide, { angle: a2, R, mid: 60 })); const more = f0 - F; ta.length = 0; forkArm(tightSide, { angle: a1, R, mid: (zig ? 40 : 200) + Math.max(0, more), wiggle: -zig }).forEach((k) => ta.push(k)); tb = forkArm(-tightSide, { angle: a2, R, mid: 60 + Math.max(0, reach(ta) - f0) }); }
    const FF = reach(ta), A = walk(ta, st.x, st.y, st.h), B = walk(tb, st.x, st.y, st.h, FF / reach(tb)), g0 = ground.n, wA = base * 0.92, wB = Math.min(base * 1.06, 92), len = (A.n - 1 + B.n - 1) * DS / 2;
    const widths = (P, w) => { for (let i = 0; i < P.n; i++) { const e = Math.min(i, P.n - 1 - i) * DS; P.w[i] = lerp(base, w, smooth(e / 180)); } }; widths(A, wA); widths(B, wB);
    if (st.s - runs[runs.length - 1].zoneS < 200 || runs[runs.length - 1].x.length * DS < 110) return false;
    const pm = partMeet(A, B); if (!pm) return false;
    for (const P of [A, B]) for (let i = 2; i < P.n; i += 2) if (ground.hits(P.x[i], P.y[i], P.w[i], st.s + len * i / (P.n - 1))) return false;
    for (const P of [A, B]) for (let i = 2; i < P.n; i += 2) ground.add(P.x[i], P.y[i], P.w[i], st.s + len * i / (P.n - 1));
    const mark = { run: runs[runs.length - 1], len: runs[runs.length - 1].x.length, g0, st: { ...st }, runs: runs.length, sites: sites.length, b: runs[runs.length - 1].bridges.length, u: runs[runs.length - 1].unders.length };
    runs.push({ type: 'fork', zone: st.zone, s0: st.s, s1: st.s + len, left: tightSide > 0 ? A : B, right: tightSide > 0 ? B : A, tight: tightSide > 0 ? 0 : 1, partL: tightSide > 0 ? pm.pa : pm.pb, partR: tightSide > 0 ? pm.pb : pm.pa, meetL: tightSide > 0 ? pm.ma : pm.mb, meetR: tightSide > 0 ? pm.mb : pm.ma });
    const e = A.n - 1; st.x = A.x[e]; st.y = A.y[e]; st.s += len; st.w = base;
    newRun(st.zone); marks.push(mark); return true;
  }
  function dig() {      // take the last feature back out
    const m = marks.pop(); if (!m) return false;
    runs.length = m.runs; for (const k of ['x', 'y', 'h', 'k', 'w']) m.run[k].length = m.len; m.run.bridges.length = m.b; m.run.unders.length = m.u; sites.length = m.sites; ground.undo(m.g0); st = { ...m.st }; return true;
  }

  /* ---- the features ---- */
  const turnTo = (ks, from, to, R, ease) => { if (Math.abs(to - from) > 3 * RAD) bend(ks, to - from, R, ease); return to; };
  const homeward = () => (Math.abs(st.x) > 520 && rng() < 0.85 ? (st.x > 0 ? 1 : -1) : rng() < 0.75 ? -Math.sign(psi() || st.flip) : rng.sign());      // psi > 0 heads towards -x
  /** Most features want room on both sides: come to them running more or less down, not along the bottom of what is already there. */
  const easeDown = (ks, d, lim) => { let p = psi(); if (Math.abs(p) > lim * RAD) { p = turnTo(ks, p, Math.sign(p) * rng.range(-lim, lim * 0.7) * RAD, lerp(300, 200, d) * rng.range(1, 1.2), 80); straight(ks, 40); } return p; };
  const make = {
    sweep(d, c) { const ks = [], to = c > 3 ? rng.range(-60, 60) * RAD : homeward() * rng.range(30, 84) * RAD; turnTo(ks, psi(), to, rng.range(lerp(420, 260, d), lerp(520, 360, d)), 110); straight(ks, rng.range(20, 120)); return lay(ks); },
    elbow(d, c) { const ks = [], to = c > 3 ? rng.range(-60, 60) * RAD : homeward() * rng.range(20, 86) * RAD; turnTo(ks, psi(), to, lerp(230, TUNE.bend, d) * rng.range(1, 1.2), 70); straight(ks, rng.range(80, lerp(260, 170, d))); return lay(ks); },
    sbend(d) { const ks = [], a = rng.range(38, lerp(50, 72, d)) * RAD, R = lerp(250, 165, d) * rng.range(1, 1.15), s = psi() > 25 * RAD ? -1 : psi() < -25 * RAD ? 1 : rng.sign(); bend(ks, s * a, R, 70); bend(ks, -2 * s * a, R, 70); bend(ks, s * a, R, 70); straight(ks, rng.range(30, 120)); return lay(ks); },
    ubend(d) {
      const ks = [], R = lerp(230, TUNE.bend, d) * rng.range(1, 1.12); let p = psi(), s = homeward(); if (Math.abs(p) > 45 * RAD) s = -Math.sign(p);
      if (Math.sign(p) === s || Math.abs(p) < 45 * RAD) { p = turnTo(ks, p, -s * rng.range(70, 86) * RAD, R * 1.1, 70); straight(ks, rng.range(60, 200)); }
      p = turnTo(ks, p, s * rng.range(66, 86) * RAD, R, 70); straight(ks, rng.range(60, 220)); return lay(ks);
    },
    /** Three or four bends hard on one another, the way a gut is folded. */
    coil(d) {
      const ks = [], R = lerp(200, TUNE.bend, d) * rng.range(1, 1.12), n = 3 + rng.int(2); let p = psi(), s = homeward(); if (Math.abs(p) > 25 * RAD) s = -Math.sign(p);
      for (let c = 0; c < n; c++, s = -s) { p = turnTo(ks, p, s * rng.range(58, 85) * RAD, R, 70); straight(ks, rng.range(10, 90)); }
      return lay(ks);
    },
    loop(d) {
      const w = ZONES[st.zone].w, R = Math.max(w + 84, lerp(rng.range(190, 260), rng.range(158, 210), d)), ks = [], p = easeDown(ks, d, 42), s = p > 8 * RAD ? 1 : p < -8 * RAD ? -1 : rng.sign(), a = 2 * Math.PI - s * p - rng.range(Math.max(70 * RAD - s * p, 30 * RAD), Math.min(112 * RAD - s * p, 82 * RAD));      // it comes out across itself, heading to the other side
      straight(ks, R + 2 * w + rng.range(10, 60)); bend(ks, s * a, R, 80); straight(ks, R + 2 * w + rng.range(70, 130));
      return lay(ks, null, { loop: true });
    },
    fork(d) { const ks = [], n = marks.length; easeDown(ks, d, 45); straight(ks, 100); if (!lay(ks)) return false; if (layFork(d)) return true; while (marks.length > n) dig(); return false; },
    squeeze(d) {
      const ks = [], len = rng.range(260, 360), a = rng.range(20, 36) * RAD * (psi() > 0 ? -1 : 1), k = lerp(54, 45, d) / ZONES[st.zone].w;
      straight(ks, 90); bend(ks, a, 300, 80); bend(ks, -a * 1.6, 300, 80); straight(ks, len / 4); straight(ks, 90);
      return lay(ks, (u) => lerp(1, k, smooth(Math.min(u, 1 - u) / 0.2)));
    },
    chamber(d) {
      const ks = [], big = rng.range(134, 150) / ZONES[st.zone].w, f = rng.sign(); straight(ks, 340); bend(ks, rng.range(8, 18) * RAD * -Math.sign(psi() || 1), 700, 90); straight(ks, 340);
      return lay(ks, (u) => lerp(1, big, smooth(Math.min(u, 1 - u) / 0.24)), { sites: [{ at: 0.3, kind: 'room', sgn: f }, { at: 0.52, kind: 'prize', sgn: f }, { at: 0.72, kind: 'room', sgn: -f }] });
    },
    valve(d) { const ks = []; straight(ks, 540); return lay(ks, (u) => lerp(1, 106 / ZONES[st.zone].w, smooth(Math.min(u, 1 - u) / 0.38)), { sites: [{ at: 0.5, kind: 'valve', sgn: rng.sign() }] }); },
  };
  const FILL = [['sweep', 'ubend', 'sbend'], ['elbow', 'elbow', 'sbend', 'ubend'], ['ubend', 'elbow', 'ubend', 'coil'], ['sbend', 'sweep', 'coil', 'ubend'], ['sweep', 'sbend', 'ubend', 'elbow', 'coil']];

  /* ---- the course ---- */
  { const ks = [], s = st.flip; straight(ks, TUNE.first); bend(ks, s * rng.range(55, 72) * RAD, 330, 120); straight(ks, 90); bend(ks, -s * rng.range(130, 146) * RAD, 250, 110); straight(ks, 120); if (!lay(ks)) return null; marks.length = 0; }      // the lesson: a gentle turn and the trap under the bowl
  for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) ground.add(-300 + a * 120, -640 + b * 120, 60, -1e6);      // nothing is dug through the bowl
  let guard = 0, stuck = 0;
  for (let z = 0; z < N; z++) {
    if (z) { const last = runs[runs.length - 1]; st.zone = z; if (last.x.length > 1) newRun(z); else { last.zone = z; } const r = runs[runs.length - 1]; r.zoneS = st.s; r.zoneW = st.w; }
    const floor = marks.length, todo = plan[z].slice(); let lastKind = '';
    while (true) {
      if (++guard > 400) return null;
      const left = ends[z] - st.s, owe = todo.reduce((a, k) => a + COST[k], 0), d = clamp(st.s / total, 0, 1);
      if (!todo.length && left < 260) break;
      let kind;
      if (todo.length && (owe > left - 300 || rng() < 0.4) && !(lastKind in COST && owe < left - 500)) kind = todo[0];
      else { const l = FILL[z]; kind = rng.pick(l); if (kind === lastKind) kind = rng.pick(l); if (left < 500) kind = 'elbow'; }
      let ok = false; for (let c = 0; c < 7 && !ok; c++) ok = make[kind](d, c);
      if (!ok && kind in COST) { for (let c = 0; c < 3 && !ok; c++) ok = make.sweep(d, 4); if (ok) kind = 'sweep'; }
      if (ok) { if (kind in COST) todo.shift(); lastKind = kind; marks[marks.length - 1].kind = kind; continue; }
      if (++stuck > 14) return null;
      for (let c = 0; c < 2 && marks.length > floor; c++) { const m = marks[marks.length - 1]; if (m.kind in COST) todo.unshift(m.kind); dig(); }
    }
  }
  // the outfall: straight down, with open ground for the water below it
  { const ks = []; turnTo(ks, psi(), 0, 210, 80); straight(ks, 300); if (!lay(ks)) return null; if (!endClear()) return null; }
  function endClear() { for (const r of runs) { const xs = r.type === 'run' ? [r] : [r.left, r.right]; for (const P of xs) for (let i = 0, n = P.x.length; i < n; i += 4) if (P.y[i] > st.y - 30 && Math.abs(P.x[i] - st.x) < 560 && (r !== runs[runs.length - 1] || i < n - 40)) return false; } return true; }
  return assemble(runs, sites, st, size);
}

/** Where the two arms of a fork have come apart, and where they begin to lie over one another again; null if they come too near in between. */
function partMeet(A, B) {
  const near = (P, i, Q) => { let best = 1e9; const c = Math.round(i * (Q.n - 1) / (P.n - 1)); for (let j = Math.max(0, c - 26); j <= Math.min(Q.n - 1, c + 26); j++) { const g = Math.hypot(P.x[i] - Q.x[j], P.y[i] - Q.y[j]) - P.w[i] - Q.w[j]; if (g < best) best = g; } return best; };
  const ends = (P, Q) => { let p = 0, m = P.n - 1; while (p < P.n && near(P, p, Q) < 0) p++; while (m > p && near(P, m, Q) < 0) m--; if (m - p < 12) return null; for (let i = p + 11; i < m - 11; i++) if (near(P, i, Q) < 26) return null; return [p, m]; };
  const a = ends(A, B), b = ends(B, A); return a && b ? { pa: a[0], ma: a[1], pb: b[0], mb: b[1] } : null;
}

/** The runs and forks as the catalog's segs. */
function assemble(runs, sites, st, size) {
  const segs = [], zones = [], spots = [];
  const put = (P, a, b, zone, s0, s1, o = {}) => {
    const n = b - a + 1, g = { id: segs.length, n, x: new Float32Array(n), y: new Float32Array(n), w: new Float32Array(n), tx: new Float32Array(n), ty: new Float32Array(n), ds: P.ds || DS, s0, s1, next: [], prev: [], zone, bridge: !!o.bridge, over: -1, k: new Float32Array(n), twin: -1, part: 0, meet: n, tight: false, under: [] };
    for (let i = 0; i < n; i++) { const j = a + i; g.x[i] = P.x[j]; g.y[i] = P.y[j]; g.w[i] = P.w[j]; g.tx[i] = Math.cos(P.h[j]); g.ty[i] = Math.sin(P.h[j]); g.k[i] = P.k[j]; }
    segs.push(g); return g;
  };
  const link = (a, b) => { a.next.push(b.id); b.prev.push(a.id); };
  let tail = [];
  for (const r of runs) {
    if (r.type === 'fork') {
      const L = put(r.left, 0, r.left.n - 1, r.zone, r.s0, r.s1), R = put(r.right, 0, r.right.n - 1, r.zone, r.s0, r.s1);
      L.twin = R.id; R.twin = L.id; L.part = r.partL; R.part = r.partR; L.meet = r.meetL; R.meet = r.meetR; (r.tight ? R : L).tight = true;
      for (const t of tail) { link(t, L); link(t, R); } tail = [L, R]; continue;
    }
    const n = r.x.length; if (n < 2) continue;
    const cuts = [0]; for (const b of r.bridges) cuts.push(b.a, b.b); cuts.push(n - 1);
    const made = [];
    for (let c = 0; c < cuts.length - 1; c++) {
      const a = cuts[c], b = cuts[c + 1]; if (b <= a) continue;
      const g = put(r, a, b, r.zone, r.s0 + a * DS, r.s0 + b * DS, { bridge: c % 2 === 1 });
      for (const t of tail) link(t, g); tail = [g]; made.push({ g, a, b });
    }
    r.bridges.forEach((b, q) => { const br = made.find((m) => m.a === b.a).g, un = made.find((m) => m.a <= b.u && m.b >= b.u); br.over = un.g.id; const [ua, ub] = r.unders[q]; for (const m of made) if (m.a <= ub && m.b >= ua) m.g.under.push([Math.max(0, ua - m.a), Math.min(m.b, ub) - m.a, br.id]); });
    for (const q of sites) if (q.run === r) { const m = made.find((e) => q.i >= e.a && q.i <= e.b); if (m) spots.push({ kind: q.kind, sgn: q.sgn, seg: m.g.id, i: q.i - m.a }); }
  }
  for (const g of segs) { const z = zones[zones.length - 1]; if (!z || z.index !== g.zone) { if (z) z.to = g.s0; zones.push({ id: ZONES[g.zone].id, index: g.zone, from: g.s0, to: st.s }); } }
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const g of segs) for (let i = 0; i < g.n; i++) { const w = g.w[i] + 30; x0 = Math.min(x0, g.x[i] - w); x1 = Math.max(x1, g.x[i] + w); y0 = Math.min(y0, g.y[i] - w); y1 = Math.max(y1, g.y[i] + w); }
  return { size, length: st.s, segs, zones, spots, bowl: { x: 0, y: -200, r: 330 }, end: { x: st.x, y: st.y, a: st.h }, bounds: { x0, y0, x1, y1 } };
}
