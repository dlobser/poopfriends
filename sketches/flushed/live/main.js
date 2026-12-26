// Live test shell: loads the bake, the world and the renderer, feeds input, runs a fixed 60 Hz step, shows timings.
//   ?bake=mock     plain-box stand-in for the clay bake        ?world=stub   canned motion instead of the simulation
//   ?render=debug  2D debug view (world.debugDraw)             ?manual       no loop: drive with app.step(n) / app.bench(n)
// A real module that fails to load falls back to its stand-in, with a console warning.
import { W, H } from './consts.js';

const q = new URLSearchParams(location.search), bust = '?t=' + Date.now();
const $ = id => document.getElementById(id);
const note = (s) => { $('load').textContent = s; };

async function pick(real, standin, want, key) {
  if (want !== standin.tag) { try { return await import(real + bust); } catch (e) { console.warn(key + ': ' + real + ' did not load, using the stand-in', e); } }
  return import(standin.path + bust);
}

function debugRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return { stats: { gpuMs: 0 }, draw(world) { world.debugDraw(ctx); }, finish() {}, setQuality() {}, debug: true };
}

const DT = 1 / 60;
const keys = new Set();
const KEYMAP = { left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], jump: ['Space'], eat: ['KeyJ', 'KeyX'], poop: ['KeyK', 'KeyC'], spray: ['KeyL', 'KeyV'] };
const held = n => KEYMAP[n].some(k => keys.has(k));
function readInput(forced) {
  const inp = { x: (held('right') ? 1 : 0) - (held('left') ? 1 : 0), y: (held('down') ? 1 : 0) - (held('up') ? 1 : 0), jump: held('jump'), eat: held('eat'), poop: held('poop'), spray: held('spray') };
  const pad = navigator.getGamepads ? [...navigator.getGamepads()].find(p => p && p.connected) : null;
  if (pad) {
    const b = i => !!(pad.buttons[i] && pad.buttons[i].pressed), dz = v => Math.abs(v) > .3 ? Math.sign(v) : 0;
    inp.x = inp.x || dz(pad.axes[0]) || (b(15) ? 1 : 0) - (b(14) ? 1 : 0); inp.y = inp.y || dz(pad.axes[1]) || (b(13) ? 1 : 0) - (b(12) ? 1 : 0);
    inp.jump = inp.jump || b(0); inp.poop = inp.poop || b(1); inp.eat = inp.eat || b(2); inp.spray = inp.spray || b(3);
  }
  return forced ? Object.assign(inp, forced) : inp;
}

(async function start() {
  const bakeMod = await pick('./bake.js', { tag: 'mock', path: './mockbake.js' }, q.get('bake'), 'bake');
  const worldMod = await pick('./world.js', { tag: 'stub', path: './stubworld.js' }, q.get('world'), 'world');
  const renderMod = q.get('render') === 'debug' ? null : await import('./render.js' + bust).catch(e => { console.warn('render: render.js did not load, using the debug view', e); return null; });

  const t0 = performance.now();
  const bake = await bakeMod.bake({ progress: (f, label) => note('Preparing the room: ' + Math.round(f * 100) + '% ' + (label || '')) });
  const bakeMs = performance.now() - t0;
  const canvas = $('c'); canvas.width = W; canvas.height = H;
  const world = worldMod.createWorld(bake);
  const renderer = renderMod ? renderMod.createRenderer(canvas, bake) : debugRenderer(canvas);
  $('load').remove();

  addEventListener('keydown', e => { keys.add(e.code); if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (e.code === 'KeyH') $('hud').hidden = !$('hud').hidden; if (e.code === 'Digit1') renderer.setQuality(0); if (e.code === 'Digit2') renderer.setQuality(1); if (e.code === 'Digit3') renderer.setQuality(2); });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  const toWorld = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
  let mdown = false;
  canvas.addEventListener('pointerdown', e => { mdown = true; canvas.setPointerCapture(e.pointerId); world.pointer(...toWorld(e), true); });
  canvas.addEventListener('pointermove', e => world.pointer(...toWorld(e), mdown));
  canvas.addEventListener('pointerup', e => { mdown = false; world.pointer(...toWorld(e), false); });

  let time = 0, forced = null;
  const simStep = () => { const a = performance.now(); world.step(DT, readInput(forced)); time += DT; return performance.now() - a; };
  const draw = () => { const a = performance.now(); renderer.draw(world, time); return performance.now() - a; };

  const ema = { frame: 16.7, sim: 0, draw: 0 };
  const hud = () => {
    const s = world.stats || {}, r = renderer.stats || {};
    $('hud').textContent = (1000 / ema.frame).toFixed(0) + ' fps   frame ' + ema.frame.toFixed(1) + ' ms   sim ' + ema.sim.toFixed(2) + ' ms   draw call ' + ema.draw.toFixed(2) + ' ms' + (r.gpuMs ? '   gpu ' + r.gpuMs.toFixed(1) + ' ms' : '') +
      '\nloose chunks ' + (s.live | 0) + '   cubes ' + world.cubes.n + ' (' + (s.awake | 0) + ' moving)   room prepared in ' + (bakeMs / 1000).toFixed(1) + ' s' + (r.quality != null ? '   quality ' + (r.quality + 1) + '/3' : '') +
      (bake.mock ? '   [stand-in room]' : '') + (world.stub ? '   [stand-in world]' : '') + (renderer.debug ? '   [debug view]' : '');
  };

  // app: for driving the test by hand (the pane this is tested in throttles animation while hidden)
  const app = window.app = {
    bake, world, renderer,
    press(o) { forced = o; },                                     // e.g. app.press({ x: -1, eat: true }); app.press(null)
    step(n = 1) { for (let i = 0; i < n; i++) simStep(); draw(); hud(); return world.stats; },
    bench(n = 120) {                                               // real cost per frame, waiting for the graphics card each time
      let sim = 0, drw = 0, worst = 0;
      for (let i = 0; i < n; i++) { sim += simStep(); const a = performance.now(); renderer.draw(world, time); renderer.finish(); const d = performance.now() - a; drw += d; worst = Math.max(worst, d); }
      hud(); return { frames: n, simMs: +(sim / n).toFixed(3), drawMs: +(drw / n).toFixed(3), worstDrawMs: +worst.toFixed(2), live: world.stats && world.stats.live };
    },
  };

  if (q.has('manual')) { app.step(1); document.title = 'live test (manual)'; return; }
  let last = performance.now(), acc = 0;
  (function loop(now) {
    const el = Math.min(100, now - last); last = now; acc += el / 1000;
    let s = 0, n = 0; while (acc >= DT && n < 3) { s += simStep(); acc -= DT; n++; } if (acc > DT) acc = 0;
    const d = draw();
    ema.frame += (el - ema.frame) * .05; ema.sim += (s - ema.sim) * .1; ema.draw += (d - ema.draw) * .1;
    hud(); requestAnimationFrame(loop);
  })(last);
  document.title = 'live test';
})().catch(e => { note('Error: ' + (e && e.message || e)); document.title = 'ERROR'; console.error(e); });
