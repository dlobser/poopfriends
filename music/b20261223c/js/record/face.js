// Face snapshots: the camera button opens a little photo booth where the kid's face goes into an
// animal's head. Up to four snapshots per animal; they are stored as small JPEGs in the blob store
// (IndexedDB, on this device only) and their keys live on the instrument's `faces`.
// Laying the photos over the drawings, and stepping through them when the animal plays, is done by
// js/ui/sticker.js; this file takes, lists and removes the snapshots.
//
// Who wears the photos: every instrument the kid made (builtin === false): a recorded voice (kind
// 'sample') or a photo animal (kind 'synth'). Built-ins never carry photos. The plain built-in cat is
// in the booth's row as "start a new photo animal": the first photo taken on it makes a new photo
// animal (not built in, the cat's own sound, preset, effects and volume, a colour of its own) that
// wears the photo, in the same undo step; the built-in cat stays plain for whoever wants it. (An old
// project with photos on the built-in cat is turned into the same thing by model.normalizeProject.)
// Every one of the kid's animals can wear any animal of the cast: the row of animals under the booth
// sets its `character` (one undo step), and the live camera shows the face inside that animal's head.
//
// Deleting, without words:
//   one photo:   every photo in the row of four carries a little bin. Tap the photo: it wobbles and a
//                tick shows on it. Tap the tick to throw the photo away (left alone, it calms down).
//   the animal:  the bin in the booth's top left corner (recorded voices only). Tap it: a tick pops
//                out beside it. Tap the tick: the animal and its notes in every song go, as the sound
//                card's bin does (js/tools/card.js). Undo brings it back.
//
// Animals can share a photo (a newly recorded voice starts with the newest photos the kid has), and undo can
// bring a removed photo back. So removing a photo only takes its key off this one animal; the stored
// picture itself is deleted by js/core/gc.js at the next start, once nothing uses it.
//
// Uses els.btnCamera and els.overlay. Nothing here ever leaves the device.

import { headBox, poseBox, setPose, mountFace, faceURL, forgetFace, instSig, instLabel } from '../ui/sticker.js';
import { iconEl, fillBtn, kick, noRoom, setInert } from '../ui/dom.js';

const MAX_FACES = 4;
const SIZE = 256;                              // saved snapshots are SIZE x SIZE
const HOLE = { x: 0.5, y: 0.54, r: 0.29 };     // the guide circle, as fractions of the viewfinder's side
const CYCLE_MS = 330;                          // the booth's preview cat changes face about 3 times a second
const ARM_MS = 3200;                           // how long a delete waits for its tick
const MAX_MINE = 12;                           // the kid's own animals at most (js/io LIMITS.voices)

const INK = '#1A1023', PAPER = '#FFF8E7', PINK = '#FF4FA3', VIO = '#2B1055';

// Picture prompts for the empty slots, one expression each: big grin, mouth wide open, tongue out,
// eyes shut. Slot 0 is the face the cat wears when it is resting, so it gets the grin.
const HEAD = `<path d="M24 4.5 Q41 4 42.5 23 Q43 43 24 43.5 Q5.5 43 5.5 24 Q6 5.5 24 4.5Z" fill="${PAPER}" stroke="${INK}" stroke-width="2.6"/>`;
const blush = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="3.4" ry="2.2" fill="${PINK}" opacity=".6"/>`;
const eyeDot = (x, y, r = 2.2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/>`;
const line = (d, w = 2.4) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}"/>`;
const PROMPTS = [
  HEAD + eyeDot(16.5, 19) + eyeDot(31.5, 18, 2) + blush(11.5, 26) + blush(37, 25) +
    `<path d="M12.5 26.5 Q24 30 35.5 25.5 Q35 39.5 24 39.5 Q13 39 12.5 26.5Z" fill="#fff" stroke="${INK}" stroke-width="2.4"/>` +
    line('M19.5 28.4 v9 M28.5 28 v9.6', 1.6),
  HEAD + `<ellipse cx="16.5" cy="17" rx="4" ry="4.4" fill="#fff" stroke="${INK}" stroke-width="2"/>` +
    `<ellipse cx="31.5" cy="16" rx="3.4" ry="3.8" fill="#fff" stroke="${INK}" stroke-width="2"/>` + eyeDot(17, 18, 1.6) + eyeDot(31, 17, 1.4) +
    `<ellipse cx="24" cy="32" rx="7.6" ry="8.2" fill="${VIO}" stroke="${INK}" stroke-width="2.4"/>` +
    `<path d="M18.6 35.5 Q24 30 29.4 35.5 Q24 41 18.6 35.5Z" fill="${PINK}"/>`,
  HEAD + line('M12 20 q4.5 -5 9 0') + eyeDot(31.5, 18.5) + blush(11.5, 26.5) +
    line('M13 26.5 Q24 35 35 25.5') +
    `<path d="M20.5 31 Q19.5 42.5 25.6 42 Q30.6 41.4 28.6 30.4Z" fill="${PINK}" stroke="${INK}" stroke-width="2"/>` + line('M24.6 33 l.6 5', 1.4),
  HEAD + line('M11.5 19 q4.6 4.6 9.2 0') + line('M27 18 q4.4 4.6 8.8 0') + blush(12, 27) + blush(36.5, 26) +
    line('M17 30 Q24 37.5 31.5 29'),
].map((inner) => `<svg viewBox="0 0 48 48" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`);

