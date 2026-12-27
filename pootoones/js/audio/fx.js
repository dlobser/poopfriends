// Scraggle Band sound engine: effects and the things every context shares.
//
//   Rig        what a voice needs from its surroundings: noise, wave tables, plucked strings.
//              The live Mixer and the little offline rigs that render clips are both Rigs.
//   Strip      one instrument's effects: crunch -> underwater -> wobble -> volume, with echo
//              and reverb sends. Used to bake effects into a clip (offline) and by the live
//              fallback when a clip is not ready yet.
//   MasterFx   the same effects for the whole band, live. Each one is in the graph only while
//              it is switched on; with all of them off the band goes straight to the limiter.

import { renderString, rng, hashKey } from './voices.js';

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const level = (v) => clamp(Math.round(Number(v) || 0), 0, 2);

export const SAMPLE_PEAK = 0.42;   // recorded sounds are evened out to about this peak
// Roughly how loud (peak) each kind of sound arrives at its strip; the crunch effect uses it.
export const NOMINAL = {
  kick: 0.47, snare: 0.38, hat: 0.15, shaker: 0.3, bass: 0.37, pluck: 0.35, flute: 0.12, keytar: 0.2,
  bubble: 0.28, theremin: 0.11, bell: 0.2, organ: 0.17, meow: 0.18, sample: SAMPLE_PEAK, master: 0.9,
};
const COMP = { threshold: -12, knee: 10, ratio: 6, attack: 0.004, release: 0.2 };
export const COMP_MAKEUP_GUESS = 0.64;    // undoes the compressor's built-in makeup gain until measured
export const COMP_LOOKAHEAD = 0.006;

// Per level (off, a little, a lot). The clip renderer needs these to size a clip and to pick
// which pre-rendered phase of a wobble to play.
export const UNDERWATER_HZ = [0.8, 0.8, 1.5];
export const WOBBLE_HZ = [5.5, 5.5, 7.5];
export const ECHO_REPEATS = [0, 5, 10];            // repeats until an echo has faded about 60 dB
export const REVERB_SECONDS = [0, 0.95, 2.9];      // room, cave
export const echoTime = (stepDur) => clamp(1.5 * stepDur, 0.06, 1.5);   // a step and a half: lands between steps

/* --------------------------------------------------- shared, context-free */

let crunchCurve = null, clipCurve = null;
function getCrunchCurve() {
  if (!crunchCurve) {
    const n = 2049, k = 2.5, norm = Math.tanh(k);
    crunchCurve = new Float32Array(n);
    for (let i = 0; i < n; i++) crunchCurve[i] = Math.tanh(k * (i / (n - 1) * 2 - 1)) / norm;
  }
  return crunchCurve;
}
// Transparent below 0.6, then bends into a hard ceiling just under 0.9.
export function getClipCurve() {
  if (!clipCurve) {
    const n = 4097, knee = 0.6, ceil = 0.95;
    clipCurve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = i / (n - 1) * 2 - 1, ax = Math.abs(x);
      const y = ax <= knee ? ax : knee + (ceil - knee) * Math.tanh((ax - knee) / (ceil - knee));
      clipCurve[i] = Math.sign(x) * y;
    }
  }
  return clipCurve;
}

export function applyComp(node) {
  node.threshold.value = COMP.threshold;
  node.knee.value = COMP.knee;
  node.ratio.value = COMP.ratio;
  node.attack.value = COMP.attack;
  node.release.value = COMP.release;
}

export function offlineContext(channels, frames, sampleRate) {
  const OAC = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  return OAC ? new OAC(channels, frames, sampleRate) : null;
}

// Phones (iOS above all) do not like many offline contexts at once, so every render in the app
// takes one of two places first: `const free = await offlineSlot(); try { ... } finally { free(); }`.
const MAX_OFFLINE = 2;
const slotQueue = [];
let slotsTaken = 0;
export function offlineSlot() {
  const release = () => {
    let done = false;
    return () => {
      if (done) return;
      done = true;
      const next = slotQueue.shift();
      if (next) next(release()); else slotsTaken--;
    };
  };
  if (slotsTaken < MAX_OFFLINE) { slotsTaken++; return Promise.resolve(release()); }
  return new Promise((res) => slotQueue.push(res));
}
export const offlineBusy = () => slotsTaken;

