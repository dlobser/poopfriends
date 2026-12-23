// Voice recorder: tap the mic, make a sound, get a new cat that sings it.
//
// Default flow: record (up to 5 seconds, or until the first clear sound is over), trim that first
// sound tightly (trim.js), play it back and offer keep / try again / cancel.
// With the slicer lock open: every sound found in the take (up to 8) becomes a chip to audition,
// and each chosen chip becomes its own cat.
// The overlay also lists the kid's recorded cats: tap to hear, trash twice to delete.
//
// Everything stays on the device: samples go into IndexedDB (app.blobs) as small WAV files.
// A deleted (or undone) cat's WAV is left alone until the next start, so undo can bring the cat
// back with its voice; js/core/gc.js removes the leftovers when the app loads.
// A new cat starts with the newest cat's face photos: the two then share those blobs, which is why
// nothing here (or in face.js) ever deletes a photo blob itself.
//
// Uses els.btnMic and els.overlay. No words anywhere a kid can see: aria-labels only.

import { poseBox, setPose, headBox } from '../ui/sticker.js';
import { iconEl, fillBtn, kick, clamp, noRoom } from '../ui/dom.js';
import { findSounds, extractSound, encodeWav, wavePeaks } from './trim.js';
import { openMic } from './voice-capture.js';

const MAX_SECONDS = 5;      // longest take
const LEAD_SKIP = 0.1;      // seconds dropped from the front of a take (the tap on the button)
const QUIET_AFTER = 0.6;    // default flow: stop by itself this long after the first sound ends
const MAX_CATS = 12;        // recorded cats a project may hold
const MAX_SLICES = 8;
const ARM_MS = 3000;        // how long a trash can stays armed
const SAMPLE_PREFIX = 'voice';

let app = null;
let veil = null, pop = null;
const ui = {};              // named elements inside the pop

let isOpen = false;
let session = 0;            // bumps on every close, so late async work can tell it is stale
let state = 'idle';         // idle | rec | review | slices | full
let busy = false;           // a take is being cut or saved
let problem = null;         // null | 'nothing' | 'denied'
let mic = null, micPromise = null;
let raf = 0, level = 0, meterBuf = null;
let recT0 = 0, lastScan = 0, hardStop = 0;
let take = null;            // { sr, clips: [{ pcm, hue, chosen }] }
let nextHue = 0;            // the colour the next cat will be
let catInst = null, catBox = null, danceTimer = 0;
let clipSrc = null;
let armed = null;           // { id, timer } while a trash can is waiting for its second tap

export function init(a) {
  app = a;
  build();
  a.els.btnMic.addEventListener('click', open);
  a.bus.on('change', () => { if (isOpen) onProjectChange(); });
  addEventListener('keydown', onKey, true);
  // never keep the microphone when nobody is looking
  addEventListener('pagehide', close);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') close(); });
}

/* ------------------------------------------------------------------ project */

const project = () => app.store.get();
const myCats = (p = project()) => p.instruments.filter((i) => !i.builtin && i.kind === 'sample' && i.character === 'cat');
const isFull = () => myCats().length >= MAX_CATS;
const slicerOn = () => { const p = project(); return !!p.masterUnlocked && !!p.locks?.slicer; };

// Face photos of the newest cat that has any: a new voice wears the same face.
function latestFaces(p = project()) {
  for (let i = p.instruments.length - 1; i >= 0; i--) {
    const inst = p.instruments[i];
    if (inst.character === 'cat' && inst.faces?.length) return inst.faces.slice();
  }
  return [];
}

// `count` hues, each as far round the colour wheel as possible from every cat's hue so far.
function pickHues(count, first = null) {
  const used = project().instruments.filter((i) => i.character === 'cat' && i.hue != null).map((i) => i.hue);
  const out = [];
  if (first != null && count > 0) { out.push(first); used.push(first); }
  while (out.length < count) {
    let best = [], bestGap = -1;
    for (let h = 0; h < 360; h += 20) {
      let gap = 180;
      for (const u of used) { const d = Math.abs(u - h) % 360; gap = Math.min(gap, d, 360 - d); }
      if (gap > bestGap) { bestGap = gap; best = [h]; } else if (gap === bestGap) best.push(h);
    }
    const hue = best[Math.floor(Math.random() * best.length)];
    out.push(hue);
    used.push(hue);
  }
  return out;
}

/* ---------------------------------------------------------------- the popup */

function el(tag, cls) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  return node;
}

