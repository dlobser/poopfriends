// Scraggle Band sound engine: public contract (PLAN.md section 7, "Audio").
// Imports nothing from the rest of the app; everything arrives through init().
// Importing this file is side-effect free: no AudioContext exists until unlock().
//
// Notes for callers:
//  - `step` and `songstart` fire when the sound is heard (output latency is compensated).
//    step.time is the AudioContext time of that sound (0 if the context could not start and the
//    clock is running silently), step.dur is the length of that cell in seconds.
//  - Words: a part is one loop of 1 to 8 bars (project.songs[]), a song is an ordered list of linked
//    parts. play('song') loops the showing part (project.currentSongId); play('chain'), link play,
//    walks the current song: project.chains / currentChainId, or the older single project.chain.
//  - chainIndex is the link being heard, 0 in song mode, and -1 when what is heard is not a link of
//    the current song. `songstart` also fires each time a looping part wraps.
//  - Pick another song during link play and it starts when the part that is sounding ends. If the
//    current song goes away or has no links left, the showing part loops instead (a `transport`
//    event says mode 'song'); once there are links again they are played from the next part end on.
//  - setLoop({ bar }) loops one bar of the showing part, in link play too; setLoop(null) lifts it.
//    It is heard from the next step not yet scheduled (0.15 s ahead, 0.25 s on touch devices), and stays
//    set over stop and play. `step` events keep the part's real step numbers; a bar going round is not
//    a `songstart`. getLoop() says what applies now: { bar } or null. play(mode, { loop: false })
//    ignores it, for auditioning a project other than the one on the board.
//  - Playback stops by itself when the page is hidden.
//  - A note may carry its own `preset` (synth instruments, same family) and `fx` (a whole effects
//    object); each replaces the instrument's for that note, the instrument's volume still applies,
//    and anything invalid on the note falls back to the instrument's (js/audio/notes.js).
//  - preview(instrumentId, pitch = 0, { preset, fx } = {}) auditions one note with such overrides
//    without touching the project. Songs may have 1 to 8 bars.
//  - Files and films: mixInfo() says what "whatever is playing" is (the looped bar, else the current song
//    in link play, else the showing part), renderMix() renders it offline (js/audio/mix.js), capture() is the
//    live sound as a MediaStream, and play(mode, { loops: n }) stops by itself after n times round.

//  - Some presets mix in recordings (pootoones/sounds/, js/audio/recordings.js). They are fetched when a project needs
//    them; until then the synthesized take plays. renderMix() waits for them, and so does the promise of unlock().

export { FAMILIES, PRESETS } from './presets.js';
export {
  init, unlock, play, stop, isPlaying, preview, previewPreset, invalidateSample, analyser, context, setLoop, getLoop,
  mixInfo, renderMix, capture, stayAwake,
} from './engine.js';
