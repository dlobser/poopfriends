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
//                                A bitmap that will not come out is tried again, then made smaller
//                                (handle.w and handle.h then say what it really is), and after a rest
//                                tried afresh (again(handle)): a picture is never given up for good.
//   headPx(), posePx(cssWidth)   bitmap sizes chosen for this device
//   LIMIT                        how much this device is trusted with (see "memory" below)
//   verify()                     lets go of bitmaps the phone has emptied behind our back
//   stats()                      { count, bytes, decoded, pending, ... } for testers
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

// ---------- memory: how much picture this device can be trusted with ----------
// A phone that runs out kills the tab, or (iOS) quietly draws nothing into a canvas, which is how a
// character goes missing. Nothing says how much there is, so it is guessed from what can be known:
//   navigator.deviceMemory   Chromium only, in GB: 2 or less is 'low', 4 or less 'mid'
//   an iPhone or iPad        says nothing. 'mid' at most; 'low' for the ones with the screen of an
//                            iPhone 8 or SE (under 390 wide at 2x, or 320 wide), which have 1 to 3 GB
//   anything else            'high' on a big screen, 'mid' on a phone-sized one
// pixels: decoded bitmaps kept for the stage (4 bytes each); `over` is how far past that the ones in
// use right now may take it. bytes: PNG kept for <img>s. close / back: the widest close-up and backdrop
// bitmaps the stage makes. patch: pixels of sharp backdrop made for a close shot.
// iOS also allows no canvas over 16.7 million pixels: AREA and SIDE keep every bitmap far below that.
const PROFILES = {
  low: { name: 'low', pixels: 5e6, over: 1.15, bytes: 12 * MB, close: 384, back: 1280, patch: 0 },
  mid: { name: 'mid', pixels: 10e6, over: 1.2, bytes: 24 * MB, close: 576, back: 1600, patch: 1e6 },
  high: { name: 'high', pixels: 26e6, over: 1.35, bytes: 48 * MB, close: 960, back: 2080, patch: 1.6e6 },
};
const AREA = 8e6, SIDE = 4096;
export function guessProfile(g = globalThis) {
  const nav = g.navigator ?? {}, scr = g.screen ?? {};
  const short = Math.min(scr.width ?? 1e4, scr.height ?? 1e4), ratio = g.devicePixelRatio || 1;
  const ua = String(nav.userAgent ?? '');
  const ios = /iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1);      // an iPad says it is a Mac
  if (nav.deviceMemory > 0) return nav.deviceMemory <= 2 ? 'low' : nav.deviceMemory <= 4 || short < 600 ? 'mid' : 'high';
  if (ios) return short <= 320 || (short < 390 && ratio < 3) ? 'low' : 'mid';
  return short < 600 ? 'mid' : 'high';
}
export const LIMIT = { ...PROFILES[guessProfile()] };
// Testers (and a device that turns out to have less than it looked): take another profile now.
export function setProfile(name) {
  if (!PROFILES[name]) return LIMIT.name;
  Object.assign(LIMIT, PROFILES[name]);
  trimPx(null);
  trim();
  return LIMIT.name;
}

// Both caches are looked up by drawing, then by size: src -> Map(size -> entry). A drawing is a data: URL
// of ten to eighty thousand characters, and the art module hands out the same string every time, so
// finding it in a Map costs nothing. (They used to be keyed by one long string, "WxH|src": a copy of
// the whole drawing for every size of it, made again for every look-up.)
const entries = new Set();     // every <img> entry { sk, src, w, h, url, bytes, state, prio, used, waiters }
const bySrc = new Map();       // src -> Map(size -> entry)
const wants = new WeakMap();   // img -> { src, w, h } it is waiting for
let queue = [], running = false, clock = 0, total = 0, totalPx = 0, dead = false, scheduled = 0;
let busyNow = () => false;
const sprites = new Set();     // every sprite handle that is held
const spriteBySrc = new Map(); // src -> Map(size -> sprite handle)

