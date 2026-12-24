// Head stickers and character poses as DOM boxes, plus the face-photo overlay.
// Used by the sequencer, tray and picker, and by the stage (import it from '../ui/sticker.js').
//
//   headBox(app, inst)                    -> <span class="hd" data-inst>   square, matches the 100x100 head sheet
//   poseBox(app, inst, pose = 'idle', opts)   -> <span class="pose" data-inst> 200:260, all three frames preloaded
//   setPose(app, box, inst, pose)         swap the visible frame; a play pose also steps the face photo on by itself
//   sizePose(app, box, inst, cssWidth, scale)   say how wide a pose box is shown, for callers that know (the stage)
//   mountFace(app, box, inst, where, frame)   the one place that lays a face photo over a drawing
//   instSig(inst)                         changes whenever the instrument would look different
//   instLabel(app, inst)                  what the sticker is, in words, for an aria-label (screen readers only)
//
// Size a box with CSS width (or height for .pose); the aspect ratio is fixed in app.css.
//
// Pictures. The drawings are SVG, but what an <img> here shows is a bitmap of the drawing made once by
// the raster cache (js/ui/raster.js), so lighting a plate up or swapping a pose never makes the
// browser draw an SVG and its filters again. Until a bitmap is ready the SVG itself shows. Head
// stickers all share one bitmap size. A pose box finds out how big it is shown by itself (a
// ResizeObserver) unless the caller says so with opts.width / sizePose().

import * as raster from './raster.js';

const POSES = ['idle', 'play1', 'play2'];
const faceURLs = new Map();     // blob key -> Promise<objectURL | null>

// Everything the kid made (builtin === false: a recorded voice or a photo animal) is drawn as a photo
// animal: whatever character it wears is drawn with no instrument, arms up when it plays, and a face
// hole for its photos. The cat always is one.
export const wearsPhoto = (inst) => !!inst && (inst.character === 'cat' || inst.builtin === false);
// What the art module is asked for when drawing this instrument.
export const artOpts = (inst) => {
  const o = inst.hue == null ? {} : { hue: inst.hue };
  if (inst.builtin === false && inst.character !== 'cat') o.bare = true;
  return o;
};
const hueOpts = artOpts;

// Words for screen readers. A built-in is "fox with snare drum"; a recording is a recorded voice and
// a photo animal is a photo animal, each wearing whatever animal it has put on (never "fox with snare
// drum": it has no drum).
export function instLabel(app, inst) {
  if (!inst) return 'Nobody';
  const ch = inst.character;
  const face = inst.faces?.length ? ' with your face' : '';
  if (inst.builtin === false && inst.kind === 'sample') return `recorded voice wearing the ${ch}${face}`;
  if (inst.builtin === false) return `photo animal wearing the ${ch}${face}`;
  const holds = app?.model?.CAST?.[ch]?.holds;
  return holds ? `${ch} with ${holds}` : ch;
}

export function instSig(inst) {
  return inst ? `${inst.id}~${inst.character}~${inst.hue ?? ''}~${(inst.faces ?? []).join('+')}` : '';
}

// Object URL for a stored face photo (cached for the life of the page).
export function faceURL(app, key) {
  if (!faceURLs.has(key)) {
    faceURLs.set(key, Promise.resolve(app.blobs.get(key))
      .then((blob) => (blob ? URL.createObjectURL(blob) : null))
      .catch(() => null));
  }
  return faceURLs.get(key);
}
// Call after overwriting or deleting a face blob so the next mount reads it again.
export function forgetFace(key) {
  const old = faceURLs.get(key);
  faceURLs.delete(key);
  old?.then((url) => url && URL.revokeObjectURL(url));
}

