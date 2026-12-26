// Sprite atlas packing: rows of similar height, trying many widths and keeping the smallest result.
export function packRects(sizes, { gutter = 0, max = 8192 } = {}) {
  if (!sizes.length) return { w: 0, h: 0, pos: [] };
  const order = sizes.map((_, i) => i).sort((a, b) => sizes[b].h - sizes[a].h || sizes[b].w - sizes[a].w);
  const widest = Math.max(...sizes.map(s => s.w)), area = sizes.reduce((s, r) => s + (r.w + gutter) * (r.h + gutter), 0);
  let best = null;
  for (let t = 0; t < 40; t++) {
    const limit = Math.max(widest, Math.round(Math.sqrt(area) * (0.7 + t * 0.06))); if (limit > max) break;
    let x = 0, y = 0, row = 0, w = 0; const pos = [];
    for (const i of order) { const s = sizes[i]; if (x && x + s.w > limit) { x = 0; y += row + gutter; row = 0; } pos[i] = { x, y }; x += s.w + gutter; w = Math.max(w, x - gutter); row = Math.max(row, s.h); }
    const h = y + row, score = w * h * (1 + 0.1 * Math.abs(Math.log2(w / h)));
    if (h <= max && (!best || score < best.score)) best = { w, h, pos, score };
  }
  if (!best) throw new Error(`The sprites do not fit into one ${max} x ${max} atlas. Choose fewer things or a smaller scale.`);
  return { w: best.w, h: best.h, pos: best.pos };
}
