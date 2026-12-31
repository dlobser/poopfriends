// Runs in the hidden browser: arranged notes in, samples out. Scraggle Band's engine is read from /music/ and used as the games use it
// (sketches/flushed/climb/music.js); Poofighter's band is its own (poofighter/js/music/).
const TOOL = new URL('/music/', location.origin), recordings = new Map(); let tool = null;
const loadTool = () => tool ||= (async () => {
  const page = await (await fetch(new URL('index.html', TOOL))).text(), m = page.match(/<script[^>]*\bsrc="([^"]+)\/js\/main\.js"/), at = (p) => import(new URL(`${m[1]}/js/${p}`, TOOL).href);
  const [engine, tables, model, io] = await Promise.all([at('audio/engine.js'), at('audio/presets.js'), at('core/model.js'), at('io/index.js')]), { PRESETS, FAMILIES } = tables;
  const t = { engine, model, io, project: null, presets: { presetFor: (c) => FAMILIES[model.familyOf(c)]?.[0] ?? null, isPreset: (id) => Object.hasOwn(PRESETS, id), presetFamily: (id) => PRESETS[id]?.family } };
  engine.init({ getProject: () => t.project, emit: () => {}, loadBlob: async (k) => recordings.get(k) || null }); return t;
})();
const send = async (url, chs) => { for (let c = 0; c < chs.length; c++) { const r = await fetch(`${url}/${c}`, { method: 'POST', body: new Blob([chs[c]]) }); if (!r.ok) throw new Error('not taken: ' + r.status); } };

/** job: { path, pieces: [{ tempo, steps, seg }], stage: { character: -1 | 0 | 1 }, spread, to } ; the notes name instruments as the file does */
export async function song(job) {
  const t = await loadTool(), t0 = performance.now(), blob = await (await fetch('/' + job.path)).blob(), head = new DataView(await blob.slice(0, 16).arrayBuffer()), raw = JSON.parse(await blob.slice(16, 16 + head.getUint32(12, true)).text()).project;
  const band = await t.io.importBand(blob, { model: t.model, presets: t.presets }); if (band.error) throw new Error(band.error);
  recordings.clear(); for (const { key, blob: b } of band.blobs || []) recordings.set(key, b);
  const project = band.project, name = new Map();             // the import gives recorded animals new names: old -> new, by walking both
  raw.songs.forEach((s, i) => s.steps.forEach((st, j) => st.cells.forEach((c, k) => c.forEach((n, l) => { const id = project.songs[i].steps[j].cells[k][l].inst; if (name.has(n.inst) && name.get(n.inst) !== id) throw new Error('the import changed the order of the notes'); name.set(n.inst, id); }))));
  const side = new Map(project.instruments.map((i) => [i.id, job.stage[i.character] || 0])), out = []; let SR = 0;
  for (const [seg, home] of [[0, false], [1, false], [0, true], [1, true]]) {
    const pieces = job.pieces.filter((p) => (p.seg || 0) === seg && !!p.home === home); if (!pieces.length) continue;
    const group = (at, layer) => pieces.map((p) => ({ tempo: p.tempo, steps: p.steps.map((s) => ({ cells: s.cells.map((c) => c.filter((n) => side.get(name.get(n.inst)) === at && (n.layer || 0) === layer).map((n) => { const { layer: _, ...rest } = n; return { ...rest, inst: name.get(n.inst) }; })) })) }));
    let L = null, R = null, frames = 0; const seconds = pieces.reduce((a, p) => a + p.steps.length * 60 / p.tempo, 0);
    for (const at of [0, -1, 1]) for (const layer of [0, 1, 2]) {
      let songs = group(at, layer); if (!songs.some((s) => s.steps.some((x) => x.cells.some((c) => c.length)))) continue;
      // more than four at once is more than the tool plays: the rest go into a second helping
      const more = songs.map((s) => ({ tempo: s.tempo, steps: s.steps.map((x) => ({ cells: x.cells.map((c) => c.slice(4)) })) })), helpings = [songs.map((s) => ({ tempo: s.tempo, steps: s.steps.map((x) => ({ cells: x.cells.map((c) => c.slice(0, 4)) })) }))]; if (more.some((s) => s.steps.some((x) => x.cells.some((c) => c.length)))) helpings.push(more);
      for (const h of helpings) {
        const p = JSON.parse(JSON.stringify({ ...project, songs: [] })); p.songs = h.map((s, i) => ({ ...JSON.parse(JSON.stringify({ ...project.songs[0], steps: [] })), id: `x${i}`, tempo: s.tempo, bars: undefined, steps: s.steps }));
        const chain = p.chains.find((c) => c.id === p.currentChainId) || p.chains[0]; chain.links = p.songs.map((s) => s.id); p.currentChainId = chain.id; p.currentSongId = 'x0'; p.chainOn = true;
        let mix; t.project = p; try { mix = t.engine.renderMix({ seamless: false }); } finally { t.project = null; } mix = await mix;
        try { const own = t.engine.debugMixer().ctx; if (own.state === 'running') own.suspend(); } catch { /* idle */ }
        if (SR && mix.sampleRate !== SR) throw new Error('rate ' + mix.sampleRate); SR = mix.sampleRate;
        const [a, b] = mix.channels, n = Math.max(a.length, L ? L.length : 0); if (!L || n > L.length) { const l = new Float32Array(n), r = new Float32Array(n); if (L) { l.set(L); r.set(R); } L = l; R = r; }
        const w = at * job.spread, x = (w <= 0 ? w + 1 : w) * Math.PI / 2, gl = Math.cos(x), gr = Math.sin(x);
        if (!w) for (let i = 0; i < a.length; i++) { L[i] += a[i]; R[i] += b[i]; } else if (w < 0) for (let i = 0; i < a.length; i++) { L[i] += a[i] + b[i] * gl; R[i] += b[i] * gr; } else for (let i = 0; i < a.length; i++) { L[i] += a[i] * gl; R[i] += b[i] + a[i] * gr; }
      }
    }
    frames = Math.round(seconds * SR);
    if (seg) {          // up a semitone and that much faster, as the game plays it when it is getting full
      const rate = 2 ** (1 / 12), ctx = new OfflineAudioContext(2, Math.ceil(L.length / rate), SR), buf = ctx.createBuffer(2, L.length, SR); buf.copyToChannel(L, 0); buf.copyToChannel(R, 1); const s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate; s.connect(ctx.destination); s.start(); const got = await ctx.startRendering(); L = got.getChannelData(0); R = got.getChannelData(1); frames = Math.round(frames / rate);
    }
    if (home) {         // a dozen notes at once must not be the loudest thing in the song: no louder than the song usually is, and no higher than its peaks
      const W = Math.round(1.5 * SR), level = (l, r, a) => { let e = 0; for (let i = a; i < a + W; i++) e += l[i] ** 2 + r[i] ** 2; return Math.sqrt(e / W / 2); }, top = (l, r) => { let m = 0; for (let i = 0; i < l.length; i++) m = Math.max(m, Math.abs(l[i]), Math.abs(r[i])); return m; };
      const usual = out.flatMap((s) => Array.from({ length: Math.floor(s.frames / W) }, (_, i) => level(s.L, s.R, i * W))).sort((a, b) => a - b), g = Math.min(1, usual[Math.floor(usual.length / 2)] / level(L, R, 0), .85 * Math.max(...out.map((s) => top(s.L, s.R))) / top(L, R)); for (let i = 0; i < L.length; i++) { L[i] *= g; R[i] *= g; }
    }
    out.push({ L, R, frames });
  }
  const LEAD = Math.round(.12 * SR); let at = LEAD, total = 0; for (const s of out) { total = Math.max(total, at + s.L.length); s.at = at; at += s.frames; }
  const L = new Float32Array(total), R = new Float32Array(total); for (const s of out) for (let i = 0; i < s.L.length; i++) { L[s.at + i] += s.L[i]; R[s.at + i] += s.R[i]; }
  await send(job.to, [L, R]); return { rate: SR, frames: total, lead: LEAD / SR, ms: Math.round(performance.now() - t0) };
}