// Lays a circular photo over `box` when the instrument has face snapshots and its character has a
// photo hole (art.CHARACTERS[id].face). `where` is 'head' for a head sticker or a pose name for a pose.
// `frame` picks the snapshot (it wraps), so callers can step through them to animate the face.
// `box` must be exactly the drawing's sheet: 100x100 for heads, POSE.w x POSE.h for poses.
//
// Each snapshot gets its own stacked <img> inside the hole, decoded once; stepping to another frame
// only flips which one is visible. A pose box loads every snapshot up front, a head sticker only
// the one it shows. A snapshot whose blob has gone is skipped.
export function mountFace(app, box, inst, where = 'head', frame = 0) {
  const spec = wearsPhoto(inst) ? app.art.CHARACTERS[inst.character]?.face?.[where] : null;
  const keys = inst.faces ?? [];
  let hole = box.querySelector(':scope > .face-photo');
  if (!spec || !keys.length) { hole?.remove(); box.querySelector(':scope > .face-over')?.remove(); return null; }
  if (!hole) {
    hole = document.createElement('span');
    hole.className = 'face-photo';
    hole.hidden = true;
    box.append(hole);
  }
  const w = where === 'head' ? 100 : app.art.POSE.w;
  const h = where === 'head' ? 100 : app.art.POSE.h;
  hole.style.left = `${((spec.cx - spec.r) / w) * 100}%`;
  hole.style.top = `${((spec.cy - spec.r) / h) * 100}%`;
  hole.style.width = `${((spec.r * 2) / w) * 100}%`;
  hole.style.height = `${((spec.r * 2) / h) * 100}%`;

  const sig = keys.join('+');
  if (hole.dataset.keys !== sig) {                 // snapshots added or removed: drop the stale ones
    hole.dataset.keys = sig;
    for (const img of [...hole.children]) if (!keys.includes(img.dataset.key)) img.remove();
  }
  const key = keys[((Math.trunc(frame) % keys.length) + keys.length) % keys.length];
  hole.dataset.key = key;
  for (const k of where === 'head' ? [key] : keys) faceImg(app, hole, k);
  showFace(hole);
  faceOver(app, box, inst, where, spec, w, h);
  return hole;
}

// The bits of a photo animal's head that go over its photo's edge (ears, horns, a fringe, a hat brim):
// one more small picture laid on top of the photo. The cat has none.
function faceOver(app, box, inst, where, spec, w, h) {
  let img = box.querySelector(':scope > .face-over');
  const src = spec.o && app.art.faceOverURL ? app.art.faceOverURL(inst.character, where, inst.hue == null ? {} : { hue: inst.hue }) : null;
  if (!src) { img?.remove(); return; }
  if (!img) {
    img = new Image();
    img.alt = '';
    img.draggable = false;
    img.className = 'face-over';
    img.style.cssText = 'position:absolute;right:auto;bottom:auto;pointer-events:none;max-width:none;display:block;visibility:visible';
  }
  if (img !== box.lastElementChild) box.append(img);          // always on top of the photo
  img.style.left = `${((spec.cx - spec.o) / w) * 100}%`;
  img.style.top = `${((spec.cy - spec.o) / h) * 100}%`;
  img.style.width = `${((spec.o * 2) / w) * 100}%`;
  img.style.height = `${((spec.o * 2) / h) * 100}%`;
  const base = where === 'head' ? raster.headPx() : (box._px || 160);
  const px = Math.max(48, Math.round((base * spec.o * 2) / w / 16) * 16);
  raster.show(img, src, px, px, 2);
}

// The <img> for one snapshot inside a hole, created (and loaded) the first time it is asked for.
function faceImg(app, hole, key) {
  for (const img of hole.children) if (img.dataset.key === key) return img;
  const img = new Image();
  img.alt = '';
  img.draggable = false;
  img.decoding = 'async';
  img.dataset.key = key;
  img.style.visibility = 'hidden';
  hole.append(img);
  faceURL(app, key).then((url) => {
    if (img.parentNode !== hole) return;                     // dropped while the blob was loading
    if (!url) { img.remove(); showFace(hole); return; }      // the blob is gone
    img.src = url;
    const ready = () => { img.dataset.ok = '1'; if (img.parentNode === hole) showFace(hole); };
    (img.decode ? img.decode() : Promise.reject()).then(ready, () => {
      if (img.complete && img.naturalWidth) ready();
      else { img.onload = ready; img.onerror = () => { img.remove(); showFace(hole); }; }
    });
  });
  return img;
}

