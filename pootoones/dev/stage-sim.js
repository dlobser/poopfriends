// window.sim: play the stage by hand. The clock of the stage is held (app.stage.debug.drive), the step events are
// made here exactly as js/audio/engine.js makes them (time on a clock of its own, one event a cell), and every frame is
// drawn when we say so. So a whole song takes as long as its frames take to draw, throttled page or not.
while (!window.__app) await new Promise((r) => setTimeout(r, 50));
const app = window.__app, { bus, store, model } = app;
const { currentLinks } = await import('../js/ui/transport.js');
const clone = (x) => JSON.parse(JSON.stringify(x));
let t = 0, ear = 0;                                  // page ms; how far the audio clock is behind, s

const sim = {
  fps: 30, late: 0,                                  // late: ms by which an event may come late, at random
  get now() { return t; },
  begin() { t = Math.max(t, performance.now()); ear = t / 1000 - 5; app.stage.debug.drive(t); },
  end() { app.stage.debug.drive(null); },
  frames(ms) { for (const e = t + ms; t < e;) { t += 1000 / sim.fps; app.stage.debug.drive(t); } },
  // Put these characters in one part that goes round: lanes as in js/demos ({ trike: 'x . x .', ... }), or parts = a list of those.
  song(parts, tempo = 200, extra = {}) {
    parts = Array.isArray(parts) ? parts : [parts];
    return store.update((p) => {
      p.songs.length = 0;
      for (const lanes of parts) {
        const rows = Object.entries(lanes).map(([ch, l]) => [ch, l.split(/[\s|]+/).filter(Boolean)]), n = rows[0][1].length;
        const steps = Array.from({ length: n }, () => ({ cells: [[]] }));
        for (const [ch, row] of rows) row.forEach((tok, i) => tok.split('/').forEach((v, c) => { if (c && steps[i].cells.length < 2) steps[i].cells.push([]); if (v !== '.' && steps[i].cells[c].length < 4) steps[i].cells[c].push({ inst: ch.includes('-') ? ch : `i-${ch}`, pitch: v === 'x' ? 0 : +v }); }));
        p.songs.push({ ...clone(model.newSong({})), bars: n / 4, steps, tempo });
      }
      p.currentSongId = p.songs[0].id;
      if (parts.length > 1) { if (!p.chains.length) model.addChain(p); p.chains[0].links = p.songs.map((s) => s.id); p.currentChainId = p.chains[0].id; p.chainOn = true; } else p.chainOn = false;
      Object.assign(p, extra);
    }, 'sim');
  },
  // Play it `loops` times. each(ms, frame number): after every frame; onStep(e): after every event.
  play({ loops = 1, each = null, onStep = null, tail = 0, tempo = null, from = 0 } = {}) {
    const p = store.get(), chain = p.chainOn && currentLinks(p).length > 0, parts = chain ? currentLinks(p).map((id) => model.getSong(p, id)) : [model.currentSong(p)];
    bus.emit('transport', { playing: true, mode: chain ? 'chain' : 'song' });
    let at = t / 1000 + 0.1, n = 0, frames = 0; const queue = [];
    void from;
    for (let l = 0; l < loops; l++) parts.forEach((s0, k) => {
      const id = s0.id, bars = s0.bars * 4;
      queue.push({ at: () => at, run: () => { bus.emit('songstart', { songId: id, chainIndex: chain ? k : 0 }); return 0; } });
      for (let i = 0; i < bars; i++) queue.push({ id, k, i });
    });
    const go = (until) => { while (t + 1000 / sim.fps < until) { t += 1000 / sim.fps; app.stage.debug.drive(t); frames++; each?.(t, frames); } };
    for (const q of queue) {
      if (q.run) { go(at * 1000); q.run(); continue; }
      const song = model.getSong(store.get(), q.id), step = song.steps[q.i], dur = 60 / (tempo ? tempo(n++) : song.tempo) , cells = step.cells;
      cells.forEach((cell, c) => {
        const ct = at + (c * dur) / cells.length;
        go(ct * 1000 + Math.random() * sim.late);
        const wait = Math.max(t, ct * 1000);
        const e = { songId: q.id, chainIndex: chain ? q.k : 0, step: q.i, cell: c, notes: cell.map((x) => ({ inst: x.inst, pitch: x.pitch })), time: ct - ear, dur: dur / cells.length };
        const keep = t; t = Math.max(wait, ct * 1000 + sim.late * Math.random());
        app.stage.debug.clock(t);
        bus.emit('step', e);
        onStep?.(e, ct * 1000, t);
        void keep;
      });
      at += dur;
    }
    go(at * 1000);
    bus.emit('transport', { playing: false, mode: chain ? 'chain' : 'song' });
    if (tail) sim.frames(tail);
    return { frames, seconds: at };
  },
  film(on = true) { const m = app.stage.movie; if (on) m.enter({ play: false }); else m.leave(); },
  ALL: ['trike', 'fox', 'raccoon', 'hedgehog', 'bear', 'frog', 'owl', 'trex', 'witch', 'bat', 'snail', 'moose', 'cat'],
};
window.sim = sim;
// A whole song in five parts (quiet, verse, chorus, a breath, the big one): about 40 s at 200.
sim.demo = (tempo = 200) => sim.song([
  { trike: 'x . . . | x . . . | x . . . | x . . .', bear: '0 . . . | . . . . | -2 . . . | . . . .', snail: '. . . . | . . 2 . | . . . . | . . 0 .' },
  { trike: 'x . . . | x . . x | x . . . | x . . x', fox: '. . x . | . . x . | . . x . | . . x .', raccoon: '. x . x | . x . x | . x . x | . x . x', bear: '0 . 0 . | 3 . 2 . | -1 . -1 . | -2 . -1 .', frog: '. . 2 3 | 4 . . . | . . 4 3 | 2 . 1 .' },
  { trike: 'x . x . | x . x . | x . x . | x . x x', fox: '. . x . | . . x . | . . x . | . . x .', raccoon: 'x x x x | x x x x | x x x x | x x x x', bear: '0 0 0 . | 3 3 2 . | -1 -1 -1 . | -2 . -1 .', frog: '. 2 2 3 | 4 . 4 . | . 3 4 3 | 2 . 1 .', moose: '2 . . 3 | 4 . 3 . | 1 . 1 2 | 3 2 0 .', hedgehog: '. x . x | . x . x | . x . x | . x . x', snail: '. . 2 . | . . 3 . | . . 4 . | . . 0 .' },
  { bat: '2 . . . | . . . . | 3 . . . | . . . .', hedgehog: '. . x . | . . x . | . . x . | . . x .', bear: '0 . . . | -1 . . . | -2 . . . | 0 . . .' },
  { trike: 'x . x . | x . x . | x . x . | x . x x', fox: '. . x . | . . x . | . . x . | . . x x', raccoon: 'x x x x | x x x x | x x x x | x x x x', bear: '0 0 0 . | 3 3 2 . | -1 -1 -1 . | -2 . -1 .', frog: '. 2 2 3 | 4 . 4 . | . 3 4 3 | 2 . 1 .', moose: '2 . . 3 | 4 . 3 . | 1 . 1 2 | 3 2 0 .', hedgehog: '. x . x | . x . x | . x . x | . x . x', snail: '. . 2 . | . . 3 . | . . 4 . | . . 0 .' },
], tempo);
// Everyone on, for n members: a busy eight-bar part.
sim.crowd = (n, tempo = 200) => sim.song(Object.fromEntries(sim.ALL.slice(0, n).map((ch, i) => [ch, Array.from({ length: 8 }, (_, b) => Array.from({ length: 4 }, (_, s) => ((s + i) % (n > 8 ? 4 : 2) === 0 ? 'x' : '.')).join(' ')).join(' | ')])), tempo);
// Keep pictures of the canvas while it plays: shots(at: [seconds...]) then sim.play({ each: grab }).
sim.grabber = (times, w = 640) => { const from = t, left = times.slice(), out = []; const f = (ms) => { while (left.length && ms - from >= left[0] * 1000) { left.shift(); const cv = document.querySelector('.stage .cv'), k = w / cv.width, c = document.createElement('canvas'); c.width = w; c.height = Math.round(cv.height * k); c.getContext('2d').drawImage(cv, 0, 0, c.width, c.height); out.push(c); } }; f.out = out; return f; };
// Lay pictures out over the page, to be looked at in one screenshot.
sim.sheet = (list, cols = 3) => { document.getElementById('simsheet')?.remove(); if (!list) return; const d = document.createElement('div'); d.id = 'simsheet'; d.style.cssText = `position:fixed;inset:0;z-index:9999;background:#222;display:grid;grid-template-columns:repeat(${cols},1fr);gap:4px;align-content:start;overflow:auto`; for (const c of list) { c.style.cssText = 'width:100%;display:block'; d.append(c); } document.body.append(d); };
// Have these (ids; all of them if none are named) go right now, and keep pictures of the moments after the drop (s). In the film's wide shot unless told otherwise.
sim.go = (ids = null, times = [0.08, 0.2, 0.35, 0.55, 0.8, 1.1, 1.6, 3, 6], { w = 640, shot = 'wide', opt = {}, z = null } = {}) => {
  const S = app.stage, d = S.dance, all = [...S.geo.actors.keys()];
  if (shot) S.director.force(shot);
  sim.frames(200);
  for (const id of ids ?? all) d.squat(all.includes(id) ? id : `i-${id}`, S.beat.at(t) + 0.05 + d.lead(), opt);
  sim.frames((d.lead() + 0.05) * S.beat.secs() * 1000);
  const g = sim.grabber(times, w), end = times[times.length - 1] * 1000 + 100, from = t;
  void z;
  while (t < from + end) { sim.frames(1000 / sim.fps); g(t); }
  return g.out;
};
// The liquid by itself, on a flat colour: what lies (part -1) or flies (1, 0) in the last frame.
sim.wet = (part = -1, col = '#3a6') => { const L = app.stage.goo.last(), b = L.bands.find((x) => x.row === part); if (!b) return null; const c = document.createElement('canvas'); c.width = b.sw; c.height = b.sh; const x = c.getContext('2d'); x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); x.drawImage(L.shot, b.sx, b.sy, b.sw, b.sh, 0, 0, c.width, c.height); return c; };
// A copy of the canvas as it is now.
sim.snap = (w = 640) => { const cv = document.querySelector('.stage .cv'), c = document.createElement('canvas'); c.width = w; c.height = Math.round((cv.height * w) / cv.width); c.getContext('2d').drawImage(cv, 0, 0, c.width, c.height); return c; };
