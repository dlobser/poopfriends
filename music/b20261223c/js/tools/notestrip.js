// The note settings strip (sound lock). A tap on a plate with the sound lock open selects it
// (js/ui/sequencer.js select()); while a plate with notes in it is selected this strip takes the
// sticker library's place at the bottom and shows that plate's notes:
//
//   top row    back to the sticker library (a huddle of stickers) | one head per note in the plate
//              (tap: choose it and hear it; a sliders badge when it has settings of its own) |
//              back to the instrument's own settings for the chosen note
//   tabs       three: how high | which sound | effects. The one picked is marked (yellow, raised)
//              and says what the body shows. (Which sound only for synth instruments.)
//   body       for the chosen note: its pitch line (js/ui/pitchline.js), its sound variations (the
//              family's presets) or its five effects
//
// Every change here is made to that one note only (note.preset, note.fx; see js/core/model.js), is
// one undo step, and plays the note with its new setting. The instrument card (card.js) still
// changes an instrument everywhere. With the sound lock shut nothing of this shows; notes that have
// settings of their own keep playing with them.
//
// Layout: three rows on an upright screen (heads, tabs, body), one row where the screen is wide or
// on its side (css/tools.css, .nstrip). There, when all three groups fit side by side the tabs go
// and all three show at once (.nstrip.all, see fit()). Nothing is ever hidden past the strip's edge:
// a group too wide for its room (the pitch line on a phone) scrolls inside itself only, centred on
// the note's setting, with fades and arrows on the edges that have more (edgeHints). The strip lies
// over the library in .tray, which grows to fit it.
//
// initNoteStrip(app) -> { isOpen() }

import { headBox, instSig, instLabel } from '../ui/sticker.js';
import { fillBtn, kick, setInert } from '../ui/dom.js';
import { select, selected } from '../ui/sequencer.js';
import { pitchLine, showPitch, centrePitch, wirePitchLines, edgeHints } from '../ui/pitchline.js';
import { shapeSVG, resetSVG, noteBadge, pitchTabSVG, soundTabSVG, fxTabSVG } from './glyphs.js';

const LEVEL_FX = [
  { key: 'echo', color: 'var(--pink)', label: 'Echo' },
  { key: 'reverb', color: 'var(--yel)', label: 'Big cave' },
  { key: 'crunch', color: 'var(--tan)', label: 'Crunch' },
  { key: 'underwater', color: 'var(--sky)', label: 'Underwater' },
  { key: 'wobble', color: 'var(--mint)', label: 'Wobble' },
];
const LEVEL_WORD = ['off', 'a little', 'a lot'];
const TABS = [
  { key: 'pitch', glyph: pitchTabSVG, label: 'How high this note plays' },
  { key: 'sound', glyph: soundTabSVG, label: 'This note\'s sound' },
  { key: 'fx', glyph: fxTabSVG, label: 'This note\'s effects' },
];
// the strip is one row here (keep in step with the WIDE and LAND queries in css/tools.css)
const ONE_ROW = '(min-aspect-ratio:1/1) and (min-width:1000px) and (min-height:580px), (min-aspect-ratio:1/1) and (max-height:579px), (min-aspect-ratio:1/1) and (max-width:999px) and (max-height:740px)';

