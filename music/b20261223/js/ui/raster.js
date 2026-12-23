// Raster cache: every SVG drawing is turned into a bitmap once, and <img>s show the bitmap.
//
// Why. The characters, head stickers and backdrops are SVG data: URLs with wobble filters inside
// (two feTurbulence + two feDisplacementMap each, plus dilates on the stickers). An <img> showing
// SVG is a vector drawing as far as the browser is concerned: every time the layer it sits on is
// painted again (a plate lights up, a pose changes, a backdrop slides, the size changes) the whole
// drawing and its filters are rasterised again. On a phone that is most of a frame, every step.
// A bitmap costs one textured quad.
//
//   show(img, src, w, h, prio)   make `img` show `src` (an SVG URL) as a w x h pixel bitmap. Until that
//                                bitmap exists the img shows the best stand-in there is: another size
//                                of the same drawing, or the SVG itself. So everything works at once
//                                and gets cheap a moment later.
//   ask(src, w, h, prio)         -> Promise<blob URL | null>; warms the cache without an <img>
//   have(src, w, h)              -> blob URL | null, right now
//   best(src, w)                 -> blob URL of the nearest ready size | null
//   sprite(src, w, h, prio)      -> a handle { bmp, w, h, state } for canvas drawing: handle.bmp is an
//                                ImageBitmap (or a canvas) once state is 'ready', null before that and
//                                again after the cache has let it go (state 'gone': ask again).
//                                Call touch(handle) when you draw it so the cache knows it is in use.
//                                release(handle) frees a one-off bitmap at once.
//   headPx(), posePx(cssWidth)   bitmap sizes chosen for this device
//   stats()                      { count, bytes, decoded, pending } for testers
//
// Work is done one drawing at a time in idle time (requestIdleCallback, or a slow timer where that
// is missing), most wanted first; drawings asked for with prio 0 or less wait while the app says it
// is busy (idleOnly). Sizes are device pixels. For <img> use, PNG blobs are held as object URLs and
// the browser keeps the decoded pixels only for bitmaps that are on screen: at most LIMIT.bytes of
// PNG. For canvas use, decoded bitmaps are held: at most LIMIT.pixels pixels (4 bytes each). Beyond
// either limit the least recently used drawings go.
// If rasterising is not possible (an old browser that taints the canvas, a blank result) the SVG
// simply stays.

const MB = 1048576;
const dpr = () => Math.min(3, Math.max(1, globalThis.devicePixelRatio || 1));
const small = () => Math.min(globalThis.screen?.width ?? 1e4, globalThis.screen?.height ?? 1e4) < 600;

export const LIMIT = { bytes: (small() ? 24 : 48) * MB, pixels: small() ? 13e6 : 26e6 };

const entries = new Map();     // key -> entry { key, src, w, h, url, bytes, state, prio, used, waiters }
const bySrc = new Map();       // src -> Map(w -> entry)
const wants = new WeakMap();   // img -> key it is waiting for
let queue = [], running = false, clock = 0, total = 0, totalPx = 0, dead = false, scheduled = 0;
let busyNow = () => false;
const sprites = new Map();     // key -> sprite handle

const keyOf = (src, w, h) => `${w}x${h}|${src}`;

// ---------- sizes for this device ----------
// Head stickers are shown between about 20 and 100 CSS pixels wide; one bitmap serves them all.
export const headPx = () => (dpr() > 1.25 ? 256 : 160);
// A pose shown `cssWidth` CSS pixels wide: the next size up on a coarse ladder, so that a stage that
// changes size a little (a new band member, a resize) does not ask for every drawing again.
const LADDER = [64, 96, 128, 160, 192, 224, 256, 288, 320, 360, 400, 448, 512, 576, 640, 720, 800, 960];
export function posePx(cssWidth, scale = dpr()) {
  const need = cssWidth * scale * 0.94;                 // within 6%: nobody can see that
  return LADDER.find((s) => s >= need) ?? LADDER[LADDER.length - 1];
}
export const ladderBelow = (px) => [...LADDER].reverse().find((s) => s <= px) ?? LADDER[0];

// ---------- lookups ----------
// Marks an entry as just used. The stage does this for every bitmap in every frame, so the time comes
// from beat() (once a frame) while frames are being drawn, not from the clock each time.
let beatAt = 0, beatSeen = 0;
export function beat(now) { beatAt = now; beatSeen = clock; }
export function touch(e) { e.used = ++clock; e.at = clock - beatSeen < 4000 && beatAt ? beatAt : performance.now(); return e; }

