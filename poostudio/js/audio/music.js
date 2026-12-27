// The films' music: Scraggle Band songs (poostudio/songs/*.scraggle, one for each of the catalog's TUNES; open them at /music/), turned into sound by Scraggle Band's own
// engine, which is fetched from /music/ at run time. Copied from poopuzzle/js/audio/music.js. Every tune is a
// loop, starts from its beginning when a film does, and goes quickly when it is told to; two are kept in memory. If the tool will not load, there is no music; that is all.
import { soften } from './dsp.js';
import { TUNES as CATALOG } from '../core/catalog.js';
const SONGS = new URL('../../songs/', import.meta.url), TOOL = new URL('/music/', globalThis.location ? location.origin : 'http://localhost');
const STAGE = { moose: -1, cat: -1, snail: 1, bat: 1 }, SPREAD = .6;       // who stands left and who right; the rest (tune, bass, drums) in the middle
const LOUD = .12, KEEP = 2;       // every tune is brought to this loudness (RMS), low enough to talk over; how many tunes stay in memory
/** file, step: seconds a step of the song lasts (the singing falls in with it), key: semitones above C */
export const TUNES = Object.fromEntries(Object.keys(CATALOG).map((id) => [id, { file: id, ...({ happy: { step: 60 / 250, key: -2 }, sneaky: { step: 60 / 220, key: 0 }, sad: { step: 60 / 176, key: -3 }, chase: { step: 60 / 320, key: 2 }, grand: { step: 60 / 208, key: -2 } }[id] || { step: .25, key: 0 }) }]));

const recordings = new Map(); let tool = null;           // one engine for the page: its modules are singletons
function loadTool() {
  return tool ||= (async () => {
    const page = await (await fetch(new URL('index.html', TOOL))).text(), m = page.match(/<script[^>]*\bsrc="([^"]+)\/js\/main\.js"/); if (!m) throw new Error('no build folder in /music/index.html');
    const at = (p) => import(new URL(`${m[1]}/js/${p}`, TOOL).href), [engine, tables, model, io] = await Promise.all([at('audio/engine.js'), at('audio/presets.js'), at('core/model.js'), at('io/index.js')]);
    const { PRESETS, FAMILIES } = tables, presets = { presetFor: (c) => FAMILIES[model.familyOf(c)]?.[0] ?? null, isPreset: (id) => Object.hasOwn(PRESETS, id), presetFamily: (id) => PRESETS[id]?.family };
    const t = { engine, model, io, presets, project: null }; engine.init({ getProject: () => t.project, emit: () => {}, loadBlob: async (k) => recordings.get(k) || null }); return t;
  })();
}
const breathe = () => new Promise((r) => setTimeout(r, 0));

/** (`only`: a RegExp, just these instruments; for dev/audio-test.html.) A song file as a stereo AudioBuffer: one seamless loop of it, or (once) the whole of it with its last note ringing out. */
let line = Promise.resolve();         // one at a time: the engine holds one project
export const renderSong = (...song) => (line = line.catch(() => {}).then(() => make(...song)));
async function make(file, once = false, only = null) {
  const t = await loadTool(), t0 = performance.now(), res = await fetch(new URL(`${file}.scraggle`, SONGS)); if (!res.ok) throw new Error(`${file}.scraggle: ${res.status}`);
  const band = await t.io.importBand(await res.blob(), { model: t.model, presets: t.presets }); if (band.error) throw new Error(`${file}.scraggle: ${band.error}`);
  recordings.clear(); for (const { key, blob } of band.blobs || []) recordings.set(key, blob);
  const project = band.project; if (project.currentChainId) project.chainOn = true;
  const spot = new Map(project.instruments.map((i) => [i.id, STAGE[i.character] || 0])), groups = [];
  for (const side of [0, -1, 1]) {
    const p = JSON.parse(JSON.stringify(project)); for (const s of p.songs) for (const st of s.steps) st.cells = st.cells.map((c) => c.filter((n) => Math.sign(spot.get(n.inst)) === side && (!only || only.test(n.inst))));
    let mix; t.project = p; try { mix = t.engine.renderMix({ seamless: !once }); } finally { t.project = null; }              // it reads the project before it returns
    try { groups.push({ side, mix: await mix }); } catch (e) { if (!e || e.code !== 'empty') throw e; }
    try { const own = t.engine.debugMixer().ctx; if (own.state === 'running') own.suspend(); } catch { /* a newer engine: then it idles */ }
  }
  if (!groups.length) throw new Error(`${file}.scraggle has no notes`);
  const n = Math.max(...groups.map((g) => g.mix.channels[0].length)), sr = groups[0].mix.sampleRate, buffer = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: sr }), L = buffer.getChannelData(0), R = buffer.getChannelData(1);
  for (const { side, mix } of groups) {
    const [a, b] = mix.channels, w = side * SPREAD, x = (w <= 0 ? w + 1 : w) * Math.PI / 2, gl = Math.cos(x), gr = Math.sin(x);        // equal-power pan of a stereo group
    for (let i = 0; i < a.length;) {
      const e = Math.min(a.length, i + 262144);
      if (!w) for (; i < e; i++) { L[i] += a[i]; R[i] += b[i]; } else if (w < 0) for (; i < e; i++) { L[i] += a[i] + b[i] * gl; R[i] += b[i] * gr; } else for (; i < e; i++) { L[i] += a[i] * gl; R[i] += b[i] + a[i] * gr; }
      await breathe();
    }
  }
  let sum = 0, peak = 0;
  for (let i = 0; i < n;) { const e = Math.min(n, i + 524288); for (; i < e; i++) { const a = L[i], b = R[i]; sum += a * a + b * b; peak = Math.max(peak, Math.abs(a), Math.abs(b)); } await breathe(); }
  const rms = Math.sqrt(sum / n / 2), gain = Math.min(LOUD / Math.max(1e-4, rms), .85 / Math.max(1e-4, peak)), top = .14 / gain;
  // where several notes strike together the wave can be steeper than the rule allows (0.15 from one sample to the next): just there, the treble gives way for 2 ms
  let steps = 0, worst = 0, eased = 0;
  for (const c of [L, R]) {
    for (let i = 1, k = 0; i < n; i++) { if (Math.abs(c[i] - c[i - 1]) > top) { const a = Math.max(0, i - 1500); let e = i; for (let j = i; j < n && j < e + 1500; j++) if (Math.abs(c[j] - c[j - 1]) > top) e = j; e = Math.min(n, e + 1500); soften(c.subarray(a, e), top); eased++; i = e; } if (++k % 200000 === 0) await breathe(); }
    await breathe(); for (let i = 1; i < n; i++) { const d = Math.abs(c[i] - c[i - 1]) * gain; if (d > .15) steps++; if (d > worst) worst = d; } await breathe();
  }
  const seam = once ? 0 : Math.max(Math.abs(L[0] - L[n - 1]), Math.abs(R[0] - R[n - 1]));
  return { buffer, gain, info: { file, seconds: +(n / sr).toFixed(2), rms: +(rms * gain).toFixed(3), peak: +(peak * gain).toFixed(3), steps, worst: +worst.toFixed(3), eased, seam: +(seam * gain).toFixed(3), renderMs: Math.round(performance.now() - t0) } };
}

