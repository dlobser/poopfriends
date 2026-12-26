// A closed relief mesh from the height map: front surface on a grid, flat back, straight side walls.
import { ticker } from './bytes.js';

const MAX_QUADS = 1.5e6;
/** cover: RGBA image and height: Float32Array at 1 pixel per document px. Returns { v: [x, y, z ...] (y up), uv, front, back, walls: [quads of vertex indices] }, faces counter-clockwise from outside. */
export function reliefMesh({ cover, height }, step, base = 2) {
  const { width: w, height: h, data } = cover, gw = Math.ceil(w / step), gh = Math.ceil(h / step), on = new Uint8Array(gw * gh); let quads = 0;
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    let a = 0, n = 0; for (let j = y * step; j < Math.min(h, (y + 1) * step); j++) for (let i = x * step; i < Math.min(w, (x + 1) * step); i++) { a += data[(j * w + i) * 4 + 3]; n++; }
    if (a * 2 >= 255 * n) { on[y * gw + x] = 1; quads++; }
  }
  if (!quads) throw new Error('There is no clay to make a mesh from.');
  // two cells touching only at a corner would pinch the surface there: fill one of the gaps between them
  for (let again = true; again;) { again = false; for (let y = 0; y + 1 < gh; y++) for (let x = 0; x + 1 < gw; x++) { const a = y * gw + x, b = a + 1, c = a + gw, d = c + 1; if (on[a] && on[d] && !on[b] && !on[c]) { on[b] = 1; quads++; again = true; } else if (on[b] && on[c] && !on[a] && !on[d]) { on[a] = 1; quads++; again = true; } } }
  if (quads > MAX_QUADS) throw new Error(`The mesh would have ${quads} squares. Choose a bigger step.`);
  const sw = gw + 1, index = new Int32Array(sw * (gh + 1)).fill(-1), v = [], uv = [], front = [], back = [], walls = [];
  const at = (x, y) => {
    const k = y * sw + x; if (index[k] >= 0) return index[k];
    const px = Math.min(w, x * step), py = Math.min(h, y * step); let z = 0, n = 0;
    for (const [i, j] of [[px - 1, py - 1], [px, py - 1], [px - 1, py], [px, py]]) if (i >= 0 && j >= 0 && i < w && j < h) { z += height[j * w + i]; n++; }
    const id = v.length / 3; v.push(px, h - py, z / n, px, h - py, -base); uv.push(px / w, 1 - py / h); return index[k] = id;      // front vertex, then its twin on the back
  };
  const solid = (x, y) => x >= 0 && y >= 0 && x < gw && y < gh && on[y * gw + x];
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    if (!on[y * gw + x]) continue;
    const a = at(x, y), b = at(x + 1, y), c = at(x, y + 1), d = at(x + 1, y + 1);
    front.push(a, c, d, b); back.push(a + 1, b + 1, d + 1, c + 1);
    const wall = (p, q) => walls.push(q, p, p + 1, q + 1);     // p -> q is how the front face runs along this side
    if (!solid(x - 1, y)) wall(a, c); if (!solid(x, y + 1)) wall(c, d); if (!solid(x + 1, y)) wall(d, b); if (!solid(x, y - 1)) wall(b, a);
  }
  return { v, uv, front, back, walls };
}

export async function toOBJ(m, name, mtl) {
  const t = ticker(), parts = [`# clayCraft relief mesh. 1 unit = 1 canvas px, y up, z toward the viewer.\nmtllib ${mtl}\no ${name}\n`]; let s = '';
  const flush = async () => { parts.push(s); s = ''; if (t.due()) await t.yield(); };
  for (let i = 0; i < m.v.length; i += 3) { s += `v ${+m.v[i].toFixed(3)} ${+m.v[i + 1].toFixed(3)} ${+m.v[i + 2].toFixed(3)}\n`; if (s.length > 200000) await flush(); }
  for (let i = 0; i < m.uv.length; i += 2) { s += `vt ${+m.uv[i].toFixed(6)} ${+m.uv[i + 1].toFixed(6)}\n`; if (s.length > 200000) await flush(); }
  s += 'usemtl clay\n';
  for (const [group, list, smooth] of [['front', m.front, '1'], ['back', m.back, 'off'], ['sides', m.walls, 'off']]) {
    s += `g ${group}\ns ${smooth}\n`;
    for (let i = 0; i < list.length; i += 4) { s += 'f'; for (let k = 0; k < 4; k++) s += ` ${list[i + k] + 1}/${(list[i + k] >> 1) + 1}`; s += '\n'; if (s.length > 200000) await flush(); }
  }
  parts.push(s); return new Blob(parts, { type: 'text/plain' });
}
export const toMTL = texture => `newmtl clay\nKa 0 0 0\nKd 1 1 1\nKs 0.1 0.1 0.1\nNs 20\nillum 2\nmap_Kd ${texture}\n`;