// Old Safari has no promise here, only the `complete` event; and a render that never comes back
// (a page put to sleep in the middle of one) must not hold its place for ever.
const RENDER_TIMEOUT_MS = 20000;
export function startRendering(ctx, timeoutMs = RENDER_TIMEOUT_MS) {
  return new Promise((res, rej) => {
    const timer = setTimeout(() => rej(new Error('offline render timed out')), timeoutMs);
    const done = (buf) => { clearTimeout(timer); res(buf); };
    const fail = (err) => { clearTimeout(timer); rej(err); };
    ctx.oncomplete = (e) => done(e.renderedBuffer);
    try {
      const p = ctx.startRendering();
      if (p && p.then) p.then(done, fail);
    } catch (err) { fail(err); }
  });
}

// Browsers add their own makeup gain to DynamicsCompressorNode. Measure it once with a quiet
// sine through an offline context so the level below the threshold comes out at unity.
let compCal = null;
export function calibrateComp() {
  if (!compCal) {
    compCal = (async () => {
      const free = await offlineSlot();
      try {
        const sr = 44100, amp = 0.02;
        const c = offlineContext(1, sr / 2, sr);
        const o = c.createOscillator(), g = c.createGain(), comp = c.createDynamicsCompressor();
        o.frequency.value = 440; g.gain.value = amp; applyComp(comp);
        o.connect(g); g.connect(comp); comp.connect(c.destination);
        o.start(0);
        const d = (await startRendering(c)).getChannelData(0);
        let peak = 0;
        for (let i = Math.floor(d.length * 0.6); i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
        const gain = amp / peak;
        return Number.isFinite(gain) && gain > 0.2 && gain <= 1.2 ? gain : COMP_MAKEUP_GUESS;
      } catch (e) {
        return COMP_MAKEUP_GUESS;
      } finally {
        free();
      }
    })();
  }
  return compCal;
}

function makeImpulse(ctx, big) {
  const sr = ctx.sampleRate;
  const rand = rng(big ? 0xCA7E : 0x4004);                    // the same room every time
  const t60 = big ? 2.8 : 0.9, pre = big ? 0.028 : 0.008, build = big ? 0.015 : 0.004;
  const k0 = big ? 0.4 : 0.55, k1 = big ? 0.08 : 0.2;        // one-pole low-pass, darker with time
  const n = Math.floor(sr * (t60 + pre)), p0 = Math.floor(sr * pre);
  const buf = ctx.createBuffer(2, n, sr);
  const decay = Math.exp(-6.908 / (t60 * sr)), rise = Math.exp(-1 / (build * sr)), span = n - p0;
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0, energy = 0, env = 1, hush = 1;
    for (let i = p0; i < n; i++) {
      const k = k0 + (k1 - k0) * ((i - p0) / span);
      lp += k * (rand() * 2 - 1 - lp);
      d[i] = lp * env * (1 - hush);
      env *= decay; hush *= rise;
      energy += d[i] * d[i];
    }
    const scale = 1 / Math.sqrt(energy || 1);                // unit energy: wet level = send level
    for (let i = p0; i < n; i++) d[i] *= scale;
  }
  return buf;
}

// Buffers that are the same for every context at one sample rate: the noise loop, the two
// reverb rooms and a few recently plucked strings. Made the first time they are needed.
const SHARED = new Map();
const MAX_STRINGS = 12;
function sharedFor(ctx) {
  let s = SHARED.get(ctx.sampleRate);
  if (!s) { s = { noise: null, impulses: [null, null], strings: new Map() }; SHARED.set(ctx.sampleRate, s); }
  return s;
}