let app = null;
let root = null;                 // the booth's veil element while it is open
let ui = null;                   // its parts
let curId = null;                // the cat being photographed
let stream = null, camToken = 0;
let busy = false;                // a snapshot is being saved
let armed = null, armTimer = 0;  // face key waiting for its delete tick
let binArmed = false, binTimer = 0;   // the whole animal waiting for its delete tick
let cycleTimer = 0, beat = 0;
let catsSig = '', prevSig = '', kindsSig = '', guideSig = '', popKey = null;
const missing = new Set();       // face keys whose stored picture turned out to be gone

export function init(a) {
  app = a;
  a.els.btnCamera.addEventListener('click', () => { kick(a.els.btnCamera, 'wig', 450); open(); });
  a.bus.on('change', (e) => {
    if (e?.tag === 'undo') dropMissing();
    if (root) render();
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && root) close(); });
  // the camera never stays on behind the kid's back
  document.addEventListener('visibilitychange', () => {
    if (!root) return;
    if (document.visibilityState === 'hidden') { stopCam(); setCam('wait'); } else startCam();
  });
  addEventListener('pagehide', stopCam);
}

// ---------- which animals ----------
// The plain built-in cat (where a new photo animal starts) and every animal the kid made.
const isCat = (inst) => !!inst && (inst.builtin === false || inst.id === app.model.builtinId('cat'));
const isStarter = (inst) => !!inst && inst.builtin !== false;
const cats = () => app.store.get().instruments.filter(isCat);
function defaultCat(list = cats()) {            // the newest recorded cat, or the built-in one
  const recorded = list.filter((i) => !i.builtin);
  return (recorded[recorded.length - 1] ?? list.find((i) => i.id === app.model.builtinId('cat')) ?? list[0])?.id ?? null;
}
const current = () => app.model.getInstrument(app.store.get(), curId);

// ---------- housekeeping ----------
// A key whose stored picture is gone (storage was cleared under us) is taken off every cat, and
// taken off again if undo brings it back.
function dropKeys(gone) {
  const p = app.store.get();
  if (!p.instruments.some((i) => i.faces?.some((k) => gone.has(k)))) return;
  app.store.update((q) => {
    for (const inst of q.instruments) if (inst.faces?.length) inst.faces = inst.faces.filter((k) => !gone.has(k));
  }, 'faces', { undo: false });
}
function dropMissing() { if (missing.size) dropKeys(missing); }

