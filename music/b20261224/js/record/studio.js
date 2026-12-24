// "My animals": the one place where a kid makes an animal of their own and changes it later. It records
// its sound, takes its photos, picks the animal it wears and throws it away. Opened by els.btnStudio,
// lives in els.overlay while open.
//
// Top to bottom (css/studio.css):
//   .sd-mine    "new animal", then every animal the kid made (model.isVoice / isPhotoAnimal) as it looks on
//               the board. The chosen one is what the rest of the screen changes.
//   .sd-scene   one place for whatever is going on: the chosen animal (tap: hear it), the live
//               viewfinder, the animal listening, or the sounds found in a take
//   .sd-acts    hear it, record, camera (the shutter once the camera is on); after a take: no / again / yes
//   .sd-slots   its four photos      .sd-kinds   which animal to wear
//   .sd-trash   the whole animal: bin, then a tick pops out beside it      .sd-ok   done
//
// .sd-pop[data-state]
//   rest   nothing is running        cam    the viewfinder is up ([data-cam] wait | on | none)
//   ask    waiting for the microphone     rec    recording     chips  a take to choose from
// .sd-pop[data-problem]: nothing (heard nothing) | denied (no microphone) | ""
//
// The new animal. selId === null means "new": `draft` is what it will look like. Nothing is added to the
// project until there is a sound to keep or a photo. A photo makes a photo animal (kind 'synth', the
// built-in cat's sound); every chosen sound makes a recorded voice of its own (kind 'sample').
//
// Sounds. A take always shows every sound found in it (recorder.js, at most 8) as chips to hear and
// tick. One sound is ticked already. For an animal that exists exactly one chip can be ticked and it
// replaces that animal's sound: the instrument keeps its id, so every note that plays it plays the new
// sound, in one undo step.
//
// Nothing here deletes a stored sound or photo that was ever in the project: undo may want it, and
// photos can be shared. js/core/gc.js sweeps the leftovers at the next start.
//
// The microphone and the camera are asked for by a tap on their own button only. The camera is let go
// when the viewfinder goes away; both when the studio closes or the page is hidden.

import { headBox, poseBox, setPose, mountFace, faceURL, forgetFace, instSig, instLabel } from '../ui/sticker.js';
import { edgeHints } from '../ui/pitchline.js';
import { iconEl, fillBtn, kick, noRoom, setInert } from '../ui/dom.js';
import { encodeWav, wavePeaks } from './trim.js';
import { createRecorder } from './recorder.js';
import { createCamera, placeGuide, PROMPTS } from './camera.js';

const MAX_MINE = 12;          // the kid's own animals at most (js/io LIMITS.voices)
const MAX_FACES = 4;
const BEAT_MS = 330;          // an animal with photos changes face about 3 times a second
const ARM_MS = 3200;          // how long a bin waits for its tick
const SAMPLE_PREFIX = 'voice', FACE_PREFIX = 'face';      // (js/core/gc.js sweeps by these)

let app = null;
let root = null, ui = null;   // the overlay while it is open, and its parts
let cam = null, rec = null;
let session = 0;              // bumps on every open and close
let state = 'rest';
let busy = false;             // a sound or a photo is being stored
let selId = null, draft = null;
let take = null;              // { sr, clips: [{ pcm, hue, chosen }] }
let fresh = [];               // animals made since the studio opened, to show off in the tray
let pose = null, poseSig = '', guideSig = '', mineSig = '', kindsSig = '', popKey = null;
let beatTimer = 0, beat = 0, dancing = 0;      // dancing: performance.now() until which it dances to a sound
let armed = null, armTimer = 0, binArmed = false, binTimer = 0;
const missing = new Set();    // photo keys whose stored picture turned out to be gone

export function init(a) {
  app = a;
  const btn = a.els.btnStudio;
  fillBtn(a.art, btn, 'myAnimals');
  btn.addEventListener('click', () => { kick(btn, 'wig', 450); open(); });
  a.bus.on('change', (e) => {
    if (e?.tag === 'undo') dropKeys(missing);
    if (root) render();
  });
  addEventListener('keydown', onKey, true);
  // neither the microphone nor the camera stays on when nobody is looking
  document.addEventListener('visibilitychange', () => { if (root && document.visibilityState === 'hidden') letGo(); });
  addEventListener('pagehide', close);
}

/* ------------------------------------------------------------------ project */

