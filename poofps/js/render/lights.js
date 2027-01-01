// Which lights count, and which sectors each can reach. A light gets into the next sector only through a gap that is open now and within its
// reach: cheap (a walk over a few rooms a light), and no lamp shines through a solid wall or a shut door. No garbage.
import { sectorAt } from '../map/query.js';
export const MAX = 24;

export function createLights() {
  const pos = new Float32Array(MAX * 4), col = new Float32Array(MAX * 3), pick = new Array(MAX).fill(null), score = new Float64Array(MAX), at = new WeakMap(); let stack = new Int32Array(64), mark = new Int32Array(0), turn = 0;
  const L = {
    n: 0, pos, col,
    reset(map, parts) { mark = new Int32Array(parts.n); stack = new Int32Array(parts.n + 1); turn = 0; },
    /** data: four numbers a sector, and after them four a piece of a sector (mesh.js buildParts): floor, ceiling, light, and bit k for each light k that gets there */
    fill(map, parts, list, view, data) {
      const N = map.sectors.length; let n = 0; for (let i = 0; i < N; i++) data[i * 4 + 3] = 0; for (let p = 0, o = N * 4; p < parts.n; p++, o += 4) { const i = parts.sector[p] * 4; data[o] = data[i]; data[o + 1] = data[i + 1]; data[o + 2] = data[i + 2]; data[o + 3] = 0; }
      const c = Math.cos(view.angle), s = Math.sin(view.angle);
      for (let i = 0; list && i < list.length; i++) {
        const l = list[i], dx = l.x - view.x, dy = l.y - view.y, r = l.radius; if (!(r > 1) || dx * c + dy * s < -r) continue;      // all of it behind us
        const v = Math.sqrt(dx * dx + dy * dy) - r; if (n === MAX && v >= score[n - 1]) continue; let k = n < MAX ? n++ : MAX - 1; while (k > 0 && score[k - 1] > v) { score[k] = score[k - 1]; pick[k] = pick[k - 1]; k--; } score[k] = v; pick[k] = l;
      }
      for (let k = 0; k < n; k++) {
        const l = pick[k], r = l.radius; pos[k * 4] = l.x; pos[k * 4 + 1] = l.y; pos[k * 4 + 2] = l.z; pos[k * 4 + 3] = r; col[k * 3] = l.r; col[k * 3 + 1] = l.g; col[k * 3 + 2] = l.b;
        const first = sectorAt(map, l.x, l.y); if (!first) continue; const bit = 2 ** k; let top = 0; const start = parts.at(first.i, l.x, l.y); stack[top++] = start; mark[start] = ++turn;
        while (top) {
          const i = stack[--top], si = parts.sector[i], me = map.sectors[si], near = parts.near[i]; data[(N + i) * 4 + 3] += bit; if (!(Math.floor(data[si * 4 + 3] / bit) & 1)) data[si * 4 + 3] += bit;
          for (let j = 0; j < near.length; j++) {
            const w = map.lines[near[j]], a = parts.line[near[j] * 2], o = a === i ? parts.line[near[j] * 2 + 1] : a; if (mark[o] === turn) continue; const you = map.sectors[parts.sector[o]];
            if (Math.min(me.ceil, you.ceil) <= Math.max(me.floor, you.floor)) continue;
            const px = l.x - w.x1, py = l.y - w.y1; let t = (px * w.dx + py * w.dy) / (w.len * w.len); t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = px - w.dx * t, ey = py - w.dy * t; if (ex * ex + ey * ey >= r * r) continue;
            mark[o] = turn; stack[top++] = o;
          }
        }
      }
      for (let k = n; k < MAX; k++) pick[k] = null; L.n = n;
    },
    /** the light at one spot, for what Kengo holds: adds into out [r, g, b] */
    spot(mask, x, y, z, out) { for (let k = 0; k < L.n; k++) { if (!(Math.floor(mask / 2 ** k) & 1)) continue; const dx = pos[k * 4] - x, dy = pos[k * 4 + 1] - y, dz = pos[k * 4 + 2] - z, r = pos[k * 4 + 3], q = 1 - (dx * dx + dy * dy + dz * dz) / (r * r); if (q > 0) for (let j = 0; j < 3; j++) out[j] += col[k * 3 + j] * q * q * 0.8; } },
  };
  return L;
}