/** Poofighter: job.bars = [{ scene, section, bar, turn, level, bpm, key, only, without, extra }], in order; extra notes are { part, m, pos, len, v } */
export async function fighter(job) {
  const { ClipBank } = await import('/poofighter/js/music/clips.js'), { Player } = await import('/poofighter/js/music/player.js'), { arrange, stinger } = await import('/poofighter/js/music/arrange.js');
  const SR = 44100, SWING = .1, t0 = performance.now(), clips = new ClipBank(); await clips.prepare();
  let t = .12; const bars = job.bars.map((b) => { const step = 15 / b.bpm, at = t, len = b.len || 16; t += len * step; return { ...b, step, at }; }), ctx = new OfflineAudioContext(2, Math.ceil((t + 5) * SR), SR), p = new Player(ctx, ctx.destination, clips); p.setVolume(1); p.vol.gain.value = 1;
  p.live = new (class extends Set { get size() { return 0; } })(); p.silent = false;          // the player leaves quiet notes out when a phone would choke: here there is time
  const events = []; for (const b of bars) {
    let notes = b.scene ? arrange(b.scene, b.section, b.bar, b.turn || 0, b.level || 0) : []; if (b.sting) notes = stinger(b.sting, b.chord || 'C');
    if (b.only) notes = notes.filter((n) => b.only.includes(n.part)); if (b.without) notes = notes.filter((n) => !b.without.includes(n.part)); if (b.upto) notes = notes.filter((n) => n.pos < b.upto); if (b.extra) notes = notes.concat(b.extra);
    for (const n of notes) events.push({ t: b.at + (n.pos + (n.pos % 2 === 1 ? SWING : 0)) * b.step, n, key: b.key || 0, step: b.step });
    p.delay.delayTime.setTargetAtTime(Math.min(.9, b.step * 3), b.at, .05);
  }
  events.sort((a, b) => a.t - b.t); let next = 0; const Q = 128 / SR;
  const work = (now) => { while (next < events.length && events[next].t < now + 2.5) { const e = events[next++]; p.play(e.n.part, e.n.m, e.t, e.n.len, e.n.v, e.key); } };
  work(0); for (let s = 2; s < t + 4; s += 2) { const at = Math.round(s / Q) * Q; ctx.suspend(at).then(() => { work(at); ctx.resume(); }); }
  const buf = await ctx.startRendering(); await send(job.to, [buf.getChannelData(0), buf.getChannelData(1)]); return { rate: SR, frames: buf.length, lead: .12, at: bars.map((b) => +b.at.toFixed(3)), live: p.stats.liveVoices, notes: p.stats.notes, ms: Math.round(performance.now() - t0) };
}
window.soundtrack = { song, fighter };