const project = () => app.store.get();
const isMine = (inst) => !!inst && inst.builtin === false;
const mine = (p = project()) => p.instruments.filter(isMine);
const room = (p = project()) => Math.max(0, MAX_MINE - mine(p).length);
const chosen = () => (selId ? app.model.getInstrument(project(), selId) : null);
const current = () => chosen() ?? draft;       // what the screen is about: an instrument, or the new animal

function newDraft(character = 'cat') {
  draft = { id: 'sd-draft', character, kind: 'synth', builtin: false, hue: app.model.pickHues(project(), 1)[0], faces: [] };
}

// Photos whose stored picture is gone (storage was cleared under us) come off every animal, and again
// if undo brings them back.
function dropKeys(gone) {
  if (!gone.size || !project().instruments.some((i) => i.faces?.some((k) => gone.has(k)))) return;
  app.store.update((p) => {
    for (const inst of p.instruments) if (inst.faces?.length) inst.faces = inst.faces.filter((k) => !gone.has(k));
  }, 'faces', { undo: false });
}

// Changes the project and writes it out; when the device is full the change is taken back. -> kept?
function commit(fn, tag) {
  if (!app.store.update(fn, tag)) return false;
  if (app.store.flush()) return true;
  app.store.undo();
  return false;
}

/* --------------------------------------------------------------- the screen */

function el(tag, cls, label) {
  const node = document.createElement(tag);
  node.className = cls;
  if (label) node.setAttribute('aria-label', label);
  return node;
}

function burstSVG() {
  let d = '';
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, r = i % 2 ? 49 : 36 + (i % 3) * 2;
    d += `${i ? 'L' : 'M'}${(50 + Math.cos(a) * r).toFixed(1)} ${(50 + Math.sin(a) * r).toFixed(1)}`;
  }
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${d}Z" fill="#FFD23F" stroke="#1A1023" stroke-width="2.6" stroke-linejoin="round"/></svg>`;
}

