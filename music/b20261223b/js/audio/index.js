// Scraggle Band sound engine: public contract (PLAN.md section 7, "Audio").
// Imports nothing from the rest of the app; everything arrives through init().
// Importing this file is side-effect free: no AudioContext exists until unlock().
//
// Notes for callers:
//  - `step` and `songstart` fire when the sound is heard (output latency is compensated).
//    step.time is the AudioContext time of that sound (0 if the context could not start and the
//    clock is running silently), step.dur is the length of that cell in seconds.
//  - chainIndex is 0 in song mode. `songstart` also fires each time a looping song wraps.
//  - Playback stops by itself when the page is hidden.

export { FAMILIES, PRESETS } from './presets.js';
export {
  init, unlock, play, stop, isPlaying, preview, previewPreset, invalidateSample, analyser, context,
} from './engine.js';
