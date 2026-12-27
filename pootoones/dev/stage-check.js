// The checks of the stage, by number. In dev/stage.html (any ?band=): const c = await import('/pootoones/dev/stage-check.js'); c.beats(); ...
const { __app: app, sim } = window, S = app.stage;
const rest = (ms) => new Promise((r) => setTimeout(r, ms));

/** How far from a whole beat (or half beat) every dancer's groove is at the moment each step is HEARD, in ms. bpm: beats a minute (a step is half a beat). */
export function beats(bpms = [80, 120, 160], late = 40) {
  const out = {};
  const run = (name, tempo, tempoAt) => {
    sim.crowd(6, tempo); sim.begin(); sim.late = late;
    const err = [];
    sim.play({ loops: 2, tempo: tempoAt, onStep: (e, heard) => {
      if (e.cell) return;
      // the dance as it is at this moment, against where it should be: (now - heard) past the step
      const at = sim.now, acts = S.dance.frame(at), M = band().MOVES, spb = S.beat.spb(), secs = S.beat.secs(), past = (at - heard) / 1000 / secs;
      for (const a of acts.values()) { const m = M[a.move]; if (m?.kind !== 'groove') continue; const b = (a.phase * m.beats - past) * spb, off = Math.abs(b - Math.round(b)) / spb; err.push(off * secs * 1000); }
    } });
    sim.late = 0;
    err.sort((a, b) => a - b);
    out[name] = { samples: err.length, median: +(err[err.length >> 1] ?? 0).toFixed(3), p95: +(err[Math.floor(err.length * 0.95)] ?? 0).toFixed(3), max: +(err[err.length - 1] ?? 0).toFixed(3) };
  };
  for (const b of bpms) run(`${b} bpm`, b * 2);
  { const l = late; late = 0; run('120 bpm, events on time', 240); late = l; }
  run('80 -> 160 bpm, a little more every step', 160, (n) => 160 + Math.min(160, n * 3));
  run('160 -> 60 bpm, a jump in the middle', 320, (n) => (n < 30 ? 320 : 120));
  run('slow: 55 bpm (danced on every step)', 110);
  return out;
}
const band = () => globalThis.__stageBand ?? app.art.band;

/** One whole song in the film. Counts, and how much of the band the heaps hide. */
export async function song(tempo = 200, loops = 1) {
  sim.demo(tempo); sim.film(); await rest(200); sim.begin();
  let tall = 0, most = 0, near = 0, worstHidden = 0, hid = 0, nh = 0;
  const r = sim.play({ loops, tail: 2500, each: () => {
    const p = S.poo.debug(); most = Math.max(most, p.now);
    const h = Math.max(0.01, ...[...S.geo.actors.values()].map((a) => a.h * 0.9 / S.geo.set.h)); for (const q of p.piles) tall = Math.max(tall, q.top / h);
    const o = S.dance.order(), busy = o.map((id) => S.dance.busy(id));
    if (!S.show.log().some((x) => x.finale && busy[o.indexOf(x.id)])) for (let i = 1; i < o.length; i++) if (busy[i] && busy[i - 1]) near++;
    // share of each figure's box, below its middle, that lies behind heaps in front of it
    for (const a of S.geo.actors.values()) { let w = 0; for (const q of p.piles) { const x = S.geo.set.x + q.x * S.geo.set.w, y = S.geo.set.y + q.y * S.geo.set.h; if (y >= a.feet - 1 && Math.abs(x - a.x) < a.w * 0.4) w += Math.min(0.06 * S.geo.set.h, a.w * 0.8) * (q.top + 0.05) * S.geo.set.h; } const k = w / (a.w * 0.8 * a.h * 0.9); worstHidden = Math.max(worstHidden, k); hid += k; nh++; }
  } });
  const p = S.poo.debug();
  const out = { seconds: +(r.frames / sim.fps).toFixed(1), ...S.show.count, turds: p.turds, landed: p.landed, piles: p.count ?? p.piles.length, pilesMade: S.poo.count.piles, mops: p.mops, mopped: p.mopped, most, left: p.now, flies: p.flies, tallestPileOfTallest: +tall.toFixed(2), neighboursAtOnce: near, hiddenWorst: +worstHidden.toFixed(2), hiddenMean: +(hid / nh).toFixed(3), shots: S.director.log().join(' ') };
  return out;
}

/** ms a frame of the stage's own drawing (2D canvas calls), for n members and t turds. The figures' own part is not in it with the stand-in. */
export async function cost(ns = [4, 8, 13], turds = 200) {
  const out = {};
  for (const n of ns) for (const t of [0, turds]) {
    sim.crowd(n); sim.film(); await rest(150); sim.begin();
    S.director.force('wide');
    const cap = S.quality.cfg().poo; S.quality.cfg().poo = 1000;
    const g = [...S.geo.actors.entries()];
    for (let i = 0; i < t; i++) { const [id, a] = g[i % g.length]; S.poo.drop({ x: a.x + (Math.random() - 0.5) * a.w, y: a.feet - a.h * 0.3, ground: a.feet + 4, h: a.h * 0.9, row: a.row, character: S.dance.who(id).character }); }
    sim.frames(1500);
    const cv = document.querySelector('.stage .cv').getContext('2d');
    S.debug.stats();
    const js = []; let k = 0;
    sim.play({ each: () => { const a = performance.now(); S.debug.drive(sim.now + 0.01); js.push(performance.now() - a); if (++k % 20 === 0) cv.getImageData(0, 0, 1, 1); } });
    js.sort((a, b) => a - b);
    const st = S.debug.stats();
    out[`${n} members, ${S.poo.total()} turds`] = { drawAvg: +st.drawMs.toFixed(2), drawMax: +st.drawMax.toFixed(2), frameMedian: +js[js.length >> 1].toFixed(2), frameP95: +js[Math.floor(js.length * 0.95)].toFixed(2), level: st.level, canvas: st.canvas.join('x') };
    S.quality.cfg().poo = cap; S.poo.clear();
    sim.film(false);
  }
  return out;
}

