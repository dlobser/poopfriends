// The sound card (sound lock): one pop-up, used two ways.
//   open({ inst: id })     that instrument: sound variations, volume, its six effects, and for a
//                          recorded voice a two-step bin
//   open({ master: true }) everyone: the same six effects, written to project.masterFx
// It lives in els.overlay while open and looks like the picker (a paper pop with a tick to close).
// Every change is one undo step and is played back straight away.
//
// Throwing a recorded voice away only takes the instrument out of the project (undo brings it back);
// its stored sound and photos are swept at the next start by js/core/gc.js.
//
// createCard(app) -> { open(target), close(), isOpen() }

import { fillBtn, iconEl, kick, setInert } from '../ui/dom.js';
import { headBox, instSig, instLabel } from '../ui/sticker.js';
import { shapeSVG } from './glyphs.js';

const LEVEL_FX = [
  { key: 'echo', color: 'var(--pink)', label: 'Echo' },
  { key: 'reverb', color: 'var(--yel)', label: 'Big cave' },
  { key: 'crunch', color: 'var(--tan)', label: 'Crunch' },
  { key: 'underwater', color: 'var(--sky)', label: 'Underwater' },
  { key: 'wobble', color: 'var(--mint)', label: 'Wobble' },
];
export const LEVEL_WORD = ['off', 'a little', 'a lot'];
// The five effect toggles: off -> a little -> a lot -> off, with two lamps that show the level (also
// used for one note, js/tools/notepanel.js). The caller sets data-l and the label (b._label is its name).
export function fxButtons(art) {
  return LEVEL_FX.map((f, i) => {
    const b = document.createElement('button');
    b.className = 'btn mini fxb';
    b.dataset.fx = f.key;
    b.style.setProperty('--c', f.color);
    b.style.setProperty('--r', `${i % 2 ? 3 : -3}deg`);
    b._label = f.label;
    fillBtn(art, b, f.key);
    const lamps = document.createElement('span');
    lamps.className = 'lamps';
    lamps.innerHTML = '<i></i><i></i>';
    b.append(lamps);
    return b;
  });
}
// The volume picture: five bars from small to tall, lit up to the one that is set (also used for one
// note, js/tools/notepanel.js). showVolume lights them for anything with a `gain`.
export const volumeBars = (model, forWhat = '') => `<div class="vbars">${
  model.GAIN_STEPS.map((_, i) => `<button class="vbar" data-v="${i}" style="--h:${(i / (model.GAIN_STEPS.length - 1)).toFixed(2)}" aria-label="Volume${forWhat} ${i + 1} of ${model.GAIN_STEPS.length}"><i></i></button>`).join('')
}</div>`;
export function showVolume(box, model, thing) {
  const at = model.gainStep(thing);
  for (const b of box.querySelectorAll('.vbar')) {
    b.classList.toggle('lit', +b.dataset.v <= at);
    b.setAttribute('aria-pressed', +b.dataset.v === at);
  }
}
const PITCH_STEPS = [-2, -1, 0, 1, 2];

