// AudioWorklet half of the voice recorder (loaded by voice-capture.js with audioWorklet.addModule).
// Copies the microphone's mono samples to the page while a take is being recorded. Outputs silence.

class ScraggleVoiceTap extends AudioWorkletProcessor {
  constructor() {
    super();
    this.on = false;
    this.dead = false;
    this.buf = new Float32Array(2048);
    this.n = 0;
    this.port.onmessage = (e) => {
      if (e.data === 'start') { this.n = 0; this.on = true; }
      else if (e.data === 'stop') { this.on = false; this.flush(); this.port.postMessage('done'); }
      else if (e.data === 'close') { this.on = false; this.dead = true; }
    };
  }

  flush() {
    if (!this.n) return;
    this.port.postMessage(this.buf.slice(0, this.n));
    this.n = 0;
  }

  process(inputs) {
    if (this.dead) return false;
    const ch = inputs[0] && inputs[0][0];
    if (this.on && ch) {
      for (let i = 0; i < ch.length; i++) {
        this.buf[this.n++] = ch[i];
        if (this.n === this.buf.length) this.flush();
      }
    }
    return true;
  }
}

registerProcessor('scraggle-voice-tap', ScraggleVoiceTap);
