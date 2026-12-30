// One move, over and over, slowly: dev/move.html?move=blast&f=rabbit,cow&speed=0.25&cover=40,20. Also what dev/strips.mjs and dev/arms-test.mjs drive: app.strip(), app.scene(), app.still().
import { createRenderer } from '../js/render/index.js';
import { ROOM } from '../js/core/catalog.js';
import { SCENES, play } from './scenes.js';
const Q = new URLSearchParams(location.search), app = window.app = { screen: 'loading' }, cv = document.getElementById('gl');
const R = await createRenderer(cv); app.R = R; app.steady = R.steady = true; let b, t = 0, S = SCENES.fling, name = '', fighters = (Q.get('f') || 'rabbit,cow').split(',');
let P; app.scene = (n, f = fighters, cover = null, mirror = false) => { name = n; S = SCENES[n]; fighters = f; P = play(n, f, cover, mirror); b = app.b = P.b; R.fresh(); t = 0; for (let i = 0; i < 20; i++) R.draw(b, 1 / 60, { frame: frame(), glow: true }); };
const frame = () => ({ w: app.wide || S.wide || 640, x: ROOM.w / 2 + (app.off || 0) });
app.tick = (dt = 1 / 60, draw = true) => { P.step(dt); R.hear(b.events, b); if (b.freeze <= 0) R.bitsStep(dt, b); t = P.t; if (draw) R.draw(b, dt, { frame: frame(), glow: true }); return t; };
/** the move as `n` pictures, evenly across its time, in one canvas -> a jpeg */
app.strip = (n, { f, cover, cols = 4, count = 12, w = 560, times = null, mirror = false } = {}) => {
  app.scene(n, f, cover, mirror); const from = S.from || 0, list = times || Array.from({ length: count }, (_, i) => from + (S.len - from) * (i + 0.5) / count), h = Math.round(w * cv.height / cv.width), out = document.createElement('canvas'); out.width = cols * w; out.height = Math.ceil(list.length / cols) * h; const g = out.getContext('2d'); let i = 0;
  while (i < list.length && t < 9) { app.tick(); if (t >= list[i] - 1e-6) { g.drawImage(cv, (i % cols) * w, Math.floor(i / cols) * h, w, h); g.fillStyle = '#0009'; g.fillRect((i % cols) * w, Math.floor(i / cols) * h, 132, 17); g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(t.toFixed(2) + ' ' + b.fighters[0].state + ' ' + (b.fighters[0].phase || ''), (i % cols) * w + 4, Math.floor(i / cols) * h + 13); i++; } }
  return out.toDataURL('image/jpeg', 0.86);
};
/** one picture of the room as it is now */
app.still = () => { R.draw(b, 0.0001, { frame: frame(), glow: true }); return cv.toDataURL('image/jpeg', 0.9); };
app.SCENES = SCENES; app.screen = 'move'; void name;
if (!Q.has('manual')) {
  const speed = +(Q.get('speed') || 0.3), cover = (Q.get('cover') || '').split(',').map(Number).filter((v) => v >= 0); let last = 0, acc = 0, want = Q.get('move') || 'blast'; if (!SCENES[want]) want = 'blast'; app.scene(want, undefined, cover.length === 2 ? cover : null);
  document.getElementById('list').innerHTML = Object.keys(SCENES).map((k) => `<a href="?move=${k}&f=${fighters}&speed=${speed}">${k}</a>`).join('');
  const go = (now) => { requestAnimationFrame(go); const dt = Math.min(0.05, (now - last) / 1000); last = now; acc += dt * speed; const d = acc; acc = 0; app.tick(d); if (t > S.len + 0.3) app.scene(want, undefined, cover.length === 2 ? cover : null); }; requestAnimationFrame(go);
}
