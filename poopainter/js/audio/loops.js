// Sounds that last as long as something is held. Each one is a small stack of layers; a layer is a bed
// (beds.js) run through a few parallel filters. Every frame handle.set() moves the knobs, and every knob
// glides (setTargetAtTime), so nothing clicks or steps.
//
// In the recipes p is {i: intensity 0..1, q: pitch multiplier, w: wetness 0..1}. A layer:
//   bed, rate(p), gain(p), drift (how far the pitch wanders), drive (saturation),
//   bands: [type, freq(p), Q, gain(p) or number]     filters side by side; none = straight through
// and for the whole stack:
//   gate(p) 0..1 how hard it chokes, gateRate(p), vol, bus, attack, release,
//   end(helper, p, heldSeconds)   what happens on the way out
import { clamp, lerp } from './dsp.js';

const MAX_ACTIVE = 7, MAX_SAME = 3;
const SLEEP_AFTER = 1.2;  // s of silence before the nodes are let go (a fly far away costs nothing)
const FORGOTTEN = 3;      // s without a set() before a held sound is presumed lost and fades

/** the three cavities of a backside, opening up with effort */
const cheeks = (f1, f2, f3) => [
  ['bandpass', (p) => f1 + 260 * p.i, 3.2, 1.5],
  ['bandpass', (p) => f2 + 420 * p.i, 4.5, 1.1],
  ['bandpass', (p) => f3 + 500 * p.i, 3, 1.0],
  ['highpass', () => 180, 0.5, 0.3],
];

/** let go of a fart: squeak, blip, or just run out of puff */
function fartEnd(h, p, held) {
  const dice = Math.random();
  if (held < 0.12 || dice < 0.25) { h.pitch(0.6, 0.05); return h.fade(0.05, 0.02); }
  if (dice < 0.75) { h.pitch(lerp(2, 3.4, Math.random()), 0.09); h.choke(0); return h.fade(0.075, lerp(0.09, 0.22, Math.random())); }
  h.shot('toot', { gain: 0.5, pitch: p.q * lerp(1.1, 1.7, Math.random()), wet: p.w, delay: lerp(0.14, 0.3, Math.random()) });
  return h.fade(0.03, 0.03);
}