export function have(src, w, h) {
  const e = entries.get(keyOf(src, w, h));
  return e?.state === 'ready' ? touch(e).url : null;
}

// The ready bitmap closest to `w` wide: the smallest one that is big enough, else the biggest there is.
export function best(src, w = 0) {
  const sizes = bySrc.get(src);
  if (!sizes) return null;
  let up = null, down = null;
  for (const e of sizes.values()) {
    if (e.state !== 'ready') continue;
    if (e.w >= w) { if (!up || e.w < up.w) up = e; } else if (!down || e.w > down.w) down = e;
  }
  const e = up ?? down;
  return e ? touch(e).url : null;
}

export function ask(src, w, h, prio = 1) {
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
  const key = keyOf(src, w, h);
  let e = entries.get(key);
  if (e) {
    touch(e);
    if (e.state === 'ready') return Promise.resolve(e.url);
    if (e.state === 'failed') return Promise.resolve(null);
    e.prio = Math.max(e.prio, prio);
  } else {
    if (dead || typeof document === 'undefined') return Promise.resolve(null);
    e = { key, src, w, h, url: null, bytes: 0, state: 'queued', prio, used: ++clock, waiters: [] };
    entries.set(key, e);
    if (!bySrc.has(src)) bySrc.set(src, new Map());
    bySrc.get(src).set(w, e);
    queue.push(e);
    pump();
  }
  return new Promise((res) => e.waiters.push(res));
}

// Point an <img> at a drawing. Safe to call again with another size or another drawing.
export function show(img, src, w, h, prio = 1) {
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
  const key = keyOf(src, w, h);
  if (wants.get(img) === key) return;
  wants.set(img, key);
  const now = have(src, w, h);
  const standIn = now ?? best(src, w) ?? src;
  if (img.getAttribute('src') !== standIn) img.src = standIn;
  if (now) return;
  ask(src, w, h, prio).then((url) => {
    if (!url || wants.get(img) !== key) return;
    // decode before the swap, so the picture never blinks
    const probe = new Image();
    probe.src = url;
    const swap = () => { if (wants.get(img) === key) img.src = url; };
    (probe.decode ? probe.decode() : Promise.reject()).then(swap, swap);
  });
}

// ---------- bitmaps for canvas drawing ----------
export function sprite(src, w, h, prio = 1) {
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
  const key = `b${keyOf(src, w, h)}`;
  let e = sprites.get(key);
  if (e) { e.used = ++clock; hurry(e, prio); return e; }
  e = { key, src, w, h, bmp: null, state: 'queued', prio, used: ++clock, waiters: [], kind: 'bmp' };
  sprites.set(key, e);
  if (typeof document === 'undefined') { e.state = 'failed'; return e; }
  queue.push(e);
  pump();
  return e;
}
// A bitmap that is still waiting its turn is wanted more than it was: move it up.
export function hurry(e, prio) {
  if (e && e.state === 'queued' && prio > e.prio) { e.prio = prio; pump(); }
}
// Resolves with the handle once it is ready (or has failed).
export const ready = (e) => (e.state === 'ready' || e.state === 'failed' || e.state === 'gone' ? Promise.resolve(e) : new Promise((res) => e.waiters.push(() => res(e))));
// Done with a bitmap for good (a one-off picture): free it now instead of waiting for the cache to.
export function release(e) {
  if (!e || sprites.get(e.key) !== e) return;
  sprites.delete(e.key);
  const i = queue.indexOf(e);
  if (i >= 0) queue.splice(i, 1);
  if (e.state === 'ready') { totalPx -= e.w * e.h; letGo(e.bmp); }
  e.bmp = null; e.state = 'gone';
}
// Low-priority work (prio <= 0) waits while fn() is true: the band is playing, say.
export function idleOnly(fn) { busyNow = fn; }

// ---------- the worker loop ----------
function pump() {
  if (running || !queue.length) return;
  let top = -1e9;
  for (const q of queue) if (q.prio > top) top = q.prio;
  const urgent = top >= 4;                               // wanted on screen right now: do not wait for a quiet moment
  if (scheduled === 2 || (scheduled === 1 && !urgent)) return;      // (a quiet-moment turn that is pending does not hold up an urgent one)
  scheduled = urgent ? 2 : 1;
  const go = () => { scheduled = 0; run(); };
  if (urgent) setTimeout(go, 0);
  else if (globalThis.requestIdleCallback) requestIdleCallback(go, { timeout: 400 });
  else setTimeout(go, 40);
}

