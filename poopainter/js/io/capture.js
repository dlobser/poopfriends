// From the running app to a file: the picture, the living state, and the two of them in one PNG.
import { embed } from './png.js';
import { freeze, pack } from './pack.js';
import { STATE_VERSION } from './validate.js';
import { makeCanvas, dropCanvas, toBlob } from './images.js';

/** Run fn at the end of the next frame. A hidden tab has no frames, so then: right away. */
function atFrame(app, fn) {
  if (document.hidden) return Promise.resolve().then(fn);
  return new Promise((ok, no) => {
    let off = null, timer = 0;
    const go = () => {
      clearTimeout(timer); off();
      try { ok(fn()); } catch (err) { no(err); }
    };
    off = app.bus.on('frame', go);
    timer = setTimeout(go, 500);
  });
}

/** The painting as a 2D canvas, flies and eyes included, brush cursor left out. */
function takePicture(app, maxSide) {
  const src = app.renderer.stub ? null : app.renderer.exportImage({ transparent: false });
  if (!src || !src.width) throw new Error('the renderer gave no picture');
  const k = Math.min(1, maxSide / Math.max(src.width, src.height));
  const c = makeCanvas(src.width * k, src.height * k), ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, c.width, c.height);
  // The overlay canvas also holds the brush cursor, so ask life/ to draw its share again, at full
  // resolution; the overlay itself is the plan B.
  if (!app.life.stub) {
    ctx.save();
    try {
      ctx.setTransform(c.width / app.doc.w, 0, 0, c.height / app.doc.h, 0, 0);
      app.life.draw(ctx);
      ctx.restore();
    } catch (err) {
      console.warn('[io] life would not pose for the picture', err);
      ctx.restore();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const o = app.els.overlay;
      if (o.width && o.height) ctx.drawImage(o, 0, 0, c.width, c.height);
    }
  }
  return c;
}

/** Everything the painting is, copied into a Blob in one go so all of it is from the same instant. */
function takeState(app, surfaceImage) {
  const s = app.store.state, d = app.doc;
  const ask = (name, method) => {
    const m = app[name];
    if (m.stub || typeof m[method] !== 'function') return null;
    // a module that cannot be saved costs its own part, not the whole file
    try { return m[method]() || null; } catch (err) { console.error(`[io] ${name}.${method}`, err); return null; }
  };
  return freeze({
    v: STATE_VERSION,
    doc: { w: d.w, h: d.h, aspect: d.aspect, pw: d.pw, ph: d.ph, pxPerUnit: d.pxPerUnit },
    env: s.env,
    surface: s.surface,
    surfaceColor: s.surfaceColor,
    surfaceImage,
    brush: s.brush,
    time: app.sim.stub ? 0 : app.sim.time,
    sim: ask('sim', 'serialize'),
    layers: ask('renderer', 'exportLayers'),
    gas: ask('gas', 'exportPaint'),
    life: ask('life', 'serialize'),
    smell: app.smell.data,
  });
}

/**
 * @param {{live?: boolean, maxSide?: number, thumb?: boolean, onCapture?: () => void}} o
 * @returns {Promise<{blob: Blob, thumb: Blob|null, w: number, h: number}>}
 */
export function createBuilder(app, surface) {
  let queue = Promise.resolve();
  const builder = {
    active: 0,
    build(o = {}) {
      builder.active++;
      // one at a time: two full-size read-backs at once is how phones run out of memory
      const job = queue.then(() => run(o)).finally(() => { builder.active--; });
      queue = job.catch(() => {});
      return job;
    },
  };

  async function run({ live = true, maxSide = Infinity, thumb = false, onCapture }) {
    let photo = live ? await surface.bytes() : null;
    let photoOf = surface.current();
    let canvas = null, frozen = null, thumbBlob = null, w = 0, h = 0;
    try {
      canvas = await atFrame(app, () => takePicture(app, maxSide));
      w = app.doc.pw; h = app.doc.ph;
      if (live) {
        // the state is taken a frame later: two short hitches are kinder than one long one
        for (let tries = 0; surface.current() !== photoOf && tries < 3; tries++) {
          photo = await surface.bytes(); photoOf = surface.current();
        }
        frozen = await atFrame(app, () => takeState(app, photo));
      }
      if (onCapture) onCapture();
      if (thumb) {
        const k = Math.min(1, 480 / Math.max(canvas.width, canvas.height));
        const t = makeCanvas(canvas.width * k, canvas.height * k), c = t.getContext('2d');
        c.fillStyle = '#f4efe6'; // see-through paintings: JPEG has no alpha
        c.fillRect(0, 0, t.width, t.height);
        c.imageSmoothingQuality = 'high';
        c.drawImage(canvas, 0, 0, t.width, t.height);
        thumbBlob = await toBlob(t, 'image/jpeg', 0.82);
        dropCanvas(t);
      }
      const flat = await toBlob(canvas, 'image/png');
      if (flat.type !== 'image/png') throw new Error('the browser cannot write PNG');
      if (!live) return { blob: flat, thumb: thumbBlob, w, h };
      const payload = await pack(frozen);
      const pieces = embed(new Uint8Array(await flat.arrayBuffer()), payload);
      return { blob: new Blob(pieces, { type: 'image/png' }), thumb: thumbBlob, w, h };
    } finally { dropCanvas(canvas); }
  }
  return builder;
}
