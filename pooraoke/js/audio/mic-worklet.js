// Listens (hear.js) on the sound thread. It has no outputs: what comes in cannot be played, and nothing of it is kept.
import { Hear } from './hear.js';
registerProcessor('pooraoke-hear', class extends AudioWorkletProcessor {
  constructor() { super(); this.h = new Hear(sampleRate); this.on = true; this.quiet = new Float32Array(128); this.port.onmessage = () => { this.on = false; }; this.n = 0; this.say = (v) => { this.port.postMessage(v); if (++this.n % 50 === 0) this.port.postMessage({ late: this.h.lag * 10, sure: this.h.sure || 0 }); }; }
  process([mic, ref]) { if (!this.on) return false; const m = mic && mic[0] || this.quiet, r = ref && ref[0]; this.h.push(m, r || null, this.say); return true; }
});
