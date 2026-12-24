// Microphone capture for the voice recorder: mono Float32 PCM at the AudioContext's sample rate.
// The samples are read straight off the audio graph (an AudioWorklet, or a ScriptProcessor where
// worklets are missing), so there is no codec in the way and it behaves the same in Chrome, Edge,
// Firefox and Safari. The microphone is never routed to the speakers and nothing leaves the device.
//
//   const mic = await openMic(ctx)     throws (err.name as from getUserMedia) when there is no microphone to use
//   mic.sampleRate   mic.analyser      an AnalyserNode on the live microphone, for a level meter
//   mic.start()                        begin a take
//   mic.length()                       samples collected so far
//   mic.peek()  -> Float32Array        a copy of the take so far
//   mic.stop()  -> Promise<Float32Array>   end the take
//   mic.close()                        stop the microphone and unhook everything
//   mic.onended = fn                   the microphone went away by itself (unplugged, permission taken back)

const WORKLET_URL = new URL('./voice-worklet.js', import.meta.url);
const TAP_NAME = 'scraggle-voice-tap';
const workletReady = new WeakMap();      // AudioContext -> Promise<boolean>

function loadWorklet(ctx) {
  if (!ctx.audioWorklet || typeof AudioWorkletNode === 'undefined') return Promise.resolve(false);
  if (!workletReady.has(ctx)) {
    workletReady.set(ctx, ctx.audioWorklet.addModule(WORKLET_URL).then(() => true, () => false));
  }
  return workletReady.get(ctx);
}

// iPhone and iPad: the sound engine keeps the page's audio session at 'playback', so that the
// ring/silent switch does not mute the band (js/audio/engine.js). A session of that type may not
// record (https://w3c.github.io/audio-session/ ends the microphone's tracks), so it is
// 'play-and-record' for as long as the microphone is open, and afterwards what it was before.
// Browsers without navigator.audioSession are not touched.
function setSession(type) {
  try {
    const session = navigator.audioSession;
    if (!session || !type) return null;
    const was = session.type;
    if (was !== type) session.type = type;
    return was;
  } catch { return null; }
}

async function askForMic() {
  const media = navigator.mediaDevices;
  if (!media?.getUserMedia) throw Object.assign(new Error('no microphone access here'), { name: 'NotSupportedError' });
  // Processing meant for phone calls swallows short sounds, so ask for the raw microphone.
  const raw = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 };
  try {
    return await media.getUserMedia({ audio: raw, video: false });
  } catch (err) {
    if (err?.name !== 'OverconstrainedError' && err?.name !== 'TypeError') throw err;
    return media.getUserMedia({ audio: true, video: false });
  }
}

function join(chunks, total) {
  const out = new Float32Array(total);
  let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.length; }
  return out;
}

export async function openMic(ctx) {
  const sessionWas = setSession('play-and-record');
  let stream;
  try { stream = await askForMic(); } catch (err) { setSession(sessionWas); throw err; }
  let closed = false;
  let chunks = [], total = 0, recording = false;
  let done = null;                       // resolves when the worklet has flushed after 'stop'
  const push = (c) => { chunks.push(c); total += c.length; };

  const stopTracks = () => { for (const t of stream.getTracks()) { try { t.stop(); } catch { /* already stopped */ } } };

  let source, analyser, mute, tap = null, proc = null;
  try {
    source = ctx.createMediaStreamSource(stream);
    analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0;
    source.connect(analyser);
    mute = ctx.createGain();             // keeps the tap pulled by the graph without making a sound
    mute.gain.value = 0;
    mute.connect(ctx.destination);

    if (await loadWorklet(ctx)) {
      try {
        tap = new AudioWorkletNode(ctx, TAP_NAME, {
          numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1],
          channelCount: 1, channelCountMode: 'explicit', channelInterpretation: 'speakers',
        });
        tap.port.onmessage = (e) => {
          if (e.data === 'done') { done?.(); done = null; }
          else if (recording || done) push(e.data);
        };
        source.connect(tap);
        tap.connect(mute);
      } catch { tap = null; }
    }
    if (!tap) {
      proc = ctx.createScriptProcessor(2048, 1, 1);
      proc.onaudioprocess = (e) => { if (recording) push(Float32Array.from(e.inputBuffer.getChannelData(0))); };
      source.connect(proc);
      proc.connect(mute);
    }
  } catch (err) {
    stopTracks();
    setSession(sessionWas);
    throw err;
  }

  const mic = {
    sampleRate: ctx.sampleRate,
    analyser,
    onended: null,
    start() {
      chunks = []; total = 0; recording = true;
      tap?.port.postMessage('start');
    },
    length: () => total,
    peek: () => join(chunks, total),
    async stop() {
      if (!recording) return join(chunks, total);
      if (tap) {
        const flushed = new Promise((res) => { done = res; });
        recording = false;
        tap.port.postMessage('stop');
        await Promise.race([flushed, new Promise((res) => setTimeout(res, 300))]);
        done = null;
      } else recording = false;
      return join(chunks, total);
    },
    close() {
      if (closed) return;
      closed = true;
      recording = false;
      stopTracks();
      setSession(sessionWas);
      try { tap?.port.postMessage('close'); } catch { /* gone */ }
      if (proc) proc.onaudioprocess = null;
      for (const node of [source, analyser, tap, proc, mute]) { try { node?.disconnect(); } catch { /* fine */ } }
    },
  };
  for (const t of stream.getAudioTracks()) {
    t.addEventListener('ended', () => { if (!closed) mic.onended?.(); });
  }
  return mic;
}
