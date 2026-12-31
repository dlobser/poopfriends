// Tools: pointers in, paint out. This file owns the strokes' life cycle and what tools share;
// the tools themselves are in make.js, tube.js, stamp.js, mess.js and friends.js.
import { createSymmetry } from './symmetry.js';
import { createEmitter } from './emit.js';
import { createInput } from './input.js';
import { Stroke } from './stroke.js';
import { makeTools } from './make.js';
import { tubeTool } from './tube.js';
import { stampTool } from './stamp.js';
import { messTools } from './mess.js';
import { friendTools } from './friends.js';
import { createCursor } from './cursor.js';

const MAX_STROKES = 10;
const MAX_JOBS = 8;

export function init(app) {
  const sym = createSymmetry(app), em = createEmitter(app, sym);
  /** @type {Stroke[]} */
  const strokes = [];
  /** things that keep pouring after the pointer is up (The Classic). One at a time, so their rates never add up. */
  const jobs = [];
  const idle = new Stroke(-1, 'idle', 'mouse', 0, 0, 0.5, 0); // jobs have no pointer of their own
  const snd = { intensity: 0, pitch: 1, x: 0, wet: 0.5 };
  const force = { kind: '', x: 0, y: 0, r: 0, dx: 0, dy: 0 };
  let flushing = 0;

  /** what every tool gets */
  const T = {
    app, em, sym, tmp: [0, 0, 0],
    sound(s, intensity, pitch, wet) {
      if (!s.loop || !s.loop.set) return;
      snd.intensity = intensity < 0 ? 0 : intensity > 1 ? 1 : intensity;
      snd.pitch = pitch; snd.x = s.x; snd.wet = wet;
      s.loop.set(snd);
    },
    one(name, x, o) { o.x = x; app.audio.oneShot(name, o); },
    checkpoint(s) { if (!s.checked) { s.checked = true; app.undo.checkpoint(); } },
    force(kind, x, y, r, dx, dy) {
      for (let k = 0; k < sym.n; k++) {
        sym.map(k, x, y); sym.vec(k, dx, dy);
        force.kind = kind; force.x = sym.x; force.y = sym.y; force.r = r; force.dx = sym.vx; force.dy = sym.vy;
        app.bus.emit('brush:force', force);
      }
    },
    addJob(job) { if (jobs.length < MAX_JOBS) jobs.push(job); else job.stop(); },
  };

  const defs = { ...makeTools(T), tube: tubeTool(T), stamp: stampTool(T), ...messTools(T), ...friendTools(T) };

  // `ui` may be main's stub, whose every property is a function: only a real true counts
  const blocked = () => flushing > 0 || !!(app.ui && app.ui.isOpen === true);
  const find = (id) => { for (const s of strokes) if (s.id === id) return s; return null; };
  function prepare(s, def) { sym.update(def.single || def.free ? 1 : undefined); em.begin(s); }

  function run(s, dt, finish) {
    const def = defs[s.tool];
    s.advance(dt, finish);
    prepare(s, def);
    def.step(s, dt);
  }

  function start(id, type, x, y, pressure, time, eraser) {
    if (blocked() || strokes.length >= MAX_STROKES || find(id)) return false;
    const st = app.store.state;
    const tool = st.museum ? 'poke' : eraser ? 'wipe' : st.tool, def = defs[tool];
    if (!def) return false;
    const s = new Stroke(id, tool, type, x, y, pressure, time);
    strokes.push(s);
    cursor.attach(s);
    prepare(s, def);
    // the whole world as it was before this stroke touched it
    if (!def.late && !def.free) T.checkpoint(s);
    if (def.loop) s.loop = app.audio.loop(def.loop) || null;
    def.down(s);
    app.bus.emit('stroke:start', { tool, x, y, id });
    return true;
  }

  function move(id, x, y, pressure, time) {
    const s = find(id);
    if (s) s.add(x, y, pressure < 0 ? s.rp : pressure, time);
  }

  function end(id, cancelled) {
    const s = find(id);
    if (!s) return;
    strokes.splice(strokes.indexOf(s), 1);
    const def = defs[s.tool];
    try {
      // a tap can go down and up between two frames, and a flick ends ahead of the last frame's path
      if (!cancelled) run(s, s.steps ? 0.004 : 1 / 60, true);
      prepare(s, def);
      if (def.up) def.up(s, cancelled);
    } finally {
      if (s.loop && s.loop.stop) s.loop.stop();
      s.loop = null;
      cursor.release(s);
      app.bus.emit('stroke:end', { tool: s.tool, id });
    }
  }

  function dropJobs() { while (jobs.length) jobs.pop().stop(); }
  function cancelAll() {
    while (strokes.length) end(strokes[strokes.length - 1].id, true);
    input.reset();
  }
  function cancel() { cancelAll(); dropJobs(); }

  const input = createInput(app, { start, move, end, cancelAll });
  const cursor = createCursor(app, sym, strokes, input.pointer);

  app.bus.on('flush:start', () => { cancel(); flushing = 4; }); // 4 s: a safety net if the end never comes
  app.bus.on('flush:end', () => { flushing = 0; });
  // the world was just swapped under any stroke in progress: let go of it
  app.bus.on('action', (id) => { if (id === 'undo' || id === 'redo') cancel(); });
  app.store.on('museum', cancelAll);

  const api = {
    pointer: input.pointer,
    /** io/ can set this around an export so the brush is not in the picture */
    hideCursor: false,
    get busy() { return strokes.length > 0; },
    get gasLive() { for (const s of strokes) if (defs[s.tool].gas) return true; return false; },
    update(dt) {
      if (!(dt > 0)) return;
      if (flushing > 0) flushing -= dt;
      if (strokes.length && blocked()) cancelAll();
      for (let i = 0; i < strokes.length; i++) run(strokes[i], dt, false);
      if (jobs.length) {
        const j = jobs[0];
        sym.update(j.copies); em.begin(idle);
        if (j.step(dt)) jobs.shift();
      }
      cursor.update(dt);
    },
    draw(ctx) { if (!api.hideCursor && !blocked()) cursor.draw(ctx); },
    cancel,
    setDoc() { cancel(); },
    /** for tests and tooling */
    _: { input, em, sym, strokes, jobs, defs },
  };
  return api;
}