function build() {
  const { art } = app;
  root = el('div', 'sd-veil');
  root.innerHTML =
    '<div class="sd-pop" role="dialog" aria-label="My animals" data-state="rest" data-problem="" data-cam="wait"><div class="bg wob"></div>' +
      '<div class="sd-mine"><button class="sd-new" aria-label="Make a new animal"></button><div class="sd-listw"><div class="sd-list" role="group" aria-label="My animals"></div></div></div>' +
      '<div class="sd-scene">' +
        `<span class="sd-burst">${burstSVG()}</span><span class="sd-dot"></span>` +
        '<button class="sd-who"></button>' +
        '<span class="sd-bubble" hidden></span>' +
        '<div class="sd-cam" role="button" aria-label="Take a photo" hidden>' +
          '<video playsinline muted autoplay></video><div class="sd-tint"></div>' +
          '<img class="sd-guide" alt="" draggable="false"><img class="sd-over" alt="" draggable="false">' +
          '<div class="sd-nocam"><span class="sd-noic"></span></div><div class="sd-flash"></div></div>' +
        '<button class="btn sd-back" aria-label="Put the camera away" style="--c:var(--paper);--r:5deg" hidden></button>' +
        '<div class="sd-chips" role="group" aria-label="The sounds you made" hidden></div>' +
      '</div>' +
      '<div class="sd-acts">' +
        '<button class="btn sd-hear" style="--c:var(--yel);--r:3deg"></button>' +
        '<span class="sd-recwrap"><svg class="sd-ring" viewBox="0 0 120 120" aria-hidden="true"><circle class="sd-track" cx="60" cy="60" r="53"/>' +
          '<circle class="sd-groove" cx="60" cy="60" r="53"/><circle class="sd-fill" cx="60" cy="60" r="53" pathLength="100"/></svg>' +
          '<button class="btn sd-rec" style="--c:var(--sky);--r:-2deg"></button></span>' +
        '<button class="btn sd-shot" style="--c:var(--tan);--r:3deg"></button>' +
        '<button class="btn sd-no" aria-label="Do not keep it" style="--c:var(--pink);--r:-4deg" hidden></button>' +
        '<button class="btn sd-again" aria-label="Record again" style="--c:var(--sky);--r:3deg" hidden></button>' +
        '<button class="btn sd-yes" aria-label="Keep it" style="--c:var(--mint);--r:4deg" hidden></button>' +
      '</div>' +
      '<div class="sd-slots" role="group" aria-label="Its photos"></div>' +
      '<div class="sd-kindw"><div class="sd-kinds" role="group" aria-label="Which animal to wear"></div></div>' +
      '<div class="sd-trash"><button class="btn sd-bin" style="--c:var(--lil);--r:-5deg"></button>' +
        '<button class="btn sd-sure" aria-label="Yes, throw it away" style="--c:var(--pink);--r:4deg"></button></div>' +
      '<button class="btn sd-ok" aria-label="Done" style="--c:var(--mint);--r:6deg"></button>' +
    '</div>';
  const q = (name) => root.querySelector(`.sd-${name}`);
  ui = { video: root.querySelector('video') };
  for (const name of ['pop', 'mine', 'new', 'list', 'scene', 'burst', 'who', 'bubble', 'cam', 'tint', 'guide', 'over', 'nocam', 'noic', 'flash', 'back', 'chips',
    'acts', 'hear', 'recwrap', 'rec', 'fill', 'shot', 'no', 'again', 'yes', 'slots', 'kindw', 'kinds', 'trash', 'bin', 'sure', 'ok']) ui[name] = q(name);

  fillBtn(art, ui.hear, 'play');
  fillBtn(art, ui.rec, 'mic', 'stop');
  fillBtn(art, ui.shot, 'camera');
  fillBtn(art, ui.no, 'cross');
  fillBtn(art, ui.again, 'mic');
  fillBtn(art, ui.yes, 'check');
  fillBtn(art, ui.back, 'cross');
  fillBtn(art, ui.bin, 'trash');
  fillBtn(art, ui.sure, 'check');
  fillBtn(art, ui.ok, 'check');
  ui.noic.append(iconEl(art, 'camera'), iconEl(art, 'cross', 'sd-x'));
  setInert(ui.sure, true);
  for (let i = 0; i < MAX_FACES; i++) { const b = el('button', 'sd-slot'); b.dataset.i = i; ui.slots.append(b); }

  const on = (node, fn) => node.addEventListener('click', fn);
  on(ui.new, onNew);
  on(ui.list, onOne);
  on(ui.who, hearIt);
  on(ui.hear, hearIt);
  on(ui.rec, onRec);
  on(ui.shot, onShot);
  on(ui.cam, onShot);
  on(ui.back, () => setState('rest'));
  on(ui.chips, onChip);
  on(ui.no, dropTake);
  on(ui.again, () => { if (!busy) { dropTake(); onRec(); } });
  on(ui.yes, keep);
  on(ui.slots, onSlot);
  on(ui.kinds, onKind);
  on(ui.bin, onBin);
  on(ui.sure, onSure);
  on(ui.ok, close);
  on(root, (e) => {
    if (e.target === root) { if (state === 'rest' || state === 'cam') close(); return; }     // never while there is a take to lose
    if (armed && !e.target.closest('.sd-slot')) disarm();
    if (binArmed && !e.target.closest('.sd-trash')) disarmBin();
  });
  // the rows that may not fit: an arrow and a fade where there is more, and a mouse wheel moves them
  for (const row of [ui.list, ui.kinds]) {
    edgeHints(row);
    row.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || row.scrollWidth <= row.clientWidth) return;
      row.scrollLeft += e.deltaY;
      e.preventDefault();
    }, { passive: false });
  }

  cam = createCamera({ video: ui.video, onState: onCamera });
  rec = createRecorder(app, { onLevel, onTake, onLost: () => { if (root) { setState('rest'); setProblem('denied'); } } });
}

function open() {
  if (root) return;
  build();
  session++;
  busy = false;
  take = null;
  fresh = [];
  armed = null;
  binArmed = false;
  pose = null;
  poseSig = guideSig = mineSig = kindsSig = '';
  dancing = 0;
  newDraft();
  // It always opens on "new animal", so that a tap on record never replaces a sound by accident.
  const all = mine();
  selId = room() ? null : all[all.length - 1].id;
  app.els.overlay.append(root);
  setState('rest');
  void root.offsetWidth;
  root.classList.add('open');
  addEventListener('resize', fit);
  beatTimer = setInterval(onBeat, BEAT_MS);
}

function close() {
  if (!root) return;
  session++;
  rec.hush();
  rec.drop();
  cam.stop();
  clearInterval(beatTimer);
  clearTimeout(armTimer);
  clearTimeout(binTimer);
  removeEventListener('resize', fit);
  root.remove();
  root = ui = pose = take = null;
  state = 'rest';
  showOff();
}