async function run() {
  if (running || !queue.length) return;          // a job can be let go (release) between being queued and its turn
  // most wanted first; among equals, first come first served
  let pick = 0;
  for (let i = 1; i < queue.length; i++) if (queue[i].prio > queue[pick].prio) pick = i;
  if (queue[pick].prio <= 0 && busyNow()) { setTimeout(pump, 700); return; }      // only background work left: later
  const e = queue.splice(pick, 1)[0];
  if (!e) return;
  running = true;
  e.state = 'busy';
  let url = null;
  try {
    const out = await rasterise(e);
    if (e.kind === 'bmp') {
      if (sprites.get(e.key) !== e) { letGo(out); e.state = 'gone'; }      // let go while it was being made
      else { e.bmp = out; e.state = 'ready'; e.at = performance.now(); totalPx += e.w * e.h; trimPx(e); }
    } else {
      url = URL.createObjectURL(out);
      e.url = url; e.bytes = out.size; e.state = 'ready';
      total += out.size;
      trim();
    }
  } catch (err) {
    e.state = 'failed';
    if (e.kind === 'bmp' && (e.tries = (e.tries ?? 0) + 1) < 3) {         // a first try can come out blank: go again
      e.state = 'queued';
      queue.push(e);
      running = false;
      setTimeout(pump, 120);
      return;
    }
    if (e.kind !== 'bmp' && ++fails >= 3 && !anyReady()) {                 // this browser cannot do it: stop trying, the SVGs stay
      dead = true;
      for (const q of queue.filter((x) => x.kind !== 'bmp')) { q.state = 'failed'; for (const res of q.waiters.splice(0)) res(null); }
      queue = queue.filter((x) => x.kind === 'bmp');
    }
  }
  running = false;
  for (const res of e.waiters.splice(0)) res(url);
  pump();
}
let fails = 0;
const anyReady = () => { for (const e of entries.values()) if (e.state === 'ready') return true; return false; };

// Give the SVG the pixel size we want as its own size, so every browser draws it sharp at that size.
function sized(src, w, h) {
  const m = /^data:image\/svg\+xml[^,]*,/.exec(src);
  if (!m || /;base64/i.test(m[0])) return null;
  let svg;
  try { svg = decodeURIComponent(src.slice(m[0].length)); } catch { return null; }
  const open = /<svg\b[^>]*>/.exec(svg);
  if (!open) return null;
  const tag = open[0].replace(/\s(width|height)="[^"]*"/g, '').replace(/^<svg\b/, `<svg width="${w}" height="${h}"`);
  return m[0] + encodeURIComponent(svg.slice(0, open.index) + tag + svg.slice(open.index + open[0].length));
}

const loaded = (img) => new Promise((res, rej) => {
  if (img.complete && img.naturalWidth) res();
  else { img.onload = () => res(); img.onerror = () => rej(new Error('image failed')); }
});

let canvas = null, peek = null, bitmapWorks = null;

// Let a decoded picture go. An ImageBitmap is closed; a canvas (what stands in for one where
// createImageBitmap cannot take an SVG, Safari) has its backing store emptied, because iOS counts
// every canvas against a fixed budget until it is collected, and that can be a long time.
function letGo(bmp) {
  if (!bmp) return;
  if (bmp.close) bmp.close();
  else if ('width' in bmp) { try { bmp.width = bmp.height = 0; } catch { /* read-only: nothing to free */ } }
}