export function createCard(app) {
  const { art, store, bus, model, audio, els } = app;
  let target = null;          // { inst: id } | { master: true } while open
  let whoSig = '', varSig = '';
  let armTimer = 0, goneTimer = 0, turn = 0;

  const veil = document.createElement('div');
  veil.className = 'tveil';
  veil.innerHTML =
    '<div class="pop tcard" role="dialog" aria-label="Change the sound"><div class="bg wob"></div>' +
    '<div class="tc-top"><button class="tc-who" aria-label="Hear it"></button>' +
    `<div class="tc-vol" aria-label="Volume">${art.iconSVG('volume')}${volumeBars(model)}</div><span class="pop-gap"></span></div>` +
    '<div class="tc-vars" aria-label="Sounds"></div>' +
    '<div class="tc-fx"></div>' +
    '<div class="tc-pitch" aria-label="Deeper or squeakier"></div>' +
    '<div class="tc-trash"></div>' +
    '<button class="btn ok" aria-label="Done" style="--c:var(--mint);--r:6deg"></button></div>';
  const pop = veil.firstChild;
  const who = pop.querySelector('.tc-who');
  const vol = pop.querySelector('.tc-vol');
  const vars = pop.querySelector('.tc-vars');
  const fxRow = pop.querySelector('.tc-fx');
  const pitchRow = pop.querySelector('.tc-pitch');
  const trashBox = pop.querySelector('.tc-trash');
  fillBtn(art, pop.querySelector('.ok'), 'check');

  fxRow.append(...fxButtons(art));

  // pitch: five stepping stones from deep to squeaky
  const step = (icon, by, label) => {
    const b = document.createElement('button');
    b.className = 'tc-step';
    b.dataset.by = by;
    b.setAttribute('aria-label', label);
    b.append(iconEl(art, icon));
    return b;
  };
  const stones = document.createElement('div');
  stones.className = 'stones';
  PITCH_STEPS.forEach((v, i) => {
    const s = document.createElement('button');
    s.className = 'stone';
    s.dataset.v = v;
    s.style.setProperty('--h', (i / (PITCH_STEPS.length - 1)).toFixed(2));
    s.setAttribute('aria-label', v === 0 ? 'Normal' : `${Math.abs(v)} ${v > 0 ? 'squeakier' : 'deeper'}`);
    s.append(document.createElement('i'));
    stones.append(s);
  });
  pitchRow.append(step('pitchDown', -1, 'Deeper'), stones, step('pitchUp', 1, 'Squeakier'));

  // the bin, and the tick that appears once it is armed
  const bin = document.createElement('button');
  bin.className = 'btn mini bin';
  bin.setAttribute('aria-label', 'Throw this sound away');
  bin.style.setProperty('--c', 'var(--lil)');
  bin.style.setProperty('--r', '-4deg');
  fillBtn(art, bin, 'trash');
  const sure = document.createElement('button');
  sure.className = 'btn mini sure';
  sure.setAttribute('aria-label', 'Yes, throw it away');
  sure.style.setProperty('--c', 'var(--pink)');
  sure.style.setProperty('--r', '4deg');
  fillBtn(art, sure, 'check');
  trashBox.append(bin, sure);
  setInert(sure, true);                 // until the bin has been tapped once

  // ---------- what the card is about ----------
  const instOf = (p) => (target?.inst ? model.getInstrument(p, target.inst) : null);
  const fxOf = (p) => (target?.master ? p.masterFx : instOf(p)?.fx ?? null);

  function familyOf(inst) {
    return audio.PRESETS[inst.preset]?.family ?? model.familyOf(inst.character);
  }

  // Play it back. For "everyone" the players of the current song take turns.
  function hear() {
    const p = store.get();
    let inst = instOf(p);
    if (!inst) {
      const band = model.usedInstruments(p);
      const pool = band.length ? band : p.instruments;
      inst = pool[turn++ % pool.length];
    }
    if (!inst) return;
    audio.preview(inst.id, 0);
    bus.emit('preview', { inst: inst.id });
    kick(who, 'bump', 320);
  }

  function change(fn, tag) {
    const changed = store.update((p) => { fn(p, instOf(p), fxOf(p)); }, tag);
    hear();
    return changed;
  }

  // ---------- taps ----------
  who.addEventListener('click', hear);
  vol.addEventListener('click', (e) => {
    const b = e.target.closest('.vbar');
    if (b) change((p, inst) => model.setGain(inst, model.GAIN_STEPS[+b.dataset.v]), 'gain');
  });
  vars.addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    change((p, inst) => model.setPreset(inst, b.dataset.preset), 'preset');
    kick(b, 'bump', 320);
  });
  fxRow.addEventListener('click', (e) => {
    const b = e.target.closest('.fxb');
    if (!b) return;
    change((p, inst, fx) => model.cycleFx(fx, b.dataset.fx), 'fx');
    kick(b, 'wig', 450);
  });
  pitchRow.addEventListener('click', (e) => {
    const stone = e.target.closest('.stone'), by = e.target.closest('.tc-step');
    if (!stone && !by) return;
    const changed = change((p, inst, fx) => {
      if (fx) model.setFx(fx, 'pitch', stone ? +stone.dataset.v : fx.pitch + +by.dataset.by);
    }, 'fx');
    if (by) kick(by, changed ? 'hop' : 'no', 320);
  });
  const disarm = () => { clearTimeout(armTimer); trashBox.classList.remove('armed'); setInert(sure, true); };
  bin.addEventListener('click', () => {
    if (trashBox.classList.contains('armed')) { disarm(); return; }
    trashBox.classList.add('armed');                  // step one: the bin rattles and a tick pops out
    setInert(sure, false);
    clearTimeout(armTimer);
    armTimer = setTimeout(disarm, 3500);
  });
  sure.addEventListener('click', () => {              // step two
    const id = target?.inst;
    const inst = id && model.getInstrument(store.get(), id);
    disarm();
    if (!inst || inst.builtin) return;
    close();
    store.update((p) => { model.removeInstrument(p, id); }, 'instrument');
  });
  pop.querySelector('.ok').addEventListener('click', close);
  // a tap on the dark surround closes the card, but only a whole tap: the finger that long-pressed
  // the card open is still down when it appears, and lifting it must not shut it again
  let downOnVeil = false;
  veil.addEventListener('pointerdown', (e) => { downOnVeil = e.target === veil; });
  veil.addEventListener('click', (e) => {
    if (e.target === veil && downOnVeil) close();
    downOnVeil = false;
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && target) close(); });
  bus.on('change', () => { if (target) render(); });

  // ---------- drawing ----------
  function render() {
    const p = store.get();
    const inst = instOf(p), fx = fxOf(p);
    if (!fx) { close(); return; }                      // the instrument is gone (deleted, or undone away)
    const master = !!target.master;
    pop.classList.toggle('master', master);

    const sig = master ? `all|${p.instruments.slice(0, 5).map(instSig).join('|')}` : instSig(inst);
    if (sig !== whoSig) {
      whoSig = sig;
      who.replaceChildren(...(master ? p.instruments.slice(0, 5) : [inst]).map((i) => headBox(app, i)));
      who.setAttribute('aria-label', master ? 'Hear everyone' : `Hear the ${instLabel(app, inst)}`);
      who.classList.toggle('huddle', master);
    }

    // volume (an instrument only)
    vol.hidden = master;
    if (inst) showVolume(vol, model, inst);

    // sound variations (synth instruments only)
    const family = inst && inst.kind === 'synth' ? audio.FAMILIES[familyOf(inst)] ?? [] : [];
    vars.hidden = family.length < 2;
    const vsig = `${inst ? instSig(inst) : ''}|${family.join(',')}`;
    if (vsig !== varSig) {
      varSig = vsig;
      vars.replaceChildren(...family.map((preset, i) => {
        const b = document.createElement('button');
        b.className = 'chip';
        b.dataset.preset = preset;
        b.setAttribute('aria-label', `Sound ${i + 1}`);
        b.innerHTML = shapeSVG(i);
        b.append(headBox(app, inst));
        return b;
      }));
    }
    for (const b of vars.children) {
      b.classList.toggle('on', b.dataset.preset === inst.preset);
      b.setAttribute('aria-pressed', b.dataset.preset === inst.preset);
    }

    for (const b of fxRow.children) {
      const l = fx[b.dataset.fx] | 0;
      b.dataset.l = l;
      b.setAttribute('aria-label', `${b._label}: ${LEVEL_WORD[l] ?? 'off'}`);
    }
    for (const s of stones.children) {
      s.classList.toggle('on', +s.dataset.v === fx.pitch);
      s.setAttribute('aria-pressed', +s.dataset.v === fx.pitch);
    }
    pitchRow.dataset.v = fx.pitch;

    const canBin = !!inst && !inst.builtin;
    trashBox.hidden = !canBin;
    if (!canBin) disarm();
  }

  function open(next) {
    const p = store.get();
    if (!next || (!next.master && !model.getInstrument(p, next.inst))) return false;
    target = next.master ? { master: true } : { inst: next.inst };
    clearTimeout(goneTimer);
    downOnVeil = false;
    disarm();
    render();
    if (!target) return false;
    if (!veil.isConnected) els.overlay.append(veil);
    void veil.offsetWidth;
    veil.classList.add('open');
    hear();
    return true;
  }

  function close() {
    if (!target) return;
    target = null;
    disarm();
    veil.classList.remove('open');
    clearTimeout(goneTimer);
    goneTimer = setTimeout(() => veil.remove(), 220);    // an empty overlay lets taps through again
  }

  return { open, close, isOpen: () => !!target };
}