// ---------- the booth ----------
function build() {
  const { art } = app;
  root = document.createElement('div');
  root.className = 'fc-veil';
  root.dataset.cam = 'wait';
  root.innerHTML =
    '<div class="fc-pop" role="dialog" aria-label="Face photo booth"><div class="bg wob"></div>' +
      '<div class="fc-cam" role="button" aria-label="Take a photo">' +
        '<video playsinline muted autoplay></video><div class="fc-tint"></div>' +
        '<img class="fc-guide" alt="" draggable="false"><img class="fc-over" alt="" draggable="false">' +
        '<div class="fc-nocam" aria-label="No camera"><span class="fc-noic"></span></div>' +
        '<div class="fc-flash"></div>' +
      '</div>' +
      '<div class="fc-slots"></div>' +
      '<div class="fc-prev"></div>' +
      '<button class="btn fc-shot" aria-label="Take a photo" style="--c:var(--pink);--r:-3deg"></button>' +
      '<div class="fc-cats" aria-label="Which of my animals"></div>' +
      '<div class="fc-kinds" aria-label="Which animal to be"></div>' +
      '<div class="fc-trash"><button class="btn fc-bin-all" aria-label="Throw this animal away" style="--c:var(--lil);--r:-5deg"></button>' +
        '<button class="btn fc-sure" aria-label="Yes, throw it away" style="--c:var(--pink);--r:4deg"></button></div>' +
      '<button class="btn fc-ok" aria-label="Done" style="--c:var(--mint);--r:6deg"></button>' +
    '</div>';
  const q = (sel) => root.querySelector(sel);
  ui = {
    pop: q('.fc-pop'), cam: q('.fc-cam'), video: q('video'), tint: q('.fc-tint'), guide: q('.fc-guide'),
    nocam: q('.fc-nocam'), flash: q('.fc-flash'), slots: q('.fc-slots'), prev: q('.fc-prev'),
    shot: q('.fc-shot'), cats: q('.fc-cats'), ok: q('.fc-ok'), pose: null,
    over: q('.fc-over'), kinds: q('.fc-kinds'), trash: q('.fc-trash'), binAll: q('.fc-bin-all'), sure: q('.fc-sure'),
  };
  ui.video.muted = true;                       // set as properties too: iOS only plays inline when it is sure
  ui.video.playsInline = true;
  fillBtn(art, ui.shot, 'camera');
  fillBtn(art, ui.ok, 'check');
  fillBtn(art, ui.binAll, 'trash');
  fillBtn(art, ui.sure, 'check');
  setInert(ui.sure, true);
  q('.fc-noic').append(iconEl(art, 'camera'), iconEl(art, 'cross', 'fc-x'));

  for (let i = 0; i < MAX_FACES; i++) {
    const b = document.createElement('button');
    b.className = 'fc-slot';
    b.dataset.i = i;
    ui.slots.append(b);
  }

  ui.shot.addEventListener('click', snap);
  ui.cam.addEventListener('click', snap);
  ui.ok.addEventListener('click', close);
  ui.slots.addEventListener('click', onSlot);
  ui.cats.addEventListener('click', onCat);
  ui.kinds.addEventListener('click', onKind);
  ui.binAll.addEventListener('click', onBinAll);
  ui.sure.addEventListener('click', onSure);
  root.addEventListener('click', (e) => {
    if (e.target === root) close();
    else {
      if (armed && !e.target.closest('.fc-slot')) disarm();
      if (binArmed && !e.target.closest('.fc-trash')) disarmBin();
    }
  });
}

function open() {
  if (root) return;
  build();
  curId = defaultCat();
  catsSig = prevSig = kindsSig = guideSig = '';
  app.els.overlay.append(root);
  render();
  void root.offsetWidth;
  root.classList.add('open');
  startCam();
  cycleTimer = setInterval(tick, CYCLE_MS);
}

function close() {
  if (!root) return;
  stopCam();
  clearInterval(cycleTimer);
  clearTimeout(armTimer);
  clearTimeout(binTimer);
  armed = null;
  binArmed = false;
  root.remove();
  root = ui = null;
}