// The page went out of sight: both devices go, a take in progress with them. A finished take stays.
function letGo() {
  rec.hush();
  rec.drop();
  cam.stop();
  if (state !== 'chips') setState('rest');
}

function onKey(e) {
  if (!root) return;
  if (e.key === 'Escape') { close(); return; }
  // the space bar plays the band: not from in here
  if (e.code === 'Space' && !e.target.closest?.('button')) { e.preventDefault(); e.stopPropagation(); }
}

function setState(next) {
  if (state === 'cam' && next !== 'cam') cam.stop();
  state = next;
  setProblem(null);
  disarm(false);
  disarmBin(false);
  render();
}

function setProblem(what) {
  ui.pop.dataset.problem = what ?? '';
  ui.bubble.hidden = !what;
  ui.bubble.replaceChildren();
  if (!what) return;
  ui.bubble.setAttribute('role', 'img');
  ui.bubble.setAttribute('aria-label', what === 'nothing' ? 'I did not hear anything' : 'There is no microphone to listen with');
  if (what === 'nothing') ui.bubble.append(iconEl(app.art, 'ear'));
  else ui.bubble.append(iconEl(app.art, 'mic'), iconEl(app.art, 'cross', 'sd-badge'));
  kick(ui.who, 'sd-shrug', 1400);
}

/* ------------------------------------------------------------------ drawing */

function render() {
  if (!root) return;
  if (selId && !isMine(chosen())) selId = null;            // thrown away, or undone away
  const inst = current(), isNew = !selId, faces = inst.faces ?? [];
  if (armed && !faces.includes(armed)) armed = null;
  const chips = state === 'chips', listening = state === 'ask' || state === 'rec', camera = state === 'cam';
  ui.pop.dataset.state = state;

  // what shows when
  ui.mine.hidden = ui.slots.hidden = ui.kindw.hidden = chips;
  for (const row of [ui.mine, ui.slots, ui.kinds]) setInert(row, listening);
  ui.who.hidden = chips || camera;
  ui.burst.hidden = chips || camera;
  ui.cam.hidden = ui.back.hidden = !camera;
  ui.chips.hidden = !chips;
  ui.hear.hidden = chips || listening || isNew;
  ui.shot.hidden = chips || listening;
  ui.recwrap.hidden = chips;
  ui.no.hidden = ui.again.hidden = ui.yes.hidden = !chips;
  ui.ok.hidden = chips;
  ui.trash.hidden = isNew || chips || listening;
  if (state !== 'rec') ui.fill.style.strokeDashoffset = '100';

  const name = isNew ? 'the new animal' : instLabel(app, inst);
  ui.who.disabled = isNew || listening;
  ui.who.setAttribute('aria-label', isNew ? 'The new animal' : `Hear the ${name}`);
  ui.hear.setAttribute('aria-label', `Hear the ${name}`);
  ui.rec.setAttribute('aria-label', listening ? 'Stop recording' : isNew ? 'Record a sound for a new animal' : `Record a new sound for the ${name}`);
  ui.shot.setAttribute('aria-label', camera ? 'Take a photo' : 'Open the camera');
  ui.shot.classList.toggle('full', faces.length >= MAX_FACES);
  ui.bin.setAttribute('aria-label', `Throw the ${name} away`);
  ui.trash.classList.toggle('armed', binArmed);

  drawMine();
  drawSlots(faces);
  drawKinds(inst);
  fit();
  if (camera) {
    const g = `${inst.character}~${inst.hue ?? ''}`;
    if (g !== guideSig) { guideSig = g; placeGuide(app, ui, inst); }
  }
  const sig = instSig(inst);
  if (sig !== poseSig) {
    poseSig = sig;
    pose = poseBox(app, inst, 'idle');
    ui.who.replaceChildren(pose);
  }
}

// Marks one button of a row as the chosen one and, when that is news, brings it into view.
function mark(row, test) {
  for (const b of row.children) {
    const on = test(b);
    if (on && !b.classList.contains('in')) row.scrollLeft = b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2;
    b.classList.toggle('in', on);
    b.setAttribute('aria-pressed', on);
  }
  row._hints?.();
}