const sizeKey = (w, h) => w * 16384 + h;
const holds = (e) => spriteBySrc.get(e.src)?.get(e.sk) === e;
function unhold(e) {
  sprites.delete(e);
  const sizes = spriteBySrc.get(e.src);
  if (sizes?.get(e.sk) === e) { sizes.delete(e.sk); if (!sizes.size) spriteBySrc.delete(e.src); }
}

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
  const e = bySrc.get(src)?.get(sizeKey(w, h));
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
  const sk = sizeKey(w, h);
  let e = bySrc.get(src)?.get(sk);
  if (e) {
    touch(e);
    if (e.state === 'ready') return Promise.resolve(e.url);
    if (e.state === 'failed') return Promise.resolve(null);
    e.prio = Math.max(e.prio, prio);
  } else {
    if (dead || typeof document === 'undefined') return Promise.resolve(null);
    e = { sk, src, w, h, url: null, bytes: 0, state: 'queued', prio, used: ++clock, waiters: [] };
    entries.add(e);
    if (!bySrc.has(src)) bySrc.set(src, new Map());
    bySrc.get(src).set(sk, e);
    queue.push(e);
    pump();
  }
  return new Promise((res) => e.waiters.push(res));
}

// Point an <img> at a drawing. Safe to call again with another size or another drawing.
export function show(img, src, w, h, prio = 1) {
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
  const was = wants.get(img);
  if (was && was.w === w && was.h === h && was.src === src) return;
  const want = { src, w, h };
  wants.set(img, want);
  const now = have(src, w, h);
  const standIn = now ?? best(src, w) ?? src;
  if (img.getAttribute('src') !== standIn) img.src = standIn;
  if (now) return;
  ask(src, w, h, prio).then((url) => {
    if (!url || wants.get(img) !== want) return;
    // decode before the swap, so the picture never blinks
    const probe = new Image();
    probe.src = url;
    const swap = () => { if (wants.get(img) === want) img.src = url; };
    (probe.decode ? probe.decode() : Promise.reject()).then(swap, swap);
  });
}

// ---------- bitmaps for canvas drawing ----------
export function sprite(src, w, h, prio = 1) {
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
  const fit = Math.min(1, SIDE / Math.max(w, h), Math.sqrt(AREA / (w * h)));      // no bitmap is ever too big for a phone to hold
  if (fit < 1) { w = Math.max(1, Math.floor(w * fit)); h = Math.max(1, Math.floor(h * fit)); }
  const sk = sizeKey(w, h);
  let e = spriteBySrc.get(src)?.get(sk);
  if (e) { e.used = ++clock; hurry(e, prio); again(e); return e; }
  // (aw x ah is the size asked for; w x h is what the bitmap is, less if it had to be made smaller: see flop)
  e = { sk, src, w, h, aw: w, ah: h, bmp: null, state: 'queued', prio, used: ++clock, waiters: [], kind: 'bmp', tries: 0, rests: 0, retryAt: 0, why: '', cut: false };
  sprites.add(e);
  if (!spriteBySrc.has(src)) spriteBySrc.set(src, new Map());
  spriteBySrc.get(src).set(sk, e);
  if (typeof document === 'undefined') { e.state = 'failed'; e.retryAt = Infinity; return e; }
  queue.push(e);
  pump();
  return e;
}
// A bitmap that is still waiting its turn is wanted more than it was: move it up.
export function hurry(e, prio) {
  if (e && e.state === 'queued' && prio > e.prio) { e.prio = prio; pump(); }
}
// A bitmap that failed has had its rest: try it again. True when it is on its way once more.
export function again(e) {
  if (!e || e.state !== 'failed' || e.kind !== 'bmp' || !holds(e) || performance.now() < e.retryAt) return false;
  e.state = 'queued';
  queue.push(e);
  pump();
  return true;
}
// Resolves with the handle once it is ready (or has failed).
export const ready = (e) => (e.state === 'ready' || e.state === 'failed' || e.state === 'gone' ? Promise.resolve(e) : new Promise((res) => e.waiters.push(() => res(e))));
// Done with a bitmap for good (a one-off picture): free it now instead of waiting for the cache to.
export function release(e) {
  if (!e || !holds(e)) return;
  unhold(e);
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
  // Where the drawing is rasterised on this thread (see `slow`), each one takes a piece of a frame:
  // one per frame at most, started just after a frame has been painted so it has the whole gap to the
  // next, and never in the frame that asked for it (the frame of a cut has enough to do). When one
  // takes long (paintMs: a slow phone, a big picture), the next waits three times as long as it took,
  // so that drawing pictures never has more than a quarter of the thread.
  if (slow() && bitmapWorks !== null && !document.hidden && globalThis.requestAnimationFrame) {
    let done = false;
    const once = () => { if (!done) { done = true; go(); } };
    const wait = paintMs > 4 ? Math.min(250, paintMs * 3) : 0;
    const start = () => { requestAnimationFrame(() => setTimeout(once, 0)); setTimeout(once, urgent ? 120 : 400); };      // (the timer: no frames, the page is not being painted)
    if (wait) setTimeout(start, wait); else start();
  } else if (urgent) setTimeout(go, 0);
  else if (globalThis.requestIdleCallback) requestIdleCallback(go, { timeout: 400 });
  else setTimeout(go, 40);
}

