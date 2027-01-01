// The ways the friends know: one net of places 16 apart over the whole level (also where only a friend can be: cages, ledges), made
// once, and for each size of friend which places and steps it fits. All of one size share one answer: how far is every place from
// Kengo, and which place comes next on the way to him. That is worked out a little each step while somebody asks for it, at most
// twice a second. A friend may climb 20, opens plain doors, and uses no lift, no locked door and no ledge. Where there is no way to
// him, the answer leads to the place nearest him that can be got to, and says that it ends there.
import { sectorAt, linesIn } from '../map/index.js';
import { piecesOf } from './pieces.js';

const STEP = 16, UP = 20, NUDGE = 9, FAR = 1e6, WORK = 420, AGAIN = 0.5;      // WORK: places looked at a step; FAR: added where the way ends short of him
const NB = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];
const SIZES = [[16, 64], [22, 64], [30, 84], [38, 96]];      // radius, height
const over = (l, x0, y0, x1, y1) => { const dx = x1 - x0, dy = y1 - y0; return (l.dx * (y0 - l.y1) - l.dy * (x0 - l.x1) < 0) !== (l.dx * (y1 - l.y1) - l.dy * (x1 - l.x1) < 0) && (dx * (l.y1 - y0) - dy * (l.x1 - x0) < 0) !== (dx * (l.y2 - y0) - dy * (l.x2 - x0) < 0); };

/** may a friend open this door? a plain one, and not one that hides a secret: that would give it away */
export const opens = (map, s) => { const m = s.machine; return !!m && m.type === 'door' && m.by === 'use' && !m.key && !s.secret && !hides(map, s); };
/** is there a secret next to it, or just behind the frame it stands in? */
const hides = (map, s) => piecesOf(map).of(s).some((a) => a.near.some((b) => b.s.secret || (b.area < 8000 && b.near.some((c) => c.s.secret))));

