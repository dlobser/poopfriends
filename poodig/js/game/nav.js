// The creatures' way to him. A coarse net (every 12 units) over the cells; every node knows how many seconds it is from there to the nearest hero, eating included.
// One net for each kind and each taste: a follower thinks eating is three times as slow as it is and so comes down his tunnels, a digger reckons honestly and cuts corners.
import { FIELD as F, MAT, MATS, KINDS } from '../core/catalog.js';
const S = 12, NX = F.W / S, NY = F.H / S, N = NX * NY, LOW = Math.floor((F.air - 22) / S), SQ = Math.SQRT2;
export const TASTE = [3, 1];
export function createNav(grid) {
  const W = grid.NX + 1, H = grid.NY + 1, sum = new Float32Array(W * H), heap = new Int32Array(N * 9), key = new Float32Array(N * 9), nets = {};
  function build(net, kind, taste, goals) {
    const K = KINDS[kind], c = new Float32Array(MATS), { cost, time } = net; for (let m = 0; m < MATS; m++) c[m] = m === 0 || m === MAT.WALL ? S / K.open : m === MAT.SWEET ? 6 : S / K.chew[m] * TASTE[taste];
    for (let j = 1; j < H; j++) { let row = 0; for (let i = 1; i < W; i++) { row += c[grid.mat[(j - 1) * grid.NX + i - 1]]; sum[j * W + i] = sum[(j - 1) * W + i] + row; } }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const x0 = Math.max(0, 2 * i - 2), x1 = Math.min(grid.NX, 2 * i + 4), y0 = Math.max(0, 2 * j - 2), y1 = Math.min(grid.NY, 2 * j + 4); cost[j * NX + i] = j < LOW || i < 1 || i > NX - 2 || j > NY - 2 ? Infinity : (sum[y1 * W + x1] - sum[y0 * W + x1] - sum[y1 * W + x0] + sum[y0 * W + x0]) / ((x1 - x0) * (y1 - y0)); }
    time.fill(Infinity); let n = 0; const push = (k, v) => { let i = n++; while (i) { const p = (i - 1) >> 1; if (key[p] <= v) break; key[i] = key[p]; heap[i] = heap[p]; i = p; } key[i] = v; heap[i] = k; };
    for (const h of goals) { const k = node(h.x, h.y); time[k] = 0; push(k, 0); }
    while (n) {
      const k = heap[0], v = key[0]; n--; if (n) { const lv = key[n], lk = heap[n]; let i = 0; for (;;) { let q = 2 * i + 1; if (q >= n) break; if (q + 1 < n && key[q + 1] < key[q]) q++; if (key[q] >= lv) break; key[i] = key[q]; heap[i] = heap[q]; i = q; } key[i] = lv; heap[i] = lk; } if (v > time[k]) continue;
      const x = k % NX, y = (k / NX) | 0, ck = cost[k] === Infinity ? 0 : cost[k]; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= NX || Y >= NY) continue; const q = Y * NX + X, cq = cost[q]; if (cq === Infinity) continue; const t = v + (ck + cq) * 0.5 * (dx && dy ? SQ : 1); if (t < time[q]) { time[q] = t; push(q, t); } }
    }
  }
  const node = (x, y) => { const i = Math.max(1, Math.min(NX - 2, Math.floor(x / S))), j = Math.max(LOW, Math.min(NY - 2, Math.floor(y / S))); return j * NX + i; };
  let tick = 0;
  return {
    S, NX, NY,
    /** the net of a kind and taste, as fresh as `age` steps */
    net(kind, taste, goals, now, age = 11, tag = '') { const name = kind + taste + tag, q = nets[name] || (nets[name] = { cost: new Float32Array(N), time: new Float32Array(N), at: -1e9 }); if (now - q.at >= age && (tick !== now || now - q.at > 30)) { tick = now; q.at = now; build(q, kind, taste, goals); } return q; },
    /** seconds from there to him (as that kind reckons) */
    time: (net, x, y) => net.time[node(x, y)],
    /** where to walk to from x, y: two nodes down the hill. -> [x, y] or null when there is nowhere to go */
    next(net, x, y, out) { let k = node(x, y); const T = net.time; if (net.at < 0) return null; for (let s = 0; s < 2; s++) { const i = k % NX, j = (k / NX) | 0; let best = s || T[k] < Infinity ? T[k] : Infinity, b = k; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = i + dx, Y = j + dy; if (X < 0 || Y < 0 || X >= NX || Y >= NY) continue; const q = Y * NX + X; if (T[q] < best) { best = T[q]; b = q; } } if (b === k) break; k = b; } if (T[k] === Infinity) return null; out[0] = (k % NX + 0.5) * S; out[1] = (((k / NX) | 0) + 0.5) * S; return out; },
    fresh() { for (const n in nets) nets[n].at = -1e9; },
  };
}
