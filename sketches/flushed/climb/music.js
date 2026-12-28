// The game's music: Scraggle Band songs (songs/*.scraggle, open them at /music/), turned into sound by Scraggle Band's own
// engine. The engine's renderMix() makes one seamless loop of a song faster than it plays, off the game's thread; the game
// then plays that loop from its own AudioContext, so a busy frame can never make the band stumble, and two tracks can cross.
// The band is rendered in three groups (left, middle, right), which is what puts the animals on a stage in front of you.
//
// There are three kinds of moment (climb, boss, victory); the first two have several themes to choose from. A theme is a song
// file. Only the chosen themes are turned into sound; another one is when it is picked.
//
//   createMusic() -> { attach(ctx, out), play(kind | 'none', lead?), setTheme(kind, name), getTheme(kind), themes, loadAll(), load(kind), ready(kind?), state, info }
//                    (it can load before there is a context to play in; `lead`: seconds to wait before the first note)
const HERE = new URL('.', import.meta.url), TOOL = new URL('/music/', location.origin);
const STAGE = { frog: -1, moose: -1, hedgehog: -1, cat: -1, snail: 1, raccoon: 1, witch: 1, bat: 1 }, SPREAD = .65;   // who stands left and who right, and how far; everybody else (drums, basses, brass, guitars) stands in the middle
const LOUD = .16;             // every track is brought to this loudness (RMS), so the two match
// kind -> name of the theme -> its file in songs/. The first of each is what you get if nobody chooses. ('classic' are the two from before.)
export const THEMES = {
  climb: { setout: 'climb-setout', meadow: 'climb-meadow', journey: 'climb-journey', funk: 'climb-funk', parade: 'climb-parade', ska: 'climb-ska', waltz: 'climb-waltz', classic: 'climb', sump: 'climb-sump', boiler: 'climb-boiler', laundry: 'climb-laundry', drain: 'climb-drain', bath: 'climb-bath' },
  boss: { chase: 'boss-chase', surf: 'boss-surf', riff: 'boss-riff', classic: 'boss', spore: 'boss-spore', stoker: 'boss-stoker', washer: 'boss-washer', shark: 'boss-shark', hand: 'boss-hand' },
  victory: { triumph: 'victory-triumph', doowop: 'victory', finale: 'finale' },
};
export const TRACKS = Object.keys(THEMES);
/** What a stage calls a tune -> the name of the theme. It may say the theme's name ('sump') or its file ('climb-sump'); nothing, the kind's own name or something unknown: the first of its kind. */
export function themeFor(kind, name) { const all = THEMES[kind] || {}, names = Object.keys(all); return !name || name === kind ? names[0] : Object.hasOwn(all, name) ? name : names.find(n => all[n] === name) || names[0]; }

const recordings = new Map();  // the animals' recorded sounds of the song being rendered: key -> Blob
let tool = null;              // one engine for the page: its modules are singletons
function loadTool() {
  return tool ||= (async () => {
    const page = await (await fetch(new URL('index.html', TOOL))).text(), m = page.match(/<script[^>]*\bsrc="([^"]+)\/js\/main\.js"/);
    if (!m) throw new Error('no build folder in /music/index.html');
    const at = p => import(new URL(`${m[1]}/js/${p}`, TOOL).href), [engine, tables, model, io] = await Promise.all([at('audio/engine.js'), at('audio/presets.js'), at('core/model.js'), at('io/index.js')]);
    const { PRESETS, FAMILIES } = tables, presets = { presetFor: c => FAMILIES[model.familyOf(c)]?.[0] ?? null, isPreset: id => Object.hasOwn(PRESETS, id), presetFamily: id => PRESETS[id]?.family };
    const t = { engine, model, io, presets, project: null };
    engine.init({ getProject: () => t.project, emit: () => {}, loadBlob: async k => recordings.get(k) || null });
    return t;
  })();
}
const breathe = () => new Promise(r => setTimeout(r, 0));