async function rasterise(e) {
  const img = new Image();
  img.decoding = 'async';
  img.src = sized(e.src, e.w, e.h) ?? e.src;
  await (img.decode ? img.decode().catch(() => loaded(img)) : loaded(img));
  // Where the browser can, let it draw the SVG off the main thread (createImageBitmap does in
  // Chromium); the canvas then only copies pixels.
  let source = img;
  if (bitmapWorks !== false && globalThis.createImageBitmap) {
    try { source = await createImageBitmap(img); bitmapWorks = true; } catch { bitmapWorks = false; source = img; }
  }
  if (e.kind === 'bmp') {
    // keep the decoded bitmap itself; where there is no ImageBitmap, a canvas of its own does the same job
    if (source !== img) {
      if (!blankSafe(source)) return source;
      source.close?.();
      bitmapWorks = false;
    }
    const own = document.createElement('canvas');
    own.width = e.w; own.height = e.h;
    own.getContext('2d').drawImage(img, 0, 0, e.w, e.h);
    if (blankSafe(own)) throw new Error('blank');
    return own;
  }
  canvas ??= document.createElement('canvas');
  canvas.width = e.w; canvas.height = e.h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, e.w, e.h);
  ctx.drawImage(source, 0, 0, e.w, e.h);
  source.close?.();
  if (blank(canvas)) {
    if (source !== img) {                    // the bitmap route drew nothing here: use the plain route from now on
      bitmapWorks = false;
      ctx.clearRect(0, 0, e.w, e.h);
      ctx.drawImage(img, 0, 0, e.w, e.h);
    }
    if (blank(canvas)) throw new Error('blank');
  }
  const blob = await new Promise((res, rej) => {
    try { canvas.toBlob((b) => (b ? res(b) : rej(new Error('no blob'))), 'image/png'); } catch (err) { rej(err); }
  });
  canvas.width = canvas.height = 1;          // let go of the big backing store
  return blob;
}

// True when nothing was drawn (some browsers draw an SVG with filters as nothing the first time).
function blank(c) {
  peek ??= document.createElement('canvas');
  peek.width = peek.height = 6;
  const p = peek.getContext('2d', { willReadFrequently: true });
  p.clearRect(0, 0, 6, 6);
  p.drawImage(c, 0, 0, 6, 6);
  const d = p.getImageData(0, 0, 6, 6).data;      // throws if the canvas is tainted: the caller gives up
  for (let i = 3; i < d.length; i += 4) if (d[i]) return false;
  return true;
}

const blankSafe = (c) => { try { return blank(c); } catch { return false; } };      // cannot look: take it on trust

// Too many decoded pixels: let the least recently drawn bitmaps go (never the one just made).
// A bitmap that was made or drawn in the last moment is on screen (or about to be): it stays, unless
// the cache is far over.
function trimPx(keep) {
  if (totalPx <= LIMIT.pixels) return;
  const now = performance.now();
  const old = [...sprites.values()].filter((e) => e.state === 'ready' && e !== keep).sort((a, b) => a.used - b.used);
  for (const e of old) {
    if (totalPx <= LIMIT.pixels * 0.9) break;
    if (e.at > now - 1500 && totalPx <= LIMIT.pixels * 1.35) continue;
    sprites.delete(e.key);
    totalPx -= e.w * e.h;
    letGo(e.bmp);
    e.bmp = null; e.state = 'gone';
  }
  // still over because everything was in use a moment ago: look again shortly
  if (totalPx > LIMIT.pixels && !trimTimer) trimTimer = setTimeout(() => { trimTimer = 0; trimPx(null); }, 2000);
}
let trimTimer = 0;

// Over the limit: forget the drawings nobody has wanted for longest. An <img> that still shows one
// keeps its picture; the next one to ask gets it made again.
function trim() {
  if (total <= LIMIT.bytes) return;
  const old = [...entries.values()].filter((e) => e.state === 'ready').sort((a, b) => a.used - b.used);
  for (const e of old) {
    if (total <= LIMIT.bytes * 0.85) break;
    drop(e);
  }
}
function drop(e) {
  entries.delete(e.key);
  bySrc.get(e.src)?.delete(e.w);
  if (!bySrc.get(e.src)?.size) bySrc.delete(e.src);
  if (e.url) { total -= e.bytes; URL.revokeObjectURL(e.url); }
}

// Drop every size of a drawing that is no longer used (a cat's old tint, say).
export function forget(src) {
  for (const e of [...(bySrc.get(src)?.values() ?? [])]) if (e.state === 'ready' || e.state === 'failed') drop(e);
}

export function stats() {
  let count = 0, decoded = 0, pending = 0;
  for (const e of entries.values()) {
    if (e.state === 'ready') { count++; decoded += e.w * e.h * 4; } else if (e.state !== 'failed') pending++;
  }
  let nb = 0;
  for (const e of sprites.values()) { if (e.state === 'ready') nb++; else if (e.state !== 'failed') pending++; }
  return { count, bytes: total, decoded, pending, works: !dead, offThread: bitmapWorks, sprites: nb, spritePixels: totalPx, spriteBytes: totalPx * 4 };
}

// Resolves when nothing is waiting to be drawn (for testers).
export async function settled() {
  while (queue.length || running) await new Promise((r) => setTimeout(r, 30));
}