function drawMine() {
  const list = mine(), look = `${draft.character}~${draft.hue}`;
  const sig = `${look}|${list.map(instSig).join('|')}`;
  if (sig !== mineSig) {
    mineSig = sig;
    const plus = el('span', 'sd-plus');
    plus.append(iconEl(app.art, 'plus'));
    ui.new.replaceChildren(headBox(app, draft), plus);
    ui.list.replaceChildren(...list.map((inst) => {
      const b = el('button', 'sd-one', instLabel(app, inst));
      b.dataset.inst = inst.id;
      b.append(headBox(app, inst));
      return b;
    }));
  }
  ui.new.classList.toggle('in', !selId);
  ui.new.classList.toggle('full', !room());
  ui.new.setAttribute('aria-pressed', !selId);
  mark(ui.list, (b) => b.dataset.inst === selId);
}

function drawSlots(faces) {
  [...ui.slots.children].forEach((slot, i) => {
    const key = faces[i] ?? '';
    if (slot.dataset.key !== key || !slot.firstChild) {
      slot.dataset.key = key;
      if (key) {
        const img = new Image();
        img.alt = '';
        img.draggable = false;
        const bin = el('span', 'sd-slotbin'), yes = el('span', 'sd-slotyes');     // always there; shown once tapped
        bin.append(iconEl(app.art, 'trash'));
        yes.append(iconEl(app.art, 'check'));
        slot.replaceChildren(img, bin, yes);
        faceURL(app, key).then((url) => {
          if (slot.dataset.key !== key) return;
          if (url) { img.src = url; return; }
          missing.add(key);                                    // its picture is gone: free the place
          forgetFace(key);
          dropKeys(new Set([key]));
        });
      } else slot.innerHTML = PROMPTS[i];
    }
    slot.classList.toggle('full', !!key);
    slot.classList.toggle('next', !key && i === faces.length && state === 'cam');
    slot.classList.toggle('arm', !!key && key === armed);
    slot.setAttribute('aria-label', key ? (key === armed ? 'Yes, throw this photo away' : 'Photo; tap, then tap the tick, to throw it away') : 'Empty; tap to take a photo');
    if (key && key === popKey) { popKey = null; kick(slot, 'popping', 500); }
  });
}

function drawKinds(inst) {
  const sig = `${inst.hue ?? ''}~${(inst.faces ?? []).join('+')}`;
  if (sig !== kindsSig) {
    kindsSig = sig;
    ui.kinds.replaceChildren(...app.model.CAST_ORDER.map((ch) => {
      const b = el('button', 'sd-kind', `Wear the ${ch}`);
      b.dataset.ch = ch;
      b.append(headBox(app, { id: `sd-kind-${ch}`, character: ch, hue: inst.hue, faces: inst.faces ?? [], builtin: false }));
      return b;
    }));
  }
  mark(ui.kinds, (b) => b.dataset.ch === inst.character);
}

// The viewfinder is the biggest square the scene has room for, the animal the biggest 200:260 box.
function fit() {
  if (!ui || state === 'chips') return;
  const w = ui.scene.clientWidth, h = ui.scene.clientHeight, side = Math.floor(Math.min(w, h)), tall = Math.floor(Math.min(h * 0.92, (w * 0.96 * 260) / 200));
  ui.cam.style.width = ui.cam.style.height = `${side}px`;
  ui.who.style.height = `${tall}px`;
  ui.who.style.width = `${Math.floor((tall * 200) / 260)}px`;
}

// Every beat: arms up while there is something to dance to; an animal with photos shows them in turn.
function onBeat() {
  if (!pose || (state !== 'rest' && state !== 'cam')) return;
  beat++;
  const inst = current(), loud = performance.now() < dancing;
  if (!loud && !inst.faces?.length) { if (pose.dataset.pose !== 'idle') setPose(app, pose, inst, 'idle'); return; }
  setPose(app, pose, inst, beat % 2 ? 'play2' : 'play1');
  if (inst.faces?.length) mountFace(app, pose, inst, pose.dataset.pose, beat);     // the resting photo too
}

/* ------------------------------------------------------- choosing an animal */

function select(id) {
  selId = id;
  disarm(false);
  disarmBin(false);
  setProblem(null);
  render();
}

function onNew() {
  if (busy) return;
  if (!room()) {                             // no room for another: point at the animals and the bin
    kick(ui.new, 'sd-nope', 350);
    kick(ui.bin, 'wig', 450);
    return;
  }
  if (selId) { newDraft(); select(null); }
}