export const LOOPS = {
  extrude: {
    bus: 'fart', vol: 0.62, attack: 0.02,
    gate: (p) => clamp(0.75 - 0.75 * p.i + 0.45 * p.w, 0.1, 0.95), gateRate: (p) => 0.7 + 1.1 * p.i,
    layers: [
      { bed: 'reedDry', rate: (p) => (0.56 + 0.85 * p.i ** 1.3) * p.q, gain: (p) => (1 - 0.75 * p.w) * (0.45 + 0.65 * p.i), drift: 0.13, drive: 1.6, bands: cheeks(390, 1150, 2700) },
      { bed: 'reedWet', rate: (p) => (0.62 + 0.6 * p.i) * p.q, gain: (p) => (0.15 + 0.95 * p.w) * (0.45 + 0.65 * p.i), drift: 0.16, drive: 1.8, bands: cheeks(340, 1050, 2500) },
      { bed: 'bubbles', rate: (p) => 0.75 + 0.55 * p.i, gain: (p) => 1.1 * p.w * (0.35 + 0.65 * p.i), drift: 0.1 },
      { bed: 'creak', rate: (p) => 0.7 + 0.5 * p.i, gain: (p) => 0.9 * (0.3 + 0.4 * p.w) * p.i, bands: [['bandpass', (p) => 620 + 600 * p.i, 4, 1.8]] },
    ],
    end: fartEnd,
  },
  fart: {
    bus: 'fart', vol: 0.62, attack: 0.025,
    gate: (p) => clamp(0.3 - 0.2 * p.i + 0.35 * p.w, 0.05, 0.7), gateRate: (p) => 0.8 + 0.6 * p.i,
    layers: [
      { bed: 'reedTone', rate: (p) => (0.88 + 0.16 * p.i) * p.q, gain: (p) => 0.4 + 0.6 * p.i, drift: 0.035, drive: 1.4,
        bands: [['bandpass', (p) => (430 + 260 * p.i) * p.q ** 0.4, 3, 1.4], ['bandpass', (p) => (1250 + 500 * p.i) * p.q ** 0.3, 4, 0.9], ['bandpass', () => 2900, 3, 0.7], ['highpass', () => 150, 0.5, 0.35]] },
      { bed: 'noise', rate: () => 0.9, gain: (p) => 0.3 + 0.5 * p.i, bands: [['bandpass', (p) => (900 + 700 * p.i) * p.q ** 0.5, 1.1, 0.32], ['bandpass', () => 3300, 0.8, 0.09]] },
      { bed: 'reedWet', rate: (p) => 0.95 * p.q, gain: (p) => 0.7 * p.w * p.i, drift: 0.1, bands: cheeks(400, 1200, 2600) },
    ],
    end: fartEnd,
  },
  spray: {
    bus: 'loop', vol: 0.72, attack: 0.02, release: 0.07,
    gate: (p) => 0.55 - 0.25 * p.i, gateRate: (p) => 1.6 + 1.2 * p.i,
    layers: [
      { bed: 'noise', rate: () => 1, gain: (p) => (0.35 + 0.65 * p.i) * (0.45 + 0.55 * p.w), bands: [['bandpass', (p) => (650 + 850 * p.i) * p.q, 1, 0.55], ['bandpass', (p) => 2900 * p.q, 0.9, 0.2]] },
      { bed: 'patter', rate: (p) => (0.8 + 0.5 * p.i) * p.q, gain: (p) => (0.3 + 0.7 * p.i) * (0.3 + 0.8 * p.w), drift: 0.08 },
      { bed: 'gravel', rate: (p) => (0.9 + 0.5 * p.i) * p.q, gain: (p) => (0.3 + 0.7 * p.i) * (1 - p.w) },
      { bed: 'reedWet', rate: (p) => (0.8 + 0.7 * p.i) * p.q, gain: (p) => 0.6 * (0.3 + 0.7 * p.i), drift: 0.16, drive: 1.6, bands: cheeks(420, 1300, 2700) },
    ],
  },
  hose: {
    bus: 'loop', vol: 0.55, attack: 0.05, release: 0.09,
    layers: [
      { bed: 'noise', rate: () => 1, gain: (p) => 0.3 + 0.7 * p.i, drift: 0.05, bands: [['bandpass', (p) => (1000 + 700 * p.i) * p.q, 0.7, 0.45], ['bandpass', (p) => 4200 * p.q, 0.7, 0.22], ['bandpass', () => 330, 1, 0.4]] },
      { bed: 'patter', rate: () => 1.25, gain: (p) => 0.2 + 0.4 * p.i },
      { bed: 'bubbles', rate: () => 1.3, gain: (p) => 0.3 + 0.35 * p.i },
    ],
  },
  dryer: {
    bus: 'loop', vol: 0.48, attack: 0.09, spin: 0.35, // the motor takes a moment to get up to speed
    layers: [
      { bed: 'motor', rate: (p) => (0.9 + 0.5 * p.i) * p.q, gain: (p) => 0.35 + 0.35 * p.i, drift: 0.006, bands: [['bandpass', () => 520, 0.7, 0.9], ['bandpass', () => 1700, 2, 0.7]] },
      { bed: 'noise', rate: () => 1, gain: (p) => 0.3 + 0.7 * p.i, bands: [['bandpass', (p) => 750 + 550 * p.i, 0.8, 0.6], ['bandpass', () => 2600, 1, 0.14]] },
    ],
    end(h) { h.pitch(0.35, 0.2); return h.fade(0.13, 0.03); },
  },
  fan: { // the Toot Blaster
    bus: 'fart', vol: 0.62, attack: 0.03,
    gate: () => 0.25, gateRate: () => 1.1,
    layers: [
      { bed: 'noise', rate: () => 1, gain: (p) => 0.25 + 0.75 * p.i, drift: 0.1, bands: [['bandpass', (p) => (380 + 620 * p.i) * p.q, 1.3, 0.8], ['bandpass', (p) => 1900 * p.q, 1, 0.22]] },
      { bed: 'reedTone', rate: (p) => (0.6 + 0.35 * p.i) * p.q, gain: (p) => 0.3 + 0.4 * p.i, drift: 0.08, drive: 1.5, bands: cheeks(330, 1000, 2400) },
    ],
    end(h) { h.pitch(0.6, 0.1); return h.fade(0.08, 0.02); },
  },
  smear: {
    bus: 'wet', vol: 0.85, attack: 0.03, release: 0.05,
    gate: (p) => 0.45 - 0.2 * p.i, gateRate: (p) => 0.6 + 0.8 * p.i,
    layers: [
      { bed: 'creak', rate: (p) => (0.55 + 0.85 * p.i) * p.q, gain: (p) => p.i ** 0.7, drift: 0.2,
        bands: [['bandpass', (p) => (430 + 750 * p.i) * p.q, 4.5, 2.2], ['bandpass', (p) => (1300 + 1300 * p.i) * p.q, 4, 0.9], ['lowpass', () => 420, 0.7, 0.5]] },
      { bed: 'noise', rate: () => 0.8, gain: (p) => p.i * 0.8, bands: [['bandpass', (p) => (600 + 700 * p.i) * p.q, 2, 0.28]] },
      { bed: 'bubbles', rate: (p) => 0.8 + 0.7 * p.i, gain: (p) => (0.2 + 0.9 * p.w) * p.i ** 0.7, drift: 0.15 },
    ],
  },
  suck: {
    bus: 'wet', vol: 0.8, attack: 0.05,
    gate: (p) => 0.7 - 0.35 * p.i, gateRate: (p) => 1.2 + 1.6 * p.i,
    layers: [
      { bed: 'noise', rate: () => 1, gain: (p) => 0.25 + 0.75 * p.i, drift: 0.06, bands: [['bandpass', (p) => (280 + 950 * p.i) * p.q, 6, 1.1], ['bandpass', (p) => (900 + 1700 * p.i) * p.q, 5, 0.4]] },
      { bed: 'bubbles', rate: (p) => (0.7 + 0.8 * p.i) * p.q, gain: (p) => 0.5 + 0.6 * p.i, drift: 0.12 },
      { bed: 'reedWet', rate: (p) => (0.4 + 0.35 * p.i) * p.q, gain: (p) => 0.35 + 0.3 * p.i, drift: 0.1, bands: cheeks(300, 900, 2100) },
    ],
    end(h) { h.pitch(1.5, 0.05); return h.fade(0.035, 0.02); },
  },
  microwave: {
    bus: 'loop', vol: 0.5, attack: 0.08, spin: 0.12,
    layers: [
      { bed: 'mains', rate: (p) => p.q, gain: (p) => 0.55 + 0.25 * p.i, bands: [['lowpass', () => 1100, 0.7, 0.8], ['bandpass', () => 600, 2, 0.8]] },
      { bed: 'noise', rate: () => 0.8, gain: (p) => 0.4 + 0.2 * p.i, bands: [['bandpass', () => 620, 0.9, 0.22]] },
      { bed: 'bubbles', rate: () => 0.9, gain: (p) => 0.55 * p.i, bands: [['lowpass', () => 1300, 0.7, 1]] }, // it is getting hot in there
    ],
    end(h, p, held) { if (held > 0.9) h.shot('ding', { gain: 0.8, pitch: 1, delay: 0.09 }); return h.fade(0.035, 0.02); },
  },
  buzz: {
    bus: 'fly', vol: 0.6, attack: 0.06, release: 0.09,
    layers: [
      { bed: 'fly', rate: (p) => p.q, gain: (p) => p.i ** 1.3, drift: 0.025, bands: [['highpass', () => 170, 0.6, 0.55], ['bandpass', () => 900, 1.2, 0.9]] },
      { bed: 'noise', rate: () => 1.1, gain: (p) => 0.1 * p.i ** 1.5, bands: [['bandpass', (p) => 2300 * p.q, 1.5, 0.4]] }, // air off the wings, close by
    ],
  },
  drips: {
    bus: 'wet', vol: 0.9, attack: 0.02, release: 0.12,
    layers: [
      { bed: 'drops', rate: (p) => (0.8 + 0.35 * p.i) * p.q, gain: (p) => 0.55 + 0.45 * p.i, drift: 0.06 },
      { bed: 'patter', rate: (p) => 0.8 * p.q, gain: (p) => 0.4 * p.i ** 3 },
    ],
  },
};