function burstSVG() {
  let d = '';
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2, r = i % 2 ? 49 : 36 + (i % 3) * 2;
    d += `${i ? 'L' : 'M'}${(50 + Math.cos(ang) * r).toFixed(1)} ${(50 + Math.sin(ang) * r).toFixed(1)}`;
  }
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${d}Z" fill="#FFD23F" stroke="#1A1023" stroke-width="2.6" stroke-linejoin="round"/></svg>`;
}

function build() {
  veil = el('div', 'vr-veil');
  veil.innerHTML =
    '<div class="vr-pop" role="dialog" aria-label="Record your voice" data-state="idle">' +
      '<div class="bg wob"></div>' +
      '<div class="vr-scene">' +
        `<span class="vr-burst">${burstSVG()}</span>` +
        '<span class="vr-dot"></span>' +
        '<button class="vr-cat" aria-label="Hear it again"></button>' +
        '<span class="vr-bubble" aria-hidden="true" hidden></span>' +
        '<div class="vr-chips" hidden></div>' +
      '</div>' +
      '<div class="vr-acts">' +
        '<button class="btn vr-no" aria-label="Cancel" style="--c:var(--pink);--r:-4deg"></button>' +
        '<button class="btn vr-again" aria-label="Try again" style="--c:var(--sky);--r:3deg"></button>' +
        '<span class="vr-recwrap">' +
          '<svg class="vr-ring" viewBox="0 0 120 120" aria-hidden="true">' +
            '<circle class="vr-track" cx="60" cy="60" r="53"/><circle class="vr-groove" cx="60" cy="60" r="53"/>' +
            '<circle class="vr-fill" cx="60" cy="60" r="53" pathLength="100"/></svg>' +
          '<button class="btn vr-rec" aria-label="Record, or stop recording" style="--c:var(--pink);--r:-2deg"></button>' +
        '</span>' +
        '<span class="vr-fullhint" aria-hidden="true"></span>' +
        '<button class="btn vr-yes" aria-label="Keep it" style="--c:var(--mint);--r:4deg"></button>' +
      '</div>' +
      '<div class="vr-shelf" aria-label="Your recorded sounds" hidden></div>' +
      '<button class="btn vr-x" aria-label="Close" style="--c:var(--paper);--r:6deg"></button>' +
    '</div>';
  pop = veil.firstChild;
  for (const name of ['scene', 'burst', 'cat', 'bubble', 'chips', 'no', 'again', 'recwrap', 'rec', 'fullhint', 'yes', 'shelf', 'x']) {
    ui[name] = pop.querySelector(`.vr-${name}`);
  }
  ui.fill = pop.querySelector('.vr-fill');
  ui.burstArt = ui.burst.firstChild;

  const { art } = app;
  fillBtn(art, ui.no, 'cross');
  fillBtn(art, ui.again, 'mic');
  fillBtn(art, ui.rec, 'recordDot', 'stop');
  fillBtn(art, ui.yes, 'check');
  fillBtn(art, ui.x, 'cross');
  ui.fullhint.append(iconEl(art, 'trash', 'vr-full-bin'), iconEl(art, 'arrowRight', 'vr-full-arrow'));

  ui.rec.addEventListener('click', onRec);
  ui.again.addEventListener('click', onAgain);
  ui.yes.addEventListener('click', keep);
  ui.no.addEventListener('click', close);
  ui.x.addEventListener('click', close);
  ui.cat.addEventListener('click', onCat);
  ui.chips.addEventListener('click', onChip);
  ui.shelf.addEventListener('click', onShelf);
  // a tap outside closes, but never while there is a take to lose
  veil.addEventListener('click', (e) => { if (e.target === veil && (state === 'idle' || state === 'full') && !busy) close(); });
}

function setState(next) {
  state = next;
  pop.dataset.state = next;
  const reviewing = next === 'review' || next === 'slices';
  ui.recwrap.hidden = reviewing || next === 'full';
  ui.fullhint.hidden = next !== 'full';
  ui.no.hidden = ui.again.hidden = ui.yes.hidden = !reviewing;
  ui.x.hidden = reviewing;
  ui.cat.hidden = ui.burst.hidden = next === 'slices';
  ui.chips.hidden = next !== 'slices';
  ui.cat.disabled = next !== 'review';
  if (next !== 'rec') setRing(0);
  if (next !== 'review') stopDance(next === 'idle' || next === 'full' ? 'idle' : null);
  renderShelf();
}