function onOne(e) {
  const b = e.target.closest('.sd-one');
  if (!b || busy) return;
  if (b.dataset.inst !== selId) select(b.dataset.inst);
  hearIt();
}

function hearIt() {
  const inst = chosen();
  if (!inst || busy) return;
  app.audio.unlock();
  app.audio.preview(inst.id, 0);
  app.bus.emit('preview', { inst: inst.id });
  dancing = performance.now() + 900;
  kick(ui.who, 'sd-boing', 500);
}

function onKind(e) {
  const b = e.target.closest('.sd-kind');
  if (!b || busy) return;
  const ch = b.dataset.ch, inst = chosen();
  disarm(false);
  disarmBin(false);
  if (!inst) { draft.character = ch; render(); }
  else if (inst.character !== ch) {
    app.store.update((p) => { const it = app.model.getInstrument(p, inst.id); if (it && app.model.CAST[ch]) it.character = ch; }, 'character');
  } else render();
  const now = [...ui.kinds.children].find((x) => x.dataset.ch === ch);
  if (now) kick(now, 'popping', 450);
  hearIt();
}

function onBin() {
  if (busy) return;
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
  if (draw) render();
}
function onSure() {
  const id = selId;
  if (!binArmed || !id || busy) return;
  disarmBin(false);
  fresh = fresh.filter((x) => x !== id);
  newDraft();
  selId = null;
  app.store.update((p) => { app.model.removeInstrument(p, id); }, 'instrument');
  render();
}

/* ---------------------------------------------------------------- its sound */

async function onRec() {
  if (busy || state === 'ask' || state === 'chips') return;
  if (state === 'rec') { rec.stop(); return; }
  if (!selId && !room()) { onNew(); return; }
  if (app.audio.isPlaying()) app.audio.stop();             // the band must not end up on the recording
  setState('ask');
  const mySession = session;
  const ok = await rec.start();
  if (mySession !== session || state !== 'ask') return;
  if (ok) { setState('rec'); return; }
  setState('rest');
  if (ok === false) setProblem('denied');
}

function onLevel(level, part, now) {
  if (state !== 'rec') return;
  ui.burst.firstChild.style.transform = `scale(${(0.62 + level * 0.62).toFixed(3)}) rotate(${((now / 90) % 360).toFixed(1)}deg)`;
  ui.fill.style.strokeDashoffset = String(100 - Math.min(1, part) * 100);
  const want = level > 0.5 ? (Math.floor(now / 140) % 2 ? 'play2' : 'play1') : 'idle';
  if (pose && pose.dataset.pose !== want) setPose(app, pose, current(), want);
}

function onTake({ sr, sounds }) {
  if (!root || state !== 'rec') return;
  if (!sounds.length) { setState('rest'); setProblem('nothing'); return; }
  const inst = chosen();
  const hues = inst ? sounds.map(() => inst.hue) : app.model.pickHues(project(), sounds.length, draft.hue);
  take = { sr, clips: sounds.map((pcm, i) => ({ pcm, hue: hues[i], chosen: sounds.length === 1 })) };
  drawChips();
  setState('chips');
  syncChips();
  if (sounds.length === 1) hearClip(0);
}

function dropTake() {
  if (busy) return;
  rec.hush();
  take = null;
  ui.chips.replaceChildren();
  setState('rest');
}

function drawWave(canvas, pcm) {
  const dpr = Math.min(3, globalThis.devicePixelRatio || 1), w = 60, h = 24;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const g = canvas.getContext('2d');
  if (!g) return;
  g.scale(dpr, dpr);
  const peaks = wavePeaks(pcm, 15), bar = w / peaks.length;
  g.fillStyle = '#1A1023';
  peaks.forEach((p, i) => { const bh = Math.max(3, p * h); g.fillRect(i * bar + 0.7, (h - bh) / 2, bar - 1.4, bh); });
}

