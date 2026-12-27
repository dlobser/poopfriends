// Draws a clayCraft file with clayCraft's own renderer, on a hidden canvas of its own.
//   const studio = await createStudio(); const pics = await studio.draw(url, { scale, layers })   -> [{ name, canvas, rect }], one a layer (pose)
import * as docApi from '../claycraft/js/core/doc.js';
import * as geom from '../claycraft/js/geom/path.js';
import * as particles from '../claycraft/js/core/particles.js';
import * as field from '../claycraft/js/core/field.js';
import { createStore } from '../claycraft/js/core/store.js';
import { parse, decodeAssets } from '../claycraft/js/io/project.js';
import { init } from '../claycraft/js/render/index.js';

export async function createStudio() {
  const gl = document.createElement('canvas'); gl.width = gl.height = 16;
  const app = { store: createStore(), doc: docApi, geom, particles, field, els: { gl, viewport: document.createElement('div') }, requestRender() {}, status() {}, viewSize: () => [16, 16], missing: [] };
  const renderer = await init(app);
  return {
    renderer, app,
    async draw(url, { scale = 1, whole = false, background = false, maps = ['lit'] } = {}) {
      const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error(url + ': ' + r.status);
      const p = parse(await r.text()), a = await decodeAssets(p.assets); app.store.load(p.doc, p.paint, a.map);
      const doc = app.store.doc, out = [], jobs = whole ? [{ name: doc.name, id: null }] : doc.layers.filter((l) => l.visible && l.items.length);
      for (const l of jobs) {
        const rect = whole ? { x: 0, y: 0, w: doc.canvas.w, h: doc.canvas.h } : box(doc, l), m = await renderer.readMaps({ scale, rect, layers: whole ? null : [l.id], background, shadow: true, detail: true, maps });
        const c = document.createElement('canvas'), pic = m[maps[0]]; c.width = pic.width; c.height = pic.height; c.getContext('2d').putImageData(pic, 0, 0); out.push({ name: l.name, canvas: c, rect });
      }
      return out;
    },
  };
}
function box(doc, layer) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const it of layer.items) { if (!it.visible) continue; const b = geom.itemCanvasBounds(it, null); if (b) { x0 = Math.min(x0, b.x0); y0 = Math.min(y0, b.y0); x1 = Math.max(x1, b.x1); y1 = Math.max(y1, b.y1); } }
  const m = 34; x0 = Math.max(0, Math.floor(x0 - m)); y0 = Math.max(0, Math.floor(y0 - m)); return { x: x0, y: y0, w: Math.min(doc.canvas.w, Math.ceil(x1 + m)) - x0, h: Math.min(doc.canvas.h, Math.ceil(y1 + m)) - y0 };
}