export function createMusic({ gone = .28 } = {}) {
  let ctx = null, out = null, want = null, on = null, said = false, chain = Promise.resolve(), clock = 0; const tunes = {}, info = {};
  function load(name) {
    const tune = TUNES[name]; if (!tune) return Promise.resolve(null); if (tunes[name]) { tunes[name].used = ++clock; return tunes[name].wait; }
    const t = tunes[name] = { made: null, wait: null, used: ++clock };
    return t.wait = (chain = chain.then(async () => {
      if (tunes[name] !== t) return null;
      try { t.made = await renderSong(tune.file); info[name] = t.made.info; tidy(); start(); return t.made; }
      catch (e) { delete tunes[name]; if (!said) { said = true; console.warn('music: none (' + (e && e.message || e) + ')'); } return null; }
    }));
  }
  /** a loop is 10 MB and more: let go of the ones not heard for longest */
  function tidy() { const big = Object.keys(tunes).filter((n) => tunes[n].made && n !== want && n !== on?.name).sort((a, b) => tunes[a].used - tunes[b].used); while (big.length > KEEP - 1) delete tunes[big.shift()]; }
  function start() {
    if (!ctx) return; const now = ctx.currentTime, t = want && tunes[want] && tunes[want].made;
    if (on && on.name !== want) { const old = on; on = null; old.g.gain.cancelScheduledValues(now); old.g.gain.setTargetAtTime(0, now, gone / 4); try { old.s.stop(now + gone * 2.5); } catch { /* it is over */ } }
    if (on || !t) return; const s = ctx.createBufferSource(), g = ctx.createGain(), at = now + .03, me = { name: want, s, g, at };
    s.buffer = t.buffer; s.loop = true; s.connect(g); g.connect(out); g.gain.value = 0; g.gain.setValueAtTime(0, at); g.gain.setTargetAtTime(t.gain, at, .012); s.start(at); on = me; s.onended = () => { try { s.disconnect(); g.disconnect(); } catch { /* gone */ } };
  }
  return {
    load, info, attach(c, o) { ctx = c; out = o; start(); },
    play(name) { name = TUNES[name] ? name : null; if (name === want && (!name || on)) return; want = name; if (want) load(want); start(); },
    ready: (name) => !!(tunes[name] && tunes[name].made),
    /** the tune's pulse: seconds from `now` to its next half beat, or -1 if there is no tune */
    next(now, steps = 1) { if (!on) return -1; const d = TUNES[on.name].step * steps, k = (now - on.at) / d; return k < 0 ? on.at - now : (Math.ceil(k - .02) - k) * d; },
    get key() { return on ? TUNES[on.name].key : 0; }, get state() { return { want, playing: on ? on.name : null, failed: said, kept: Object.keys(tunes) }; },
  };
}
