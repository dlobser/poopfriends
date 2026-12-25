// What a voice needs around it (noise, wave tables, plucked strings) and a few helpers.
// Trimmed from Scraggle Band's fx.js: the same noise, pulse wave, strings, room and echo tone.
import { renderString, rng, hashKey } from './voices.js';

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

const SHARED = new Map();          // by sample rate
function sharedFor(sr) {
  let s = SHARED.get(sr);
  if (!s) { s = { noise: null, room: null }; SHARED.set(sr, s); }
  return s;
}

export class Rig {
  constructor(ctx) {
    this.ctx = ctx;
    this.shared = sharedFor(ctx.sampleRate);
    this.waves = {};
  }
  noise() {
    const s = this.shared;
    if (!s.noise) {
      const n = this.ctx.sampleRate * 2, rand = rng(0x5EED);
      s.noise = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
      const d = s.noise.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = rand() * 2 - 1;
    }
    return s.noise;
  }
  wave(name) {
    if (!this.waves[name]) {
      const n = 25, duty = 0.25, real = new Float32Array(n), imag = new Float32Array(n);
      for (let k = 1; k < n; k++) real[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
      this.waves[name] = this.ctx.createPeriodicWave(real, imag);
    }
    return this.waves[name];
  }
  stringBuffer(preset, f) {
    const data = renderString(this.ctx.sampleRate, f, preset, rng(hashKey(`${preset.id}|${Math.round(f * 4)}`)));
    const buf = this.ctx.createBuffer(1, data.length, this.ctx.sampleRate);
    buf.getChannelData(0).set(data);
    return buf;
  }
  /** The toy's small room, a little shorter (0.7 s) to stay out of the way of the sound effects. */
  room() {
    const s = this.shared;
    if (s.room) return s.room;
    const sr = this.ctx.sampleRate, rand = rng(0x4004), t60 = 0.7, pre = 0.008;
    const n = Math.floor(sr * (t60 + pre)), p0 = Math.floor(sr * pre);
    const buf = this.ctx.createBuffer(2, n, sr);
    const decay = Math.exp(-6.908 / (t60 * sr)), rise = Math.exp(-1 / (0.004 * sr));
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0, energy = 0, env = 1, hush = 1;
      for (let i = p0; i < n; i++) {
        lp += (0.55 - 0.35 * ((i - p0) / (n - p0))) * (rand() * 2 - 1 - lp);
        d[i] = lp * env * (1 - hush);
        env *= decay; hush *= rise;
        energy += d[i] * d[i];
      }
      const scale = 1 / Math.sqrt(energy || 1);
      for (let i = p0; i < n; i++) d[i] *= scale;
    }
    return (s.room = buf);
  }
}

// Transparent below 0.6, then bends into a ceiling at 0.95 (the toy's curve).
export function clipCurve() {
  const n = 4097, knee = 0.6, ceil = 0.95, c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1) * 2 - 1, ax = Math.abs(x);
    c[i] = Math.sign(x) * (ax <= knee ? ax : knee + (ceil - knee) * Math.tanh((ax - knee) / (ceil - knee)));
  }
  return c;
}