function render() {
  const list = cats();
  let inst = list.find((i) => i.id === curId);
  if (!inst) {
    curId = defaultCat(list);
    inst = list.find((i) => i.id === curId);
    if (!inst) { close(); return; }
  }
  const faces = inst.faces ?? [];
  if (armed && !faces.includes(armed)) armed = null;

  placeGuide(inst);

  // which cat: only worth asking when there is more than one
  const sig = list.map(instSig).join('|');
  if (sig !== catsSig) {
    catsSig = sig;
    ui.cats.replaceChildren(...list.map((c) => {
      const b = document.createElement('button');
      b.className = 'fc-cat';
      b.dataset.inst = c.id;
      b.setAttribute('aria-label', isStarter(c) ? 'A new photo animal' : instLabel(app, c));
      b.append(headBox(app, c));
      return b;
    }));
  }
  ui.cats.hidden = list.length < 2;
  for (const b of ui.cats.children) {
    const on = b.dataset.inst === inst.id;
    if (on && !b.classList.contains('in')) {     // newly chosen: make sure it is not scrolled out of sight
      ui.cats.scrollLeft = b.offsetLeft - (ui.cats.clientWidth - b.offsetWidth) / 2;
    }
    b.classList.toggle('in', on);
    b.setAttribute('aria-pressed', on);
  }

  // the four slots
  [...ui.slots.children].forEach((slot, i) => {
    const key = faces[i] ?? '';
    if (slot.dataset.key !== key || !slot.firstChild) {
      slot.dataset.key = key;
      if (key) {
        const img = new Image();
        img.alt = '';
        img.draggable = false;
        const bin = document.createElement('span');                  // always there: this photo can go
        bin.className = 'fc-bin';
        bin.append(iconEl(app.art, 'trash'));
        const yes = document.createElement('span');                  // shown once tapped: tap again to say yes
        yes.className = 'fc-yes';
        yes.append(iconEl(app.art, 'check'));
        slot.replaceChildren(img, bin, yes);
        faceURL(app, key).then((url) => {
          if (slot.dataset.key !== key) return;
          if (url) img.src = url; else lost(key);
        });
      } else {
        slot.innerHTML = PROMPTS[i];
      }
    }
    slot.classList.toggle('full', !!key);
    slot.classList.toggle('next', !key && i === faces.length);
    slot.classList.toggle('arm', !!key && key === armed);
    slot.setAttribute('aria-label', key ? (key === armed ? 'Yes, throw this photo away' : 'Photo; tap, then tap the tick, to throw it away') : 'Empty; tap to take a photo');
    if (key && key === popKey) { popKey = null; kick(slot, 'popping', 500); }
  });
  ui.shot.classList.toggle('full', faces.length >= MAX_FACES);

  // which animal to be: the kid's own animals (the built-in cat stays a cat; its first photo makes one)
  const mine = inst.builtin === false;
  ui.kinds.hidden = !mine;
  if (mine) {
    const ksig = `${inst.id}~${inst.hue ?? ''}~${(inst.faces ?? []).join('+')}`;
    if (ksig !== kindsSig) {
      kindsSig = ksig;
      ui.kinds.replaceChildren(...app.model.CAST_ORDER.map((ch) => {
        const b = document.createElement('button');
        b.className = 'fc-kind';
        b.dataset.ch = ch;
        b.setAttribute('aria-label', `Wear the ${ch}`);
        b.append(headBox(app, { id: `fc-kind-${ch}`, character: ch, hue: inst.hue, faces: inst.faces ?? [], builtin: false }));
        return b;
      }));
    }
    for (const b of ui.kinds.children) {
      const on = b.dataset.ch === inst.character;
      if (on && !b.classList.contains('in')) ui.kinds.scrollLeft = b.offsetLeft - (ui.kinds.clientWidth - b.offsetWidth) / 2;
      b.classList.toggle('in', on);
      b.setAttribute('aria-pressed', on);
    }
  }
  ui.trash.hidden = !mine;
  if (!mine) disarmBin(false);
  ui.trash.classList.toggle('armed', binArmed);

  // the result: this cat with its arms up, wearing the photos
  const ps = instSig(inst);
  if (ps !== prevSig) {
    prevSig = ps;
    ui.pose = poseBox(app, inst, 'play1');
    ui.prev.replaceChildren(ui.pose);
    showBeat(inst);
  }
}

