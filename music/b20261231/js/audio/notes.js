// Scraggle Band sound engine: what one note sounds like when it differs from its instrument.
//
// A note is { inst, pitch, preset?, fx?, gain? }. `preset` (synth instruments only), `fx` (a whole
// effects object) and `gain` (0..2) each replace the instrument's for that one note: a note with its
// own volume plays at that volume, not at the two multiplied. soundOf() turns an instrument and a note into the instrument object the rest of the
// engine works with: the instrument itself when the note changes nothing (no allocation, the
// usual case), otherwise a stand-in with the note's preset, effects and volume and the instrument's
// everything else. Anything on the note that is not valid (an unknown preset, a preset of another
// family, a preset on a recording, a malformed effect, a volume that is no number) is ignored, key by key.
//
// The stand-in carries `okey`, a short key of what it changes ('' on a plain instrument): the
// mixer keeps one volume node per instrument and okey (so a note whose own echo or reverb differs
// is sent to the shared tails with its own amounts, see mixer.js), and the clip bank tells such
// notes apart by it. The volume is only ever that node's: it is not in the clip. Clip keys themselves come from the sound alone (clips.js describe()), so a
// note and an instrument that end up sounding the same share their clips.

import { PRESETS, presetFor } from './presets.js';
import { clamp } from './fx.js';

const NOFX = Object.freeze({ echo: 0, reverb: 0, crunch: 0, underwater: 0, wobble: 0, pitch: 0 });
const KEYS = ['echo', 'reverb', 'crunch', 'underwater', 'wobble'];

// An effect level as the engine reads it: 0..2 (pitch -2..+2); null when the value is not a number.
function lv(v, lo, hi) {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  return Number.isFinite(n) ? clamp(Math.round(n), lo, hi) : null;
}
const instLv = (v, lo, hi) => { const n = lv(v, lo, hi); return n === null ? 0 : n; };

/** The effects code of an fx object: one small integer (echo + 3 reverb + 9 crunch ... + 243 pitch). */
export function fxCode(fx) {
  fx = fx || NOFX;
  return instLv(fx.echo, 0, 2) + 3 * instLv(fx.reverb, 0, 2) + 9 * instLv(fx.crunch, 0, 2) + 27 * instLv(fx.underwater, 0, 2)
    + 81 * instLv(fx.wobble, 0, 2) + 243 * (instLv(fx.pitch, -2, 2) + 2);
}

/** Does this note ask for anything of its own? (Cheap: no validation.) */
export const hasOverride = (note) => !!note && (note.preset != null || note.fx != null || note.gain != null);

/**
 * The instrument object one note plays through. `inst` itself when the note has no valid
 * override that differs from it; otherwise a new object (see the top of this file).
 */
export function soundOf(inst, note) {
  if (!inst || !hasOverride(note)) return inst;
  let preset = inst.preset, ownPreset = false;
  if (inst.kind !== 'sample' && typeof note.preset === 'string' && note.preset !== inst.preset) {
    const p = PRESETS[note.preset];
    if (p && p.family === presetFor(inst).family && p !== presetFor(inst)) { preset = note.preset; ownPreset = true; }
  }
  let fx = inst.fx, ownFx = false;
  const nf = note.fx;
  if (nf && typeof nf === 'object' && !Array.isArray(nf)) {
    const base = inst.fx || NOFX, out = {};
    for (const k of KEYS) {
      const v = lv(nf[k], 0, 2), b = instLv(base[k], 0, 2);
      out[k] = v === null ? b : v;
      if (out[k] !== b) ownFx = true;
    }
    const v = lv(nf.pitch, -2, 2), b = instLv(base.pitch, -2, 2);
    out.pitch = v === null ? b : v;
    if (out.pitch !== b) ownFx = true;
    if (ownFx) fx = out;
  }
  const base = Number.isFinite(inst.gain) ? clamp(inst.gain, 0, 2) : 1;
  const gain = Number.isFinite(note.gain) ? clamp(note.gain, 0, 2) : base, ownGain = gain !== base;
  if (!ownPreset && !ownFx && !ownGain) return inst;
  return {
    id: inst.id, character: inst.character, kind: inst.kind, preset, sample: inst.sample, hue: inst.hue,
    fx, gain: ownGain ? gain : inst.gain, builtin: inst.builtin,
    okey: `${ownPreset ? preset : ''}|${ownFx ? fxCode(fx) : ''}|${ownGain ? gain : ''}`,
  };
}

/** The key a note's sound is told apart by within its instrument ('' for the instrument's own). */
export const okeyOf = (sound) => (sound && sound.okey) || '';
