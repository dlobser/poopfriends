// Measuring what cannot be heard: every preset of PooToones rendered offline and set against the same id in /music.
// Used by dev/sounds.html; also usable from the console. Nothing here makes a sound.

/** One copy of the sound engine: load('../js/audio/') is ours, load('../../music/b20261224/js/audio/') the original. */
export async function load(base) {
  const at = (name) => import(new URL(base + name, import.meta.url).href);
  const [presets, voices, clips, fx, offline] = await Promise.all(['presets.js', 'voices.js', 'clips.js', 'fx.js', 'offline.js'].map(at));
  const rec = voices.recordingsOf ? await at('recordings.js') : null;        // (the original has none)
  return { base, presets, voices, clips, fx, offline, rec };
}

export const RATE = 48000;
export const LADDER = [-4, -3, -2, -1, 0, 1, 2, 3, 4];
const MELODIC = ['bass', 'pluck', 'flute', 'keytar', 'bubble', 'theremin', 'bell', 'organ'];
export const isMelodic = (p) => MELODIC.includes(p.family) && p.engine !== 'vocal';
export const db = (x) => 20 * Math.log10(Math.max(1e-9, x));
const inst = (preset) => ({ id: 'm', character: null, kind: 'synth', preset, sample: null, fx: null, gain: 1 });

/** One note, the bare voice (no compressor, no limiter), exactly as a clip is rendered. take: which of its versions. */
export async function note(lib, preset, { pitch = 0, dur = 0.3, take = 0, from = null, rate = RATE } = {}) {
  const { describe, seedKey } = lib.clips, { trigger, measure, rng, hashKey } = lib.voices;
  if (lib.rec) await lib.rec.loadRecordings(lib.voices.recordingsOf(lib.presets.PRESETS[preset]));
  const d = describe(inst(preset), pitch, dur, dur), seed = () => rng(hashKey(seedKey(d, take % d.V, from)));
  const env = { dur: d.dur, from, take: (d.takes && d.takes[take % d.V]) || null };
  const seconds = measure(rate, d.f, d.preset, { ...env, rand: seed() });
  const ctx = lib.fx.offlineContext(1, Math.ceil((seconds + 0.05) * rate), rate), rig = new lib.fx.Rig(ctx, { instant: true });
  const v = trigger(rig, ctx.destination, 0, d.f, d.preset, { ...env, rand: seed() });
  v.out.gain.value *= d.tilt;
  return { x: (await lib.fx.startRendering(ctx)).getChannelData(0), hz: d.f, takes: d.V, seconds, preset: d.preset, dur: d.dur, rate, played: env.take };
}

/** Loudness (the loudest tenth of a second), peak, brightness, length, and what the two ends do. */
export function levels(x, rate = RATE) {
  const win = Math.round(rate * 0.1);
  let sum = 0, best = 0, peak = 0, bad = 0, last = 0, dc = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i], a = Math.abs(v);
    if (!(a < 100)) bad++;
    if (a > peak) peak = a;
    sum += v * v; dc += v;
    if (i >= win) sum -= x[i - win] * x[i - win];
    if (sum > best) best = sum;
  }
  for (let i = x.length - 1; i > 0; i--) if (Math.abs(x[i]) > peak * 0.003) { last = i; break; }
  // a click is a step: from nothing to something at the first sample, or from something to nothing at the last
  let end = x.length - 1;
  while (end > 0 && x[end] === 0) end--;
  let inside = 1e-9;
  for (let i = 1; i < x.length; i++) inside = Math.max(inside, Math.abs(x[i] - x[i - 1]));
  return { rms: Math.sqrt(best / win), peak, bad, seconds: last / rate, dc: dc / x.length,
    start: Math.abs(x[0]) / (peak || 1), stop: Math.abs(x[end]) / (peak || 1), steepest: inside / (peak || 1), centroid: centroid(x, rate) };
}

export function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const w = -2 * Math.PI / len;
    for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
      const c = Math.cos(w * k), s = Math.sin(w * k), a = i + k, b = a + len / 2, r = re[b] * c - im[b] * s, m = re[b] * s + im[b] * c;
      re[b] = re[a] - r; im[b] = im[a] - m; re[a] += r; im[a] += m;
    }
  }
}

// Loudness the way an ear weighs it (A curve), as one number for the whole sound: only good for comparing two.
export function heard(x, rate = RATE) {
  let n = 1024;
  while (n < x.length && n < 65536) n <<= 1;
  const re = new Float64Array(n), im = new Float64Array(n);
  re.set(x.subarray(0, n));
  fft(re, im);
  let s = 0;
  for (let i = 1; i < n / 2; i++) {
    const f2 = (i * rate / n) ** 2;
    const a = 1.2589 * 148693636 * f2 * f2 / ((f2 + 424.36) * Math.sqrt((f2 + 11599.29) * (f2 + 544496.41)) * (f2 + 148693636));
    s += (re[i] * re[i] + im[i] * im[i]) * a * a;
  }
  return Math.sqrt(s / n);
}