// The guide is the chosen animal's own head sticker, blown up so its face circle sits on HOLE, with
// that circle cut out so the camera shows through it, and the bits of the head that go over the photo
// (a fringe, horns, a hat brim) laid on top of the camera.
function placeGuide(inst) {
  const sig = `${inst.character}~${inst.hue ?? ''}~${inst.builtin === false}`;
  if (sig === guideSig) return;
  guideSig = sig;
  const { art } = app;
  const opts = inst.hue == null ? {} : { hue: inst.hue };
  if (inst.builtin === false && inst.character !== 'cat') opts.bare = true;
  const spec = art.CHARACTERS[inst.character]?.face?.head ?? art.CHARACTERS.cat.face.head;
  const s = (HOLE.r * 100) / spec.r;
  // (x, y): the element's top left corner in head units; size: its side in head units
  const put = (el, x, y, size) => {
    el.style.width = `${size * s}%`;
    el.style.left = `${(HOLE.x - ((spec.cx - x) / 100) * s) * 100}%`;
    el.style.top = `${(HOLE.y - ((spec.cy - y) / 100) * s) * 100}%`;
  };
  put(ui.guide, 0, 0, 100);
  ui.guide.src = art.headURL(inst.character, opts);
  const cr = spec.r + 0.9;                      // just inside the inked ring round the face
  const cut = `radial-gradient(${cr}% ${cr}% at ${spec.cx}% ${spec.cy}%,transparent 0 97.5%,#000 100%)`;
  ui.guide.style.webkitMaskImage = cut;
  ui.guide.style.maskImage = cut;
  const over = spec.o && art.faceOverURL ? art.faceOverURL(inst.character, 'head', opts) : null;
  ui.over.hidden = !over;
  if (over) { put(ui.over, spec.cx - spec.o, spec.cy - spec.o, spec.o * 2); ui.over.src = over; }
  ui.tint.style.background =
    `radial-gradient(${HOLE.r * 100}% ${HOLE.r * 100}% at ${HOLE.x * 100}% ${HOLE.y * 100}%,transparent 0 99%,rgba(43,16,85,.5) 100%)`;
}

function showBeat(inst) {
  if (!ui?.pose) return;
  setPose(app, ui.pose, inst, beat % 2 ? 'play2' : 'play1');
  if (inst.faces?.length) mountFace(app, ui.pose, inst, ui.pose.dataset.pose, beat);   // every photo in turn, the resting one too
}
function tick() {
  const inst = current();
  if (!inst) return;
  beat++;
  showBeat(inst);
}

// ---------- taps ----------
function onCat(e) {
  const b = e.target.closest('.fc-cat');
  if (!b || b.dataset.inst === curId) return;
  curId = b.dataset.inst;
  disarm(false);
  disarmBin(false);
  render();
  app.audio.preview(curId, 0);
}

// A recorded voice puts on another animal: same voice, same photos, one undo step.
function onKind(e) {
  const b = e.target.closest('.fc-kind');
  const inst = current();
  if (!b || !inst || inst.builtin !== false) return;
  disarm(false);
  disarmBin(false);
  if (b.dataset.ch !== inst.character) {
    app.store.update((p) => {
      const it = app.model.getInstrument(p, inst.id);
      if (it && it.builtin === false && app.model.CAST[b.dataset.ch]) it.character = b.dataset.ch;
    }, 'character');
  }
  kick(b, 'popping', 450);
  app.audio.preview(inst.id, 0);
}

// The whole animal: the bin arms, the tick beside it says yes.
function onBinAll() {
  if (binArmed) { disarmBin(); return; }
  disarm(false);
  binArmed = true;
  setInert(ui.sure, false);
  clearTimeout(binTimer);
  binTimer = setTimeout(disarmBin, ARM_MS);
  render();
}
function disarmBin(draw = true) {
  clearTimeout(binTimer);
  if (ui) setInert(ui.sure, true);
  if (!binArmed) return;
  binArmed = false;
  if (draw && root) render();
}
function onSure() {
  const inst = current();
  if (!binArmed || !inst || inst.builtin !== false) return;
  disarmBin(false);
  app.store.update((p) => { app.model.removeInstrument(p, inst.id); }, 'instrument');
  curId = defaultCat();
  if (root) render();
}

function onSlot(e) {
  const slot = e.target.closest('.fc-slot');
  if (!slot) return;
  const key = slot.dataset.key;
  disarmBin(false);
  if (!key) { disarm(); snap(); return; }
  if (armed === key) { remove(curId, key); return; }
  armed = key;
  clearTimeout(armTimer);
  armTimer = setTimeout(disarm, ARM_MS);
  render();
}
function disarm(draw = true) {
  clearTimeout(armTimer);
  if (!armed) return;
  armed = null;
  if (draw && root) render();
}

// Takes the photo off this cat only. Its stored picture stays (another cat may wear it, and undo
// may want it back) until the start-up sweep in js/core/gc.js.
function remove(instId, key) {
  clearTimeout(armTimer);
  armed = null;
  app.store.update((p) => {
    const inst = app.model.getInstrument(p, instId);
    const i = inst?.faces?.indexOf(key) ?? -1;
    if (i >= 0) inst.faces.splice(i, 1);
  }, 'faces');
  if (root) render();
}
// A key whose photo will not load (its blob is gone): forget it so the slot can be used again.
function lost(key) {
  missing.add(key);
  forgetFace(key);
  dropKeys(new Set([key]));
}