function setBusy(on) {
  busy = on;
  pop.classList.toggle('vr-busy', on);
}

function setProblem(what) {
  problem = what;
  pop.dataset.problem = what ?? '';
  ui.bubble.hidden = !what;
  ui.bubble.replaceChildren();
  if (what === 'nothing') {
    ui.bubble.append(iconEl(app.art, 'ear'));
    kick(ui.cat, 'vr-shrug', 1400);
  } else if (what === 'denied') {
    ui.bubble.append(iconEl(app.art, 'mic'), iconEl(app.art, 'cross', 'vr-badge'));
    kick(ui.cat, 'vr-shrug', 1400);
  }
}

function setRing(part) {
  ui.fill.style.strokeDashoffset = String(100 - clamp(part, 0, 1) * 100);
}

/* ------------------------------------------------------------------ the cat */

function setCat(hue) {
  catInst = { id: 'vr-new-cat', character: 'cat', hue, faces: latestFaces() };
  catBox = poseBox(app, catInst, 'idle');
  ui.cat.replaceChildren(catBox);
}

function pose(name) {
  if (catBox && catBox.dataset.pose !== name) setPose(app, catBox, catInst, name, name === 'play2' ? 1 : 0);
}

// Arms up, switching between the two play frames for as long as the sound lasts.
function dance(seconds) {
  clearInterval(danceTimer);
  let n = 0;
  const steps = Math.max(4, Math.ceil((seconds * 1000) / 140));
  pose('play1');
  kick(ui.cat, 'vr-boing', 500);
  danceTimer = setInterval(() => {
    n++;
    pose(n % 2 ? 'play2' : 'play1');
    if (n >= steps) { clearInterval(danceTimer); danceTimer = 0; pose('play1'); }
  }, 140);
}

function stopDance(to) {
  clearInterval(danceTimer);
  danceTimer = 0;
  if (to) pose(to);
}

/* --------------------------------------------------------- open and close */

function open() {
  if (isOpen) return;
  const unlocking = Promise.resolve(app.audio.unlock()).catch(() => false);
  if (app.audio.isPlaying()) app.audio.stop();          // the band must not end up on the recording
  isOpen = true;
  take = null;
  level = 0;
  [nextHue] = pickHues(1);
  setCat(nextHue);
  setBusy(false);
  setProblem(null);
  setState(isFull() ? 'full' : 'idle');
  app.els.overlay.append(veil);
  void veil.offsetWidth;
  veil.classList.add('open');
  ui.rec.focus({ preventScroll: true });
  if (state !== 'full') connectMic(unlocking);
}

function close() {
  if (!isOpen) return;
  isOpen = false;
  session++;
  cancelAnimationFrame(raf);
  raf = 0;
  clearTimeout(hardStop);
  stopDance(null);
  disarm();
  stopClip();
  dropMic();
  micPromise = null;
  take = null;
  ui.chips.replaceChildren();
  veil.classList.remove('open');
  veil.remove();
}

function onKey(e) {
  if (!isOpen) return;
  if (e.key === 'Escape') { close(); return; }
  // the space bar plays the band: not while recording
  if (e.code === 'Space' && !e.target.closest?.('button')) { e.preventDefault(); e.stopPropagation(); }
}

function onProjectChange() {
  renderShelf();
  if (state === 'full' && !isFull()) { setState('idle'); connectMic(Promise.resolve(app.audio.unlock()).catch(() => false)); }
  else if (state === 'idle' && isFull()) { dropMic(); setState('full'); }
}

/* ---------------------------------------------------------- the microphone */

function connectMic(unlocking) {
  if (mic) return Promise.resolve(mic);
  if (micPromise) return micPromise;
  const token = session;
  pop.dataset.mic = 'asking';
  const asking = (async () => {
    try {
      await unlocking;
      const ctx = app.audio.context();
      if (!ctx) throw new Error('no audio here');
      const m = await openMic(ctx);
      if (token !== session) { m.close(); return null; }
      mic = m;
      m.onended = () => { if (mic === m) lostMic(); };
      pop.dataset.mic = 'live';
      if (problem === 'denied') setProblem(null);
      startMeter();
      return m;
    } catch (err) {
      if (token === session) { pop.dataset.mic = 'off'; setProblem('denied'); }
      return null;
    } finally {
      if (token === session) micPromise = null;
    }
  })();
  micPromise = asking;
  return asking;
}

function dropMic() {
  mic?.close();
  mic = null;
  meterBuf = null;
  if (pop) pop.dataset.mic = 'off';
}

