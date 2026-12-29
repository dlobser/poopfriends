// The studio's sound recorder: one take from the microphone (voice-capture.js), cut into the sounds
// that are in it (trim.js). Used by js/record/studio.js. Nothing leaves the device.
//
//   const rec = createRecorder(app, { onLevel, onTake, onLost })
//   await rec.start()   ask for the microphone if need be (only ever called from a tap) and begin a take.
//                       -> true: recording; false: no microphone; null: dropped while asking
//   rec.stop()          end the take now. It also ends by itself: a while after the last sound, or when it is full.
//   rec.drop()          let go of the microphone and forget the take
//   rec.isOpen()        the microphone is open
//   rec.play(pcm, sr)   listen to one cut-out sound; returns how many seconds it lasts     rec.hush()
//   onLevel(level 0..1, part 0..1, now)   every frame of a take
//   onTake({ sr, sounds: [Float32Array] })   the take is over; no sounds: nothing was heard
//   onLost()            the microphone went away in the middle of a take

import { clamp } from '../ui/dom.js';
import { findSounds, extractSound } from './trim.js';
import { openMic } from './voice-capture.js';

const MAX_SECONDS = 5;      // longest take
const LEAD_SKIP = 0.1;      // seconds dropped from the front of a take (the tap on the button)
const QUIET_AFTER = 1.2;    // a take ends by itself this long after its last sound: time for "moo ... baa",
                            // and still quick for a kid who makes one sound and waits
export const MAX_SOUNDS = 8;

const body = (pcm, sr) => pcm.subarray(Math.min(pcm.length, Math.round(LEAD_SKIP * sr)));

export function createRecorder(app, { onLevel, onTake, onLost }) {
  let token = 0;                // bumps on every drop, so late async work can tell it is stale
  let mic = null, asking = null;
  let recording = false, raf = 0, level = 0, buf = null, t0 = 0, lastScan = 0, hardStop = 0;
  let src = null, awake = null;

  function connect() {
    if (mic) return Promise.resolve(mic);
    if (asking) return asking;
    const mine = token;
    const unlocking = Promise.resolve(app.audio.unlock()).catch(() => false);     // inside the tap
    const job = (async () => {
      try {
        await unlocking;
        const ctx = app.audio.context();
        if (!ctx) throw new Error('no audio here');
        const m = await openMic(ctx);
        if (mine !== token) { m.close(); return null; }
        mic = m;
        awake?.(); awake = app.audio.stayAwake?.() ?? null;      // (js/audio/engine.js: the sound engine does not doze off under a microphone)
        m.onended = () => { if (mic === m) { const was = recording; drop(); if (was) onLost(); } };
        return m;
      } catch (err) {
        console.warn('[studio] no microphone:', err?.name ?? err);
        return null;
      } finally {
        if (asking === job) asking = null;
      }
    })();
    asking = job;
    return job;
  }

  // 0..1 loudness of the live microphone right now.
  function readLevel() {
    const an = mic?.analyser;
    if (!an) return 0;
    if (buf?.length !== an.fftSize) buf = new Uint8Array(an.fftSize);
    an.getByteTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
    return clamp((20 * Math.log10(Math.sqrt(sum / buf.length) + 1e-7) + 60) / 45, 0, 1);
  }

  // Has the last sound been over for a while (or are there as many as can be shown)?
  function heardEnough() {
    const sr = mic.sampleRate, pcm = body(mic.peek(), sr);
    const found = findSounds(pcm, sr), last = found[found.length - 1];
    return !!last && pcm.length - last.end > QUIET_AFTER * sr;
  }

  function frame(now) {
    if (!recording || !mic) { raf = 0; return; }
    raf = requestAnimationFrame(frame);
    const live = readLevel(), t = (now - t0) / 1000;
    level += (live - level) * (live > level ? 0.6 : 0.14);
    onLevel(level, t / MAX_SECONDS, now);
    if (t >= MAX_SECONDS) stop();
    else if (now - lastScan > 160) { lastScan = now; if (heardEnough()) stop(); }
  }

  async function start() {
    if (recording) return true;
    hush();
    const mine = token;
    const m = await connect();
    if (mine !== token) return null;
    if (!m) return false;
    m.start();
    recording = true;
    level = 0;
    t0 = performance.now();
    lastScan = t0 + 300;
    clearTimeout(hardStop);                    // in case animation frames are not running
    hardStop = setTimeout(stop, MAX_SECONDS * 1000 + 250);
    raf = requestAnimationFrame(frame);
    return true;
  }

  async function stop() {
    if (!recording || !mic) return;
    recording = false;
    clearTimeout(hardStop);
    cancelAnimationFrame(raf);
    const mine = token, sr = mic.sampleRate;
    const pcm = body(await mic.stop(), sr);
    if (mine !== token) return;
    onTake({ sr, sounds: findSounds(pcm, sr).slice(0, MAX_SOUNDS).map((seg) => extractSound(pcm, sr, seg)) });
  }

  function drop() {
    awake?.(); awake = null;
    token++;
    recording = false;
    clearTimeout(hardStop);
    cancelAnimationFrame(raf);
    asking = null;
    mic?.close();
    mic = null;
  }

  function hush() {
    const was = src;
    src = null;
    if (was) { try { was.stop(); } catch { /* already over */ } }
  }

  // Straight to the speakers, past the band's effects.
  function play(pcm, sr) {
    hush();
    app.audio.unlock();
    const ctx = app.audio.context();
    if (!ctx || !pcm.length) return 0;
    try {
      const b = ctx.createBuffer(1, pcm.length, sr);
      b.getChannelData(0).set(pcm);
      const s = ctx.createBufferSource(), vol = ctx.createGain();
      s.buffer = b;
      vol.gain.value = 0.5;
      s.connect(vol);
      vol.connect(ctx.destination);
      s.onended = () => { try { vol.disconnect(); } catch { /* fine */ } if (src === s) src = null; };
      s.start();
      src = s;
    } catch { return 0; }
    return pcm.length / sr;
  }

  return { start, stop, drop, play, hush, isOpen: () => !!mic };
}