function drawChips() {
  const look = current(), n = take.clips.length;
  ui.chips.dataset.n = n;
  ui.chips.style.setProperty('--n', n);
  ui.chips.style.setProperty('--n4', n <= 4 ? n : Math.ceil(n / 2));      // (columns on an upright screen)
  ui.chips.replaceChildren(...take.clips.map((clip, i) => {
    const chip = el('div', 'sd-chip');
    chip.dataset.i = i;
    chip.style.setProperty('--h', clip.hue ?? 270);
    const hear = el('button', 'sd-listen', `Hear sound ${i + 1} of ${n}`), wave = el('canvas', 'sd-wave');
    drawWave(wave, clip.pcm);
    hear.append(headBox(app, { ...look, id: `sd-chip-${i}`, hue: clip.hue }), wave);
    const pick = el('button', 'sd-pick', `Keep sound ${i + 1}`), box = el('span', 'sd-tick');
    box.append(iconEl(app.art, 'check'));
    pick.append(box);
    chip.append(hear, pick);
    return chip;
  }));
}

function syncChips() {
  take.clips.forEach((clip, i) => {
    const chip = ui.chips.children[i];
    chip.classList.toggle('in', clip.chosen);
    chip.querySelector('.sd-pick').setAttribute('aria-pressed', clip.chosen);
  });
  ui.yes.classList.toggle('sd-dim', !take.clips.some((c) => c.chosen));
}

function hearClip(i) {
  const clip = take?.clips[i];
  if (!clip) return;
  rec.play(clip.pcm, take.sr);
  if (ui.chips.children[i]) kick(ui.chips.children[i], 'sd-boing', 450);
}

function onChip(e) {
  const chip = e.target.closest('.sd-chip');
  if (!chip || busy || !take) return;
  const i = +chip.dataset.i, clip = take.clips[i];
  if (!e.target.closest('.sd-pick')) { if (e.target.closest('.sd-listen')) hearClip(i); return; }
  if (selId) for (const c of take.clips) if (c !== clip) c.chosen = false;       // one animal, one sound
  if (!clip.chosen && !selId && take.clips.filter((c) => c.chosen).length >= room()) { kick(chip, 'sd-nope', 350); return; }
  clip.chosen = !clip.chosen;
  syncChips();
  if (clip.chosen) hearClip(i);
}

// The yes button: the ticked sounds go to the chosen animal, or each becomes a new one.
async function keep() {
  if (busy || !take) return;
  const picked = take.clips.filter((c) => c.chosen);
  if (!picked.length) {                                    // nothing ticked yet: point at the tick boxes
    for (const chip of ui.chips.children) kick(chip.querySelector('.sd-pick'), 'sd-nope', 350);
    return;
  }
  busy = true;
  rec.hush();
  const mySession = session, target = selId, wear = draft.character, { model, audio, blobs } = app;
  const made = [];
  const giveUp = () => { for (const m of made) blobs.del(m.key); };
  // No room on the device: nothing may point at a sound that is not there. What was stored goes, the
  // take stays open to keep later, and the picture says why.
  const noGo = () => { giveUp(); busy = false; kick(ui.yes, 'no', 350); noRoom(app.art); };
  try {
    for (const clip of picked) {
      const key = blobs.newKey(SAMPLE_PREFIX);
      await blobs.put(key, encodeWav(clip.pcm, take.sr));
      made.push({ key, hue: clip.hue });
      if (mySession !== session) { giveUp(); return; }      // closed meanwhile
    }
  } catch (err) {
    console.warn('[studio] could not store the sound', err);
    if (mySession === session) noGo(); else giveUp();
    return;
  }

  let ids = [];
  const kept = commit((p) => {
    if (target) {
      if (giveSound(p, target, made[0].key)) ids = [target];
      return;
    }
    const preset = audio.FAMILIES?.[model.familyOf('cat')]?.[0] ?? null;
    for (const m of made.slice(0, room(p))) {
      ids.push(model.addInstrument(p, { character: wear, kind: 'sample', sample: m.key, hue: m.hue, preset, builtin: false }).id);
    }
  }, 'voice');
  if (!kept) { noGo(); return; }
  for (const m of made) audio.invalidateSample(m.key);
  if (!target) fresh.push(...ids);
  busy = false;
  take = null;
  ui.chips.replaceChildren();
  selId = ids[0];
  setState('rest');
  hearIt();
}

// The animal sings this recording from now on. (A photo animal becomes a recorded voice: a sound
// variation one of its notes had picked for itself means nothing any more.)
function giveSound(p, id, key) {
  const inst = app.model.getInstrument(p, id);
  if (!isMine(inst)) return false;
  inst.sample = key;
  if (inst.kind !== 'sample') {
    inst.kind = 'sample';
    for (const song of p.songs) for (const s of song.steps) for (const cell of s.cells) for (const n of cell) if (n.inst === id) delete n.preset;
  }
  return true;
}