export function centroid(x, rate = RATE) {
  let n = 1024;
  while (n < x.length && n < 65536) n <<= 1;
  const re = new Float64Array(n), im = new Float64Array(n);
  re.set(x.subarray(0, n));
  fft(re, im);
  let a = 0, b = 0;
  for (let i = 1; i < n / 2; i++) { const p = re[i] * re[i] + im[i] * im[i]; a += p * i; b += p; }
  return b ? a / b * rate / n : 0;
}

// The part of a note where it is supposed to be on its pitch: [from, to] in seconds.
export function sustain(p, seconds, dur, played = null) {
  const A = p.amp, g = played ? null : p.glide, held = A && (A.gate != null || A.s > 0);
  if (played && played.len) return [0.03, Math.max(0.12, Math.min(played.len, seconds) - 0.08)];
  if (held) {
    const gate = A.gate != null ? A.gate : Math.min(A.gateMax || 0.6, Math.max(A.gateMin || 0.1, (A.gateSteps == null ? 0.8 : A.gateSteps) * dur));
    const settled = g ? (g.gate ? g.gate * gate : g.time * 1.3) : 0.04;
    return [Math.min(gate * 0.8, Math.max(0.03, settled)), gate];
  }
  // a gurgle: its first bubble, once it is on the note and before the next one
  const b = p.blips && p.blips[0];
  if (p.engine === 'gurgle') {
    const next = p.train ? (p.train.at || 0) + 0.7 * (p.train.span || 0.27) / p.train.n : p.blips && p.blips[1] ? p.blips[1].at : b ? b.d * 0.8 : 0.1;
    const rise = p.slurp ? 0.03 : b ? b.rise * 1.3 : 0.025;
    return [rise, Math.max(rise + 0.03, b && b.d > 0.2 ? (p.puff ? p.puff.at : b.d * 0.8) : next)];
  }
  const start = p.rise ? p.rise * 1.5 : g ? Math.min(seconds * 0.4, g.time * 1.5) : p.seq ? p.seq[0][0] + 0.01 : 0.02;
  return [start, Math.min(seconds * 0.6, start + 0.25)];
}

/** Cents between what is heard and `hz`: the best repeat of the wave within four semitones either way. clear: 0..1. */
export function pitchError(x, hz, [a, b], rate = RATE) {
  const from = Math.round(a * rate), n = Math.min(x.length, Math.round(b * rate)) - from, turn = rate / hz;
  const score = (lag) => {
    const m = n - Math.ceil(lag);
    let xy = 0, xx = 1e-12, yy = 1e-12;
    for (let i = 0; i < m; i++) { const u = x[from + i], v = x[from + i + lag]; xy += u * v; xx += u * u; yy += v * v; }
    return xy / Math.sqrt(xx * yy);
  };
  const peakNear = (lo, hi) => {
    let best = -2, at = lo;
    for (let l = Math.floor(lo); l <= Math.ceil(hi); l++) { const s = score(l); if (s > best) { best = s; at = l; } }
    const p = score(at - 1), q = score(at + 1), d = p - 2 * best + q;
    return [at + (d ? 0.5 * (p - q) / d : 0), best];
  };
  if (n < turn * 2.5) return { cents: NaN, clear: 0 };
  let [lag, clear] = peakNear(turn / 1.26, turn * 1.26);
  // over several turns the same error is several times as long: measure it there
  for (const k of [2, 4, 8]) {
    if (n < turn * (k + 2)) break;
    const [l, c] = peakNear(k * lag - 0.12 * turn, k * lag + 0.12 * turn);
    if (c < 0.35) break;
    lag = l / k;
  }
  return { cents: 1200 * Math.log2(turn / lag), clear };
}

/** Does every length of note work? Rendered at the slowest and fastest tempo and split steps: ends quietly, nothing broken. */
export const LENGTHS = [60 / 320 / 4, 60 / 320 / 2, 60 / 320, 0.3, 60 / 90];

/**
 * The row of the table for one preset: ours against the original's.
 * full: also every rung of the ladder and every length.
 */