async function run() {
  if (running || !queue.length) return;          // a job can be let go (release) between being queued and its turn
  // most wanted first; among equals, first come first served
  let pick = 0;
  for (let i = 1; i < queue.length; i++) if (queue[i].prio > queue[pick].prio) pick = i;
  if (queue[pick].prio <= 0 && busyNow()) {      // only background work left: look again later (one timer, however often this is asked)
    if (!later) later = setTimeout(() => { later = 0; pump(); }, 700);
    return;
  }
  const e = queue.splice(pick, 1)[0];
  if (!e) return;
  running = true;
  e.state = 'busy';
  let url = null, out = null;
  try { out = await rasterise(e); } catch (err) { out = null; e.why = err?.message ?? ''; }
  running = false;
  if (e.kind === 'bmp') {
    if (!holds(e)) { letGo(out); e.state = 'gone'; }      // let go while it was being made
    else if (out) {
      if (e.cut) { e.cut = false; tighten(); }             // it came out once it was smaller: memory is short
      e.bmp = out; e.state = 'ready'; e.at = performance.now(); e.tries = 0; e.rests = 0; totalPx += e.w * e.h; made++; trimPx(e);
    } else if (flop(e)) { setTimeout(pump, 120); return; }                // on its way again: whoever waits for it keeps waiting
  } else if (out) {
    url = URL.createObjectURL(out);
    e.url = url; e.bytes = out.size; e.state = 'ready';
    total += out.size;
    trim();
  } else {
    e.state = 'failed';
    if (++fails >= 3 && !anyReady()) {                 // this browser cannot do it: stop trying, the SVGs stay
      dead = true;
      for (const q of queue.filter((x) => x.kind !== 'bmp')) { q.state = 'failed'; for (const res of q.waiters.splice(0)) res(null); }
      queue = queue.filter((x) => x.kind === 'bmp');
    }
  }
  for (const res of e.waiters.splice(0)) res(url);
  pump();
}
let fails = 0, later = 0, flops = 0, shrunk = 0, tightened = 0, made = 0;

// A bitmap did not come out: it was blank, there was no room for it, or its picture would not load.
// Once can be a fluke (some browsers draw a filtered SVG as nothing the first time), or there was no
// room just then: a quarter of what is held is let go and the same is tried again.
// Twice running and it is made smaller, by 0.7 each time, down to MIN_SIDE across. A smaller picture
// of a character is still the character; no picture is the fault this is here to prevent. If that
// works, memory is short: the cache holds less from then on (tighten), so that the next ones have room.
// When even the smallest fails it rests (REST, longer each time) and whoever wants it starts it afresh
// with again(): nothing is given up for good.
// Returns whether it is queued once more.
const MIN_SIDE = 96, REST = [4000, 15000, 60000];
function flop(e) {
  e.tries++;
  flops++;
  if (e.why === 'no canvas') tighten();
  else if (e.tries === 1 && e.why !== 'load') makeRoom(totalPx * 0.75);
  if (e.tries >= 2) {
    if (Math.max(e.w, e.h) * 0.7 >= MIN_SIDE) {
      e.w = Math.max(1, Math.round(e.w * 0.7)); e.h = Math.max(1, Math.round(e.h * 0.7));
      e.cut = true;
      shrunk++;
    } else if (e.tries >= 4) {
      e.state = 'failed';
      e.retryAt = performance.now() + REST[Math.min(e.rests, REST.length - 1)];
      e.rests++; e.tries = 0; e.cut = false;
      e.w = e.aw; e.h = e.ah;                              // after its rest it starts again from the size asked for
      return false;
    }
  }
  e.state = 'queued';
  queue.push(e);
  return true;
}
// There was no room for a bitmap that then fitted when it was smaller (or no canvas could be had at
// all): this device has less than it looked. The cache takes a smaller share from now on, never under
// 40% of what the device was first trusted with, and lets some go at once.
function tighten() {
  const floor = (PROFILES[LIMIT.name]?.pixels ?? LIMIT.pixels) * 0.4;
  LIMIT.pixels = Math.max(floor, Math.min(LIMIT.pixels, Math.max(totalPx, floor)) * 0.85);
  tightened++;
  trimPx(null);
}
const anyReady = () => { for (const e of entries) if (e.state === 'ready') return true; return false; };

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