function lostMic() {
  clearTimeout(hardStop);
  dropMic();
  setBusy(false);
  if (state === 'rec') setState('idle');
  if (state === 'idle') setProblem('denied');
}

// 0..1 loudness of the live microphone right now.
function readLevel() {
  const an = mic?.analyser;
  if (!an) return 0;
  let sum = 0;
  if (an.getFloatTimeDomainData) {
    if (!(meterBuf instanceof Float32Array) || meterBuf.length !== an.fftSize) meterBuf = new Float32Array(an.fftSize);
    an.getFloatTimeDomainData(meterBuf);
    for (let i = 0; i < meterBuf.length; i++) sum += meterBuf[i] * meterBuf[i];
  } else {
    if (!(meterBuf instanceof Uint8Array) || meterBuf.length !== an.fftSize) meterBuf = new Uint8Array(an.fftSize);
    an.getByteTimeDomainData(meterBuf);
    for (let i = 0; i < meterBuf.length; i++) { const v = (meterBuf[i] - 128) / 128; sum += v * v; }
  }
  const db = 20 * Math.log10(Math.sqrt(sum / meterBuf.length) + 1e-7);
  return clamp((db + 60) / 45, 0, 1);
}

function startMeter() {
  if (raf) return;
  const frame = (now) => {
    raf = isOpen && mic ? requestAnimationFrame(frame) : 0;
    if (!raf) return;
    const live = readLevel();
    level += (live - level) * (live > level ? 0.6 : 0.14);
    ui.burstArt.style.transform = `scale(${(0.62 + level * 0.62).toFixed(3)}) rotate(${((now / 90) % 360).toFixed(1)}deg)`;
    if (state === 'idle' || state === 'rec') pose(level > 0.5 ? (Math.floor(now / 140) % 2 ? 'play2' : 'play1') : 'idle');
    if (state !== 'rec' || busy) return;
    const t = (now - recT0) / 1000;
    setRing(t / MAX_SECONDS);
    if (t >= MAX_SECONDS) stopRecording();
    else if (!slicerOn() && now - lastScan > 160) {
      lastScan = now;
      if (heardOne()) stopRecording();
    }
  };
  raf = requestAnimationFrame(frame);
}

/* ---------------------------------------------------------------- recording */

async function onRec() {
  if (busy) return;
  if (state === 'rec') { stopRecording(); return; }
  if (state !== 'idle') return;
  const unlocking = Promise.resolve(app.audio.unlock()).catch(() => false);
  stopClip();
  const token = session;
  const m = await connectMic(unlocking);
  if (!m || token !== session || state !== 'idle' || busy) return;
  startRecording();
}

function onAgain() {
  if (busy || (state !== 'review' && state !== 'slices')) return;
  take = null;
  ui.chips.replaceChildren();
  setState('idle');
  onRec();
}

function startRecording() {
  setProblem(null);
  take = null;
  mic.start();
  recT0 = performance.now();
  lastScan = recT0 + 300;
  setState('rec');
  clearTimeout(hardStop);                    // in case animation frames are not running
  hardStop = setTimeout(stopRecording, MAX_SECONDS * 1000 + 250);
}

const body = (pcm, sr) => pcm.subarray(Math.min(pcm.length, Math.round(LEAD_SKIP * sr)));

// Default flow: has the first clear sound come and gone?
function heardOne() {
  const sr = mic.sampleRate, pcm = body(mic.peek(), sr);
  const [first] = findSounds(pcm, sr);
  return !!first && pcm.length - first.end > QUIET_AFTER * sr;
}

async function stopRecording() {
  if (state !== 'rec' || busy || !mic) return;
  clearTimeout(hardStop);
  setBusy(true);
  const token = session, sr = mic.sampleRate;
  const pcm = body(await mic.stop(), sr);
  if (token !== session) return;
  setBusy(false);

  const many = slicerOn();
  const found = findSounds(pcm, sr).slice(0, many ? MAX_SLICES : 1);
  if (!found.length) {
    setState('idle');
    setProblem('nothing');
    return;
  }
  const hues = pickHues(found.length, nextHue);
  take = { sr, clips: found.map((seg, i) => ({ pcm: extractSound(pcm, sr, seg), hue: hues[i], chosen: false })) };
  if (many) {
    renderChips();
    setState('slices');
  } else {
    setState('review');
    hear(0);
  }
}

/* --------------------------------------------------- listening to a take */

