// Stand-in renderer: flat colours on a 2D canvas, same interface as the real one (CONTRACT.md, "render").
// It exists so the tools and panels can be built and tested before the clay renderer is finished.
import { itemColor, drawnItems } from '../core/doc.js';

export function init(app) {
  let canvas = app.els.gl, ctx = canvas.getContext('2d');
  if (!ctx) { const c = document.createElement('canvas'); c.id = 'gl'; c.width = canvas.width; c.height = canvas.height; c.style.cssText = canvas.style.cssText; canvas.replaceWith(c); canvas = app.els.gl = c; ctx = c.getContext('2d'); }   // the canvas already had a WebGL context
  const drawDoc = (c, doc, paint) => {
    for (const layer of doc.layers) {
      if (!layer.visible) continue;
      for (const it of drawnItems(layer)) {
        if (!it.visible) continue;
        c.save(); c.translate(it.x, it.y); c.rotate(it.rot * Math.PI / 180); c.scale(it.scale, it.scale);
        c.fillStyle = itemColor(doc, it); c.globalCompositeOperation = it.op === 'subtract' ? 'destination-out' : 'source-over';
        if (it.type === 'paint') {
          const s = paint.get(it.id); if (s) for (let i = 0; i < s.n; i++) { c.fillStyle = `rgb(${s.cr[i]},${s.cg[i]},${s.cb[i]})`; c.beginPath(); c.arc(s.x[i], s.y[i], s.r[i], 0, 6.2832); c.fill(); }
        } else {
          const { polys, rule } = app.geom.itemPolygons(it); c.beginPath();
          for (const p of polys) { for (let i = 0; i < p.length; i += 2) i ? c.lineTo(p[i], p[i + 1]) : c.moveTo(p[0], p[1]); c.closePath(); }
          c.fill(rule);
        }
        c.restore();
      }
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  };
  return {
    stub: true, stats: {},
    render(f) {
      const { doc, view } = f;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#17191c'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      const k = view.zoom * f.dpr; ctx.setTransform(k, 0, 0, k, -view.x * k, -view.y * k);
      ctx.fillStyle = doc.canvas.bg.mode === 'color' ? doc.canvas.bg.color : '#2a2d31'; ctx.fillRect(0, 0, doc.canvas.w, doc.canvas.h);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, doc.canvas.w, doc.canvas.h); ctx.clip(); drawDoc(ctx, doc, f.paint); ctx.restore();
    },
    async readMaps(opts = {}) {
      const doc = app.store.doc, s = opts.scale || 1, w = Math.round(doc.canvas.w * s), h = Math.round(doc.canvas.h * s);
      const c = new OffscreenCanvas(w, h), x = c.getContext('2d'); x.scale(s, s);
      if (opts.background && doc.canvas.bg.mode === 'color') { x.fillStyle = doc.canvas.bg.color; x.fillRect(0, 0, doc.canvas.w, doc.canvas.h); }
      drawDoc(x, doc, app.store.paint); const lit = x.getImageData(0, 0, w, h);
      return { w, h, x: 0, y: 0, lit, albedo: lit, normal: null, height: null, material: null, sdf: null };
    },
    pick() { return null; },
  };
}