// ---------- camera ----------
function setCam(state) { if (root) root.dataset.cam = state; }

async function startCam() {
  if (!root || stream) return;
  const token = ++camToken;
  setCam('wait');
  try {
    const s = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
    });
    if (!root || token !== camToken || document.visibilityState === 'hidden') { s.getTracks().forEach((t) => t.stop()); return; }
    stream = s;
    ui.video.srcObject = s;
    for (const t of s.getVideoTracks()) {      // unplugged, or taken away by the browser
      t.addEventListener('ended', () => { if (stream === s) { console.warn('[face] camera ended'); stopCam(); setCam('none'); } });
    }
    await ui.video.play().catch(() => {});
    if (stream === s) setCam('on');
  } catch (err) {                              // refused, missing, or not allowed on this page
    console.warn('[face] no camera:', err?.name ?? err);
    if (root && token === camToken) { setCam('none'); kick(ui.nocam, 'no', 400); }
  }
}

function stopCam() {
  camToken++;
  if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
  if (ui?.video) ui.video.srcObject = null;
}

// The square around the guide circle, mirrored the way the kid saw it, as a SIZE x SIZE JPEG.
function grab() {
  const v = ui.video, vw = v.videoWidth, vh = v.videoHeight;
  if (!stream || !vw || !vh) return Promise.resolve(null);
  const short = Math.min(vw, vh);              // the viewfinder is square and the video covers it
  const side = 2 * HOLE.r * short;
  const cx = vw / 2 - (HOLE.x - 0.5) * short;  // on screen the picture is flipped left to right
  const cy = vh / 2 + (HOLE.y - 0.5) * short;
  const sx = Math.max(0, Math.min(vw - side, cx - side / 2));
  const sy = Math.max(0, Math.min(vh - side, cy - side / 2));
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  ctx.translate(SIZE, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(v, sx, sy, side, side, 0, 0, SIZE, SIZE);
  return new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.86));
}

async function snap() {
  if (!root || busy) return;
  const inst = current();
  if (!inst) return;
  if (root.dataset.cam !== 'on') {             // no camera yet: a tap asks for it again
    if (root.dataset.cam === 'none') startCam();
    return;
  }
  if ((inst.faces?.length ?? 0) >= MAX_FACES) { kick(ui.slots, 'no', 400); return; }
  busy = true;
  kick(ui.shot, 'wig', 450);
  kick(ui.flash, 'go', 450);
  try {
    const blob = await grab();
    if (!blob) return;
    const key = app.blobs.newKey('face');
    try { await app.blobs.put(key, blob); }
    catch (err) {                              // no room on the device: the cat keeps the faces it had
      console.warn('[face] could not store the photo', err);
      kick(ui.slots, 'no', 400);
      noRoom(app.art);
      return;
    }
    let kept = false, made = null;
    app.store.update((p) => {
      let it = app.model.getInstrument(p, inst.id);
      if (!it || !isCat(it)) return;
      if (isStarter(it)) {                     // the plain cat: this photo starts a new photo animal
        if (p.instruments.filter((i) => !i.builtin).length >= MAX_MINE) return;
        it = app.model.addInstrument(p, {
          character: it.character, kind: 'synth', preset: it.preset, fx: { ...it.fx }, gain: it.gain,
          hue: app.model.pickHues(p, 1)[0], faces: [], builtin: false,
        });
        made = it.id;
      }
      it.faces ??= [];
      if (it.faces.length < MAX_FACES) { it.faces.push(key); kept = true; }
    }, 'faces');
    if (!kept) { app.blobs.del(key); kick(ui.slots, 'no', 400); return; }
    if (!app.store.flush()) {                  // the project could not be written: take the face back
      app.store.undo();
      app.blobs.del(key);
      kick(ui.slots, 'no', 400);
      noRoom(app.art);
      return;
    }
    popKey = key;
    if (made) curId = made;
    if (root) render();
    app.audio.preview(made ?? inst.id, 0);
  } catch (err) {
    console.warn('[face] snapshot failed', err);
  } finally {
    busy = false;
  }
}