export function initNoteStrip(app) {
  const { store, bus, model, audio, art, els } = app;
  const tray = els.tray.parentNode;          // .tray: the library's box
  let at = null;                             // { step, cell } while showing
  let who = null;                            // the chosen note's instrument id
  let whoSig = '', bodySig = '', backSig = '';
  let tab = 'pitch';                         // the tab picked (kept from plate to plate)
  const oneRow = matchMedia(ONE_ROW);

  const strip = document.createElement('div');
  strip.className = 'nstrip';
  strip.setAttribute('role', 'group');
  strip.setAttribute('aria-label', 'This plate\'s notes, one at a time');
  strip.innerHTML =
    '<div class="ns-top">' +
    '<button class="ns-back" aria-label="Back to the sticker library"><span class="huddle"></span></button>' +
    '<div class="ns-who" role="group" aria-label="Whose note"></div>' +
    `<button class="ns-reset" aria-label="Back to the instrument's own sound">${resetSVG()}</button>` +
    '</div>' +
    '<div class="ns-tabs" role="group" aria-label="What to change">' +
    TABS.map((t) => `<button class="ns-tab" data-tab="${t.key}" aria-label="${t.label}">${t.glyph()}</button>`).join('') +
    '</div>' +
    '<div class="ns-body">' +
    '<div class="ns-grp ns-pitch" role="group" aria-label="How high this note plays"></div>' +
    '<div class="ns-grp ns-vars" role="group" aria-label="This note\'s sound"><div class="ns-row"></div></div>' +
    '<div class="ns-grp ns-fx" role="group" aria-label="This note\'s effects"><div class="ns-row"></div></div>' +
    '</div>';
  tray.append(strip);
  const back = strip.querySelector('.ns-back');
  const whoRow = strip.querySelector('.ns-who');
  const reset = strip.querySelector('.ns-reset');
  const body = strip.querySelector('.ns-body');
  const tabs = strip.querySelector('.ns-tabs');
  const pitchBox = strip.querySelector('.ns-pitch');
  const varsBox = strip.querySelector('.ns-vars');
  const vars = varsBox.firstChild;
  const fxRow = strip.querySelector('.ns-fx .ns-row');
  edgeHints(vars);
  edgeHints(fxRow);
  LEVEL_FX.forEach((f, i) => {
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
    fxRow.append(b);
  });
  setInert(strip, true);

  // ---------- what it is about ----------
  const song = () => model.currentSong(store.get());
  const notesHere = () => {
    if (!at) return [];
    const p = store.get();
    return (model.cellOf(song(), at.step, at.cell) ?? []).filter((n) => model.getInstrument(p, n.inst));
  };
  const noteNow = () => (at && who ? model.noteOf(song(), at.step, at.cell, who) : null);
  const instNow = () => (who ? model.getInstrument(store.get(), who) : null);

  // Play the chosen note as it now sounds: its pitch, its own preset and effects (or the instrument's).
  function hear() {
    const note = noteNow(), inst = instNow();
    if (!note || !inst) return;
    audio.preview(inst.id, note.pitch, { preset: model.effectivePreset(note, inst), fx: { ...model.effectiveFx(note, inst) } });
    bus.emit('preview', { inst: inst.id });
  }

  // One change to the chosen note: one undo step (a slide along the pitch line: `undo` false after its first change).
  function change(fn, tag, undo = true) {
    if (!at || !who) return false;
    const { step, cell } = at, id = who;
    return store.update((p) => {
      const s = model.currentSong(p);
      fn(s, step, cell, id, model.getInstrument(p, id));
    }, tag, { undo });
  }

  // ---------- taps ----------
  back.addEventListener('click', () => { select(null); });
  whoRow.addEventListener('click', (e) => {
    const b = e.target.closest('.ns-note');
    if (!b) return;
    if (who !== b.dataset.inst) { who = b.dataset.inst; render(); centre(); }
    hear();
    kick(b, 'bump', 320);
  });
  reset.addEventListener('click', () => {
    const did = change((s, step, cell, id) => model.clearNoteOverrides(s, step, cell, id), 'note-reset');
    kick(reset, did ? 'wig' : 'no', 450);
    if (did) hear();
  });
  tabs.addEventListener('click', (e) => {
    const b = e.target.closest('.ns-tab');
    if (!b) return;
    tab = b.dataset.tab;
    render();
    hints(true);
    kick(b, 'bump', 320);
  });
  wirePitchLines(pitchBox, (line, pitch, first) => {
    const changed = change((s, step, cell, id) => model.setNotePitch(s, step, cell, id, pitch), 'pitch', first);
    if (changed || first) hear();
    const r = line.querySelector(`.rung[data-p="${pitch}"]`);
    if (r) kick(r, changed ? 'ding' : 'bump', 300);
    return changed;
  });
  vars.addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    change((s, step, cell, id, inst) => model.setNotePreset(s, step, cell, id, b.dataset.preset, inst), 'note-preset');
    hear();
    kick(b, 'bump', 320);
  });
  fxRow.addEventListener('click', (e) => {
    const b = e.target.closest('.fxb');
    if (!b) return;
    change((s, step, cell, id, inst) => model.cycleNoteFx(s, step, cell, id, b.dataset.fx, inst), 'note-fx');
    hear();
    kick(b, 'wig', 450);
  });
  // the mouse wheel scrolls a group that is too wide for its room sideways on a desktop
  body.addEventListener('wheel', (e) => {
    const s = e.target.closest('.hs-x');
    if (!s || Math.abs(e.deltaY) <= Math.abs(e.deltaX) || s.scrollWidth <= s.clientWidth) return;
    s.scrollLeft += e.deltaY;
    e.preventDefault();
  }, { passive: false });
  const refit = () => { if (tray.classList.contains('notes')) { fit(); hints(true); } };
  oneRow.addEventListener?.('change', refit);
  addEventListener('resize', refit);

  // ---------- drawing ----------
  function show(on) {
    if (tray.classList.contains('notes') === on) return;
    tray.classList.toggle('notes', on);
    document.body.classList.toggle('note-strip', on);
    setInert(strip, !on);
    setInert(els.tray, on);
    if (on) kick(strip, 'nsin', 400);
  }

  // One row with room for everything: all three groups at once and no tabs. Otherwise (and always
  // on an upright screen) the tabs, and one group at a time.
  function fit() {
    if (!oneRow.matches) { strip.classList.remove('all'); return; }
    strip.classList.add('all');
    if (body.scrollWidth > body.clientWidth + 1) strip.classList.remove('all');
  }

  // Bring the chosen note's setting into the middle of a group that scrolls, and show which edges
  // have more (now, and again once the strip has finished sliding in).
  function hints(centred) {
    const go = () => {
      const line = pitchBox.firstChild;
      if (centred && line) centrePitch(line);
      line?.firstChild._hints?.();
      if (centred) {
        const on = vars.querySelector('.chip.on');
        if (on && vars.scrollWidth > vars.clientWidth + 1) vars.scrollLeft = on.offsetLeft + on.offsetWidth / 2 - vars.clientWidth / 2;
      }
      vars._hints(); fxRow._hints();
    };
    requestAnimationFrame(go);
  }
  const centre = () => hints(true);

  function render() {
    const p = store.get();
    const notes = p.locks.sound ? notesHere() : [];
    if (!notes.length) { show(false); return; }
    if (!notes.some((n) => n.inst === who)) who = notes[notes.length - 1].inst;
    const byId = new Map(p.instruments.map((i) => [i.id, i]));

    // the way back: a huddle of the library's first stickers
    const bsig = p.instruments.slice(0, 3).map(instSig).join('|');
    if (bsig !== backSig) {
      backSig = bsig;
      back.firstChild.replaceChildren(...p.instruments.slice(0, 3).map((i) => headBox(app, i)));
    }

    // whose note: one head per note in the plate
    const wsig = notes.map((n) => instSig(byId.get(n.inst))).join('|');
    if (wsig !== whoSig) {
      whoSig = wsig;
      whoRow.replaceChildren(...notes.map((n) => {
        const inst = byId.get(n.inst);
        const b = document.createElement('button');
        b.className = 'ns-note';
        b.dataset.inst = inst.id;
        b.setAttribute('aria-label', `This note of the ${instLabel(app, inst)}`);
        b.append(headBox(app, inst));
        return b;
      }));
    }
    notes.forEach((n, i) => {
      const b = whoRow.children[i], on = n.inst === who, tw = model.noteIsTweaked(n);
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
      const has = b.firstChild.querySelector('.nb');
      if (tw && !has) b.firstChild.append(noteBadge()); else if (!tw && has) has.remove();
    });

    // the chosen note's controls
    const note = notes.find((n) => n.inst === who), inst = byId.get(who);
    const tweaked = model.noteIsTweaked(note);
    reset.classList.toggle('t-dim', !tweaked);
    reset.setAttribute('aria-disabled', !tweaked);
    const family = inst.kind === 'synth' ? audio.FAMILIES?.[audio.PRESETS?.[inst.preset]?.family ?? model.familyOf(inst.character)] ?? [] : [];
    const sig = `${instSig(inst)}|${family.join(',')}`;
    if (sig !== bodySig) {
      bodySig = sig;
      pitchBox.replaceChildren(pitchLine(app, inst));
      vars.replaceChildren(...family.map((preset, i) => {
        const b = document.createElement('button');
        b.className = 'chip';
        b.dataset.preset = preset;
        b.setAttribute('aria-label', `Sound ${i + 1} for this note`);
        b.innerHTML = shapeSVG(i);
        b.append(headBox(app, inst));
        return b;
      }));
      varsBox.hidden = family.length < 2;
    }
    // the tabs: the one picked is marked; which sound only where there is a choice of sounds
    const shows = tab === 'sound' && varsBox.hidden ? 'pitch' : tab;
    strip.dataset.tab = shows;
    for (const b of tabs.children) {
      const k = b.dataset.tab, on = k === shows;
      b.hidden = k === 'sound' && varsBox.hidden;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
      // a dot on a tab whose setting this note has of its own
      b.classList.toggle('own', k === 'pitch' ? !!note.pitch : k === 'sound' ? typeof note.preset === 'string' : !!note.fx);
    }
    showPitch(pitchBox.firstChild, note.pitch, { tweaked });
    const preset = model.effectivePreset(note, inst);
    for (const b of vars.children) {
      const on = b.dataset.preset === preset;
      b.classList.toggle('on', on);
      b.classList.toggle('own', on && typeof note.preset === 'string');
      b.setAttribute('aria-pressed', on);
    }
    const fx = model.effectiveFx(note, inst);
    for (const b of fxRow.children) {
      const l = fx[b.dataset.fx] | 0;
      b.dataset.l = l;
      b.classList.toggle('own', !!note.fx);
      b.setAttribute('aria-label', `${b._label} for this note: ${LEVEL_WORD[l] ?? 'off'}`);
    }
    strip.classList.toggle('tweaked', tweaked);
    const was = tray.classList.contains('notes');
    show(true);
    fit();
    if (!was) centre(); else hints(false);
  }

  function onSelect(s) {
    const next = s ? { step: s.step, cell: s.cell } : null;
    const moved = !at || !next || at.step !== next.step || at.cell !== next.cell;
    at = next;
    if (moved) { who = null; bodySig = ''; }
    render();
    if (moved && at) centre();
  }
  bus.on('select', onSelect);
  bus.on('change', () => { if (at) render(); });
  onSelect(selected());
  return { isOpen: () => tray.classList.contains('notes') };
}
