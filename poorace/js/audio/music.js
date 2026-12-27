// The game's music: Scraggle Band songs (poorace/songs/*.scraggle, open them at /music/), turned into sound by Scraggle Band's own engine,
// which is fetched from /music/ at run time. Copied from poopuzzle and changed. renderSong() makes a whole song into one buffer, off line:
// every note lands on its own sample (mix.js: round(time * rate)), so nothing is left to timers. The race songs are played by song.js; the
// title and the stings here. If the tool will not load, there is no title tune, and the races get a plain beat (song.js).
import { soften } from './dsp.js';
const SONGS = new URL('../../songs/', import.meta.url), TOOL = new URL('/music/', globalThis.location ? location.origin : 'http://localhost');
const STAGE = { moose: -1, cat: -1, snail: 1, bat: 1 }, SPREAD = .6;       // who stands left and who right; the rest (tune, bass, drums) in the middle
const LOUD = .15;       // every tune is brought to this loudness (RMS)
/** file, key: semitones above C, once: a sting. (The three races are not here: they are the clock, song.js.) */
export const TUNES = { title: { file: 'title-theruns', key: 7 }, won: { file: 'sting-won', key: 0, once: true }, lost: { file: 'sting-lost', key: 0, once: true } };
export const tuneOf = (scene) => scene === 'title' || scene === 'setup' || scene === 'result' ? 'title' : null;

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
const line = []; let busy = false;       // one at a time (the engine holds one project); a race that is waited for goes before a title that is not
async function work() { if (busy) return; busy = true; while (line.length) { const j = line.shift(); try { j.ok(await make(...j.song)); } catch (e) { j.no(e); } } busy = false; }
const ask = (song, first) => new Promise((ok, no) => { line[first ? 'unshift' : 'push']({ song, ok, no, first }); work(); });
export const renderSong = (...song) => ask(song, false), renderSoon = (...song) => ask(song, true);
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

export function createMusic({ fade = 1.1 } = {}) {
  let ctx = null, out = null, want = null, on = null, said = false; const tunes = {}, info = {};
  function load(name) {
    const tune = TUNES[name]; if (!tune) return Promise.resolve(null); if (tunes[name]) return tunes[name].wait;
    const t = tunes[name] = { made: null, wait: null };
    return t.wait = renderSong(tune.file, tune.once).then((made) => { t.made = made; info[name] = made.info; start(); return made; }, (e) => { if (!said) { said = true; console.warn('music: none (' + (e && e.message || e) + ')'); } return null; });
  }
  function start() {
    if (!ctx) return; const now = ctx.currentTime, t = want && tunes[want] && tunes[want].made;
    if (on && on.name !== want) {        // the old one goes when the new one can come (a sting cuts in quicker); it goes at once if silence or a sting is wanted
      if (want && !t && !TUNES[want].once) return;
      const tc = !want || TUNES[want].once ? .07 : fade / 4, old = on; on = null; old.g.gain.cancelScheduledValues(now); old.g.gain.setTargetAtTime(0, now, tc); try { old.s.stop(now + tc * 9); } catch { /* it is over */ }
    }
    if (on || !t) return; const once = TUNES[want].once, s = ctx.createBufferSource(), g = ctx.createGain(), at = now + (once ? .12 : .02);
    s.buffer = t.buffer; s.loop = !once; s.connect(g); g.connect(out); g.gain.value = 0; g.gain.setValueAtTime(0, at); g.gain.setTargetAtTime(t.gain, at, once ? .006 : fade / 5); s.start(at); on = { name: want, s, g };
    s.onended = () => { try { s.disconnect(); g.disconnect(); } catch { /* gone */ } };
  }
  return {
    load, info, attach(c, o) { ctx = c; out = o; start(); },
    play(name) { if (name === want && (!name || on)) return; want = TUNES[name] ? name : null; if (want) load(want); start(); },
    ready: (name) => !!(tunes[name] && tunes[name].made),
    get state() { return { want, playing: on ? on.name : null, failed: said }; },
  };
}