let canvas = null, peek = null, bitmapWorks = null, bitmapFails = 0, paintMs = 0, paintMax = 0;

// Let a decoded picture go. An ImageBitmap is closed; a canvas (what stands in for one where
// createImageBitmap cannot take an SVG, Safari) has its backing store emptied, because iOS counts
// every canvas against a fixed budget until it is collected, and that can be a long time.
function letGo(bmp) {
  if (!bmp) return;
  if (bmp.close) bmp.close();
  else if ('width' in bmp) { try { bmp.width = bmp.height = 0; } catch { /* read-only: nothing to free */ } }
}

// The SVG as a decoded <img>, at the size wanted. decode() has the picture parsed and ready before it is
// drawn, so that drawing it does not have to start with that.
async function picture(e) {
  const img = new Image();
  img.decoding = 'async';
  img.src = sized(e.src, e.w, e.h) ?? e.src;
  try { await (img.decode ? img.decode().catch(() => loaded(img)) : loaded(img)); } catch { unload(img); throw new Error('load'); }
  if (!img.naturalWidth) throw new Error('load');
  return img;
}
// Done with the <img>. (Only its handlers are dropped. Taking its src away as well looks tidy and is a
// leak: Chromium then builds the "broken picture" stand-in inside it and keeps the element for good,
// 2600 of them in eight minutes of film in the soak that found it.)
function unload(img) { if (img) img.onload = img.onerror = null; }

// Where the browser can, let it draw the SVG off the main thread (createImageBitmap does in Chromium;
// Safari and Firefox cannot make a bitmap from an SVG at all). A bitmap that comes back empty counts as
// "cannot"; twice running and it is not asked again.
async function offThread(img) {
  if (bitmapWorks === false || !globalThis.createImageBitmap) return null;
  let bmp = null;
  try { bmp = await createImageBitmap(img); } catch { bmp = null; }
  if (bmp && bmp.width > 0 && bmp.height > 0 && !blankSafe(bmp)) { bitmapWorks = true; bitmapFails = 0; return bmp; }
  bmp?.close?.();
  if (++bitmapFails >= 2 || bitmapWorks === null) bitmapWorks = false;
  return null;
}

async function rasterise(e) {
  let img = null;
  try {
    img = await picture(e);
    return await paint(e, img);
  } finally { unload(img); }
}

async function paint(e, img) {
  const source = (await offThread(img)) ?? img;
  if (e.kind === 'bmp') {
    // keep the decoded bitmap itself; where there is no ImageBitmap, a canvas of its own does the same job.
    // (That is the road every iPhone takes. The SVG is drawn here, on the main thread: see `slow`.)
    if (source !== img) return source;
    const own = document.createElement('canvas');
    own.width = e.w; own.height = e.h;
    const ctx = own.width === e.w && own.height === e.h ? own.getContext('2d') : null;
    if (!ctx) { letGo(own); throw new Error('no canvas'); }              // no room for one this size
    const t0 = performance.now();
    ctx.drawImage(img, 0, 0, e.w, e.h);
    const empty = blankSafe(own);
    paintMs = performance.now() - t0;
    paintMax = Math.max(paintMax, paintMs);
    if (empty) { letGo(own); throw new Error('blank'); }
    return own;
  }
  canvas ??= document.createElement('canvas');
  canvas.width = e.w; canvas.height = e.h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, e.w, e.h);
  ctx.drawImage(source, 0, 0, e.w, e.h);
  source.close?.();
  if (blank(canvas)) { canvas.width = canvas.height = 1; throw new Error('blank'); }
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

