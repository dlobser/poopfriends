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

/** How much of every figure's box (its middle: 70% of the width, 85% of the height) flying liquid covers in the last frame. What lies on the floor covers nobody: it is cut at their feet. */
let small = null;
export function hidden() {
  const L = S.goo.last(), cv = document.querySelector('.stage .cv'), k = 1 / 6, out = {};
  if (!L.bands.some((b) => b.row >= 0) || !S.goo.live()) return out;
  small ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const w = Math.ceil(cv.width * k), h = Math.ceil(cv.height * k), al = {};
  for (const row of [1, 0]) {
    small.canvas.width = w; small.canvas.height = h; small.setTransform(k, 0, 0, k, 0, 0);
    if (row) S.goo.put(small, 1); S.goo.put(small, 0);
    al[row] = small.getImageData(0, 0, w, h).data;
  }
  for (const s of S.debug.sprites()) {
    const r = s.rect, x0 = Math.round((r.x + r.w * 0.15) * k), x1 = Math.round((r.x + r.w * 0.85) * k), y0 = Math.round((r.y + r.h * 0.1) * k), y1 = Math.round((r.y + r.h * 0.95) * k); let c = 0, m = 0;
    for (let y = Math.max(0, y0); y < Math.min(h, y1); y++) for (let x = Math.max(0, x0); x < Math.min(w, x1); x++) { m++; if (al[s.row][(y * w + x) * 4 + 3] > 128) c++; }
    if (m > 30) out[s.character] = c / m;
  }
  return out;
}

/** One whole song in the film. Counts, and how much of the band the liquid hides. grab: also called after every frame. */
export async function song(tempo = 200, loops = 1, grab = null) {
  sim.demo(tempo); sim.film(); await rest(200); sim.begin();
  let near = 0, worst = 0, who = '', sum = 0, k = 0, wetFrames = 0, half = 0, mostTotal = 0;
  const r = sim.play({ loops, tail: 2500, each: (ms, n) => {
    grab?.(ms, n); mostTotal = Math.max(mostTotal, S.goo.total());
    const o = S.dance.order(), busy = o.map((id) => S.dance.busy(id));
    if (!S.show.log().some((x) => x.finale && busy[o.indexOf(x.id)])) for (let i = 1; i < o.length; i++) if (busy[i] && busy[i - 1]) near++;
    if (n % 4) return;
    k++; const h = Object.entries(hidden()); if (h.length) wetFrames++;
    for (const [id, v] of h) { sum += v / h.length; if (v > worst) { worst = v; who = id; } if (v > 0.5) half++; }
  } });
  const p = S.poo.debug(), g = S.goo.count;
  return { seconds: +(r.frames / sim.fps).toFixed(1), level: S.quality.level(), ...S.show.count, sprays: g.sprays, blobs: g.blobs, landed: g.landed, liveMost: g.most, units: +g.units.toFixed(1), unitsMost: +mostTotal.toFixed(1), unitsLeft: +S.goo.total().toFixed(1), mops: p.mops, mopped: +g.mopped.toFixed(1), flies: p.flies, picturesOfTurds: p.turds ?? 0, neighboursAtOnce: near,
    hiddenWorst: +worst.toFixed(2), hiddenWho: who, hiddenMeanWhileFlying: +(sum / Math.max(1, wetFrames)).toFixed(3), samplesOverHalf: half, samples: k, shots: S.director.log().join(' ') };
}

/** What the liquid costs, per level: n members all go at once as in the finale, on a stage that is already wet; wide shot, 60 frames a second.
 *  sim: the particles. drawJs: our own part of the picture. drawAll: the same picture made once more and waited for (graphics chip included). */
export async function cost(levels = [0, 1, 2], n = 9, secs = 2.5) {
  const out = {}, fps = sim.fps, was = S.quality.level(); sim.fps = 60;
  const st = (l) => { l.sort((a, b) => a - b); return { mean: +(l.reduce((a, b) => a + b, 0) / l.length).toFixed(2), p95: +l[Math.floor(l.length * 0.95)].toFixed(2) }; };
  for (const lv of levels) {
    sim.crowd(n); sim.film(); await rest(200); S.quality.set(lv); sim.begin(); S.poo.reset();
    sim.go(null, [2], { w: 64, opt: { more: [0.5], finale: true, big: 1.25 } });
    const g = S.goo, cv = document.querySelector('.stage .cv'), d = S.dance, js = [], si = [], all = [], live = []; g.count.most = 0;
    for (const id of S.geo.actors.keys()) d.squat(id, S.beat.at(sim.now) + 0.05 + d.lead(), { more: [0.5], finale: true, big: 1.25 });
    sim.frames((d.lead() + 0.05) * S.beat.secs() * 1000);
    for (let i = 0; i < secs * 60; i++) {
      const s0 = g.count.simMs, j0 = g.count.gpuJs; sim.frames(1000 / 60); si.push(g.count.simMs - s0); js.push(g.count.gpuJs - j0); live.push(g.live());
      g.finish(); const a = performance.now(); g.frame(g.last().m, cv.width, cv.height, 1 / 60); g.finish(); all.push(performance.now() - a);
    }
    out[`level ${lv}`] = { is: S.quality.level(), canvas: `${cv.width}x${cv.height}`, size: g.size(), sim: st(si), drawJs: st(js), drawAll: st(all), liveMost: g.count.most, liveMean: Math.round(live.reduce((a, b) => a + b, 0) / live.length), units: +g.total().toFixed(1) };
    sim.film(false);
  }
  sim.fps = fps; S.quality.set(was);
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