export function createRoutes(g, kinds) {
  const map = g.map, S = map.sectors, G = map.grid, x0 = Math.floor(G.x / STEP) * STEP + 4.137, y0 = Math.floor(G.y / STEP) * STEP + 4.211, w = Math.ceil(G.w * G.size / STEP) + 1, h = Math.ceil(G.h * G.size / STEP) + 1;
  const grid = new Int32Array(w * h).fill(-1), X = [], Y = [], sec = [], I = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = x0 + i * STEP, y = y0 + j * STEP, s = sectorAt(map, x, y); if (s) { grid[j * w + i] = X.length; X.push(x); Y.push(y); sec.push(s); I.push(j * w + i); } }
  const n = X.length, plain = S.map((s) => !s.machine || s.machine.type === 'light'), door = S.map((s) => opens(map, s)), lift = S.map((s) => !!s.machine && s.machine.type === 'lift');
  // what lies between a place and the next one east (0) and north (1): null solid, [] nothing, or the borders gone over
  const cross = new Array(n * 2);
  for (let c = 0; c < n; c++) for (let k = 0; k < 2; k++) {
    const i = I[c] % w + NB[k][0], j = (I[c] / w | 0) + NB[k][1], o = i < w && j < h ? grid[j * w + i] : -1; let got = o < 0 ? null : [];
    if (got) linesIn(map, X[c], Y[c], X[o], Y[o], (l) => { if (!got || !over(l, X[c], Y[c], X[o], Y[o])) return; if (!l.back || l.block) { got = null; return; } const A = S[l.front.sector], B = S[l.back.sector]; if (A !== B) got.push([A, B]); });
    cross[c * 2 + k] = got;
  }
  /** is the border between two sectors open to somebody this tall, now? */
  const fits = (A, B, tall) => { const a = door[A.i] ? Math.max(A.ceil, A.machine.open) : A.ceil, b = door[B.i] ? Math.max(B.ceil, B.machine.open) : B.ceil; return Math.abs(A.floor - B.floor) <= UP && Math.min(a, b) - Math.max(A.floor, B.floor) >= tall; };

  function size(r, tall) {
    const ok = new Uint8Array(n), px = Float32Array.from(X), py = Float32Array.from(Y), near = [], pots = new Map(), edge = new Uint8Array(n * 2), hard = new Map();      // edge: 0 shut for good, 1 open for good, 2 ask now
    const isHard = (l) => { let v = hard.get(l); if (v === undefined) { const A = S[l.front.sector], B = l.back && S[l.back.sector]; hard.set(l, v = !B || !!l.block || (A !== B && plain[A.i] && plain[B.i] && !fits(A, B, tall))); } return v; };
    const solids = g.solids.filter((s) => !s.pot), full = g.solids.filter((s) => s.pot);
    for (let c = 0; c < n; c++) {
      const s = sec[c]; if (plain[s.i] && s.ceil0 - s.floor0 < tall) continue; near.length = 0; const R = r + NUDGE; linesIn(map, X[c] - R, Y[c] - R, X[c] + R, Y[c] + R, (l) => { if (isHard(l)) near.push(l); }); let x = X[c], y = Y[c], good = false;
      for (let t = 0; t < 14; t++) {      // a little aside, so that a wide friend finds the middle of a narrow way
        let worst = 0.3, ax = 0, ay = 0; const push = (qx, qy, R) => { const ex = x - qx, ey = y - qy, d = Math.hypot(ex, ey); if (R - d > worst && d > 1e-6) { worst = R - d; ax = ex / d; ay = ey / d; } };
        for (const l of near) { const u = Math.max(0, Math.min(1, ((x - l.x1) * l.dx + (y - l.y1) * l.dy) / (l.len * l.len))); push(l.x1 + l.dx * u, l.y1 + l.dy * u, r); } for (const q of solids) if (Math.abs(q.x - x) < 70 && Math.abs(q.y - y) < 70) push(q.x, q.y, r + q.r);
        if (worst === 0.3) { good = true; break; } x += ax * (worst + 0.05); y += ay * (worst + 0.05); if (Math.hypot(x - X[c], y - Y[c]) > NUDGE) break;
      }
      if (!good) continue; ok[c] = 1; px[c] = x; py[c] = y; const ps = full.filter((q) => Math.hypot(q.x - x, q.y - y) < q.r + r); if (ps.length) pots.set(c, ps);
    }
    for (let c = 0; c < n; c++) for (let k = 0; k < 2; k++) { const v = cross[c * 2 + k]; if (!ok[c] || !v) continue; let e = 1; for (const [A, B] of v) if (plain[A.i] && plain[B.i]) { if (!fits(A, B, tall)) { e = 0; break; } } else e = 2; edge[c * 2 + k] = e; }
    return { r, tall, ok, px, py, edge, pots, dist: new Float32Array(n).fill(Infinity), next: new Int32Array(n).fill(-1), spare: null, job: null, at: -9, from: -1, ask: new Set(), late: false };
  }
  /** the place k steps round from c when a friend of this size can go there now, or -1 */
  function to(C, c, k) {
    const a = I[c] % w + NB[k][0], b = (I[c] / w | 0) + NB[k][1]; if (a < 0 || b < 0 || a >= w || b >= h) return -1; const o = grid[b * w + a]; if (o < 0 || !C.ok[o]) return -1;
    if (k < 4) { const q = k < 2 ? c * 2 + k : o * 2 + k - 2, e = C.edge[q]; if (e === 1) return o; if (!e) return -1; for (const [A, B] of cross[q]) if (!fits(A, B, C.tall)) return -1; return o; }
    const p = grid[(I[c] / w | 0) * w + a], q = grid[b * w + I[c] % w]; if (p < 0 || q < 0 || !C.ok[p] || !C.ok[q]) return -1;      // aslant only over open floor
    const E = (m, v) => C.edge[m * 2 + v] === 1 && cross[m * 2 + v].length === 0, dx = NB[k][0] > 0, dy = NB[k][1] > 0;
    return E(dx ? c : p, 0) && E(dy ? p : o, 1) && E(dy ? c : q, 1) && E(dx ? q : o, 0) ? o : -1;
  }
  /** the nearest place of this size to stand for a body at x, y, z, or -1 */
  function here(C, x, y, z, reach = 2) {
    const i = Math.round((x - x0) / STEP), j = Math.round((y - y0) / STEP); let best = -1, least = 1e9;
    for (let b = j - reach; b <= j + reach; b++) for (let a = i - reach; a <= i + reach; a++) { if (a < 0 || b < 0 || a >= w || b >= h) continue; const c = grid[b * w + a]; if (c < 0 || !C.ok[c] || Math.abs(sec[c].floor - z) > 40) continue; const d = Math.hypot(C.px[c] - x, C.py[c] - y); if (d >= least) continue; if (d > 10 && walled(x, y, C.px[c], C.py[c], C.tall)) continue; least = d; best = c; }
    return best;
  }
  function walled(ax, ay, bx, by, tall) { let no = false; linesIn(map, Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by), (l) => { if (!no && over(l, ax, ay, bx, by) && (!l.back || l.block || (l.front.sector !== l.back.sector && !fits(S[l.front.sector], S[l.back.sector], tall)))) no = true; }); return no; }
  /** can it walk straight from place c to x, y? short: how near is near enough */
  function straight(C, c, x, y, short = 0) {
    const ax = X[c], ay = Y[c], d = Math.hypot(x - ax, y - ay), m = Math.ceil((d - short) / 11); let at = c;
    for (let i = 1; i <= m; i++) {
      const t = Math.min(1, i * 11 / d), a = Math.round((ax + (x - ax) * t - x0) / STEP), b = Math.round((ay + (y - ay) * t - y0) / STEP), ca = I[at] % w, cb = I[at] / w | 0, da = a - ca, db = b - cb; if (!da && !db) continue; if (da > 1 || da < -1 || db > 1 || db < -1) return false;
      if (da && db) { const kx = da > 0 ? 0 : 2, ky = db > 0 ? 1 : 3; let o = to(C, at, kx), q = o < 0 ? -1 : to(C, o, ky); if (q < 0) { o = to(C, at, ky); q = o < 0 ? -1 : to(C, o, kx); } if (q < 0) return false; at = q; } else { const q = to(C, at, da > 0 ? 0 : da < 0 ? 2 : db > 0 ? 1 : 3); if (q < 0) return false; at = q; }
      if (lift[sec[at].i] || (C.pots.size && blocked(C, at))) return false;
    }
    return true;
  }
  const blocked = (C, c) => { const p = C.pots.get(c); return !!p && p.some((q) => g.solids.includes(q)); };

  /* the work itself, in slices: outwards from him, cheapest first, until everybody who asked is reached; then from the nearest places for those who cannot be */
  const heapK = [], heapV = [];
  const push = (v, k) => { let i = heapK.length; heapK.push(k); heapV.push(v); while (i) { const p = (i - 1) >> 1; if (heapK[p] <= k) break; heapK[i] = heapK[p]; heapV[i] = heapV[p]; i = p; } heapK[i] = k; heapV[i] = v; };
  const pop = () => { const v = heapV[0], k = heapK.pop(), u = heapV.pop(), m = heapK.length; if (m) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= m) break; if (c + 1 < m && heapK[c + 1] < heapK[c]) c++; if (heapK[c] >= k) break; heapK[i] = heapK[c]; heapV[i] = heapV[c]; i = c; } heapK[i] = k; heapV[i] = u; } return v; };
  const done = new Uint8Array(n); let spent = 0;
  function* work(C, goal, ask) {
    const D = C.spare ? C.spare.dist.fill(Infinity) : new Float32Array(n).fill(Infinity), N = C.spare ? C.spare.next : new Int32Array(n), p = g.player, left = new Set(ask), gx = p.x, gy = p.y; done.fill(0); heapK.length = heapV.length = 0; let more = 400;
    if (goal >= 0) { D[goal] = 0; N[goal] = goal; push(goal, 0); }
    for (;;) {
      while (heapK.length) {
        if (--spent <= 0) yield; const c = pop(); if (done[c]) continue; done[c] = 1; left.delete(c); if (!left.size && --more < 0) break;
        if (lift[sec[c].i]) continue;      // nobody steps on to a lift, so no way leads over one; off it is fine
        const wait = S[sec[c].i].machine && sec[c].machine.type === 'crusher' && g.works[sec[c].i].st !== 'idle' ? 500 : 0;
        for (let k = 0; k < 8; k++) { const o = to(C, c, k); if (o < 0 || done[o] || (C.pots.size && blocked(C, o))) continue; const d = D[c] + (k < 4 ? STEP : STEP * 1.414) + wait + (door[sec[c].i] && sec[c].ceil - sec[c].floor < C.tall ? 30 : 0); if (d < D[o]) { D[o] = d; N[o] = c; push(o, d); } }
      }
      if (!left.size) break; const c = left.values().next().value; left.delete(c); if (done[c] || D[c] < Infinity) continue;
      // no way from here: everywhere it can get to, and which of those is nearest him
      const seen = new Set([c]), todo = [c]; let best = c, least = 1e9;
      for (let i = 0; i < todo.length; i++) { if (--spent <= 0) yield; const a = todo[i], d = Math.hypot(C.px[a] - gx, C.py[a] - gy); if (d < least && !lift[sec[a].i]) { least = d; best = a; } for (let k = 0; k < 4; k++) { const o = to(C, a, k); if (o >= 0 && !seen.has(o) && !lift[sec[o].i] && !(C.pots.size && blocked(C, o))) { seen.add(o); todo.push(o); } } }
      D[best] = FAR; N[best] = best; push(best, FAR); more = 400;
    }
    C.spare = { dist: C.dist, next: C.next }; C.dist = D; C.next = N;
  }
  const sizes = SIZES.map(() => null), of = {}; for (const [who, F] of kinds) { const i = SIZES.findIndex(([r, t]) => r >= F.r && t >= F.h); if (i < 0) continue; of[who] = sizes[i] || (sizes[i] = size(...SIZES[i])); }
  const all = sizes.filter(Boolean); let busy = null, turn = 0;
  const R = {
    places: n, sizes: all, of: (who) => of[who] || null, here, straight, runs: 0,
    /** where a friend of this size at place c should walk next: { x, y, end } with end: this is as near as it gets; or null while nobody knows yet */
    ask(C, c, out) {
      C.ask.add(c); const D = C.dist; if (!(D[c] < Infinity)) { C.late = true; return null; }
      let at = c, best = c; for (let i = 1; i <= 12; i++) { const o = C.next[at]; if (o === at || o < 0) break; at = o; if (i < 3 || i === 4 || i === 6 || i === 9 || i === 12) { if (i === 1 || straight(C, c, X[at], Y[at])) best = at; else break; } }
      out.x = C.px[best]; out.y = C.py[best]; out.end = D[c] >= FAR && D[c] - FAR < C.r + 24; out.none = D[c] >= FAR; return out;
    },
    step() {
      spent = WORK;
      while (spent > 0) {
        if (!busy) {
          let C = null; for (let i = 0; i < all.length && !C; i++) { const q = all[(turn + i) % all.length]; if (q.ask.size && g.time - q.at >= (q.late ? 0.1 : AGAIN)) { C = q; turn += i + 1; } } if (!C) return;
          const p = g.player; C.late = false; C.at = g.time; C.goal = p.ground || C.goal === undefined ? here(C, p.x, p.y, p.z, C.r > 24 ? 3 : 2) : C.goal; C.job = work(C, C.goal, C.ask); C.ask = new Set(); busy = C; R.runs++;
        }
        if (busy.job.next().done) { busy.job = null; busy = null; }
      }
    },
  };
  return R;
}