// Let the least recently drawn bitmaps go until no more than `px` pixels are held (those drawn in the
// last moment stay: they are on screen).
function makeRoom(px) {
  const now = performance.now();
  for (const e of [...sprites].filter((x) => x.state === 'ready').sort((a, b) => a.used - b.used)) {
    if (totalPx <= px) break;
    if (e.at > now - 1500) continue;
    unhold(e);
    totalPx -= e.w * e.h;
    letGo(e.bmp);
    e.bmp = null; e.state = 'gone';
  }
}

// Too many decoded pixels: let the least recently drawn bitmaps go (never the one just made).
// A bitmap that was made or drawn in the last moment is on screen (or about to be): it stays, unless
// the cache is far over.
function trimPx(keep) {
  if (totalPx <= LIMIT.pixels) return;
  const now = performance.now();
  const old = [...sprites].filter((e) => e.state === 'ready' && e !== keep).sort((a, b) => a.used - b.used);
  for (const e of old) {
    if (totalPx <= LIMIT.pixels * 0.9) break;
    if (e.at > now - 1500 && totalPx <= LIMIT.pixels * LIMIT.over) continue;
    unhold(e);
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
  const old = [...entries].filter((e) => e.state === 'ready').sort((a, b) => a.used - b.used);
  for (const e of old) {
    if (total <= LIMIT.bytes * 0.85) break;
    drop(e);
  }
}
function drop(e) {
  entries.delete(e);
  const sizes = bySrc.get(e.src);
  if (sizes?.get(e.sk) === e) { sizes.delete(e.sk); if (!sizes.size) bySrc.delete(e.src); }
  if (e.url) { total -= e.bytes; URL.revokeObjectURL(e.url); }
}

// Drop every size of a drawing that is no longer used (a cat's old tint, say).
export function forget(src) {
  for (const e of [...(bySrc.get(src)?.values() ?? [])]) if (e.state === 'ready' || e.state === 'failed') drop(e);
}

// A phone short of memory may empty canvases while the page is not on show, and says nothing about it:
// the bitmap is still there, and draws as nothing. Called when the page comes back: every canvas that
// stands in for a bitmap is looked at, the empty ones are let go, and whoever draws them asks again.
// (Real ImageBitmaps are left alone: looking means reading them back, and they are not what is emptied.)
export function verify() {
  let lost = 0;
  for (const e of [...sprites]) {
    if (e.state !== 'ready' || (e.bmp && e.bmp.close)) continue;
    if (e.bmp && e.bmp.width > 0 && e.bmp.height > 0 && !blankSafe(e.bmp)) continue;
    unhold(e);
    totalPx -= e.w * e.h;
    letGo(e.bmp);
    e.bmp = null; e.state = 'gone';
    lost++;
  }
  return lost;
}

// True when drawings are rasterised on the main thread (no bitmap from an SVG: Safari, Firefox). Each
// one then costs a piece of a frame, so whoever asks for several at once should not.
export const slow = () => bitmapWorks === false || !globalThis.createImageBitmap;

export function stats() {
  let count = 0, decoded = 0, pending = 0;
  for (const e of entries) {
    if (e.state === 'ready') { count++; decoded += e.w * e.h * 4; } else if (e.state !== 'failed') pending++;
  }
  let nb = 0, failed = 0, canvases = 0;
  for (const e of sprites) {
    if (e.state === 'ready') { nb++; if (!e.bmp?.close) canvases++; } else if (e.state !== 'failed') pending++; else failed++;
  }
  return { count, bytes: total, decoded, pending, works: !dead, offThread: bitmapWorks, sprites: nb, spritePixels: totalPx, spriteBytes: totalPx * 4,
    profile: LIMIT.name, limitPixels: Math.round(LIMIT.pixels), canvases, failed, made, flops, shrunk, tightened, slow: slow(), paintMs: +paintMs.toFixed(1), paintMax: +paintMax.toFixed(1) };
}

// Resolves when nothing is waiting to be drawn (for testers).
export async function settled() {
  while (queue.length || running) await new Promise((r) => setTimeout(r, 30));
}
