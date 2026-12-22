// Scraggle Band sound engine: offline rendering, used by dev/audio-test.html to check every
// preset and effect without making a sound. Not part of the app contract.

import { Mixer } from './mixer.js';

/**
 * Render notes through the real mixer in an OfflineAudioContext.
 * events: [{ inst?: instrumentObject, preset?: presetId, pitch = 0, at = 0.05, dur = stepDur }]
 * Returns the rendered AudioBuffer (stereo).
 */
export async function renderOffline({ events = [], masterFx = null, stepDur = 0.3, seconds = 3, sampleRate = 44100, loadBlob = null } = {}) {
  const OAC = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  const ctx = new OAC(2, Math.ceil(seconds * sampleRate), sampleRate);
  const mixer = new Mixer(ctx, { loadBlob, instant: true });
  mixer.out.connect(ctx.destination);
  await mixer.ready;
  for (const e of events) {
    if (e.inst && e.inst.kind === 'sample' && e.inst.sample) await mixer.loadSample(e.inst.sample);
  }
  mixer.setMaster(masterFx, stepDur);
  let played = 0;
  for (const e of events) {
    const at = e.at == null ? 0.05 : e.at;
    const dur = e.dur || stepDur;
    const v = e.inst ? mixer.playNote(e.inst, e.pitch || 0, at, dur) : mixer.playPreset(e.preset, e.pitch || 0, at, dur);
    if (v) played++;
  }
  const buffer = await new Promise((res, rej) => {
    ctx.oncomplete = (ev) => res(ev.renderedBuffer);
    const p = ctx.startRendering();
    if (p && p.then) p.then(res, rej);
  });
  return { buffer, played, stats: mixer.stats() };
}
