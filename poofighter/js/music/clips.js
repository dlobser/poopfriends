// Every note is synthesised once, offline, with the toy's voices, and kept as a short AudioBuffer
// (the toy does the same). Playing a note then costs one buffer source, which is what lets a full
// band run next to the physics. The key change at match point is done by playback rate, so it needs
// no clips of its own.
import { PRESETS, midiHz } from './presets.js';
import { trigger, measure, effDur, rng, hashKey } from './voices.js';
import { Rig, clamp } from './rig.js';
import { PARTS, STINGERS, arrange, stinger } from './arrange.js';
import { FORMS, CHORDS, barsOf } from './score.js';

const STEP = 60 / 132 / 4;                    // note lengths are baked at a middling tempo
const RATE = 48000;
const QUANTUM = 128, BATCH = 10, SILENCE = 2e-4;
const TAKES = { snare: 2, hat: 3, shaker: 2 };   // noise drums get a few takes, so rolls do not buzz

export function recipe(presetId, m, len) {
  const p = PRESETS[presetId], drum = p.engine === 'drum';
  const f = drum ? Math.pow(2, m / 12) : midiHz(m);
  const dur = effDur(p, len * STEP) || 0.3;
  const tilt = p.engine === 'tone' || p.engine === 'bubble' ? clamp(Math.pow(midiHz(p.root) / f, 0.35), 0.5, 1.2) : 1;
  return { p, f, dur, tilt, takes: TAKES[p.family] || 1, key: `${presetId}|${m}|${Math.round(dur * 1000)}` };
}

/** Every sound the score can ask for, in the order it is likely to be needed. */
export function shoppingList() {
  const seen = new Map();
  const add = (notes) => {
    for (const n of notes) {
      const r = recipe(PARTS[n.part].preset, n.m, n.len);
      if (!seen.has(r.key)) seen.set(r.key, r);
    }
  };
  const form = (scene, name, level) => { for (const [s, turn] of FORMS[name]) for (let b = 0; b < barsOf(s); b++) add(arrange(scene, s, b, turn, level)); };
  form('title', 'title', 0);
  add(arrange('count', 'count', 0, 0, 0));
  form('select', 'title', 0);
  for (let l = 0; l < 4; l++) form('play', 'play', l);
  add(arrange('lift', 'lift', 0, 0, 4));
  form('play', 'match', 4);
  for (const k of STINGERS) for (const c of Object.keys(CHORDS)) add(stinger(k, c));
  for (let b = 0; b < barsOf('fanfare'); b++) add(arrange('fanfare', 'fanfare', b, 0, 0));
  form('results', 'results', 0);
  return [...seen.values()];
}

export class ClipBank {
  constructor() {
    this.map = new Map();                     // key -> [AudioBuffer, ...takes]
    this.total = 0; this.bytes = 0; this.done = false; this.failed = 0;
    this.prepared = null;
  }
  get(key) { return this.map.get(key); }

  /** Render everything in the background, a few sounds per offline context. Safe to call again. */
  prepare() {
    if (!this.prepared) this.prepared = this.run().catch((err) => { this.failed++; console.warn('[music] sounds are played live instead', err); });
    return this.prepared;
  }
  async run() {
    const OAC = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
    if (!OAC) return;
    const jobs = [];
    for (const r of shoppingList()) for (let k = 0; k < r.takes; k++) jobs.push({ r, k });
    this.total = jobs.length;
    for (let i = 0; i < jobs.length; i += BATCH) await this.batch(OAC, jobs.slice(i, i + BATCH));
    this.done = true;
  }
  async batch(OAC, jobs) {
    let at = 0;
    for (const j of jobs) {
      const s = measure(RATE, j.r.f, j.r.p, { dur: j.r.dur, from: null, rand: rng(1) }) + 0.02;
      j.at = at; j.n = Math.ceil(s * RATE);
      at += Math.ceil(j.n / QUANTUM + 1) * QUANTUM;
    }
    const ctx = new OAC(1, at, RATE), rig = new Rig(ctx);
    for (const j of jobs) {
      const v = trigger(rig, ctx.destination, j.at / RATE, j.r.f, j.r.p, { dur: j.r.dur, from: null, rand: rng(hashKey(j.r.key + '#' + j.k)) });
      v.out.gain.value *= j.r.tilt;
    }
    const data = (await ctx.startRendering()).getChannelData(0);
    for (const j of jobs) {
      let end = j.at + j.n;
      while (end > j.at + QUANTUM && Math.abs(data[end - 1]) < SILENCE) end--;
      const n = end - j.at, buf = ctx.createBuffer(1, n, RATE), d = buf.getChannelData(0);
      d.set(data.subarray(j.at, end));
      const fade = Math.min(n, 240);
      for (let i = 0; i < fade; i++) d[n - 1 - i] *= i / fade;
      let takes = this.map.get(j.r.key);
      if (!takes) this.map.set(j.r.key, takes = []);
      takes[j.k] = buf;
      this.bytes += n * 4;
    }
  }
}
