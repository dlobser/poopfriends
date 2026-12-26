// The game's view of the clay: a coarse grid of cells, and one particle per solid cell. Pure array work.
import { toCanvas, toLocal, drawnItems } from '../core/doc.js';
import { TILE, FIELD_THR, fieldSample, fieldBounds, fieldEmpty, keyTX, keyTY } from '../core/field.js';

/**
 * Average the maps over cells of `cell` document px. cover: RGBA image; height, sdf: Float32Array or null; docW, docH: canvas size.
 * solid = 1 where the clay covers at least half the cell. height = mean height of the covered part. sdf = mean distance (negative inside).
 */
export function cellGrid({ cover, height, sdf }, scale, cell, docW, docH) {
  const { width: w, height: h, data } = cover, gw = Math.ceil(docW / cell), gh = Math.ceil(docH / cell), k = cell * scale;
  const out = { gw, gh, solid: new Uint8Array(gw * gh), height: height ? new Float32Array(gw * gh) : null, sdf: sdf ? new Float32Array(gw * gh) : null };
  for (let gy = 0; gy < gh; gy++) {
    const y0 = Math.min(h - 1, Math.round(gy * k)), y1 = Math.max(y0 + 1, Math.min(h, Math.round((gy + 1) * k)));
    for (let gx = 0; gx < gw; gx++) {
      const x0 = Math.min(w - 1, Math.round(gx * k)), x1 = Math.max(x0 + 1, Math.min(w, Math.round((gx + 1) * k)));
      let a = 0, z = 0, d = 0;
      for (let y = y0; y < y1; y++) for (let x = x0, i = y * w + x0; x < x1; x++, i++) { const c = data[i * 4 + 3]; a += c; if (height) z += height[i] * c; if (sdf) d += sdf[i]; }
      const g = gy * gw + gx, n = (x1 - x0) * (y1 - y0);
      out.solid[g] = a * 2 >= 255 * n ? 1 : 0;
      if (height) out.height[g] = a ? z / a : 0;
      if (sdf) out.sdf[g] = d / n;
    }
  }
  return out;
}

/** Visit the cells whose centres lie inside the polygons (item-local points, moved to the canvas by `map`). */
function fillPolys({ polys, rule }, map, gw, gh, cell, visit) {
  const rows = new Map();
  for (const p of polys) {
    const n = p.length / 2; if (n < 3) continue;
    let [ax, ay] = map(p[2 * n - 2], p[2 * n - 1]);
    for (let i = 0; i < n; i++) {
      const [bx, by] = map(p[2 * i], p[2 * i + 1]), dir = by > ay ? 1 : -1, lo = Math.min(ay, by), hi = Math.max(ay, by);
      for (let r = Math.max(0, Math.ceil(lo / cell - 0.5)); r < gh && (r + 0.5) * cell < hi; r++) { const y = (r + 0.5) * cell; if (!rows.has(r)) rows.set(r, []); rows.get(r).push([ax + (y - ay) / (by - ay) * (bx - ax), dir]); }
      ax = bx; ay = by;
    }
  }
  for (const [r, list] of rows) {
    list.sort((a, b) => a[0] - b[0]); let wind = 0;
    for (let i = 0; i + 1 < list.length; i++) {
      wind += rule === 'nonzero' ? list[i][1] : 1; if (rule === 'nonzero' ? !wind : !(wind & 1)) continue;
      for (let x = Math.max(0, Math.ceil(list[i][0] / cell - 0.5)); x < gw && (x + 0.5) * cell < list[i + 1][0]; x++) visit(r * gw + x);
    }
  }
}

/** Visit the cells whose centres lie in an item's baked paint. */
function fillBaked(it, field, gw, gh, cell, visit) {
  const b = fieldBounds(field); if (!b) return;
  const c = [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]].map(([x, y]) => toCanvas(it, x, y)), X = c.map(p => p[0]), Y = c.map(p => p[1]);
  const gx0 = Math.max(0, Math.floor(Math.min(...X) / cell)), gx1 = Math.min(gw - 1, Math.floor(Math.max(...X) / cell)), gy0 = Math.max(0, Math.floor(Math.min(...Y) / cell)), gy1 = Math.min(gh - 1, Math.floor(Math.max(...Y) / cell));
  for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) { const p = toLocal(it, (gx + 0.5) * cell, (gy + 0.5) * cell); if (fieldSample(field, p[0], p[1])[4] >= FIELD_THR) visit(gy * gw + gx); }
}
/**
 * Baked paint as particles: one every `cell` canvas px on a grid that turns with the item, wherever there is paint. visit(x, y, r, [r, g, b]) in canvas px.
 * r is the size of the blobs that made that spot, held between half a cell (neighbours touch, no gaps) and one cell (the edge of the paint does not swell).
 */
function bakedParticles(it, field, cell, visit) {
  const step = cell / it.scale, side = TILE / field.res, out = [0, 0, 0, 0, 0, 0], first = t => Math.ceil(t * side / step - 0.5), byte = v => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (const key of field.tiles.keys()) {
    const tx = keyTX(key), ty = keyTY(key), i0 = first(tx), i1 = first(tx + 1), j1 = first(ty + 1);
    for (let j = first(ty); j < j1; j++) for (let i = i0; i < i1; i++) {
      const lx = (i + 0.5) * step, ly = (j + 0.5) * step, [r, g, b, A, W, M] = fieldSample(field, lx, ly, out); if (!(W >= FIELD_THR)) continue;
      const p = toCanvas(it, lx, ly), a = A > 0 ? 1 / A : 0; visit(p[0], p[1], Math.min(cell, Math.max(cell / 2, M / W * it.scale)), [byte(r * a), byte(g * a), byte(b * a)]);
    }
  }
}

