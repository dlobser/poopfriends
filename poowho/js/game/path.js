// Finding the way round the furniture: a grid of cells, A* over it in eight directions, and the corners that are left when what can be walked straight is.
const CELL = 26, S2 = Math.SQRT2;
export function makeGrid(room, r) {
  const nx = Math.ceil((room.x1 - room.x0) / CELL), ny = Math.ceil((room.y1 - room.y0) / CELL), n = nx * ny, shut = new Uint8Array(n), g = { nx, ny, n, x0: room.x0, y0: room.y0, shut, room, area: new Int16Array(n), cost: new Float32Array(n), from: new Int16Array(n), seen: new Int32Array(n), done: new Int32Array(n), turn: 0, heap: new Int16Array(n * 8), key: new Float32Array(n * 8) };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = room.x0 + (i + 0.5) * CELL, y = room.y0 + (j + 0.5) * CELL; let bad = x < room.x0 + r - 4 || x > room.x1 - r + 4 || y < room.y0 + r - 4 || y > room.y1 - r + 4;
    for (const t of room.things) if (t.solid) { const dx = Math.max(0, Math.abs(x - t.x) - t.w / 2), dy = Math.max(0, Math.abs(y - t.y) - t.d / 2); if (dx * dx + dy * dy < r * r) bad = true; }
    shut[j * nx + i] = bad ? 1 : 0;
  }
  let a = 0; const todo = []; for (let c = 0; c < n; c++) if (!shut[c] && !g.area[c]) { a++; g.area[c] = a; todo.push(c); while (todo.length) { const k = todo.pop(), i = k % nx, j = (k / nx) | 0; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = i + u, q = j + v, m = q * nx + p; if (p >= 0 && q >= 0 && p < nx && q < ny && !shut[m] && !g.area[m]) { g.area[m] = a; todo.push(m); } } } }
  return g;
}
/** the open cell nearest to a place */
export function cellAt(g, x, y) {
  const i0 = Math.max(0, Math.min(g.nx - 1, Math.floor((x - g.x0) / CELL))), j0 = Math.max(0, Math.min(g.ny - 1, Math.floor((y - g.y0) / CELL))), c = j0 * g.nx + i0; if (!g.shut[c]) return c;
  let best = c, bd = 1e9; for (let R = 1; R < 6 && bd > 1e8; R++) for (let j = Math.max(0, j0 - R); j <= Math.min(g.ny - 1, j0 + R); j++) for (let i = Math.max(0, i0 - R); i <= Math.min(g.nx - 1, i0 + R); i++) { const k = j * g.nx + i; if (g.shut[k]) continue; const d = Math.hypot(g.x0 + (i + 0.5) * CELL - x, g.y0 + (j + 0.5) * CELL - y); if (d < bd) { bd = d; best = k; } }
  return best;
}
export const cellX = (g, c) => g.x0 + (c % g.nx + 0.5) * CELL, cellY = (g, c) => g.y0 + (((c / g.nx) | 0) + 0.5) * CELL;
export const reachable = (g, a, b) => g.area[a] > 0 && g.area[a] === g.area[b];
export const open = (g, x, y) => { const i = Math.floor((x - g.x0) / CELL), j = Math.floor((y - g.y0) / CELL); return i >= 0 && j >= 0 && i < g.nx && j < g.ny && !g.shut[j * g.nx + i]; };
/** can one walk straight from here to there? */
export function clear(g, ax, ay, bx, by) { const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 9); for (let i = 1; i < n; i++) if (!open(g, ax + (bx - ax) * i / n, ay + (by - ay) * i / n)) return false; return true; }

/** out: a list of [x, y, x, y ...] corners after the start, ending at (bx, by). false: no way */
export function findPath(g, ax, ay, bx, by, out) {
  out.length = 0; const a = cellAt(g, ax, ay), b = cellAt(g, bx, by); if (!reachable(g, a, b)) return false;
  if (a === b || clear(g, ax, ay, bx, by)) { out.push(bx, by); return true; }
  const { nx, ny, shut, cost, from, seen, done, heap, key } = g, T = ++g.turn, gi = b % nx, gj = (b / nx) | 0; let n = 0;
  const push = (c, k) => { let i = n++; while (i > 0) { const p = (i - 1) >> 1; if (key[p] <= k) break; heap[i] = heap[p]; key[i] = key[p]; i = p; } heap[i] = c; key[i] = k; };
  const pop = () => { const top = heap[0], c = heap[--n], k = key[n]; let i = 0; for (;;) { let q = 2 * i + 1; if (q >= n) break; if (q + 1 < n && key[q + 1] < key[q]) q++; if (key[q] >= k) break; heap[i] = heap[q]; key[i] = key[q]; i = q; } heap[i] = c; key[i] = k; return top; };
  const h = (c) => { const u = Math.abs(c % nx - gi), v = Math.abs(((c / nx) | 0) - gj); return Math.max(u, v) + (S2 - 1) * Math.min(u, v); };
  cost[a] = 0; seen[a] = T; from[a] = -1; push(a, h(a)); let ok = false;
  while (n > 0) {
    const c = pop(); if (done[c] === T) continue; done[c] = T; if (c === b) { ok = true; break; } const i = c % nx, j = (c / nx) | 0;
    for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) {
      if (!u && !v) continue; const p = i + u, q = j + v; if (p < 0 || q < 0 || p >= nx || q >= ny) continue; const m = q * nx + p; if (shut[m] || (u && v && (shut[j * nx + p] || shut[q * nx + i]))) continue;
      const k = cost[c] + (u && v ? S2 : 1); if (seen[m] === T && cost[m] <= k) continue; seen[m] = T; cost[m] = k; from[m] = c; if (n < heap.length) push(m, k + h(m));
    }
  }
  if (!ok) return false;
  const back = []; for (let c = b; c >= 0; c = from[c]) back.push(c); back.reverse();
  // leave out every corner that can be cut
  let px = ax, py = ay, i = 0; while (i < back.length - 1) { let j = back.length - 1; while (j > i + 1 && !clear(g, px, py, cellX(g, back[j]), cellY(g, back[j]))) j--; i = j; px = cellX(g, back[i]); py = cellY(g, back[i]); if (i < back.length - 1) out.push(px, py); }
  out.push(bx, by); return true;
}
