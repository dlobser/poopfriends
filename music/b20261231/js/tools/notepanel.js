// The note section of the plate pop-up (sound lock): the sound variations and the effects of ONE note,
// the one selected in the pop-up (js/ui/picker.js decides which). It sits right under the pitch lines
// and wears the same colour as the selected line, so the two read as one thing.
//
//   first row    its sound variations (the presets of the instrument's family; synth instruments only)
//   volume       the instrument card's five bars, for this note only: a row of its own, or a block at the
//                right of the other two rows where the pop-up is low and wide (css/tools.css)
//   last row     its five effects (off -> a little -> a lot), and back to the instrument's own sound
//
// Every change is made to that one note only (note.preset, note.gain, note.fx; see js/core/model.js), is one undo
// step, and plays the note with its new setting. The instrument card (card.js) still changes an
// instrument everywhere. With the sound lock shut nothing of this shows; notes that have settings of
// their own keep playing with them.
//
// createNotePanel(app) -> { el, show({ step, cell, inst }) / show(null), hear() }
// hearNote(app, step, cell, instId)   play a note of the showing part exactly as it sounds in there

import { headBox, instSig, instLabel } from '../ui/sticker.js';
import { kick } from '../ui/dom.js';
import { fxButtons, volumeBars, showVolume, LEVEL_WORD } from './card.js';
import { shapeSVG, resetSVG } from './glyphs.js';

export function hearNote(app, step, cell, id) {
  const { store, model, audio, bus } = app;
  const p = store.get(), inst = model.getInstrument(p, id);
  const note = model.noteOf(model.currentSong(p), step, cell, id);
  if (!note || !inst) return;
  audio.preview(id, note.pitch, { preset: model.effectivePreset(note, inst), fx: { ...model.effectiveFx(note, inst) }, gain: model.effectiveGain(note, inst) });
  bus.emit('preview', { inst: id });
}

export function createNotePanel(app) {
  const { store, model, audio, art } = app;
  let at = null;                 // { step, cell, inst } while showing
  let sig = '';

  const el = document.createElement('div');
  el.className = 'pop-note';
  el.setAttribute('role', 'group');
  el.hidden = true;
  el.innerHTML =
    '<div class="pn-vars" role="group" aria-label="This note\'s sound"></div>' +
    `<div class="pn-vol" role="group" aria-label="This note's volume">${art.iconSVG('volume')}${volumeBars(model, ' of this note')}</div>` +
    '<div class="pn-fx" role="group" aria-label="This note\'s effects"></div>';
  const [vars, vol, fxRow] = el.children;
  const reset = document.createElement('button');
  reset.className = 'pn-reset';
  reset.setAttribute('aria-label', 'Back to the instrument\'s own sound');
  reset.innerHTML = resetSVG();
  const fxs = fxButtons(art);
  fxRow.append(...fxs, reset);

  const hear = () => { if (at) hearNote(app, at.step, at.cell, at.inst); };
  // One change to the note: one undo step. fn(song, step, cell, instId, inst)
  const change = (fn, tag) => {
    const { step, cell, inst } = at;
    const did = store.update((p) => { fn(model.currentSong(p), step, cell, inst, model.getInstrument(p, inst)); }, tag);
    hear();
    return did;
  };

  vars.addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b || !at) return;
    change((s, step, cell, id, inst) => model.setNotePreset(s, step, cell, id, b.dataset.preset, inst), 'note-preset');
    kick(b, 'bump', 320);
  });
  vol.addEventListener('click', (e) => {
    const b = e.target.closest('.vbar');
    if (!b || !at) return;
    change((s, step, cell, id, inst) => model.setNoteGain(s, step, cell, id, model.GAIN_STEPS[+b.dataset.v], inst), 'note-gain');
    kick(b, 'bump', 320);
  });
  fxRow.addEventListener('click', (e) => {
    const b = e.target.closest('.fxb');
    if (!b || !at) return;
    change((s, step, cell, id, inst) => model.cycleNoteFx(s, step, cell, id, b.dataset.fx, inst), 'note-fx');
    kick(b, 'wig', 450);
  });
  reset.addEventListener('click', () => {
    if (!at) return;
    kick(reset, change((s, step, cell, id) => model.clearNoteOverrides(s, step, cell, id), 'note-reset') ? 'wig' : 'no', 450);
  });

  function show(next) {
    const p = store.get();
    const inst = next && model.getInstrument(p, next.inst);
    const note = inst && model.noteOf(model.currentSong(p), next.step, next.cell, next.inst);
    at = note ? next : null;
    el.hidden = !note;
    if (!note) return;
    el.setAttribute('aria-label', `This note of the ${instLabel(app, inst)}`);

    const family = inst.kind === 'synth' ? audio.FAMILIES?.[audio.PRESETS?.[inst.preset]?.family ?? model.familyOf(inst.character)] ?? [] : [];
    const now = `${instSig(inst)}|${family.join(',')}`;
    if (now !== sig) {
      sig = now;
      vars.hidden = family.length < 2;
      vars.replaceChildren(...family.map((preset, i) => {
        const b = document.createElement('button');
        b.className = 'chip';
        b.dataset.preset = preset;
        b.setAttribute('aria-label', `Sound ${i + 1} for this note`);
        b.innerHTML = shapeSVG(i);
        b.append(headBox(app, inst));
        return b;
      }));
    }
    const preset = model.effectivePreset(note, inst);
    for (const b of vars.children) {
      const on = b.dataset.preset === preset;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
    }
    showVolume(vol, model, { gain: model.effectiveGain(note, inst) });
    const fx = model.effectiveFx(note, inst);
    for (const b of fxs) {
      const l = fx[b.dataset.fx] | 0;
      b.dataset.l = l;
      b.setAttribute('aria-label', `${b._label} for this note: ${LEVEL_WORD[l] ?? 'off'}`);
    }
    const tweaked = model.noteIsTweaked(note);
    reset.classList.toggle('t-dim', !tweaked);
    reset.setAttribute('aria-disabled', !tweaked);
  }

  return { el, show, hear };
}
