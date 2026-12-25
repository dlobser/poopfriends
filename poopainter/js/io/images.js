// Canvas helpers, and the memory of which photo is being painted on (the store only says 'image').
import { PoopFileError } from './errors.js';
import { pngSize } from './png.js';

export const coarse = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return c;
}
/** Safari holds on to canvas memory until the size goes to zero. */
export const dropCanvas = (c) => { if (c) { c.width = 0; c.height = 0; } };

export const toBlob = (canvas, type, quality) => new Promise((ok, no) => {
  canvas.toBlob((b) => (b ? ok(b) : no(new Error('the browser could not encode the picture'))), type, quality);
});

/** Decode any image file to a canvas of at most `maxPixels`, right way up. */
export async function decodeImage(blob, maxPixels) {
  if (/svg/i.test(blob.type)) throw new PoopFileError('not-png', 'svg'); // can taint the canvas, which would break saving
  const size = pngSize(new Uint8Array(await blob.slice(0, 32).arrayBuffer()));
  if (size && (!size.width || !size.height || size.width * size.height > 150e6)) throw new PoopFileError('too-big', 'image too big');
  let img = null, url = '';
  try {
    if (typeof createImageBitmap === 'function') {
      try { img = await createImageBitmap(blob, { imageOrientation: 'from-image' }); } catch { img = null; }
    }
    if (!img) {
      url = URL.createObjectURL(blob);
      img = new Image();
      img.src = url;
      try { await img.decode(); } catch { throw new PoopFileError('not-png', 'not an image'); }
    }
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    if (!w || !h) throw new PoopFileError('not-png', 'image has no size');
    const k = Math.min(1, Math.sqrt(maxPixels / (w * h)), 4096 / Math.max(w, h));
    const c = makeCanvas(w * k, h * k), ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally {
    if (url) URL.revokeObjectURL(url);
    if (img && img.close) img.close();
  }
}

/** Remembers the photo behind the paint, so it can be saved, and refitted when the sheet changes shape. */
export function createSurfaceKeeper(app) {
  let source = null;  // the whole photo
  let placed = null;  // what the renderer was given: the photo cropped to the sheet's shape
  let png = null;     // Promise<Uint8Array> of `placed`, made when first needed
  const keeper = {
    /** true while a painting is being opened: the surface is about to be set, do not refit the old one */
    hold: false,
    /** paint on this photo */
    use(canvas) {
      source = canvas;
      const { w, h } = app.doc, iw = canvas.width, ih = canvas.height;
      // the middle of the photo, in the shape of the sheet, so nobody's friend gets stretched
      const k = Math.min(iw / w, ih / h), cw = w * k, ch = h * k;
      const c = makeCanvas(cw, ch);
      c.getContext('2d').drawImage(canvas, (iw - cw) / 2, (ih - ch) / 2, cw, ch, 0, 0, c.width, c.height);
      placed = c; png = null;
      app.actions.run('surface', { image: c });
    },
    current: () => (app.store.state.surface === 'image' ? placed : null),
    /** PNG bytes of the current photo, or null */
    async bytes() {
      const c = keeper.current();
      if (!c) return null;
      if (!png) png = toBlob(c, 'image/png').then(async (b) => new Uint8Array(await b.arrayBuffer()));
      const mine = png;
      try { return await mine; } catch (err) { if (png === mine) png = null; console.warn('[io] photo not saved', err); return null; }
    },
  };
  app.bus.on('action', (id, arg) => {
    if (id !== 'surface') return;
    const image = arg && arg.image;
    if (image && image === placed) return;
    source = placed = png = null;
    if (!image) return;
    // somebody else set a photo: keep a copy, theirs may be closed at any time
    try {
      const w = image.naturalWidth || image.width, h = image.naturalHeight || image.height;
      const k = Math.min(1, 2400 / Math.max(w, h));
      const c = makeCanvas(w * k, h * k);
      c.getContext('2d').drawImage(image, 0, 0, c.width, c.height);
      source = placed = c;
    } catch (err) { console.warn('[io] cannot keep that photo', err); }
  });
  app.bus.on('doc', () => {
    if (!keeper.hold && source && app.store.state.surface === 'image') keeper.use(source);
  });
  return keeper;
}