function stopClip() {
  const src = clipSrc;
  clipSrc = null;
  if (src) { try { src.stop(); } catch { /* already over */ } }
}

// Plays cut-out samples straight to the speakers. Returns how long it lasts, in seconds.
function playClip(pcm, sr) {
  stopClip();
  const ctx = app.audio.context();
  if (!ctx || !pcm.length) return 0;
  try {
    const buf = ctx.createBuffer(1, pcm.length, sr);
    buf.getChannelData(0).set(pcm);
    const src = ctx.createBufferSource(), vol = ctx.createGain();
    src.buffer = buf;
    vol.gain.value = 0.5;
    src.connect(vol);
    vol.connect(ctx.destination);
    src.onended = () => { try { vol.disconnect(); } catch { /* fine */ } if (clipSrc === src) clipSrc = null; };
    src.start();
    clipSrc = src;
  } catch { return 0; }
  return pcm.length / sr;
}

function hear(i) {
  const clip = take?.clips[i];
  if (!clip) return;
  app.audio.unlock();
  const seconds = playClip(clip.pcm, take.sr);
  if (state === 'review') dance(seconds);
  else if (ui.chips.children[i]) kick(ui.chips.children[i], 'vr-boing', 450);
}

function onCat() {
  if (state === 'review' && !busy) hear(0);
}

/* -------------------------------------------------------------- slicer chips */

function drawWave(canvas, pcm) {
  const dpr = Math.min(3, globalThis.devicePixelRatio || 1), w = 60, h = 24;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const g = canvas.getContext('2d');
  if (!g) return;
  g.scale(dpr, dpr);
  const peaks = wavePeaks(pcm, 15), bar = w / peaks.length;
  g.fillStyle = '#1A1023';
  peaks.forEach((p, i) => {
    const bh = Math.max(3, p * h);
    g.fillRect(i * bar + 0.7, (h - bh) / 2, bar - 1.4, bh);
  });
}

function renderChips() {
  ui.chips.dataset.n = take.clips.length;
  ui.chips.replaceChildren(...take.clips.map((clip, i) => {
    const chip = el('div', 'vr-chip');
    chip.dataset.i = i;
    chip.style.setProperty('--h', clip.hue);
    const hearBtn = el('button', 'vr-hear');
    hearBtn.setAttribute('aria-label', `Hear sound ${i + 1}`);
    const wave = el('canvas', 'vr-wave');
    drawWave(wave, clip.pcm);
    hearBtn.append(headBox(app, { id: `vr-chip-${i}`, character: 'cat', hue: clip.hue, faces: catInst.faces }), wave);
    const pickBtn = el('button', 'vr-pick');
    pickBtn.setAttribute('aria-label', `Keep sound ${i + 1}`);
    pickBtn.setAttribute('aria-pressed', 'false');
    const box = el('span', 'vr-tick');
    box.append(iconEl(app.art, 'check'));
    pickBtn.append(box);
    chip.append(hearBtn, pickBtn);
    return chip;
  }));
  syncChosen();
}

function syncChosen() {
  let any = false;
  take?.clips.forEach((clip, i) => {
    const chip = ui.chips.children[i];
    if (!chip) return;
    chip.classList.toggle('vr-on', clip.chosen);
    chip.querySelector('.vr-pick').setAttribute('aria-pressed', String(clip.chosen));
    any = any || clip.chosen;
  });
  ui.yes.classList.toggle('vr-dim', state === 'slices' && !any);
}

function onChip(e) {
  if (busy || state !== 'slices' || !take) return;
  const chip = e.target.closest('.vr-chip');
  if (!chip) return;
  const i = Number(chip.dataset.i), clip = take.clips[i];
  if (!clip) return;
  if (e.target.closest('.vr-pick')) {
    const room = MAX_CATS - myCats().length - take.clips.filter((c) => c.chosen).length;
    if (!clip.chosen && room <= 0) { kick(chip, 'vr-nope', 350); return; }       // the cat shelf is full
    clip.chosen = !clip.chosen;
    syncChosen();
    if (clip.chosen) hear(i);
  } else if (e.target.closest('.vr-hear')) hear(i);
}

/* --------------------------------------------------------------------- keep */

