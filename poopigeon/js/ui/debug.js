// ?debug: the testing keys (CONTRACT.md 1.7).   I J K L a free camera, U gives it back    T the clock stops and goes on    N the next card    G a mark over the
// target    B fills the belly    P what each person is, in the words that fit them    a click puts the pigeon there
import { el } from './dom.js';
import { VIEW } from '../core/catalog.js';
export function createDebug(app, root) {
  if (!app.debug) return null; const held = new Set(), box = el('<div class="pg-labels"></div>'), tags = []; let labels = false; root.append(box); const cheat = () => { app.run.cheated = true; };
  addEventListener('pointerdown', (e) => { if (app.screen !== 'play' || e.button || (e.target.closest && e.target.closest('button,a,input'))) return; const s = app.stage, [x, y] = app.toSheet(e), w = s.where(x, y), b = app.run.birds[0]; if (s.map) return; Object.assign(b, { sat: null, x: Math.max(340, Math.min(app.run.world.w - 340, w.x)), y: Math.max(40 + app.run.world.at(w.x), Math.min(app.run.world.top - 10, w.y)), s: 760, g: 0, since: 0 }); cheat(); if (app.manual) app.step(1); });
  const words = (p) => [p.kind, p.role, p.hair === 'none' ? 'bald' : p.hair + ' hair', p.mark ? 'CARD' : 'crowd', p.hood, p.hat && p.hat + ' hat', p.coat + ' coat', p.item, p.doing].filter(Boolean).join(', ');
  return {
    key(e) {
      const c = e.code; if (!app.run || app.screen !== 'play') return false; if (/^Key[IJKL]$/.test(c)) { if (e.type === 'keyup') held.delete(c); else { held.add(c); app.stage.cam.free = true; } return true; } if (e.type === 'keyup' || e.repeat) return false; const r = app.run, m = app.stage.marks;
      switch (c) { case 'KeyU': app.stage.cam.free = false; break; case 'KeyT': r.stopped = !r.stopped; cheat(); break; case 'KeyN': cheat(); if (r.state.n < 5) { r.state.n++; r.debug.next(); } else { r.results.length = Math.min(5, r.results.length); r.debug.next(); } break; case 'KeyG': m.target = !m.target; cheat(); break; case 'KeyB': r.birds[0].belly = 3; cheat(); break; case 'KeyP': labels = m.people = !labels; break; default: return false; }
      return true;
    },
    tick(dt) { if (!held.size) return; const C = app.stage.cam, v = 1500 / C.z * dt; if (held.has('KeyJ')) C.cx -= v; if (held.has('KeyL')) C.cx += v; if (held.has('KeyI')) C.cy += v; if (held.has('KeyK')) C.cy -= v; },
    paint() {
      const s = app.stage, r = app.run; let n = 0; if (labels && s && r && s.onSheet && !s.map && app.screen === 'play') for (const p of r.people) { const [x, y] = s.onSheet(p.x, p.g + p.hy + 80); if (x < 0 || x > VIEW.w) continue; let t = tags[n]; if (!t) { t = tags[n] = document.createElement('span'); box.append(t); } n++; t.hidden = false; const w = words(p); if (t._w !== w) { t._w = w; t.textContent = w; } t.style.transform = `translate(calc(var(--s) * ${x.toFixed(0)} - 50%),calc(var(--s) * ${(y - (p.i % 3) * 30).toFixed(0)} - 100%))`; }
      for (let i = n; i < tags.length; i++) tags[i].hidden = true;
    },
  };
}