/** Things that must not break. Every line: what happened, or the error. */
export async function rough(only = null) {
  const out = {}, errors = [], old = console.error;
  console.error = (...a) => { errors.push(a.map(String).join(' ').slice(0, 200)); old(...a); };
  const ok = async (name, fn) => { const n = errors.length; try { const r = await fn(); out[name] = errors.length > n ? errors.slice(n) : r ?? 'ok'; } catch (e) { out[name] = String(e.stack ?? e).slice(0, 300); } };
  const one = (name, fn) => (!only || name.includes(only) ? ok(name, fn) : null);
  const drawn = () => S.debug.sprites().filter((x) => x.drawn).length;
  const { store, model } = app;
  await one('nobody on stage, film, 8 bars', async () => { sim.song({ fox: Array(32).fill('.').join(' ') }); sim.film(); await rest(100); sim.begin(); sim.play(); sim.film(false); return `${S.geo.actors.size} actors`; });
  await one('thirteen', async () => { sim.crowd(13); sim.film(); await rest(100); sim.begin(); sim.play({ loops: 2 }); S.director.force('wide'); sim.frames(100); const n = drawn(); sim.film(false); return `${n} drawn, ${S.show.count.squats} squats`; });
  await one('added and removed while it plays', async () => {
    sim.crowd(5); sim.film(); await rest(100); sim.begin(); let k = 0; const made = [];
    sim.play({ loops: 3, onStep: (e) => { if (e.step % 4 || e.cell) return; k++; store.update((p) => { const s = model.currentSong(p), id = `i-${sim.ALL[5 + (k % 6)]}`; if (model.hasNote(s, 0, 0, id)) model.removeNote(s, 0, 0, id); else model.addNote(s, 1, 0, id) ; if (k % 3 === 0) for (const st of s.steps) for (const c of st.cells) for (let i = c.length - 1; i >= 0; i--) if (c[i].inst === 'i-fox' || c[i].inst === id) c.splice(i, 1); }, 'sim'); made.push(S.geo.actors.size); } });
    sim.frames(1500); const r = `cast sizes ${made.join(',')}; now ${S.geo.actors.size}`; sim.film(false); return r;
  });
  await one('photo animals', async () => {
    const c = document.createElement('canvas'); c.width = c.height = 200; const x = c.getContext('2d'); x.fillStyle = '#e8b48c'; x.fillRect(0, 0, 200, 200); x.fillStyle = '#222'; x.fillRect(55, 70, 22, 26); x.fillRect(120, 70, 22, 26); x.fillRect(60, 135, 80, 14);
    const blob = await new Promise((r) => c.toBlob(r)); await app.blobs.put('sim-face', blob);
    store.update((p) => { for (const ch of ['fox', 'bear']) if (!p.instruments.some((i) => i.id === `ph-${ch}`)) { const i = model.addInstrument(p, { character: ch, builtin: false, faces: ['sim-face'], hue: ch === 'fox' ? 200 : 40 }); i.id = `ph-${ch}`; } p.instruments.find((i) => i.character === 'cat').faces = ['sim-face']; }, 'sim');
    sim.song({ 'ph-fox': 'x . x . | x . x .', 'ph-bear': '. x . x | . x . x', cat: 'x x . . | x . . .', trike: 'x . . . | x . . .' }); await rest(400); sim.begin(); sim.play({ loops: 2 }); await rest(300); sim.play({ loops: 2 });
    return S.debug.sprites().map((s) => `${s.character}:${s.face}${s.faceReady ? '+' : ''}`).join(' ');
  });
  await one('hidden and shown', async () => {
    sim.crowd(6); sim.film(); await rest(100); sim.begin(); sim.play();
    Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); sim.end(); await rest(300); const f0 = S.debug.frame(); await rest(300); const still = S.debug.frame() === f0;
    delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); await rest(400); const on = S.debug.frame() > f0;
    sim.begin(); const n = S.show.count.squats; sim.play({ loops: 2 }); const r = `no frames while hidden: ${still}; frames after: ${on}; squats go on: ${S.show.count.squats > n}`; sim.film(false); return r;
  });
  await one('figures lost in the middle of a song', async () => {
    const b = band(); if (!b || !globalThis.__stageBand) return 'only with the stand-in';
    sim.crowd(4); sim.begin(); let n = 0; sim.play({ loops: 2, onStep: () => { if (++n === 12) b.ok = false; if (n === 48) b.ok = true; } }); await rest(500); b.ok = false; sim.frames(200); await rest(800); sim.frames(100); const d = drawn(); b.ok = true; sim.frames(100); return `bitmaps drawn ${d}, figures again ${drawn()}`;
  });
  sim.end(); console.error = old;
  return out;
}