// On the way out: the new animals' stickers hop in the tray, so the kid sees where they went.
function showOff() {
  const { tray } = app.els;
  let last = null;
  for (const id of fresh) {
    const sticker = tray.querySelector(`.stk[data-inst="${CSS.escape(id)}"]`);
    if (sticker) { kick(sticker, 'sd-fresh', 2600); last = sticker; }
  }
  fresh = [];
  if (!last) return;
  const left = last.offsetLeft - tray.clientWidth / 2 + last.offsetWidth / 2;
  try { tray.scrollTo({ left, behavior: 'smooth' }); } catch { tray.scrollLeft = left; }
}

/* ----------------------------------------------------------------- its face */

function onCamera(now) {
  if (!root) return;
  ui.pop.dataset.cam = now;
  ui.cam.setAttribute('aria-label', now === 'none' ? 'There is no camera; tap to try again' : 'Take a photo');
  if (now === 'none') kick(ui.nocam, 'no', 400);
}

// The camera button (and the viewfinder): opens the camera, then takes the photos.
function onShot() {
  if (busy || state === 'ask' || state === 'rec' || state === 'chips') return;
  if ((current().faces?.length ?? 0) >= MAX_FACES) { kick(ui.slots, 'no', 400); return; }
  if (!selId && !room()) { onNew(); return; }
  if (state !== 'cam') { setState('cam'); cam.start(); return; }
  if (cam.isOn()) snap();
  else if (ui.pop.dataset.cam === 'none') cam.start();      // a tap asks again
}

async function snap() {
  if (ui.pop.dataset.cam !== 'on') return;
  const mySession = session, target = selId, look = draft;
  busy = true;
  kick(ui.shot, 'wig', 450);
  kick(ui.flash, 'go', 450);
  const refuse = () => { kick(ui.slots, 'no', 400); noRoom(app.art); };
  try {
    const blob = await cam.grab();
    if (!blob || mySession !== session) return;
    const key = app.blobs.newKey(FACE_PREFIX);
    try { await app.blobs.put(key, blob); }
    catch (err) {                              // no room on the device: the animal keeps the photos it had
      console.warn('[studio] could not store the photo', err);
      if (mySession === session) refuse();
      return;
    }
    if (mySession !== session) { app.blobs.del(key); return; }
    let id = target;
    const kept = commit((p) => {
      let it = target ? app.model.getInstrument(p, target) : null;
      if (!target) {                           // the first photo of a new animal makes it
        if (!room(p)) return;
        const cat = app.model.getInstrument(p, app.model.builtinId('cat'));      // it sounds like the plain cat does
        it = app.model.addInstrument(p, {
          character: look.character, kind: 'synth', preset: cat?.preset ?? null, fx: { ...cat?.fx }, gain: cat?.gain ?? 1,
          hue: look.hue, faces: [], builtin: false,
        });
        id = it.id;
      }
      if (isMine(it) && it.faces.length < MAX_FACES) it.faces.push(key);
    }, 'faces');
    if (!kept) { app.blobs.del(key); refuse(); return; }
    if (!target) fresh.push(id);
    selId = id;
    popKey = key;
    app.audio.preview(id, 0);
    if (current().faces.length >= MAX_FACES) setState('rest');    // all four: put the camera away and look at them
    else render();
  } catch (err) {
    console.warn('[studio] snapshot failed', err);
  } finally {
    if (mySession === session) busy = false;
  }
}

function onSlot(e) {
  const slot = e.target.closest('.sd-slot');
  if (!slot || busy) return;
  const key = slot.dataset.key;
  disarmBin(false);
  if (!key) { disarm(); onShot(); return; }
  if (armed !== key) {                         // first tap: it wobbles and shows a tick
    armed = key;
    clearTimeout(armTimer);
    armTimer = setTimeout(disarm, ARM_MS);
    render();
    return;
  }
  const id = selId;
  disarm(false);
  app.store.update((p) => {
    const inst = app.model.getInstrument(p, id), i = inst?.faces?.indexOf(key) ?? -1;
    if (i >= 0) inst.faces.splice(i, 1);
  }, 'faces');
  render();
}
function disarm(draw = true) {
  clearTimeout(armTimer);
  if (!armed) return;
  armed = null;
  if (draw) render();
}
