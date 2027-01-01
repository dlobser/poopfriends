// The computer's microphone, for the singer's mouth and nothing else: it goes into a listener that has no way out (mic-worklet.js) and comes
// back as one number. The song and the effects are given to the listener beside it, so that it can tell them from the voice (hear.js).
export function createMic({ desk, song }) {
  let level = 0, at = 0, node = null, src = null, stream = null, tap = null, tapped = null, turn = 0, ref = null, ready = null; const stats = { reference: 'none', messages: 0, late: 0, sure: 0 }      // (late: ms from the song's copy to the microphone; sure: how well the two go together, 0..1)
  /** a copy of the song as it plays. Chrome and Edge lend one; elsewhere the song is sent through the context, where it can be had. */
  function listen() {
    if (!node || !song.loaded) return; const c = desk.ctx;
    if (!song.routed && song.el.captureStream) { if (tapped === song.el.currentSrc && tap && tap.live()) return; try { const s = song.el.captureStream(); if (!s.getAudioTracks().length) return; if (tap) tap.off(); const n = c.createMediaStreamSource(s); n.connect(ref); const track = s.getAudioTracks()[0]; tap = { live: () => track.readyState === 'live', off() { n.disconnect(); track.stop(); } }; tapped = song.el.currentSrc; stats.reference = 'copy'; return; } catch (e) { console.warn('sound: no copy of the song', e && e.message || e); if (e && e.name === 'SecurityError') return; } }      // (from another site: sent through the context it would fall silent)
    if (tap) return; try { const g = song.route(c, desk.nodes.song); g.connect(ref); tap = { live: () => true, off() { g.disconnect(ref); } }; tapped = 'routed'; stats.reference = 'routed'; } catch (e) { console.warn('sound: the microphone cannot be told what the song is', e && e.message || e); }
  }
  function off() { turn++; if (tap) { try { tap.off(); } catch { /* gone */ } tap = tapped = null; } if (node) { node.port.postMessage('off'); node.port.onmessage = null; try { desk.nodes.out.disconnect(ref); src.disconnect(); ref.disconnect(); } catch { /* gone */ } } if (stream) for (const t of stream.getTracks()) t.stop(); node = src = stream = ref = null; level = 0; stats.reference = 'none'; }
  song.el.addEventListener('playing', listen);
  const module = () => (ready ||= desk.ctx.audioWorklet.addModule(new URL('./mic-worklet.js', import.meta.url)).catch((e) => { ready = null; throw e; }));
  return {
    /** the first worklet stops a context for some 60 ms (measured): where the song goes through it, that is got over before it plays */
    early() { if (desk.ctx && desk.ctx.audioWorklet) module().then(() => new AudioWorkletNode(desk.ctx, 'pooraoke-hear', { numberOfInputs: 2, numberOfOutputs: 0 }).port.postMessage('off')).catch(() => {}); },
    stats, get on() { return !!node; }, get level() { return node && performance.now() - at < 250 ? level : 0; },
    async set(want) {
      if (!want) { off(); return false; } if (node) return true; const me = ++turn; desk.unlock(); const c = desk.ctx; if (!c || !c.audioWorklet || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return false; let s = null;
      try {
        s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 1 }, latency: { ideal: .01 } } }); await module();
        if (me !== turn) { for (const t of s.getTracks()) t.stop(); return false; }
        stream = s; node = new AudioWorkletNode(c, 'pooraoke-hear', { numberOfInputs: 2, numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' }); node.port.onmessage = (e) => { if (typeof e.data === 'object') { Object.assign(stats, e.data); return; } level = e.data; at = performance.now(); stats.messages++; };
        src = c.createMediaStreamSource(s); src.connect(node, 0, 0); ref = c.createGain(); ref.connect(node, 0, 1); desk.nodes.out.connect(ref); for (const t of s.getTracks()) t.onended = off; if (song.playing) listen(); return true;
      } catch (e) { if (s) for (const t of s.getTracks()) t.stop(); if (me === turn) off(); console.warn('sound: no microphone (' + (e && e.name || e) + ')'); return false; }
    },
  };
}
