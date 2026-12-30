// The game's own sound, faster than it can be heard: a real fight between two computers (or a made-up one), the real engine, director and band, in an OfflineAudioContext. What comes out is what the speakers would get.
// For dev/cries.html?render, which dev/sound-test.mjs opens. Nothing here ever reaches the speakers.
import { createBout, noHands } from '../js/game/bout.js';
import { createCrier } from '../js/core/cries.js';
import { ROOM } from '../js/core/catalog.js';
const RATE = 44100, STEP = 1 / 60;
/** o: { seconds, f, cpu, seed, skip (seconds of the fight before the sound begins), music, fx, muted, audio (another js/audio/index.js), silent (nothing is told to the sound), drive(b, t) -> [hands, hands], prepare(b), calls(app, t, i), only: 'music'|'fx' }
 *  -> { L, R, ms (all of it), hearMs (this page's own work for each picture), nodes, cues, log } */
export async function renderFight(o = {}) {
  const seconds = o.seconds || 10, off = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE), start = off.resume; let sources = 0; const make = off.createBufferSource.bind(off), osc = off.createOscillator.bind(off);
  Object.defineProperty(off, 'state', { get: () => 'running' }); off.resume = off.close = () => Promise.resolve(); off.createBufferSource = () => { sources++; return make(); }; off.createOscillator = () => { sources++; return osc(); };
  const Real = window.AudioContext, every = window.setInterval, ticks = []; window.AudioContext = function () { return off; }; const app = { store: { state: { audio: { muted: !!o.muted, volume: 1, sfx: o.fx ?? 0.8 }, picks: [] }, on() {} }, doc: { w: ROOM.w } };
  const { init } = await import(o.audio || '../js/audio/index.js'), A = init(app); window.AudioContext = Real; const b = createBout({ fighters: o.f || ['wombat', 'goose'], cpu: o.drive ? [0, 0] : o.cpu || [3, 3], seed: o.seed || 1 });
  window.AudioContext = function () { return off; }; A.unlock(); window.AudioContext = Real; const bus = A.musicBus; if (bus) bus.gain.value = (o.music ?? 0.5) * 0.8;
  window.setInterval = (fn) => { ticks.push(fn); return ticks.length; }; const crier = createCrier(), old = !A.cry; app.audio = A;
  if (!o.silent && !o.mode) A.music(old ? true : 'fight', b); const wait = async () => { await new Promise((r) => setTimeout(r, 500)); for (let i = 0; i < 600 && A.stats.pending; i++) await new Promise((r) => setTimeout(r, 50)); }; await wait(); if (o.mode) A.music(o.mode, b); window.setInterval = every;
  if (o.skip || o.prepare) { while (b.time < (o.skip || 0)) b.step(STEP); o.prepare?.(b); if (o.skip && !o.silent && !old) { A.hear([{ type: 'round', n: b.round }], b); await wait(); } } else if (!o.silent && !o.mode) A.hear([{ type: 'round', n: 1 }], b);
  let hearMs = 0, worst = 0, tick = 0; const log = [], cues = [], n = Math.floor(seconds * 60);
  const frame = (i) => {
    const t = i * STEP; if (o.drive && !o.mode) { const h = o.drive(b, t); b.hands[0] = { ...noHands(), ...h[0] }; b.hands[1] = { ...noHands(), ...h[1] }; } if (!o.mode) b.step(STEP); const t0 = performance.now(); if (!o.silent) { if (!o.mode && b.events.length) A.hear(b.events, b); if (!old && !o.mode) { const q = crier.step(b); for (const c of q) cues.push({ t, ...c }); if (q.length) A.cry(q, b); } if (t >= tick) { tick += 0.12; for (const f of ticks) f(); } o.calls?.(app, t, i); } const d = performance.now() - t0; hearMs += d; worst = Math.max(worst, d);
    if (!o.mode) for (const e of b.events) if (['move', 'act', 'hit', 'over', 'round', 'loaded'].includes(e.type)) log.push([+t.toFixed(3), e.type, e.p ?? '', e.move ?? e.how ?? '']);
  };
  const chain = (i) => { if (i >= n) return; off.suspend(Math.min(seconds - 0.01, i * STEP)).then(() => { frame(i); chain(i + 1); start.call(off); }); }; frame(0); chain(1);
  const t0 = performance.now(), out = await off.startRendering(), ms = performance.now() - t0; A.music?.('', b);
  return { L: out.getChannelData(0), R: out.getChannelData(1), rate: RATE, ms, hearMs: hearMs / n, worst, sources, cues, log, key: A.band?.key, feel: A.band?.feel };
}