/** What a voice or a Strip needs around it. Works on any BaseAudioContext. */
export class Rig {
  constructor(ctx, { instant = false, stepDur = 0.3 } = {}) {
    this.ctx = ctx;
    this.instant = instant;
    this.stepDur = stepDur;
    this.shared = sharedFor(ctx);
    this.waves = {};
    // glide a param to a value, or jump when rendering offline
    this.ramp = (param, value, tc = 0.03) => {
      if (this.instant) param.value = value;
      else param.setTargetAtTime(value, ctx.currentTime, tc);
    };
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

  impulse(i) {
    const s = this.shared;
    if (!s.impulses[i]) s.impulses[i] = makeImpulse(this.ctx, i === 1);
    return s.impulses[i];
  }

  wave(name) {
    if (!this.waves[name]) {
      // 'pulse': a narrow (25%) pulse, band-limited to 24 harmonics so it stays soft
      const n = 25, duty = 0.25, real = new Float32Array(n), imag = new Float32Array(n);
      for (let k = 1; k < n; k++) real[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
      this.waves[name] = this.ctx.createPeriodicWave(real, imag);
    }
    return this.waves[name];
  }

  stringBuffer(preset, f) {
    const key = `${preset.id}|${Math.round(f * 4)}`;
    const strings = this.shared.strings;
    let buf = strings.get(key);
    if (buf) { strings.delete(key); strings.set(key, buf); return buf; }
    const data = renderString(this.ctx.sampleRate, f, preset, rng(hashKey(key)));
    buf = this.ctx.createBuffer(1, data.length, this.ctx.sampleRate);
    buf.getChannelData(0).set(data);
    strings.set(key, buf);
    if (strings.size > MAX_STRINGS) strings.delete(strings.keys().next().value);
    return buf;
  }
}

/* ---------------------------------------------------------- effect modules */
// Each returns { in, out, set(level), stop() }. `ramp(param, value)` glides, or jumps when the
// rig is in instant mode (offline rendering). hz: a sweep speed of its own instead of the level's (mix.js).

// A sine that starts `phase` of a cycle in (0..1). A clip of a wobbling instrument is rendered
// at a few phases so that successive notes do not all catch the wobble at the same point.
function lfoAt(ctx, hz, phase) {
  const o = ctx.createOscillator();
  if (phase) {
    const a = 2 * Math.PI * phase;
    o.setPeriodicWave(ctx.createPeriodicWave(new Float32Array([0, Math.sin(a)]), new Float32Array([0, Math.cos(a)]), { disableNormalization: true }));
  }
  o.frequency.value = hz;
  return o;
}

function makeCrunch(ctx, ramp) {
  const inp = ctx.createGain(), out = ctx.createGain(), dry = ctx.createGain(), pre = ctx.createGain();
  const sh = ctx.createWaveShaper(), lp = ctx.createBiquadFilter(), wet = ctx.createGain();
  sh.curve = getCrunchCurve();
  lp.type = 'lowpass'; lp.frequency.value = 5000; lp.Q.value = 0;
  wet.gain.value = 0;
  inp.connect(dry); dry.connect(out);
  inp.connect(pre); pre.connect(sh); sh.connect(lp); lp.connect(wet); wet.connect(out);
  // Drive and output are set relative to how loud this instrument normally is (`nominal`, its
  // usual peak), so a soft flute and a big drum get the same amount of fuzz and neither jumps
  // in volume.          dry  drive  out   tone
  const T = [[1, 0.3, 0, 5000], [0, 0.45, 0.9, 4800], [0, 1.6, 0.6, 3000]];
  return {
    in: inp, out,
    set(l, nominal, trim = 1) {
      const s = T[l];
      ramp(dry.gain, s[0]); ramp(pre.gain, s[1] / nominal); ramp(wet.gain, s[2] * nominal * trim); ramp(lp.frequency, s[3]);
    },
    stop() {},
  };
}

function makeUnderwater(ctx, ramp, phase, t0 = 0, hz = 0) {
  const open = Math.min(18000, ctx.sampleRate * 0.45);
  const f = ctx.createBiquadFilter(), trim = ctx.createGain();
  const lfo = lfoAt(ctx, hz || UNDERWATER_HZ[0], phase), lg = ctx.createGain();
  f.type = 'lowpass'; f.frequency.value = open; f.Q.value = 0;
  lg.gain.value = 0;
  lfo.connect(lg); lg.connect(f.detune); f.connect(trim);
  lfo.start(t0);
  //          cutoff  res dB  wobble cents  trim
  const T = [[open, 0, 0, 1], [1300, 3, 450, 0.95], [650, 5, 700, 0.9]];
  return {
    in: f, out: trim,
    set(l) { const s = T[l]; ramp(f.frequency, s[0], 0.06); ramp(f.Q, s[1]); ramp(lg.gain, s[2]); ramp(lfo.frequency, hz || UNDERWATER_HZ[l]); ramp(trim.gain, s[3]); },
    stop() { try { lfo.stop(); } catch (e) { /* fine */ } },
  };
}

function makeWobble(ctx, ramp, phase, t0 = 0, hz = 0) {
  const delay = ctx.createDelay(0.05), trem = ctx.createGain();
  const lfo = lfoAt(ctx, hz || WOBBLE_HZ[0], phase), vib = ctx.createGain(), am = ctx.createGain();
  delay.delayTime.value = 0.004;
  vib.gain.value = 0; am.gain.value = 0;
  lfo.connect(vib); vib.connect(delay.delayTime);
  lfo.connect(am); am.connect(trem.gain);
  delay.connect(trem);
  lfo.start(t0);
  //         volume  tremolo  vibrato s
  const T = [[1, 0, 0], [0.95, 0.22, 0.00035], [0.9, 0.5, 0.0007]];
  return {
    in: delay, out: trem,
    set(l) { const s = T[l]; ramp(trem.gain, s[0]); ramp(am.gain, s[1]); ramp(vib.gain, s[2]); ramp(lfo.frequency, hz || WOBBLE_HZ[l]); },
    stop() { try { lfo.stop(); } catch (e) { /* fine */ } },
  };
}

export function makeEcho(ctx, ramp, dest) {
  const send = ctx.createGain(), lp = ctx.createBiquadFilter(), hp = ctx.createBiquadFilter();
  const delay = ctx.createDelay(1.6), fb = ctx.createGain();
  send.gain.value = 0; fb.gain.value = 0;
  lp.type = 'lowpass'; lp.frequency.value = 2600; lp.Q.value = 0;
  hp.type = 'highpass'; hp.frequency.value = 220; hp.Q.value = 0;
  send.connect(lp); lp.connect(hp); hp.connect(delay); delay.connect(dest);
  delay.connect(fb); fb.connect(lp);
  let live = false;
  const SEND = [0, 0.3, 0.5], FB = [0, 0.25, 0.5];
  return {
    in: send,
    set(l, stepDur) {
      const time = echoTime(stepDur);
      if (live) ramp(delay.delayTime, time, 0.08); else delay.delayTime.value = time;
      if (l) live = true;
      ramp(send.gain, SEND[l]); ramp(fb.gain, FB[l]);
    },
    stop() { try { send.disconnect(); delay.disconnect(); fb.disconnect(); } catch (e) { /* fine */ } },
  };
}

/** The two reverb rooms of one bus. A convolver exists only while something sends to it. */
export class ReverbBank {
  constructor(rig, dest) { this.rig = rig; this.dest = dest; this.convs = [null, null]; }
  input(i) {
    if (!this.convs[i]) {
      const c = this.rig.ctx.createConvolver();
      c.normalize = false;
      c.buffer = this.rig.impulse(i);
      c.connect(this.dest);
      this.convs[i] = c;
    }
    return this.convs[i];
  }
  release(i) {
    if (!this.convs[i]) return;
    try { this.convs[i].disconnect(); } catch (e) { /* fine */ }
    this.convs[i] = null;
  }
}

export const REVERB_SEND = [[0, 0], [0.45, 0], [0, 0.55]];           // level -> [room, cave]
const MODULES = { crunch: makeCrunch, underwater: makeUnderwater, wobble: makeWobble };
const ORDER = ['crunch', 'underwater', 'wobble'];

export class Strip {
  /**
   * `phase` (0..1) is where the underwater and wobble sweeps start and `t0` when (context
   * time); both 0 for a live strip, which just starts sweeping when it is made.
   */
  constructor(rig, dest, bank, phase = 0, t0 = 0) {
    const ctx = rig.ctx;
    this.rig = rig;
    this.dest = dest;
    this.bank = bank;
    this.phase = phase;
    this.t0 = t0;
    this.in = ctx.createGain();
    this.vol = ctx.createGain();
    this.vol.connect(dest);
    this.mods = {};
    this.echo = null;
    this.sends = [null, null];
    this.key = '';
    this.used = 0;
    this.crunchTrim = 1;
    this.wire();
  }
  wire() {
    const chain = ORDER.map((k) => this.mods[k]).filter(Boolean);
    this.in.disconnect();
    for (const m of chain) m.out.disconnect();
    let prev = this.in;
    for (const m of chain) { prev.connect(m.in); prev = m.out; }
    prev.connect(this.vol);
  }
  update(fx, gain, nominal = 0.3) {
    fx = fx || {};
    const m = this.rig, ctx = m.ctx;
    const g = clamp(Number.isFinite(gain) ? gain : 1, 0, 2);
    const lv = { echo: level(fx.echo), reverb: level(fx.reverb), crunch: level(fx.crunch), underwater: level(fx.underwater), wobble: level(fx.wobble) };
    const key = `${lv.echo}${lv.reverb}${lv.crunch}${lv.underwater}${lv.wobble}|${g}|${Math.round(m.stepDur * 1e5)}|${nominal}`;
    if (key === this.key) return;
    this.key = key;
    const ramp = m.ramp;

    let rewire = false;
    for (const name of ORDER) {
      if (lv[name] && !this.mods[name]) { this.mods[name] = MODULES[name](ctx, ramp, this.phase, this.t0); rewire = true; }
    }
    if (rewire) this.wire();
    for (const name of ORDER) if (this.mods[name]) this.mods[name].set(lv[name], nominal, this.crunchTrim);

    ramp(this.vol.gain, g);

    if (lv.echo && !this.echo) { this.echo = makeEcho(ctx, ramp, this.dest); this.vol.connect(this.echo.in); }
    if (this.echo) this.echo.set(lv.echo, m.stepDur);

    const want = REVERB_SEND[lv.reverb];
    for (let i = 0; i < 2; i++) {
      if (want[i] && !this.sends[i]) {
        const s = ctx.createGain();
        s.gain.value = 0;
        this.vol.connect(s);
        s.connect(this.bank.input(i));
        this.sends[i] = s;
      }
      if (this.sends[i]) ramp(this.sends[i].gain, want[i]);
    }
  }
  dispose() {
    try { this.in.disconnect(); this.vol.disconnect(); } catch (e) { /* fine */ }
    for (const name of ORDER) if (this.mods[name]) { this.mods[name].stop(); try { this.mods[name].out.disconnect(); } catch (e) { /* fine */ } }
    if (this.echo) this.echo.stop();
    for (const s of this.sends) if (s) { try { s.disconnect(); } catch (e) { /* fine */ } }
  }
}

/* ------------------------------------------------------------- shared tails */
//
// Echo and reverb are sends: the note goes on dry, and a copy of it goes into a delay loop or a
// room. Both are linear, so it makes no difference to the sound whether each note carries its own
// echo and reverb (baked into its clip, the normal way) or every instrument that has them on
// feeds one echo and one room shared by the whole band. The second way needs no memory for the
// tails, which is most of what a clip weighs: the mixer switches to it when a project's clips
// would not fit the cache (see ClipBank.lean in clips.js).
//
//   instrument volume --> band                       (always)
//                    \--> echo 1 or 2 --> band       one delay loop per echo level
//                    \--> send --> room or cave      one convolver per room
//
// Nothing here exists until an instrument asks for it, and it goes again once nobody has used
// it for a while.

const TAIL_LINGER = 12;             // seconds an unused echo or room stays, to ring out

export class Tails {
  constructor(rig, dest) {
    this.rig = rig;
    this.dest = dest;
    this.echo = [null, null, null];             // by echo level
    this.echoUsers = [0, 0, 0];
    this.echoIdle = [0, 0, 0];
    this.rooms = new ReverbBank(rig, dest);
    this.roomUsers = [0, 0];
    this.roomIdle = [0, 0];
    this.stepK = 0;
  }

  /** Point one instrument's volume node at the echo and room it needs now (levels 0..2). */
  route(b, e, r) {
    const ctx = this.rig.ctx;
    if (e !== b.se) {
      if (b.se && this.echo[b.se]) { try { b.node.disconnect(this.echo[b.se].in); } catch (err) { /* fine */ } this.echoUsers[b.se]--; }
      if (e) {
        if (!this.echo[e]) {
          this.echo[e] = makeEcho(ctx, this.rig.ramp, this.dest);
          this.echo[e].set(e, this.rig.stepDur);
        }
        b.node.connect(this.echo[e].in);
        this.echoUsers[e]++;
        this.echoIdle[e] = 0;
      }
      b.se = e;
    }
    if (r !== b.sr) {
      const room = r === 1 ? 0 : r === 2 ? 1 : -1, old = b.sr === 1 ? 0 : b.sr === 2 ? 1 : -1;
      if (b.send) {
        try { b.node.disconnect(b.send); b.send.disconnect(); } catch (err) { /* fine */ }
        b.send = null;
        this.roomUsers[old]--;
      }
      if (room >= 0) {
        const s = ctx.createGain();
        s.gain.value = REVERB_SEND[r][room];
        b.node.connect(s);
        s.connect(this.rooms.input(room));
        b.send = s;
        this.roomUsers[room]++;
        this.roomIdle[room] = 0;
      }
      b.sr = r;
    }
  }

  /** The echo time follows the tempo. */
  tempo(stepDur) {
    const k = Math.round(stepDur * 1e5);
    if (k === this.stepK) return;
    this.stepK = k;
    for (let l = 1; l < 3; l++) if (this.echo[l]) this.echo[l].set(l, stepDur);
  }

  /** Housekeeping: take out what nobody has fed for a while. now: context time. */
  prune(now) {
    for (let l = 1; l < 3; l++) {
      if (!this.echo[l] || this.echoUsers[l] > 0) continue;
      if (!this.echoIdle[l]) this.echoIdle[l] = now;
      else if (now - this.echoIdle[l] > TAIL_LINGER) { this.echo[l].stop(); this.echo[l] = null; this.echoIdle[l] = 0; }
    }
    for (let i = 0; i < 2; i++) {
      if (!this.rooms.convs[i] || this.roomUsers[i] > 0) continue;
      if (!this.roomIdle[i]) this.roomIdle[i] = now;
      else if (now - this.roomIdle[i] > TAIL_LINGER) { this.rooms.release(i); this.roomIdle[i] = 0; }
    }
  }

  /** What is in the graph right now (for the test page). */
  active() {
    const on = [];
    for (let l = 1; l < 3; l++) if (this.echo[l]) on.push('echo' + l);
    if (this.rooms.convs[0]) on.push('room');
    if (this.rooms.convs[1]) on.push('cave');
    return on;
  }
}

/* ------------------------------------------------------------ master effects */
//
//   input --> bypass ------------------------------> post --> output
//         \-> head -> crunch -> underwater -> wobble -^   \-> echo --------^
//             (only the ones that are on)                 \-> room / cave -^
//
// Switching an insert on or off builds a new chain and cross-fades to it, so it never clicks.
// An echo or reverb that is switched off is left to ring out, then taken out of the graph.

const FADE = 0.008;                 // cross-fade time constant, seconds
const ECHO_LINGER = 2500;           // ms an echo stays in the graph after it is switched off
const REVERB_LINGER = 4000;         // ms a reverb stays (the cave rings for almost three seconds)
const CRUNCH_TRIM = 0.6;            // a whole band through the fuzz fills in and gets loud

export class MasterFx {
  constructor(rig, input, output) {
    const ctx = rig.ctx;
    this.rig = rig;
    this.input = input;
    this.output = output;
    this.bypass = ctx.createGain();
    this.post = ctx.createGain();
    input.connect(this.bypass);
    this.bypass.connect(this.post);
    this.post.connect(output);
    this.chain = null;              // { set, head, mods } while any insert is on
    this.echo = null;
    this.echoOff = 0;               // when the echo was switched off (ms), 0 while it is on
    this.bank = new ReverbBank(rig, output);
    this.sends = [null, null];
    this.sendOff = [0, 0];
    this.code = -1;                 // the levels and tempo last applied
    this.stepK = -1;
    this.timer = null;
  }

  now() { return globalThis.performance ? performance.now() : Date.now(); }

  /** Apply project.masterFx. Cheap when nothing changed, so it can run on every step. */
  update(fx, stepDur) {
    const e = fx ? level(fx.echo) : 0, r = fx ? level(fx.reverb) : 0;
    const c = fx ? level(fx.crunch) : 0, u = fx ? level(fx.underwater) : 0, w = fx ? level(fx.wobble) : 0;
    const code = e + 3 * (r + 3 * (c + 3 * (u + 3 * w)));
    const stepK = Math.round(stepDur * 1e5);
    if (code === this.code && stepK === this.stepK) return;
    this.code = code;
    this.stepK = stepK;
    const rig = this.rig, ctx = rig.ctx;

    // inserts: one chain per combination of switched-on effects
    const set = (c ? 1 : 0) | (u ? 2 : 0) | (w ? 4 : 0);
    if (set !== (this.chain ? this.chain.set : 0)) this.rebuild(set);
    if (this.chain) {
      const mods = this.chain.mods;
      if (mods.crunch) mods.crunch.set(c, NOMINAL.master, CRUNCH_TRIM);
      if (mods.underwater) mods.underwater.set(u);
      if (mods.wobble) mods.wobble.set(w);
      this.chain.fresh = false;
    }

    // echo
    if (e && !this.echo) {
      this.echo = makeEcho(ctx, rig.ramp, this.output);
      this.post.connect(this.echo.in);
    }
    if (this.echo) {
      this.echo.set(e, stepDur);
      this.echoOff = e ? 0 : this.echoOff || this.now();
    }

    // reverb
    const want = REVERB_SEND[r];
    for (let i = 0; i < 2; i++) {
      if (want[i] && !this.sends[i]) {
        const s = ctx.createGain();
        s.gain.value = 0;
        this.post.connect(s);
        s.connect(this.bank.input(i));
        this.sends[i] = s;
      }
      if (this.sends[i]) {
        rig.ramp(this.sends[i].gain, want[i]);
        this.sendOff[i] = want[i] ? 0 : this.sendOff[i] || this.now();
      }
    }
    this.arm();
  }

  rebuild(set) {
    const rig = this.rig, ctx = rig.ctx, old = this.chain;
    let chain = null;
    if (set) {
      const head = ctx.createGain();
      head.gain.value = rig.instant ? 1 : 0;
      chain = { set, head, mods: {}, fresh: true };
      // a new chain starts at its settings instead of gliding there from neutral
      const ramp = (param, value, tc) => { if (chain.fresh) param.value = value; else rig.ramp(param, value, tc); };
      let prev = head;
      for (const name of ORDER) {
        if (!(set & (name === 'crunch' ? 1 : name === 'underwater' ? 2 : 4))) continue;
        const at = rig.sweep ? rig.sweep(name) : null;     // rendering a file: where the sweep is by then (mix.js)
        const m = at ? MODULES[name](ctx, ramp, at.phase, 0, at.hz) : MODULES[name](ctx, ramp, 0);
        chain.mods[name] = m;
        prev.connect(m.in);
        prev = m.out;
      }
      chain.tail = prev;
      prev.connect(this.post);
      this.input.connect(head);
    }
    this.chain = chain;
    if (rig.instant) {
      this.bypass.gain.value = chain ? 0 : 1;
      if (old) this.drop(old);
      return;
    }
    const t = ctx.currentTime;
    this.bypass.gain.setTargetAtTime(chain ? 0 : 1, t, FADE);
    if (chain) chain.head.gain.setTargetAtTime(1, t, FADE);
    if (old) {
      old.head.gain.setTargetAtTime(0, t, FADE);
      setTimeout(() => this.drop(old), 250);
    }
  }

  drop(chain) {
    try { this.input.disconnect(chain.head); } catch (e) { /* fine */ }
    try { chain.head.disconnect(); chain.tail.disconnect(); } catch (e) { /* fine */ }
    for (const name of ORDER) if (chain.mods[name]) chain.mods[name].stop();
  }

  // Take switched-off echo and reverb out of the graph once their tails have rung out.
  arm() {
    if (this.rig.instant || this.timer) return;
    if (!this.echoOff && !this.sendOff[0] && !this.sendOff[1]) return;
    this.timer = setTimeout(() => { this.timer = null; this.sweep(); this.arm(); }, 1000);
  }

  sweep() {
    const now = this.now();
    if (this.echo && this.echoOff && now - this.echoOff > ECHO_LINGER) {
      try { this.post.disconnect(this.echo.in); } catch (e) { /* fine */ }
      this.echo.stop();
      this.echo = null;
      this.echoOff = 0;
    }
    for (let i = 0; i < 2; i++) {
      if (this.sends[i] && this.sendOff[i] && now - this.sendOff[i] > REVERB_LINGER) {
        try { this.post.disconnect(this.sends[i]); this.sends[i].disconnect(); } catch (e) { /* fine */ }
        this.sends[i] = null;
        this.sendOff[i] = 0;
        this.bank.release(i);
      }
    }
  }

  /** What is in the graph right now (for the test page). */
  active() {
    const on = [];
    if (this.chain) for (const name of ORDER) if (this.chain.mods[name]) on.push(name);
    if (this.echo) on.push('echo');
    if (this.sends[0]) on.push('room');
    if (this.sends[1]) on.push('cave');
    return on;
  }
}