export async function row(ours, theirs, id, { full = false } = {}) {
  const p = ours.presets.PRESETS[id], like = theirs.presets.PRESETS[id] ? id : theirs.presets.FAMILIES[p.family][0], old = theirs.presets.PRESETS[like];
  const first = await note(ours, id);
  const mine = [levels(first.x)], orig = [];
  for (let t = 1; t < first.takes; t++) mine.push(levels((await note(ours, id, { take: t })).x));
  const o = await note(theirs, like);
  orig.push(levels(o.x));
  for (let t = 1; t < o.takes; t++) orig.push(levels((await note(theirs, like, { take: t })).x));
  const rms = (a) => Math.sqrt(a.reduce((s, l) => s + l.rms * l.rms, 0) / a.length), top = (a) => Math.max(...a.map((l) => l.peak));
  const out = {
    id, family: p.family, engine: p.engine, was: old.engine, same: JSON.stringify(p) === JSON.stringify(old), takes: first.takes,
    rms: db(rms(mine)), peak: db(top(mine)), dRms: db(rms(mine) / rms(orig)), dPeak: db(top(mine) / top(orig)),
    dHeard: db(heard(first.x) / heard(o.x)),
    centroid: mine[0].centroid, oldCentroid: orig[0].centroid, seconds: mine[0].seconds, oldSeconds: orig[0].seconds,
    start: Math.max(...mine.map((l) => l.start)), stop: Math.max(...mine.map((l) => l.stop)), bad: mine.reduce((s, l) => s + l.bad, 0),
    recorded: [], spread: 0, late: 0,
    cents: null, clear: null, worst: null, ladderDb: 0,
  };
  // a take is as loud as the others, and speaks at once: seconds until it reaches a fifth of its peak
  for (let t = 0; t < first.takes; t++) {
    const n = t ? await note(ours, id, { take: t }) : first;
    if (n.played) out.recorded.push(n.played.file);
    out.spread = Math.max(out.spread, Math.abs(db(mine[t].rms / rms(mine))));
    if (n.played) out.late = Math.max(out.late, n.x.findIndex((v) => Math.abs(v) > 0.2 * mine[t].peak) / RATE);
  }
  if (isMelodic(p) || (p.rec && p.rec.some((T) => T && T.of))) {
    const tune = async (pitch, dur, take = 0) => {
      const n = await note(ours, id, { pitch, dur, take });
      const hz = (p.hz != null ? p.hz : 1) * n.hz * (p.seq ? 2 : 1);
      return { ...pitchError(n.x, hz, sustain(p, n.seconds, n.dur, n.played)), level: levels(n.x), played: n.played };
    };
    const a = await tune(0, 0.3);
    out.cents = a.cents; out.clear = a.clear; out.worst = a.cents;
    out.takesTuned = [];
    if (full && p.rec) for (const k of LADDER) for (let t = 0; t < first.takes; t++) {
      const b = await tune(k, 0.3, t);
      out.takesTuned.push({ rung: k, file: b.played && b.played.file, cents: b.cents, clear: b.clear });
      if (isMelodic(p) && Math.abs(b.cents) > Math.abs(out.worst)) out.worst = b.cents;
      out.start = Math.max(out.start, b.level.start); out.stop = Math.max(out.stop, b.level.stop); out.bad += b.level.bad;
    }
    if (full) for (const k of LADDER) {
      const b = await tune(k, 0.3), c = levels((await note(theirs, like, { pitch: k })).x);
      if (Math.abs(b.cents) > Math.abs(out.worst)) out.worst = b.cents;
      const d = db(b.level.rms / c.rms);
      if (Math.abs(d) > Math.abs(out.ladderDb)) out.ladderDb = d;
      out.start = Math.max(out.start, b.level.start); out.stop = Math.max(out.stop, b.level.stop); out.bad += b.level.bad;
    }
  }
  if (full) for (const dur of LENGTHS) {
    for (let t = 0; t < (p.rec ? first.takes : 1); t++) {
      const l = levels((await note(ours, id, { dur, take: t })).x);
      out.start = Math.max(out.start, l.start); out.stop = Math.max(out.stop, l.stop); out.bad += l.bad;
      out.peak = Math.max(out.peak, db(l.peak));
    }
  }
  return out;
}

/** The clips' self-test: the same notes synthesised live and played from clips, through the whole desk. dB of what differs. */
export async function clipTest(lib, id, { fx = null, pitch = 0, dur = 0.3 } = {}) {
  const p = lib.presets.PRESETS[id], n = p.rec ? 4 : 1;        // (with recordings: all its takes, one after another)
  const events = Array.from({ length: n }, (_, i) => ({ inst: { ...inst(id), fx }, pitch, at: 0.05 + i * 0.8, dur }));
  const run = (clips) => lib.offline.renderOffline({ events, seconds: 2.4 + (n - 1) * 0.8, seeded: true, clips });
  const [a, b] = [(await run(false)).buffer, (await run(true)).buffer];
  let diff = 0, all = 1e-12;
  for (let c = 0; c < 2; c++) {
    const x = a.getChannelData(c), y = b.getChannelData(c);
    for (let i = 0; i < x.length; i++) { diff += (x[i] - y[i]) ** 2; all += x[i] * x[i]; }
  }
  return 10 * Math.log10(diff / all + 1e-12);
}