async function keep() {
  if (busy || !take || (state !== 'review' && state !== 'slices')) return;
  const chosen = state === 'slices' ? take.clips.filter((c) => c.chosen) : take.clips.slice(0, 1);
  if (!chosen.length) {                       // nothing ticked yet: point at the tick boxes
    for (const chip of ui.chips.children) kick(chip.querySelector('.vr-pick'), 'vr-nope', 350);
    return;
  }
  setBusy(true);
  stopClip();
  const { sr } = take;
  const made = [];
  // The device is full (or the sound could not be stored): no cat may point at a sound that is not
  // there. What was stored is deleted, the take stays open to keep later, and the picture says why.
  const noGo = () => {
    for (const m of made) app.blobs.del(m.key);
    setBusy(false);
    kick(ui.yes, 'no', 350);
    noRoom(app.art);
  };
  try {
    for (const clip of chosen.slice(0, Math.max(0, MAX_CATS - myCats().length))) {
      const key = app.blobs.newKey(SAMPLE_PREFIX);
      await app.blobs.put(key, encodeWav(clip.pcm, sr));
      made.push({ key, hue: clip.hue });
    }
  } catch (err) {
    console.warn('[voice] could not store the sound', err);
    noGo();
    return;
  }

  const ids = [];
  const { model, audio } = app;
  app.store.update((p) => {
    const faces = latestFaces(p);
    const preset = audio.FAMILIES?.[model.familyOf('cat')]?.[0] ?? null;
    for (const m of made) {
      if (myCats(p).length >= MAX_CATS) break;
      ids.push(model.addInstrument(p, {
        character: 'cat', kind: 'sample', sample: m.key, hue: m.hue, faces, preset, builtin: false,
      }).id);
    }
  }, 'voice');
  if (ids.length && !app.store.flush()) {     // the project itself could not be written: take the cats back
    app.store.undo();
    noGo();
    return;
  }
  for (const m of made) audio.invalidateSample(m.key);
  setBusy(false);
  close();
  reveal(ids);
}

// Shows the new stickers off in the tray and lets the first one sing.
function reveal(ids) {
  if (!ids.length) return;
  const tray = app.els.tray;
  let last = null;
  for (const id of ids) {
    const sticker = tray.querySelector(`.stk[data-inst="${CSS.escape(id)}"]`);
    if (!sticker) continue;
    kick(sticker, 'vr-new', 2600);
    last = sticker;
  }
  if (last) {
    try { tray.scrollTo({ left: last.offsetLeft - tray.clientWidth / 2 + last.offsetWidth / 2, behavior: 'smooth' }); }
    catch { tray.scrollLeft = last.offsetLeft; }
  }
  app.audio.preview(ids[0], 0);
  app.bus.emit('preview', { inst: ids[0] });
}

/* ------------------------------------------------------------ my recorded cats */

function renderShelf() {
  const cats = myCats();
  if (armed && !cats.some((c) => c.id === armed.id)) disarm();
  ui.shelf.hidden = !cats.length || state === 'review' || state === 'slices';
  ui.shelf.replaceChildren(...cats.map((inst) => {
    const item = el('span', 'vr-mine');
    item.dataset.inst = inst.id;
    const hearBtn = el('button', 'vr-mine-hear');
    hearBtn.setAttribute('aria-label', 'Hear this sound');
    hearBtn.append(headBox(app, inst));
    const bin = el('button', 'vr-mine-bin');
    bin.setAttribute('aria-label', 'Delete this sound (tap twice)');
    bin.append(iconEl(app.art, 'trash'));
    item.append(hearBtn, bin);
    item.classList.toggle('vr-armed', armed?.id === inst.id);
    return item;
  }));
}

function disarm() {
  if (!armed) return;
  clearTimeout(armed.timer);
  armed = null;
  for (const item of ui.shelf.children) item.classList.remove('vr-armed');
}

function onShelf(e) {
  if (busy || state === 'rec') return;
  const item = e.target.closest('.vr-mine');
  if (!item) return;
  const id = item.dataset.inst;
  if (e.target.closest('.vr-mine-bin')) {
    if (armed?.id === id) {                              // second tap: it goes
      disarm();
      stopClip();
      app.store.update((p) => { app.model.removeInstrument(p, id); }, 'voice-delete');
    } else {                                             // first tap: wobble and wait
      disarm();
      armed = { id, timer: setTimeout(disarm, ARM_MS) };
      item.classList.add('vr-armed');
    }
  } else if (e.target.closest('.vr-mine-hear')) {
    disarm();
    app.audio.unlock();
    app.audio.preview(id, 0);
    app.bus.emit('preview', { inst: id });
    kick(item, 'vr-boing', 450);
  }
}