export function createLoops(engine, bank, panOf, shot) {
  const handles = new Set();
  const curves = new Map();
  let timer = 0;

  function driveCurve(k) {
    let c = curves.get(k);
    if (!c) {
      c = new Float32Array(1025);
      for (let i = 0; i < c.length; i++) c[i] = Math.tanh((i / 512 - 1) * k) / Math.tanh(k);
      curves.set(k, c);
    }
    return c;
  }

  /** The nodes of one sounding loop. */
  function buildGraph(def, p, x) {
    const ctx = engine.ctx, now = ctx.currentTime;
    const nodes = [], sources = [], knobs = [];
    const add = (n) => { nodes.push(n); return n; };
    // a knob: an AudioParam that follows fn(p)
    const knob = (param, fn, tau = 0.03) => {
      if (typeof fn === 'number') { param.value = fn; return; }
      const v = fn(p);
      param.value = v; param.setValueAtTime(v, now);
      knobs.push({ param, fn, tau, last: v });
    };
    const source = (bed) => {
      const s = add(ctx.createBufferSource());
      s.buffer = bank.bed(ctx, bed);
      s.loop = true;
      sources.push(s);
      s.start(now, Math.random() * s.buffer.duration * 0.98);
      return s;
    };
    const pan = add(engine.panner(panOf(x)) || ctx.createGain());
    const env = add(ctx.createGain()), stack = add(ctx.createGain()), pitched = [];
    env.gain.value = 0;
    env.gain.setValueAtTime(0, now);
    env.gain.setTargetAtTime(def.vol, now, def.attack);
    stack.connect(env); env.connect(pan); pan.connect(engine.bus[def.bus]);

    let gateDepth = null;
    if (def.gate) {
      const g = source('gate');
      gateDepth = add(ctx.createGain());
      knob(g.playbackRate, def.gateRate, 0.1);
      knob(gateDepth.gain, def.gate, 0.06);
      g.connect(gateDepth); gateDepth.connect(stack.gain); // the curve is 0..-1: 1 + it = how open
    }
    const wander = def.layers.some((l) => l.drift) ? source('drift') : null;
    for (const l of def.layers) {
      const s = source(l.bed), g = add(ctx.createGain());
      knob(s.playbackRate, l.rate, 0.045);
      pitched.push(knobs[knobs.length - 1]);
      if (def.spin) s.playbackRate.setValueAtTime(l.rate(p) * 0.4, now);
      if (l.drift) {
        const d = add(ctx.createGain());
        d.gain.value = l.drift * l.rate(p);
        wander.connect(d); d.connect(s.playbackRate);
      }
      let head = s;
      if (l.drive) { const sh = add(ctx.createWaveShaper()); sh.curve = driveCurve(l.drive); head.connect(sh); head = sh; }
      knob(g.gain, l.gain, 0.035);
      if (l.bands) {
        for (const [type, f, q, level] of l.bands) {
          const b = add(ctx.createBiquadFilter()), bg = add(ctx.createGain());
          b.type = type; knob(b.frequency, f, 0.05); b.Q.value = q; knob(bg.gain, level);
          head.connect(b); b.connect(bg); bg.connect(g);
        }
      } else head.connect(g);
      g.connect(stack);
    }
    if (def.spin) for (const k of pitched) k.param.setTargetAtTime(k.last, now, def.spin);

    let live = sources.length, killed = false;
    const free = () => { if (killed) return; killed = true; for (const n of nodes) n.disconnect(); };
    for (const s of sources) s.onended = () => { if (--live <= 0) free(); };
    return {
      born: now, updated: -1,
      update(np, nx) {
        const t = ctx.currentTime;
        if (t - this.updated < 0.012) return;
        this.updated = t;
        for (const k of knobs) {
          const v = k.fn(np);
          if (Math.abs(v - k.last) <= Math.abs(k.last) * 0.004 + 1e-5) continue;
          k.last = v;
          k.param.setTargetAtTime(v, t, def.spin && pitched.includes(k) ? Math.max(k.tau, def.spin * 0.5) : k.tau);
        }
        const pv = panOf(nx);
        if (pan.pan && Math.abs(pv - pan.pan.value) > 0.01) pan.pan.setTargetAtTime(pv, t, 0.05);
      },
      pitch(mult, tau) { for (const k of pitched) k.param.setTargetAtTime(Math.min(6, k.last * mult), ctx.currentTime, tau); },
      choke(v) { if (gateDepth) gateDepth.gain.setTargetAtTime(v, ctx.currentTime, 0.02); },
      /** fade out with time constant tau after `wait` seconds, then let everything go */
      fade(tau, wait = 0) {
        const t = ctx.currentTime + wait, end = t + tau * 8;
        env.gain.setTargetAtTime(0, t, tau);
        for (const s of sources) { try { s.stop(end); } catch { live--; } }
        if (live <= 0) free();
        return end;
      },
    };
  }

  function active(name) {
    let all = 0, same = 0;
    for (const h of handles) if (h.graph) { all++; if (h.name === name) same++; }
    return all < MAX_ACTIVE && same < MAX_SAME;
  }

  function wake(h) {
    if (h.graph || h.over || h.p.i < 0.004 || !engine.ready() || !active(h.name)) return;
    h.graph = buildGraph(h.def, h.p, h.x);
    h.quiet = 0;
  }
  function sleep(h, tau = 0.05) { if (h.graph) { h.graph.fade(tau); h.graph = null; } }

  // housekeeping, a few times a second and only while something is held
  function sweep() {
    timer = 0;
    const now = Date.now();
    for (const h of handles) {
      const lost = h.touched && now - h.touched > FORGOTTEN * 1000;
      if (h.graph && (lost || (h.p.i < 0.004 && h.quiet && now - h.quiet > SLEEP_AFTER * 1000))) sleep(h, 0.12);
      else if (h.graph) h.graph.update(h.p, h.x); // catches a last change that came too soon after another
      else if (!lost) wake(h);
      if (lost && now - h.touched > 60000) { h.over = true; handles.delete(h); }
    }
    if (handles.size) timer = setTimeout(sweep, 250);
  }

  // sounds that were already being held when the first touch came through
  engine.onStart.push(() => { for (const h of handles) wake(h); });

  const DEAD = { set() {}, stop() {} };
  return {
    loop(name) {
      const def = LOOPS[name];
      if (!def) { console.warn(`[audio] no loop called "${name}"`); return DEAD; }
      const h = { name, def, p: { i: 0.5, q: 1, w: 0.5 }, x: undefined, graph: null, over: false, touched: 0, quiet: 0, born: Date.now() };
      handles.add(h);
      wake(h);
      if (!timer) timer = setTimeout(sweep, 250);
      return {
        set(o) {
          if (h.over && h.stopped) return;
          if (h.over) { h.over = false; handles.add(h); if (!timer) timer = setTimeout(sweep, 250); } // forgotten, then back
          h.touched = Date.now();
          if (o) {
            if (Number.isFinite(o.intensity)) h.p.i = clamp(o.intensity, 0, 1);
            if (Number.isFinite(o.pitch)) h.p.q = clamp(o.pitch, 0.25, 4);
            if (Number.isFinite(o.wet)) h.p.w = clamp(o.wet, 0, 1);
            if (Number.isFinite(o.x)) h.x = o.x;
          }
          if (h.p.i < 0.004) { if (!h.quiet) h.quiet = h.touched; } else h.quiet = 0;
          if (h.graph) h.graph.update(h.p, h.x); else wake(h);
        },
        stop() {
          if (h.stopped) return;
          h.stopped = h.over = true;
          handles.delete(h);
          const g = h.graph;
          h.graph = null;
          if (!g) return;
          const held = engine.ctx.currentTime - g.born;
          if (def.end && h.p.i > 0.02) {
            const end = def.end({
              pitch: g.pitch, choke: g.choke, fade: (tau, wait) => g.fade(tau, wait),
              shot: (n, o) => shot(n, { ...o, x: h.x }),
            }, h.p, held);
            if (end === undefined) g.fade(0.06);
          } else g.fade(def.release || 0.06);
        },
      };
    },
    get count() { let n = 0; for (const h of handles) if (h.graph) n++; return n; },
  };
}