// Shows the wanted snapshot; until it has loaded, whatever was showing stays (or the first ready one).
function showFace(hole) {
  let want = null, now = null, first = null;
  for (const img of hole.children) {
    if (!img.dataset.ok) continue;
    first ??= img;
    if (img.dataset.key === hole.dataset.key) want = img;
    if (img.style.visibility === 'visible') now = img;
  }
  const pick = want ?? now ?? first;
  for (const img of hole.children) img.style.visibility = img === pick ? 'visible' : 'hidden';
  hole.hidden = !pick;
}

export function headBox(app, inst, cls = '') {
  const box = document.createElement('span');
  box.className = cls ? `hd ${cls}` : 'hd';
  box.dataset.inst = inst.id;
  const img = new Image();
  img.alt = '';
  img.draggable = false;
  const px = raster.headPx();
  raster.show(img, app.art.headURL(inst.character, hueOpts(inst)), px, px, 2);
  box.append(img);
  mountFace(app, box, inst, 'head', 0);
  return box;
}

// opts.width: how many CSS pixels wide the box will be shown (opts.scale: device pixels per CSS pixel,
// when it is not the screen's). Leave it out and the box measures itself once it is on the page.
export function poseBox(app, inst, pose = 'idle', opts = {}) {
  const box = document.createElement('span');
  box.className = 'pose';
  box.dataset.inst = inst.id;
  for (const name of POSES) {
    const img = new Image();
    img.alt = '';
    img.draggable = false;
    img.className = `p-${name}`;
    box.append(img);
  }
  if (opts.width > 0) sizePose(app, box, inst, opts.width, opts.scale);
  else {
    // not measured yet: show the nearest bitmap there is (or the SVG) and ask for the right one once laid out
    for (const img of box.children) {
      const src = app.art.poseURL(inst.character, img.className.slice(2), hueOpts(inst));
      img.src = raster.best(src, 0) ?? src;
    }
    watch(app, box, inst);
  }
  setPose(app, box, inst, pose, 0);
  return box;
}

// Tell a pose box how wide it is shown; its three frames move to bitmaps of that size (rounded up
// a coarse ladder). The frame on show is asked for first.
export function sizePose(app, box, inst, cssWidth, scale) {
  const w = raster.posePx(cssWidth, scale), h = Math.round(w * app.art.POSE.h / app.art.POSE.w);
  if (box._px === w && box._sig === instSig(inst)) return;
  box._px = w; box._sig = instSig(inst);
  for (const img of box.children) {
    if (img.tagName !== 'IMG' || !img.className.startsWith('p-')) continue;     // (not the face photo's overlay)
    const name = img.className.slice(2);
    raster.show(img, app.art.poseURL(inst.character, name, hueOpts(inst)), w, h, name === (box.dataset.pose || 'idle') ? 3 : 2);
  }
}

// Pose boxes whose owner did not say how big they are (the recorder's and the camera's cat).
let observer = null;
const watched = new WeakMap();
function watch(app, box, inst) {
  if (!globalThis.ResizeObserver) { sizePose(app, box, inst, 160); return; }
  observer ??= new ResizeObserver((list) => {
    for (const en of list) {
      const w = en.contentRect.width, info = watched.get(en.target);
      if (info && w > 0) sizePose(info.app, en.target, info.inst, w);
    }
  });
  watched.set(box, { app, inst });
  observer.observe(box);
}

// Face snapshots animate by themselves: every time a box is moved to a play pose its photo steps
// on to the instrument's next snapshot, and idle goes back to the first one. With two or more
// snapshots the play poses cycle through the second onwards, so every hit visibly changes the face.
// (`frame` is still accepted so older callers keep working, but it is no longer needed or used;
// call mountFace() after setPose() to force a particular snapshot.)
const turns = new WeakMap();    // pose box -> how many times it has been moved to a play pose

export function setPose(app, box, inst, pose = 'idle', frame = 0) {
  const name = POSES.includes(pose) ? pose : 'idle';
  box.dataset.pose = name;
  const n = inst.faces?.length ?? 0;
  let shown = 0;
  if (name !== 'idle' && n > 1) {
    const t = turns.get(box) ?? 0;
    turns.set(box, t + 1);
    shown = 1 + (t % (n - 1));
  }
  mountFace(app, box, inst, name, shown);
}