/**
 * Which material and layer is on top in every cell, from the shapes themselves: { material, layer } as Int16Array, -1 where nothing is.
 * layers: the visible layers, bottom first. Cells that are solid only because of melting or softening take the value of the nearest cell.
 */
export function cellOwners(doc, layers, paint, itemPolygons, { gw, gh, solid }, cell) {
  const N = gw * gh, material = new Int16Array(N).fill(-1), layer = new Int16Array(N).fill(-1), top = new Float32Array(N), own = new Int16Array(N), mat = new Map(doc.materials.map((m, i) => [m.id, i]));
  layers.forEach((l, li) => {
    own.fill(-1);
    for (const it of drawnItems(l)) {     // strokes too, each with its own material
      if (!it.visible) continue;
      const m = mat.get(it.material) ?? 0, hgt = it.surface.height, cut = it.op === 'subtract';
      // a cut only uncovers what is below when it goes right through
      const visit = g => { if (!cut) { top[g] = it.owner && own[g] >= 0 ? Math.max(top[g], hgt) : hgt; own[g] = m; } else if (hgt >= top[g]) own[g] = -1; };
      if (it.type === 'paint') {
        const s = paint.get(it.id); if (!s) continue; fillBaked(it, s.baked, gw, gh, cell, visit);
        for (let i = 0; i < s.n; i++) {
          const [x, y] = toCanvas(it, s.x[i], s.y[i]), r = s.r[i] * it.scale;
          for (let gy = Math.max(0, Math.ceil((y - r) / cell - 0.5)); gy < gh && (gy + 0.5) * cell <= y + r; gy++) for (let gx = Math.max(0, Math.ceil((x - r) / cell - 0.5)); gx < gw && (gx + 0.5) * cell <= x + r; gx++) if (((gx + 0.5) * cell - x) ** 2 + ((gy + 0.5) * cell - y) ** 2 <= r * r) visit(gy * gw + gx);
        }
      } else fillPolys(itemPolygons(it), (x, y) => toCanvas(it, x, y), gw, gh, cell, visit);
    }
    for (let g = 0; g < N; g++) if (own[g] >= 0) { material[g] = own[g]; layer[g] = li; }
  });
  let front = []; for (let g = 0; g < N; g++) if (material[g] >= 0) front.push(g);
  while (front.length) {
    const next = [];
    for (const g of front) { const x = g % gw; for (const j of [x ? g - 1 : -1, x < gw - 1 ? g + 1 : -1, g - gw, g + gw]) if (j >= 0 && j < N && solid[j] && material[j] < 0) { material[j] = material[g]; layer[j] = layer[g]; next.push(j); } }
    front = next;
  }
  for (let g = 0; g < N; g++) { if (!solid[g]) material[g] = layer[g] = -1; else if (material[g] < 0) { material[g] = 0; layer[g] = 0; } }
  return { material, layer };
}

export const PARTICLE_FIELDS = ['x', 'y', 'r', 'material', 'layer'];
/**
 * particles.bin: Float32, stride 5 (canvas px). First one per solid cell, then the paint, item by item: its baked paint, one
 * per cell step, then its live blobs as they are.
 * colors: Uint8, stride 4: r, g, b, kind (0 = grid, 1 = paint). In the result `paint` counts both kinds of paint, `baked` those from baked paint.
 */
export function buildParticles(doc, layers, paint, { grid = null, owners = null, cell = 4, color = () => [0, 0, 0], withPaint = true }) {
  let ng = 0, np = 0, nb = 0; if (grid) for (const v of grid.solid) ng += v;
  const mat = new Map(doc.materials.map((m, i) => [m.id, i])), sets = [];
  if (withPaint) layers.forEach((l, li) => { for (const it of l.items) { const s = it.type === 'paint' && it.visible && it.op !== 'subtract' && paint.get(it.id); if (s && (s.n || !fieldEmpty(s.baked))) { let n = 0; if (!fieldEmpty(s.baked)) bakedParticles(it, s.baked, cell, () => n++); sets.push([it, s, li]); np += s.n + n; nb += n; } } });
  const data = new Float32Array((ng + np) * 5), colors = new Uint8Array((ng + np) * 4); let k = 0;
  const add = (x, y, r, m, l, c, kind) => { data.set([x, y, r, m, l], k * 5); colors.set([c[0], c[1], c[2], kind], k * 4); k++; };
  if (grid) for (let g = 0; g < grid.solid.length; g++) if (grid.solid[g]) { const x = (g % grid.gw + 0.5) * cell, y = (Math.floor(g / grid.gw) + 0.5) * cell; add(x, y, cell / 2, owners.material[g], owners.layer[g], color(x, y), 0); }
  for (const [it, s, li] of sets) {
    const m = mat.get(it.material) ?? 0; if (!fieldEmpty(s.baked)) bakedParticles(it, s.baked, cell, (x, y, r, c) => add(x, y, r, m, li, c, 1));
    for (let i = 0; i < s.n; i++) { const [x, y] = toCanvas(it, s.x[i], s.y[i]); add(x, y, s.r[i] * it.scale, m, li, [s.cr[i], s.cg[i], s.cb[i]], 1); }
  }
  return { data, colors, count: k, grid: ng, paint: np, baked: nb };
}
