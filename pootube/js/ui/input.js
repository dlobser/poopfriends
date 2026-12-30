// Every hand on the rim, as app.turn(p, -1 | 0 | 1) and app.flip(p). CONTRACT.md 1.9.
//   keys      A D W and the arrows; one player: either, and Space flips too. The key pressed last wins
//   fingers   one player: hold the left or the right half of the screen. Two: each has buttons of their own (hud.js), and a finger may slide from one to the other
//   sticks    pad() from index.js. "Round": left and right. "Point": toward the place on the rim, and they go there the short way
import { KEYS, wrap } from '../core/catalog.js';

export function createInput(app) {
  let on = false, two = false; const held = [[], []], pad = [0, 1].map(() => ({ dir: 0, at: null })), fingers = new Map();
  const over = () => !!(app.run && app.run.state.phase === 'out');
  function skip() { if (app.run.state.t > 0.9) app.skip(); }
  const drop = () => { held[0].length = held[1].length = 0; fingers.clear(); for (const q of pad) { q.dir = 0; q.at = null; } }; addEventListener('blur', drop);
  const find = (c) => (c in KEYS[0] ? 0 : c in KEYS[1] ? 1 : -1);

  function down(e) {
    if (!on || e.pointerType === 'mouse' && e.button !== 0) return; if (over()) { if (!(e.target.closest && e.target.closest('button'))) skip(); return; } const b = e.target && e.target.closest ? e.target.closest('[data-do]') : null;
    if (b) { const p = +b.dataset.p, w = b.dataset.do; if (w === 'flip') { app.flip(two ? p : 0); fingers.set(e.pointerId, { b, p, dir: 0 }); } else fingers.set(e.pointerId, { b, p, dir: w === 'left' ? -1 : 1, row: b.parentNode }); b.classList.add('on'); return; }
    if (e.target && e.target.closest && e.target.closest('button,a,input')) return; if (!two) fingers.set(e.pointerId, { p: 0, dir: side(e), wide: true });
  }
  const side = (e) => (app.toSheet(e)[0] < app.catalog.LAY.x ? -1 : 1);
  function move(e) {
    const f = fingers.get(e.pointerId); if (!f || !f.dir) return; if (f.wide) { f.dir = side(e); return; }
    const l = f.row.querySelector('[data-do=left]'), r = f.row.querySelector('[data-do=right]'), far = (n) => { const q = n.getBoundingClientRect(); return Math.hypot(e.clientX - q.left - q.width / 2, e.clientY - q.top - q.height / 2); }, d = far(l) < far(r) ? -1 : 1; if (d !== f.dir) { f.dir = d; f.b.classList.remove('on'); f.b = d < 0 ? l : r; f.b.classList.add('on'); }
  }
  function up(e) { const f = fingers.get(e.pointerId); if (!f) return; fingers.delete(e.pointerId); if (f.b) f.b.classList.remove('on'); }
  addEventListener('pointerdown', down, true); addEventListener('pointermove', move, { passive: true }); addEventListener('pointerup', up); addEventListener('pointercancel', up);

  return {
    key(e) {
      const c = e.code, k = find(c); if (e.type === 'keyup') { if (k >= 0) { const l = held[k], i = l.indexOf(c); if (i >= 0) l.splice(i, 1); } return false; } if (!on || e.ctrlKey || e.metaKey || e.altKey) return false; if (over()) { if (!e.repeat) skip(); return true; }
      if (k < 0) { if (c === 'Space' || c === 'Enter') { if (!two && c === 'Space' && !e.repeat) app.flip(0); return true; } return false; }
      const v = KEYS[k][c]; if (v === 'flip') { if (!e.repeat) app.flip(two ? k : 0); return true; } if (!held[k].includes(c)) held[k].push(c); return true;
    },
    /** a controller, every frame: which way (-1 0 1), or the place it points at (an angle) or null */
    pad(p, dir, at = null) { const q = pad[p]; if (q) { q.dir = dir; q.at = at; } },
    flip(p) { if (over()) skip(); else if (on) app.flip(two ? p : 0); }, padsOff() { for (const q of pad) { q.dir = 0; q.at = null; } }, skip() { if (over()) skip(); },
    setOn(v, isTwo = two) { on = !!v; two = !!isTwo; for (const f of fingers.values()) if (f.b) f.b.classList.remove('on'); drop(); }, get two() { return two; },
    /** every tick, before the step */
    tick() {
      if (!on || !app.run) return;
      for (let p = 0; p < (two ? 2 : 1); p++) {
        let d = 0; const a = held[p], b = held[1]; if (a.length) d = KEYS[p][a[a.length - 1]]; else if (!two && b.length) d = KEYS[1][b[b.length - 1]]; for (const f of fingers.values()) if (f.dir && (!two || f.p === p)) d = f.dir;
        const q = pad[p]; if (!d) { d = q.dir; if (q.at !== null) { const me = app.run.players[p], w = wrap(q.at - me.a - me.v * 0.045); d = Math.abs(w) < 0.05 ? 0 : w > 0 ? -1 : 1; } } app.turn(p, d);
      }
    },
  };
}
