// Scraggle Band sound engine: offline rendering, used by dev/audio-test.html to check every
// preset and effect without making a sound. Not part of the app contract.

import { Mixer } from './mixer.js';
import { offlineContext, startRendering } from './fx.js';

/**
 * Render notes through the real mixer in an OfflineAudioContext.
 * events: [{ inst?: instrumentObject, preset?: presetId, pitch = 0, at = 0.05, dur = stepDur }]
 * clips: false renders every note with the live voice and a live channel strip (the fallback
 *        path, and what the engine did before clips); true pre-renders each note to a clip and
 *        plays that, exactly as the app does.
 * seeded: live voices take their randomness from the clip key, so the two ways can be compared.
 * Returns the rendered AudioBuffer (stereo).
 */
export async function renderOffline({ events = [], masterFx = null, stepDur = 0.3, seconds = 3, sampleRate = 44100, loadBlob = null, clips = false, seeded = false } = {}) {
  const ctx = offlineContext(2, Math.ceil(seconds * sampleRate), sampleRate);
  const mixer = new Mixer(ctx, { loadBlob, instant: true, clips, seeded });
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
    const pitch = e.pitch || 0;
    if (clips) await (e.inst ? mixer.prepare(e.inst, pitch, at, dur) : mixer.preparePreset(e.preset, pitch, at, dur));
    const v = e.inst ? mixer.playNote(e.inst, pitch, at, dur) : mixer.playPreset(e.preset, pitch, at, dur);
    if (v) played++;
  }
  const clipList = [...mixer.bank.map.values()].map((c) => ({ key: c.key, seconds: c.dur, bytes: c.bytes, channels: c.buffer.numberOfChannels }));
  const buffer = await startRendering(ctx);
  return { buffer, played, stats: mixer.stats(), clipList };
}