/** One loop of a song file as a stereo AudioBuffer. */
export async function renderSong(name) {
  const t = await loadTool(), t0 = performance.now(), res = await fetch(new URL(`songs/${name}.scraggle`, HERE));
  if (!res.ok) throw new Error(`songs/${name}.scraggle: ${res.status}`);
  const band = await t.io.importBand(await res.blob(), { model: t.model, presets: t.presets }); if (band.error) throw new Error(`songs/${name}.scraggle: ${band.error}`);
  recordings.clear(); for (const { key, blob } of band.blobs || []) recordings.set(key, blob);
  const project = band.project; if (project.currentChainId) project.chainOn = true;                  // play the whole song, whatever part was showing when it was saved
  const spot = new Map(project.instruments.map(i => [i.id, STAGE[i.character] || 0]));
  let buffer = null, L, R;
  for (const side of [0, -1, 1]) {
    const p = JSON.parse(JSON.stringify(project));
    for (const s of p.songs) for (const st of s.steps) st.cells = st.cells.map(c => c.filter(n => Math.sign(spot.get(n.inst)) === side));
    let mix; t.project = p;
    try { mix = t.engine.renderMix({ seamless: true }); } finally { t.project = null; }               // it reads the project before it returns
    try { mix = await mix; } catch (e) { if (e && e.code === 'empty') continue; throw e; }
    // the engine keeps a context of its own; nothing is ever played on it
    try { const own = t.engine.debugMixer().ctx; if (own.state === 'running') own.suspend(); } catch { /* a newer engine: then it idles */ }
    const [a, b] = mix.channels, n = a.length;
    if (!buffer) { buffer = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: mix.sampleRate }); L = buffer.getChannelData(0); R = buffer.getChannelData(1); }
    // equal-power pan of a stereo group, as a StereoPannerNode does it
    const w = side * SPREAD, x = (w <= 0 ? w + 1 : w) * Math.PI / 2, gl = Math.cos(x), gr = Math.sin(x), m = Math.min(n, L.length);
    for (let i = 0; i < m;) {
      const e = Math.min(m, i + 262144);
      if (w === 0) for (; i < e; i++) { L[i] += a[i]; R[i] += b[i]; }
      else if (w < 0) for (; i < e; i++) { L[i] += a[i] + b[i] * gl; R[i] += b[i] * gr; }
      else for (; i < e; i++) { L[i] += a[i] * gl; R[i] += b[i] + a[i] * gr; }
      await breathe();
    }
  }
  if (!buffer) throw new Error(`songs/${name}.scraggle has no notes`);
  let sum = 0, peak = 0; const n = L.length;
  for (let i = 0; i < n;) { const e = Math.min(n, i + 524288); for (; i < e; i++) { const a = L[i], b = R[i]; sum += a * a + b * b; const p = Math.max(a < 0 ? -a : a, b < 0 ? -b : b); if (p > peak) peak = p; } await breathe(); }
  const rms = Math.sqrt(sum / n / 2), gain = Math.min(LOUD / Math.max(1e-4, rms), 1.6 / Math.max(1e-4, peak));     // (the game's limiter takes the last peaks)
  return { buffer, gain, info: { name, seconds: +(n / buffer.sampleRate).toFixed(2), rms: +(rms * gain).toFixed(3), peak: +(peak * gain).toFixed(3), renderMs: Math.round(performance.now() - t0) } };
}

export function createMusic({ fade = 1 } = {}) {
  let ctx = null, out = null, want = 'none', lead = 0, on = null, said = false, chain = Promise.resolve();
  const pick = Object.fromEntries(TRACKS.map(k => [k, Object.keys(THEMES[k])[0]])), tracks = {}, info = {}, fileOf = kind => THEMES[kind][pick[kind]];
  const fail = e => { if (!said) { said = true; console.warn('music: none (' + (e && e.message || e) + ')'); } };
  /** Turn the kind's chosen theme into sound (one song at a time, in the order asked for). A theme dropped before its turn is skipped. */
  function load(kind) {
    if (!Object.hasOwn(THEMES, kind)) return Promise.resolve(null);
    const file = fileOf(kind); if (tracks[file]) return tracks[file].wait;
    const t = tracks[file] = { done: null, wait: null };
    return t.wait = (chain = chain.then(async () => {
      if (tracks[file] !== t) return null;
      try { const made = await renderSong(file); if (tracks[file] !== t) return null; t.done = made; info[file] = made.info; start(); return made; }
      catch (e) { fail(e); return null; }
    }));
  }
  /** Bring what is heard in line with what is wanted. A new theme of the same kind takes over when it is ready, not before: no hole in between. */
  function start() {
    if (!ctx) return;
    const file = want === 'none' ? null : fileOf(want), t = file && tracks[file] && tracks[file].done, now = ctx.currentTime;
    if (on && on.file !== file && (t || on.kind !== want)) {
      const g = on.g.gain, old = on; on = null;
      if (old.at > now) try { old.s.stop(); } catch { /* it had not begun */ } else { g.cancelScheduledValues(now); g.setTargetAtTime(0, now, fade / 4); try { old.s.stop(now + fade * 1.6); } catch { /* already over */ } }
    }
    if (on || !t) return;
    const at = Math.max(now + .01, lead), s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = t.buffer; s.loop = true; s.connect(g); g.connect(out);
    g.gain.setValueAtTime(0, at); g.gain.setTargetAtTime(t.gain, at, lead > now ? .02 : fade / 4); s.start(at); on = { kind: want, file, s, g, at };
  }
  return {
    load, info, themes: Object.fromEntries(TRACKS.map(k => [k, Object.keys(THEMES[k])])),
    loadAll: () => Promise.all(TRACKS.map(load)),
    attach(c, o) { ctx = c; out = o; start(); },
    play(kind, wait = 0) { want = Object.hasOwn(THEMES, kind) ? kind : 'none'; lead = ctx && wait > 0 ? ctx.currentTime + wait : 0; if (want !== 'none') load(want); start(); },
    getTheme: kind => pick[kind] ?? null,
    /** false if there is no such theme. The sound of the one before is let go: it is 30 to 50 MB. */
    setTheme(kind, name, now = true) {            // now false: only say which; it is loaded when it is asked for
      if (!Object.hasOwn(THEMES, kind) || !Object.hasOwn(THEMES[kind], name)) return false; if (pick[kind] === name) return true;
      const old = fileOf(kind); pick[kind] = name; delete tracks[old]; delete info[old]; if (now || want === kind) load(kind); start(); return true;
    },
    ready(kind = want) { if (kind === 'none') return true; const t = Object.hasOwn(THEMES, kind) && tracks[fileOf(kind)]; return !!(t && t.done); },
    get state() { return { want, playing: on ? on.kind : null, song: on ? on.file : null, themes: { ...pick } }; },
  };
}
